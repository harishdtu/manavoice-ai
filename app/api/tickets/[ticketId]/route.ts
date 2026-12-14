import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { updateTicket } from "@/lib/store";
import { dashboardAccessError } from "@/lib/dashboard-auth";

export async function PATCH(request: NextRequest, context: { params: Promise<{ ticketId: string }> }) {
  const accessError = dashboardAccessError(request);
  if (accessError) return accessError;
  const { ticketId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const parsed = z.object({ ticketStatus: z.enum(["pending", "accepted", "completed"]) }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  try {
    const ticket = await updateTicket(ticketId, parsed.data.ticketStatus);
    if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    return NextResponse.json({ ticket });
  } catch {
    return NextResponse.json({ error: "Ticket status could not be updated" }, { status: 500 });
  }
}
