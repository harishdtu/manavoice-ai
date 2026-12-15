import { listTickets } from "../../../lib/store";
import { publicTicket } from "../../../lib/public-ticket";

export async function GET() {
  try {
    const tickets = (await listTickets()).map(publicTicket);
    return Response.json({ tickets }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Requests unavailable" }, { status: 503 });
  }
}
