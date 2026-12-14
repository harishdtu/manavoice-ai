"use client";

import { useEffect, useRef, useState } from "react";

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
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    setSessionId(`session-${crypto.randomUUID()}`);
  }, []);

  function speak(text: string) {
    setMessages(m => [...m, { role: "agent", text }]);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = draft.language;
      utterance.rate = 0.92;
      utterance.onstart = () => setStatus("speaking");
      utterance.onend = () => setStatus("idle");
      window.speechSynthesis.speak(utterance);
    }
  }

  function fingerprint(value: Draft) {
    return JSON.stringify(value);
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
    const lower = text.toLowerCase();
    const next = { ...current, additionalDetails: current.additionalDetails };
    if (!next.customerName && /(?:i am|i'm|my name is|name is)\s+([a-zA-Z .]+)/i.test(text)) {
      next.customerName = text.match(/(?:i am|i'm|my name is|name is)\s+([a-zA-Z .]+)/i)?.[1]?.trim().slice(0, 60) || text.slice(0, 60);
    }
    if (!next.customerName && stage === "GREETING" && text.trim().length > 1 && text.trim().length < 50) {
      if (!/\b(electric|plumb|water|fan|tap|ac|fridge|repair|wiring|pipe)\b/i.test(text)) next.customerName = text.trim();
    }
    if (/\belectric|wire|switch|socket|current|fan\b/.test(lower)) next.serviceCategory = "electrical";
    else if (/\bplumb|pipe|tap|water|drain|leak|toilet\b/.test(lower)) next.serviceCategory = "plumbing";
    else if (/\bac\b|air conditioner|fridge|refrigerator|washing machine|appliance|oven|geyser/.test(lower)) next.serviceCategory = "appliance";
    if (/urgent|immediately|right now|very serious/.test(lower)) next.urgency = "urgent";
    else if (/today|this afternoon|tonight/.test(lower)) next.urgency = "today";
    else if (/routine|tomorrow|later|sometime/.test(lower)) next.urgency = "routine";
    if (!next.problemDescription && !/^(yes|no|my name|i am|i'm)\b/i.test(text)) {
      if (next.serviceCategory) next.problemDescription = text.trim().slice(0, 300);
    }
    if (/\b(hyderabad|delhi|mumbai|chennai|bengaluru|bangalore|kolkata|pune|vijayawada|gachibowli|madhapur)\b/i.test(lower)) {
      next.locality = text.trim().slice(0, 100);
    }
    if (/(morning|afternoon|evening|tomorrow|today|tonight|\b\d{1,2}(:\d{2})?\s?(am|pm)\b)/i.test(text)) next.preferredVisitWindow = text.trim().slice(0, 100);
    if (/exposed wire|sparks?|smoke|gas leak|burning smell/.test(lower)) next.additionalDetails = "Safety concern reported: move away from danger and contact emergency/professional assistance.";
    return next;
  }

  async function handleUtterance(raw: string) {
    if (!raw.trim()) return;
    setMessages(m => [...m, { role: "user", text: raw }]);
    setStatus("thinking");

    if (/^(cancel|stop|never mind|quit|no,?\s+cancel)/i.test(raw)) {
      setStage("GREETING"); setDraft(emptyDraft()); setTicket(null); setStatus("idle");
      speak("Okay, I cancelled this request. Nothing has been created.");
      return;
    }

    if (stage === "REVIEW" && /^(yes|confirm|create|okay|ok|correct|go ahead)/i.test(raw)) {
      const missing = [draft.customerName, draft.serviceCategory, draft.problemDescription, draft.locality, draft.urgency, draft.preferredVisitWindow].filter(v => !v);
      if (missing.length) { setStatus("idle"); speak("I still need a few details before I can create the ticket."); setStage("DISCOVERY"); return; }
      if (reviewedFingerprint !== fingerprint(draft)) { setStatus("idle"); speak("The details changed. Please review them again before confirmation."); return; }
      try {
        const response = await fetch("/api/tickets", {
          method: "POST", headers: {"Content-Type":"application/json"},
          body: JSON.stringify({ draft, sessionId, idempotencyKey: `${sessionId}-confirmed`, confirmed: true }),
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

    const next = extract(raw, draft);
    setDraft(next);
    const nextStage = stage === "GREETING" ? "DISCOVERY" : stage;
    if (/exposed wire|sparks?|smoke|gas leak|burning smell/i.test(raw)) {
      setStatus("idle");
      speak("Move away from the danger. Do not touch damaged wiring or switches. Contact qualified emergency or professional assistance.");
    }
    if (nextStage === "REVIEW") {
      setStatus("idle");
      speak("Here is the current request. Say confirm to create it, or tell me what to change.");
      setReviewedFingerprint(fingerprint(next));
      return;
    }
    const question = nextQuestion(next);
    if (/should I create|everything/i.test(question)) {
      setStage("REVIEW"); setReviewedFingerprint(fingerprint(next));
    } else setStage(nextStage);
    setStatus("idle");
    setTimeout(() => speak(question), 80);
  }

  function startListening() {
    if (ticket) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setStatus("error"); speak("Live microphone speech is not available in this browser. Use Chrome or Edge, or use text fallback."); return; }
    const recognition = new Recognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = draft.language;
    recognition.onresult = event => handleUtterance(event.results[0][0].transcript);
    recognition.onerror = event => { setStatus("error"); speak(event.error === "not-allowed" ? "Microphone permission was denied. Allow microphone access or use text fallback." : "I could not hear that clearly. Please try again."); };
    recognition.onend = () => setStatus(current => current === "listening" ? "idle" : current);
    recognitionRef.current = recognition;
    setStatus("listening");
    recognition.start();
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();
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
            {[
              ["Name", draft.customerName], ["Category", draft.serviceCategory], ["Problem", draft.problemDescription],
              ["Locality", draft.locality], ["Urgency", draft.urgency], ["Visit", draft.preferredVisitWindow],
            ].map(([label,value]) => <div key={label as string} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold">{value ? String(value) : <span className="text-slate-400">Not provided</span>}</p></div>)}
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
