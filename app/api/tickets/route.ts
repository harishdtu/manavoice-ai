import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ticketDraftSchema, missingRequired, ticketFingerprint } from "@/lib/tickets";
import { createTicket, listTickets } from "@/lib/store";
import { verifyConfirmation } from "@/lib/confirmations";
import { dashboardAccessError } from "@/lib/dashboard-auth";

export async function GET(request: NextRequest) {
  const accessError = dashboardAccessError(request);
  if (accessError) return accessError;
  try {
    return NextResponse.json({ tickets: await listTickets() });
  } catch {
    return NextResponse.json({ error: "Tickets could not be retrieved" }, { status: 500 });
  }
}

const createSchema = z.object({
  draft: ticketDraftSchema,
  sessionId: z.string().min(6),
  idempotencyKey: z.string().min(6),
  confirmation: z.object({ nonce: z.string().uuid(), fingerprint: z.string().length(64) }),
});

export async function POST(request: NextRequest) {
  try {
    const body = createSchema.parse(await request.json());
    const missing = missingRequired(body.draft);
    if (missing.length) {
      return NextResponse.json({ error: "Missing required information", missing }, { status: 400 });
    }
    const fingerprint = ticketFingerprint(body.draft);
    if (body.confirmation.fingerprint !== fingerprint || !verifyConfirmation(body.confirmation.nonce, body.sessionId, fingerprint)) {
      return NextResponse.json({ error: "The request details changed or have not been confirmed" }, { status: 409 });
    }
    const ticket = await createTicket(body.draft, body.sessionId, body.idempotencyKey);
    return NextResponse.json({ ticket: { ticketId: ticket.ticketId } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid ticket request", issues: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Ticket could not be persisted" }, { status: 500 });
  }
}
