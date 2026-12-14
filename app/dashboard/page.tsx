"use client";

import { useState } from "react";
import Link from "next/link";

type Ticket = {
  ticketId: string; customerName: string; serviceCategory: string;
  problemDescription: string; locality: string; urgency: string;
  preferredVisitWindow: string; additionalDetails: string | null;
  ticketStatus: "pending" | "accepted" | "completed"; createdAt: string;
};

export default function Dashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [error, setError] = useState("");
  const load = async (accessPassword: string) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/tickets", { headers: { Authorization: `Bearer ${accessPassword}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load requests");
      setTickets(data.tickets);
      setAuthenticated(true);
    } catch (reason) {
      setTickets([]);
      setAuthenticated(false);
      setError(reason instanceof Error ? reason.message : "Could not load requests");
    } finally {
      setLoading(false);
    }
  };
  async function updateStatus(ticketId: string, ticketStatus: Ticket["ticketStatus"]) {
    const response = await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: {"Content-Type":"application/json", Authorization: `Bearer ${password}`},
      body: JSON.stringify({ ticketStatus }),
    });
    if (!response.ok) {
      setError("Ticket status could not be updated.");
      return;
    }
    await load(password);
  }
  const shown = filter === "all" ? tickets : tickets.filter(t => t.ticketStatus === filter);
  return (
    <main className="min-h-screen bg-[#f7f8f6] px-5 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-bold text-emerald-700">MANA VOICE AI</p><h1 className="mt-1 text-3xl font-bold">Service requests</h1></div>
          <Link href="/" className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">New request</Link>
        </header>
        <div className="mb-5 flex gap-2">
          {["all","pending","accepted","completed"].map(item => <button key={item} onClick={() => setFilter(item)} className={`rounded-full px-4 py-2 text-sm capitalize ${filter === item ? "bg-slate-900 text-white" : "border border-slate-300 bg-white"}`}>{item}</button>)}
        </div>
        {!authenticated && <form onSubmit={event => {event.preventDefault(); void load(password);}} className="mb-5 flex max-w-lg gap-2 rounded-xl border border-slate-200 bg-white p-4">
          <label className="sr-only" htmlFor="dashboard-password">Dashboard password</label>
          <input id="dashboard-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Dashboard password" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2"/>
          <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white">Unlock</button>
        </form>}
        {error && <p role="alert" className="mb-4 text-sm text-rose-700">{error}</p>}
        {loading && <p>Loading tickets...</p>}
        {authenticated && !loading && shown.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">No service requests found.</div>}
        {authenticated && <div className="grid gap-4 lg:grid-cols-2">
          {shown.map(ticket => {
            const summary = `ManaVoice ticket ${ticket.ticketId}\nName: ${ticket.customerName}\nCategory: ${ticket.serviceCategory}\nProblem: ${ticket.problemDescription}\nArea: ${ticket.locality}\nUrgency: ${ticket.urgency}\nVisit: ${ticket.preferredVisitWindow}\nDetails: ${ticket.additionalDetails || "None"}`;
            return (
              <article key={ticket.ticketId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex justify-between gap-3"><div><p className="text-xs font-bold text-slate-400">{ticket.ticketId}</p><h2 className="mt-1 text-xl font-bold">{ticket.serviceCategory} repair</h2></div><span className="h-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-bold capitalize">{ticket.ticketStatus}</span></div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Customer</dt><dd className="font-semibold">{ticket.customerName}</dd></div><div><dt className="text-slate-500">Locality</dt><dd className="font-semibold">{ticket.locality}</dd></div><div><dt className="text-slate-500">Urgency</dt><dd className="font-semibold capitalize">{ticket.urgency}</dd></div><div><dt className="text-slate-500">Visit</dt><dd className="font-semibold">{ticket.preferredVisitWindow}</dd></div></dl>
                <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">{ticket.problemDescription}</p>
                <p className="mt-3 text-xs text-slate-400">{new Date(ticket.createdAt).toLocaleString()}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <select value={ticket.ticketStatus} onChange={e => updateStatus(ticket.ticketId, e.target.value as Ticket["ticketStatus"])} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="completed">Completed</option></select>
                  <button onClick={() => navigator.clipboard.writeText(summary)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Copy summary</button>
                  <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(summary)}`} title="Open WhatsApp with pre-filled text; nothing is sent automatically" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Share via WhatsApp</a>
                </div>
              </article>
            );
          })}
        </div>}
      </div>
    </main>
  );
}
