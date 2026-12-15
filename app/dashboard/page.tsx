"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import type { PublicTicket } from "@/lib/public-ticket";

export default function Dashboard() {
  const [tickets, setTickets] = useState<PublicTicket[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active: AbortController | undefined;
    async function load() {
      active?.abort();
      const controller = new AbortController();
      active = controller;
      try {
        const response = await fetch("/api/public-tickets", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) {
          setTickets(data.tickets);
          setError("");
        }
      } catch {
        if (!controller.signal.aborted) setError("Could not load requests. Refresh to try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    window.addEventListener("focus", load);
    return () => {
      active?.abort();
      window.removeEventListener("focus", load);
    };
  }, []);

  const shown = filter === "all" ? tickets : tickets.filter(t => t.ticketStatus === filter);
  return (
    <main className="min-h-screen bg-[#f7f8f6] px-5 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-bold text-emerald-700">MANA VOICE AI</p><h1 className="mt-1 text-3xl font-bold">Service requests</h1></div>
          <Link href="/" className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">New request</Link>
        </header>
        <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Interactive demo — customer information is protected.</p>
        <div className="mb-5 flex flex-wrap gap-2">
          {["all","pending","accepted","completed"].map(item => <button key={item} onClick={() => setFilter(item)} className={`rounded-full px-4 py-2 text-sm capitalize ${filter === item ? "bg-slate-900 text-white" : "border border-slate-300 bg-white"}`}>{item}</button>)}
        </div>
        {error && <p role="alert" className="mb-4 text-sm text-rose-700">{error}</p>}
        {loading && <p>Loading tickets...</p>}
        {!error && !loading && shown.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">No service requests found.</div>}
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map(ticket => (
              <article key={ticket.ticketId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex justify-between gap-3"><div><p className="text-xs font-bold text-slate-400">{ticket.ticketId}</p><h2 className="mt-1 text-xl font-bold">{ticket.serviceCategory} repair</h2></div><span className="h-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-bold capitalize">{ticket.ticketStatus}</span></div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Urgency</dt><dd className="font-semibold capitalize">{ticket.urgency}</dd></div><div><dt className="text-slate-500">Visit</dt><dd className="font-semibold">{ticket.preferredVisitWindow}</dd></div></dl>
                <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">{ticket.problemDescription}</p>
              </article>
          ))}
        </div>
      </div>
    </main>
  );
}
