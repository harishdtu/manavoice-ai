"use client";

import { useEffect, useRef, useState } from "react";
import {
  createConversationState,
  createFinalResultGate,
  isConfirmation,
  isCancellation,
  nextExpectedField,
  processCurrentTurn,
  type ConversationDraft,
} from "@/lib/conversation";

type Draft = ConversationDraft;

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognition;
    webkitSpeechRecognition?: new () => SpeechRecognition;
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}
interface SpeechRecognitionEvent {
  resultIndex: number;
  results: { [index: number]: { [index: number]: { transcript: string }; isFinal: boolean } };
}
interface SpeechRecognitionErrorEvent { error: string; }

export default function Home() {
  const [conversation, setConversation] = useState(() => createConversationState());
  const conversationRef = useRef(conversation);
  const { draft } = conversation;
  const [status, setStatus] = useState<"idle" | "listening" | "thinking" | "speaking" | "error" | "success">("idle");
  const [messages, setMessages] = useState<{role: "agent"|"user"; text: string}[]>([]);
  const [textInput, setTextInput] = useState("");
  const session = useRef("");
  const [ticket, setTicket] = useState<{ticketId: string} | null>(null);
  const review = useRef({ fingerprint: "", nonce: "" });
  const saving = useRef(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const listeningWantedRef = useRef(false);
  const speakingRef = useRef(false);
  const confirmationRequestRef = useRef(0);

  function commitConversation(next: typeof conversation) {
    conversationRef.current = next;
    setConversation(next);
  }

  function updateDraft(patch: Partial<Draft>) {
    if (saving.current || conversationRef.current.stage === "TICKET_CREATED") return;
    const current = conversationRef.current;
    const nextDraft = { ...current.draft, ...patch };
    const expectedField = nextExpectedField(nextDraft);
    const next = {
      draft: nextDraft,
      expectedField,
      stage: expectedField === "review" ? "REVIEW" as const : "DISCOVERY" as const,
    };
    commitConversation(next);
    refreshReview();
  }

  function refreshReview() {
    review.current = { fingerprint: "", nonce: "" };
    confirmationRequestRef.current++;
    const current = conversationRef.current;
    if (current.stage === "REVIEW") void issueConfirmation(current.draft);
  }

  useEffect(() => {
    session.current = "session-" + crypto.randomUUID();
    return () => {
      listeningWantedRef.current = false;
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, []);

  function speak(text: string, autoListen = false) {
    listeningWantedRef.current = false;
    setMessages(m => [...m, { role: "agent", text }]);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      speakingRef.current = true;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = conversationRef.current.draft.language;
      utterance.rate = 0.92;
      utterance.onstart = () => setStatus("speaking");
      utterance.onend = () => {
        speakingRef.current = false;
        setStatus("idle");
        if (autoListen) {
          listeningWantedRef.current = true;
          window.setTimeout(() => { if (listeningWantedRef.current) startListening(); }, 350);
        }
      };
      utterance.onerror = () => {
        speakingRef.current = false;
        setStatus("idle");
      };
      window.speechSynthesis.speak(utterance);
    } else {
      setStatus("idle");
    }
  }

  function fingerprint(value: Draft) {
    return JSON.stringify(value);
  }

  async function issueConfirmation(value: Draft) {
    const requestId = ++confirmationRequestRef.current;
    const expectedFingerprint = fingerprint(value);
    try {
      const response = await fetch("/api/confirmations", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ draft: value, sessionId: session.current }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Review confirmation unavailable");
      if (requestId !== confirmationRequestRef.current ||
          fingerprint(conversationRef.current.draft) !== expectedFingerprint) return;
      review.current = { fingerprint: expectedFingerprint, nonce: data.nonce };
    } catch {
      if (requestId === confirmationRequestRef.current) {
        speak("Review unavailable. Check the preview and say confirm to retry review.");
      }
    }
  }

  async function ticketFingerprintForReview(value: Draft) {
    const normalized = {
      customerName: value.customerName?.trim() || null,
      serviceCategory: value.serviceCategory,
      problemDescription: value.problemDescription?.trim() || null,
      locality: value.locality?.trim() || null,
      urgency: value.urgency,
      preferredVisitWindow: value.preferredVisitWindow?.trim() || null,
      additionalDetails: value.additionalDetails?.trim() || null,
      language: value.language,
    };
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(normalized)));
    return Array.from(new Uint8Array(bytes)).map(byte => byte.toString(16).padStart(2, "0")).join("");
  }

  async function handleUtterance(raw: string) {
    const current = conversationRef.current;
    if (!raw.trim() || saving.current || current.stage === "TICKET_CREATED") return;
    const { stage, draft } = current;
    const sessionId = session.current;
    stopSpeaking();
    setMessages(m => [...m, { role: "user", text: raw }]);
    setStatus("thinking");

    if (isCancellation(raw)) {
      commitConversation(createConversationState()); refreshReview(); setTicket(null); setStatus("idle");
      speak("Okay, I cancelled this request. Nothing has been created.");
      return;
    }

    if (stage === "REVIEW" && isConfirmation(raw)) {
      const { fingerprint: reviewed, nonce: confirmationNonce } = review.current;
      if (!confirmationNonce || reviewed !== fingerprint(draft) || !sessionId) {
        refreshReview();
        speak("Please check the preview and confirm again once review is ready.");
        return;
      }
      saving.current = true;
      try {
        const confirmedFingerprint = await ticketFingerprintForReview(draft);
        const response = await fetch("/api/tickets", {
          method: "POST", headers: {"Content-Type":"application/json"},
          body: JSON.stringify({
            draft,
            sessionId,
            idempotencyKey: `${sessionId}-${confirmedFingerprint}`,
            confirmation: { nonce: confirmationNonce, fingerprint: confirmedFingerprint },
          }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to create ticket");
        setTicket({ ticketId: data.ticket.ticketId }); commitConversation({ ...current, stage: "TICKET_CREATED" }); setStatus("success");
        speak(`Your service ticket ${data.ticket.ticketId} has been created and saved.`);
      } catch {
        setStatus("error"); speak("I could not save the ticket. Please try again; no ticket is being claimed as created.");
      } finally {
        saving.current = false;
      }
      return;
    }

    const turn = processCurrentTurn(conversationRef, raw);
    commitConversation(turn.state);
    if (turn.changed) refreshReview();
    speak([turn.safetyGuidance, turn.response].filter(Boolean).join(" "), true);
  }

  function startListening() {
    if (conversationRef.current.stage === "TICKET_CREATED" || saving.current || speakingRef.current) return;
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setStatus("error"); speak("Live microphone speech is not available in this browser. Use Chrome or Edge, or use text fallback."); return; }
    let recognition: SpeechRecognition;
    try {
      recognition = new Recognition();
    } catch {
      setStatus("error");
      speak("The microphone could not start. Please check browser permissions and try again.");
      return;
    }
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = conversationRef.current.draft.language;
    const gate = createFinalResultGate();
    recognition.onresult = event => {
      if (recognitionRef.current !== recognition || speakingRef.current) return;
      const result = event.results[event.resultIndex];
      const transcript = result?.[0]?.transcript.trim();
      if (!transcript || !gate.accept(result.isFinal)) return;
      listeningWantedRef.current = false;
      void handleUtterance(transcript);
    };
    recognition.onerror = event => {
      if (recognitionRef.current !== recognition) return;
      listeningWantedRef.current = false;
      setStatus("error");
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        speak("Microphone permission was denied. Allow microphone access in the browser or use text fallback.");
      } else if (event.error === "no-speech" || event.error === "audio-capture") {
        speak("I did not hear anything. Tap the microphone to try again.");
      } else if (event.error === "aborted") {
        setStatus("idle");
      } else {
        speak("I could not hear that clearly. Please tap the microphone and try again.");
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      if (!speakingRef.current) setStatus(current => current === "listening" ? "idle" : current);
    };
    recognitionRef.current = recognition;
    listeningWantedRef.current = true;
    setStatus("listening");
    try {
      recognition.start();
    } catch {
      listeningWantedRef.current = false;
      setStatus("error");
      speak("The microphone could not start. Please try again or use text fallback.");
    }
  }

  function stopSpeaking() {
    listeningWantedRef.current = false;
    speakingRef.current = false;
    window.speechSynthesis?.cancel();
    const active = recognitionRef.current;
    recognitionRef.current = null;
    try { active?.stop(); } catch {}
    setStatus("idle");
  }

  return (
    <main className="min-h-screen bg-[#f7f8f6] text-slate-900">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div><p className="text-lg font-black tracking-tight">ManaVoice <span className="text-emerald-600">AI</span></p><p className="text-xs text-slate-500">Speak naturally. Get organized.</p></div>
        <a href="/dashboard" className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">Public dashboard</a>
      </nav>
      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-10 lg:grid-cols-[1fr_380px]">
        <section className="flex min-h-[650px] flex-col rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-center justify-between"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{conversation.stage.replace("_"," ")}</span><select disabled={!!ticket} aria-label="Language" value={draft.language} onChange={e => updateDraft({language: e.target.value})} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="en-IN">English (India)</option><option value="te-IN">Telugu</option><option value="hi-IN">Hindi</option></select></div>
          <div className="flex flex-1 flex-col items-center justify-center py-8">
            {ticket ? (
              <div className="max-w-md text-center"><div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-600 text-4xl text-white">✓</div><h1 className="mt-5 text-3xl font-bold">Ticket created</h1><p className="mt-2 text-slate-500">Your request was persisted.</p><p className="mt-4 rounded-xl bg-slate-100 px-5 py-3 font-mono font-bold">{ticket.ticketId}</p><button onClick={() => {setTicket(null); commitConversation(createConversationState()); refreshReview(); setMessages([]);}} className="mt-6 rounded-full bg-slate-900 px-5 py-3 font-semibold text-white">Start another request</button></div>
            ) : (
              <>
                <button onClick={startListening} aria-label="Start or continue voice conversation" className={`relative flex h-32 w-32 items-center justify-center rounded-full text-white shadow-xl transition ${status === "listening" ? "bg-rose-500 animate-pulse" : "bg-emerald-600"}`}><span className="text-4xl">●</span></button>
                <p className="mt-5 font-bold capitalize">{status === "idle" ? "Tap to speak" : status}</p>
                <p className="mt-2 max-w-sm text-center text-sm text-slate-500">Tell us the problem, area, urgency and preferred visit time.</p>
                {status !== "idle" && <button onClick={stopSpeaking} className="mt-4 rounded-full border border-slate-300 px-4 py-2 text-sm">Stop / Interrupt</button>}
              </>
            )}
          </div>
          <div className="max-h-56 space-y-3 overflow-y-auto border-t border-slate-100 pt-5" aria-live="polite">
            {messages.length === 0 && <p className="text-sm text-slate-400">Conversation will appear here.</p>}
            {messages.map((message, i) => <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${message.role === "agent" ? "bg-emerald-50" : "ml-auto bg-slate-900 text-white"}`}><span className="mr-2 text-[10px] font-bold uppercase opacity-60">{message.role}</span>{message.text}</div>)}
          </div>
        </section>
        <aside className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          {ticket ? (
            <>
              <h2 className="text-lg font-bold">Confirmed request</h2>
              <dl className="mt-4 space-y-3 text-sm">
                {Object.entries({
                  "Ticket ID": ticket.ticketId, Name: draft.customerName, Category: draft.serviceCategory,
                  Problem: draft.problemDescription, Locality: draft.locality, Urgency: draft.urgency,
                  "Preferred visit": draft.preferredVisitWindow, Details: draft.additionalDetails,
                }).map(([label, value]) => value && (
                  <div key={label}><dt className="text-slate-500">{label}</dt>
                    <dd className="break-words font-semibold">{value}</dd></div>
                ))}
              </dl>
              <a href="/dashboard" className="mt-5 inline-block font-semibold text-emerald-700 underline">View anonymized ticket on dashboard</a>
            </>
          ) : (
          <>
          <h2 className="text-lg font-bold">Service request preview</h2>
          <div className="mt-4 space-y-3">
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Name<input aria-label="Customer name" value={draft.customerName || ""} onChange={e => {updateDraft({customerName: e.target.value || null});}} className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none"/></label>
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Category<select aria-label="Service category" value={draft.serviceCategory || ""} onChange={e => {updateDraft({serviceCategory: (e.target.value || null) as Draft["serviceCategory"]});}} className="mt-1 w-full bg-transparent text-sm font-semibold"><option value="">Not provided</option><option value="electrical">Electrical</option><option value="plumbing">Plumbing</option><option value="appliance">Appliance</option><option value="other">Other</option></select></label>
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Problem<textarea aria-label="Problem description" value={draft.problemDescription || ""} onChange={e => {updateDraft({problemDescription: e.target.value || null});}} className="mt-1 min-h-16 w-full resize-y bg-transparent text-sm font-semibold text-slate-900 outline-none"/></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Locality<input aria-label="Locality" value={draft.locality || ""} onChange={e => {updateDraft({locality: e.target.value || null});}} className="mt-1 w-full bg-transparent text-sm font-semibold outline-none"/></label>
              <label className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Urgency<select aria-label="Urgency" value={draft.urgency || ""} onChange={e => {updateDraft({urgency: (e.target.value || null) as Draft["urgency"]});}} className="mt-1 w-full bg-transparent text-sm font-semibold"><option value="">Not provided</option><option value="routine">Routine</option><option value="today">Today</option><option value="urgent">Urgent</option></select></label>
            </div>
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Preferred visit<input aria-label="Preferred visit window" value={draft.preferredVisitWindow || ""} onChange={e => {updateDraft({preferredVisitWindow: e.target.value || null});}} className="mt-1 w-full bg-transparent text-sm font-semibold outline-none"/></label>
          </div>
          {draft.additionalDetails && <textarea aria-label="Additional details" className="mt-3 w-full rounded-xl bg-amber-50 p-3 text-sm" value={draft.additionalDetails} onChange={e => updateDraft({additionalDetails: e.target.value || null})}/>}
          <form onSubmit={e => {e.preventDefault(); if (textInput.trim()) {handleUtterance(textInput); setTextInput("");}}} className="mt-5">
            <label className="text-xs font-bold text-slate-500">TEXT FALLBACK</label>
            <div className="mt-2 flex gap-2"><input value={textInput} onChange={e => setTextInput(e.target.value)} placeholder="Type instead..." className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"/><button className="rounded-lg bg-slate-900 px-3 text-sm font-bold text-white">Send</button></div>
          </form>
          </>
          )}
          <p className="mt-5 text-xs leading-5 text-slate-400">After confirmation, the public dashboard shows the ticket ID, category, general issue, urgency, visit window and status. Customer details stay private. No raw audio is stored.</p>
        </aside>
      </div>
    </main>
  );
}
