import { randomUUID } from "crypto";
import { Pool } from "pg";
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

type TicketRow = Omit<Ticket, "createdAt" | "updatedAt"> & {
  createdAt: Date | string;
  updatedAt: Date | string;
};

declare global {
  var manaVoicePool: Pool | undefined;
  var manaVoiceSchemaReady: Promise<void> | undefined;
}

function getPool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  globalThis.manaVoicePool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  return globalThis.manaVoicePool;
}

async function ensureSchema() {
  if (!globalThis.manaVoiceSchemaReady) {
    globalThis.manaVoiceSchemaReady = getPool().query(`
      CREATE TABLE IF NOT EXISTS manavoice_tickets (
        ticket_id text PRIMARY KEY,
        session_id text NOT NULL,
        customer_name text,
        service_category text,
        problem_description text,
        locality text,
        urgency text,
        preferred_visit_window text,
        additional_details text,
        language text NOT NULL,
        confirmation_status text NOT NULL,
        ticket_status text NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        idempotency_key text NOT NULL,
        UNIQUE (session_id, idempotency_key)
      )
    `).then(() => undefined).catch((error: unknown) => {
      globalThis.manaVoiceSchemaReady = undefined;
      throw error;
    });
  }
  await globalThis.manaVoiceSchemaReady;
}

function mapRow(row: TicketRow): Ticket {
  return {
    ...row,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

const columns = `ticket_id AS "ticketId", session_id AS "sessionId",
 customer_name AS "customerName", service_category AS "serviceCategory",
 problem_description AS "problemDescription", locality, urgency,
 preferred_visit_window AS "preferredVisitWindow", additional_details AS "additionalDetails",
 language, confirmation_status AS "confirmationStatus", ticket_status AS "ticketStatus",
 created_at AS "createdAt", updated_at AS "updatedAt", idempotency_key AS "idempotencyKey"`;

export async function listTickets() {
  await ensureSchema();
  const result = await getPool().query<TicketRow>(
    `SELECT ${columns} FROM manavoice_tickets ORDER BY created_at DESC`,
  );
  return result.rows.map(mapRow);
}

export async function createTicket(draft: TicketDraft, sessionId: string, key: string) {
  await ensureSchema();
  const now = new Date();
  const ticketId = `MV-${randomUUID().slice(0, 8).toUpperCase()}`;
  const result = await getPool().query<TicketRow>(
    `INSERT INTO manavoice_tickets (
      ticket_id, session_id, customer_name, service_category, problem_description,
      locality, urgency, preferred_visit_window, additional_details, language,
      confirmation_status, ticket_status, created_at, updated_at, idempotency_key
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'confirmed','pending',$11,$11,$12)
    ON CONFLICT (session_id, idempotency_key) DO NOTHING
    RETURNING ${columns}`,
    [
      ticketId, sessionId, draft.customerName, draft.serviceCategory,
      draft.problemDescription, draft.locality, draft.urgency,
      draft.preferredVisitWindow, draft.additionalDetails, draft.language, now, key,
    ],
  );
  if (result.rows[0]) return mapRow(result.rows[0]);
  const duplicate = await getPool().query<TicketRow>(
    `SELECT ${columns} FROM manavoice_tickets WHERE session_id = $1 AND idempotency_key = $2`,
    [sessionId, key],
  );
  if (!duplicate.rows[0]) throw new Error("Idempotency conflict without an existing ticket");
  return mapRow(duplicate.rows[0]);
}

export async function getTicket(ticketId: string) {
  await ensureSchema();
  const result = await getPool().query<TicketRow>(
    `SELECT ${columns} FROM manavoice_tickets WHERE ticket_id = $1`,
    [ticketId],
  );
  return result.rows[0] ? mapRow(result.rows[0]) : null;
}

export async function updateTicket(ticketId: string, ticketStatus: Ticket["ticketStatus"]) {
  await ensureSchema();
  const result = await getPool().query<TicketRow>(
    `UPDATE manavoice_tickets SET ticket_status = $2, updated_at = NOW()
     WHERE ticket_id = $1 RETURNING ${columns}`,
    [ticketId, ticketStatus],
  );
  return result.rows[0] ? mapRow(result.rows[0]) : null;
}
