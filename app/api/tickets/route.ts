import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ticketDraftSchema, missingRequired } from "@/lib/tickets";
import { createTicket, listTickets } from "@/lib/store";

export async function GET() {
  return NextResponse.json({ tickets: await listTickets() });
}

const createSchema = z.object({
  draft: ticketDraftSchema,
  sessionId: z.string().min(6),
  idempotencyKey: z.string().min(6),
  confirmed: z.literal(true),
});

export async function POST(request: NextRequest) {
  try {
    const body = createSchema.parse(await request.json());
    const missing = missingRequired(body.draft);
    if (missing.length) {
      return NextResponse.json({ error: "Missing required information", missing }, { status: 400 });
    }
    const ticket = await createTicket(body.draft, body.sessionId, body.idempotencyKey);
    return NextResponse.json({ ticket });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid ticket request", issues: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Ticket could not be persisted" }, { status: 500 });
  }
}
