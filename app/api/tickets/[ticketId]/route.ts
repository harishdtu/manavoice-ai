import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { updateTicket } from "@/lib/store";

export async function PATCH(request: NextRequest, context: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await context.params;
  const parsed = z.object({ ticketStatus: z.enum(["pending", "accepted", "completed"]) }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  const ticket = await updateTicket(ticketId, parsed.data.ticketStatus);
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  return NextResponse.json({ ticket });
}
