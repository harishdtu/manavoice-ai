import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ticketDraftSchema, ticketFingerprint, missingRequired } from "@/lib/tickets";
import { createConfirmation } from "@/lib/confirmations";

export async function POST(request: NextRequest) {
  const parsed = z.object({
    draft: ticketDraftSchema,
    sessionId: z.string().min(6),
  }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid confirmation request" }, { status: 400 });
  const missing = missingRequired(parsed.data.draft);
  if (missing.length) return NextResponse.json({ error: "Missing required information", missing }, { status: 400 });
  const fingerprint = ticketFingerprint(parsed.data.draft);
  const nonce = createConfirmation(parsed.data.sessionId, fingerprint);
  return NextResponse.json({ nonce, fingerprint });
}
