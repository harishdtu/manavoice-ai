import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { TicketDraft } from "./tickets";

export type Ticket = TicketDraft & {
  ticketId: string;
  sessionId: string;
  confirmationStatus: "confirmed";
  ticketStatus: "pending" | "accepted" | "completed";
  createdAt: string;
  updatedAt: string;
  idempotencyKey: string;
};

const dataDir = path.join(process.cwd(), ".data");
const dataFile = path.join(dataDir, "tickets.json");
const idempotency = new Map<string, Ticket>();

async function readAll(): Promise<Ticket[]> {
  try {
    const content = await readFile(dataFile, "utf8");
    return JSON.parse(content) as Ticket[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function getTicket(ticketId: string) {
  const tickets = await readAll();
  return tickets.find((ticket) => ticket.ticketId === ticketId) || null;
}

export async function listTickets() {
  return (await readAll()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createTicket(draft: TicketDraft, sessionId: string, key: string) {
  const existing = idempotency.get(key);
  if (existing) return existing;
  await mkdir(dataDir, { recursive: true });
  const stored = await readAll();
  const persisted = stored.find((ticket) => ticket.idempotencyKey === key);
  if (persisted) {
    idempotency.set(key, persisted);
    return persisted;
  }
  const now = new Date().toISOString();
  const ticket: Ticket = {
    ...draft,
    ticketId: `MV-${randomUUID().slice(0, 8).toUpperCase()}`,
    sessionId,
    confirmationStatus: "confirmed",
    ticketStatus: "pending",
    createdAt: now,
    updatedAt: now,
    idempotencyKey: key,
  };
  const tickets = await readAll();
  await writeFile(dataFile, JSON.stringify([...tickets, ticket], null, 2), "utf8");
  idempotency.set(key, ticket);
  return ticket;
}

export async function updateTicket(ticketId: string, ticketStatus: Ticket["ticketStatus"]) {
  const tickets = await readAll();
  const ticket = tickets.find((item) => item.ticketId === ticketId);
  if (!ticket) return null;
  ticket.ticketStatus = ticketStatus;
  ticket.updatedAt = new Date().toISOString();
  await writeFile(dataFile, JSON.stringify(tickets, null, 2), "utf8");
  return ticket;
}
