"use client";

import { useEffect, useRef, useState } from "react";
import { extractConversationDraft, isCancellation } from "@/lib/conversation";

type Draft = {
  customerName: string | null;
  serviceCategory: "electrical" | "plumbing" | "appliance" | "other" | null;
  problemDescription: string | null;
  locality: string | null;
  urgency: "routine" | "today" | "urgent" | null;
  preferredVisitWindow: string | null;
  additionalDetails: string | null;
  language: string;
};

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
interface SpeechRecognitionEvent { results: { [index: number]: { [index: number]: { transcript: string } } }; }
interface SpeechRecognitionErrorEvent { error: string; }

const emptyDraft = (): Draft => ({
  customerName: null, serviceCategory: null, problemDescription: null,
  locality: null, urgency: null, preferredVisitWindow: null,
  additionalDetails: null, language: "en-IN",
});

export default function Home() {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [stage, setStage] = useState("GREETING");
  const [status, setStatus] = useState<"idle" | "listening" | "thinking" | "speaking" | "error" | "success">("idle");
  const [messages, setMessages] = useState<{role: "agent"|"user"; text: string}[]>([]);
  const [textInput, setTextInput] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [ticket, setTicket] = useState<{ticketId: string} | null>(null);
  const [reviewedFingerprint, setReviewedFingerprint] = useState("");
  const [confirmationNonce, setConfirmationNonce] = useState("");
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const listeningWantedRef = useRef(false);
  const speakingRef = useRef(false);
  const lastTranscriptRef = useRef("");

  useEffect(() => {
    const timer = window.setTimeout(() => setSessionId(`session-${crypto.randomUUID()}`), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function speak(text: string, autoListen = false) {
    listeningWantedRef.current = false;
    setMessages(m => [...m, { role: "agent", text }]);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      speakingRef.current = true;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = draft.language;
      utterance.rate = 0.92;
      utterance.onstart = () => setStatus("speaking");
      utterance.onend = () => {
        speakingRef.current = false;
        setStatus("idle");
        if (autoListen) {
          listeningWantedRef.current = true;
          window.setTimeout(() => startListening(), 350);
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

  function nextQuestion(nextDraft: Draft) {
    if (!nextDraft.customerName) return "What name should I use for the service request?";
    if (!nextDraft.serviceCategory) return "What needs repair: electrical, plumbing, appliance, or something else?";
    if (!nextDraft.problemDescription) return "Please briefly describe the problem.";
    if (!nextDraft.locality) return "Which area or locality should the technician visit?";
    if (!nextDraft.urgency) return "How urgent is this: routine, today, or urgent?";
    if (!nextDraft.preferredVisitWindow) return "What day and time work well for a visit?";
    return "I have everything. Should I create the service ticket?";
  }

  function extract(text: string, current: Draft): Draft {
    return extractConversationDraft(text, current, stage);
  }

  async function handleUtterance(raw: string) {
    if (!raw.trim()) return;
    setMessages(m => [...m, { role: "user", text: raw }]);
    setStatus("thinking");

    if (isCancellation(raw)) {
      setStage("GREETING"); setDraft(emptyDraft()); setTicket(null); setStatus("idle");
      speak("Okay, I cancelled this request. Nothing has been created.");
      return;
    }

    if (stage === "REVIEW" && /^(yes|confirm|create|okay|ok|correct|go ahead)/i.test(raw)) {
      const missing = [draft.customerName, draft.serviceCategory, draft.problemDescription, draft.locality, draft.urgency, draft.preferredVisitWindow].filter(v => !v);
      if (missing.length) { setStatus("idle"); speak("I still need a few details before I can create the ticket."); setStage("DISCOVERY"); return; }
      if (reviewedFingerprint !== fingerprint(draft)) { setStatus("idle"); speak("The details changed. Please review them again before confirmation."); return; }
      if (!confirmationNonce || !sessionId) { setStatus("idle"); speak("Please review the ticket again before confirmation."); return; }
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
        setTicket({ ticketId: data.ticket.ticketId }); setStage("TICKET_CREATED"); setStatus("success");
        speak(`Your service ticket ${data.ticket.ticketId} has been created and saved.`);
      } catch {
        setStatus("error"); speak("I could not save the ticket. Please try again; no ticket is being claimed as created.");
      }
      return;
    }
    if (stage === "REVIEW") {
      setConfirmationNonce("");
      setReviewedFingerprint("");
      setStage("DISCOVERY");
    }

    const next = extract(raw, draft);
    setDraft(next);
    const nextStage = stage === "GREETING" ? "DISCOVERY" : stage;
    if (/exposed wire|sparks?|smoke|gas leak|burning smell/i.test(raw)) {
      setStatus("idle");
      speak("Move away from the danger. Do not touch damaged wiring or switches. Contact qualified emergency or professional assistance.");
    }
    if (nextStage === "REVIEW") {
      setStatus("idle");
      speak("Here is the current request. Say confirm to create it, or tell me what to change.", true);
      setReviewedFingerprint(fingerprint(next));
      if (sessionId) {
        fetch("/api/confirmations", {
          method: "POST",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify({ draft: next, sessionId }),
        }).then(async response => {
          const data = await response.json();
          if (response.ok) setConfirmationNonce(data.nonce);
        }).catch(() => setConfirmationNonce(""));
      }
      return;
    }
    const question = nextQuestion(next);
    if (/should I create|everything/i.test(question)) {
      setStage("REVIEW"); setReviewedFingerprint(fingerprint(next));
      setConfirmationNonce("");
      if (sessionId) {
        fetch("/api/confirmations", {
          method: "POST",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify({ draft: next, sessionId }),
        }).then(async response => {
          const data = await response.json();
          if (response.ok) setConfirmationNonce(data.nonce);
          else setConfirmationNonce("");
        }).catch(() => setConfirmationNonce(""));
      }
    } else setStage(nextStage);
    setStatus("idle");
    setTimeout(() => speak(question, true), 80);
  }

  function startListening() {
    if (ticket || speakingRef.current) return;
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
    recognition.lang = draft.language;
    recognition.onresult = event => {
      const transcript = event.results[0][0].transcript.trim();
      if (!transcript || speakingRef.current) return;
      if (lastTranscriptRef.current === transcript) return;
      lastTranscriptRef.current = transcript;
      window.setTimeout(() => { lastTranscriptRef.current = ""; }, 3000);
      listeningWantedRef.current = false;
      void handleUtterance(transcript);
    };
    recognition.onerror = event => {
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
    try { recognitionRef.current?.stop(); } catch {}
    setStatus("idle");
  }

  return (
    <main className="min-h-screen bg-[#f7f8f6] text-slate-900">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div><p className="text-lg font-black tracking-tight">ManaVoice <span className="text-emerald-600">AI</span></p><p className="text-xs text-slate-500">Speak naturally. Get organized.</p></div>
        <a href="/dashboard" className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">Technician dashboard</a>
      </nav>
      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-10 lg:grid-cols-[1fr_380px]">
        <section className="flex min-h-[650px] flex-col rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-center justify-between"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{stage.replace("_"," ")}</span><select aria-label="Language" value={draft.language} onChange={e => setDraft({...draft, language: e.target.value})} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="en-IN">English (India)</option><option value="te-IN">Telugu</option><option value="hi-IN">Hindi</option></select></div>
          <div className="flex flex-1 flex-col items-center justify-center py-8">
            {ticket ? (
              <div className="max-w-md text-center"><div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-600 text-4xl text-white">✓</div><h1 className="mt-5 text-3xl font-bold">Ticket created</h1><p className="mt-2 text-slate-500">Your request was persisted.</p><p className="mt-4 rounded-xl bg-slate-100 px-5 py-3 font-mono font-bold">{ticket.ticketId}</p><button onClick={() => {setTicket(null); setDraft(emptyDraft()); setStage("GREETING"); setMessages([]);}} className="mt-6 rounded-full bg-slate-900 px-5 py-3 font-semibold text-white">Start another request</button></div>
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
          <h2 className="text-lg font-bold">Service request preview</h2>
          <div className="mt-4 space-y-3">
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Name<input aria-label="Customer name" value={draft.customerName || ""} onChange={e => {setDraft({...draft, customerName: e.target.value || null}); setConfirmationNonce(""); setReviewedFingerprint("");}} className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none"/></label>
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Category<select aria-label="Service category" value={draft.serviceCategory || ""} onChange={e => {setDraft({...draft, serviceCategory: (e.target.value || null) as Draft["serviceCategory"]}); setConfirmationNonce(""); setReviewedFingerprint("");}} className="mt-1 w-full bg-transparent text-sm font-semibold"><option value="">Not provided</option><option value="electrical">Electrical</option><option value="plumbing">Plumbing</option><option value="appliance">Appliance</option><option value="other">Other</option></select></label>
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Problem<textarea aria-label="Problem description" value={draft.problemDescription || ""} onChange={e => {setDraft({...draft, problemDescription: e.target.value || null}); setConfirmationNonce(""); setReviewedFingerprint("");}} className="mt-1 min-h-16 w-full resize-y bg-transparent text-sm font-semibold text-slate-900 outline-none"/></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Locality<input aria-label="Locality" value={draft.locality || ""} onChange={e => {setDraft({...draft, locality: e.target.value || null}); setConfirmationNonce(""); setReviewedFingerprint("");}} className="mt-1 w-full bg-transparent text-sm font-semibold outline-none"/></label>
              <label className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Urgency<select aria-label="Urgency" value={draft.urgency || ""} onChange={e => {setDraft({...draft, urgency: (e.target.value || null) as Draft["urgency"]}); setConfirmationNonce(""); setReviewedFingerprint("");}} className="mt-1 w-full bg-transparent text-sm font-semibold"><option value="">Not provided</option><option value="routine">Routine</option><option value="today">Today</option><option value="urgent">Urgent</option></select></label>
            </div>
            <label className="block rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Preferred visit<input aria-label="Preferred visit window" value={draft.preferredVisitWindow || ""} onChange={e => {setDraft({...draft, preferredVisitWindow: e.target.value || null}); setConfirmationNonce(""); setReviewedFingerprint("");}} className="mt-1 w-full bg-transparent text-sm font-semibold outline-none"/></label>
          </div>
          {draft.additionalDetails && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{draft.additionalDetails}</p>}
          <form onSubmit={e => {e.preventDefault(); if (textInput.trim()) {handleUtterance(textInput); setTextInput("");}}} className="mt-5">
            <label className="text-xs font-bold text-slate-500">TEXT FALLBACK</label>
            <div className="mt-2 flex gap-2"><input value={textInput} onChange={e => setTextInput(e.target.value)} placeholder="Type instead..." className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"/><button className="rounded-lg bg-slate-900 px-3 text-sm font-bold text-white">Send</button></div>
          </form>
          <p className="mt-5 text-xs leading-5 text-slate-400">Privacy: transcript is used only to create the ticket. No raw audio is stored. A ticket is recorded only after explicit confirmation.</p>
        </aside>
      </div>
    </main>
  );
}
