import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "crypto";
import { Pool } from "pg";
import { createTicket, listTickets, updateTicket } from "./store";
import { completeDraftFixture } from "./test-fixtures";
import { GET } from "../app/api/public-tickets/route";

const sessionId = `store-test-${randomUUID()}`;
const keys = ["create", "duplicate", "status"].map((key) => `${sessionId}-${key}`);
let cleanupPool: Pool;

describe.skipIf(!process.env.DATABASE_URL)("Neon ticket persistence", () => {
  beforeAll(() => {
    cleanupPool = new Pool({ connectionString: process.env.DATABASE_URL });
  });

  afterAll(async () => {
    if (cleanupPool) {
      await cleanupPool.query("DELETE FROM manavoice_tickets WHERE session_id = $1", [sessionId]).catch(() => undefined);
      await cleanupPool.end();
    }
  });

  it("creates and retrieves a persisted ticket", async () => {
    const ticket = await createTicket(completeDraftFixture(), sessionId, keys[0]);
    expect(ticket.ticketId).toMatch(/^MV-/);
    expect((await listTickets()).some((item) => item.ticketId === ticket.ticketId)).toBe(true);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const { tickets } = await response.json();
    expect(tickets.find((row: { ticketId: string }) => row.ticketId === ticket.ticketId)).toEqual({
      ticketId: ticket.ticketId, serviceCategory: "electrical", urgency: "routine",
      problemDescription: "Fan repair requested", preferredVisitWindow: "tomorrow morning", ticketStatus: "pending",
    });
  });

  it("prevents duplicate submissions using the database unique key", async () => {
    const first = await createTicket(completeDraftFixture(), sessionId, keys[1]);
    const second = await createTicket(completeDraftFixture(), sessionId, keys[1]);
    expect(second.ticketId).toBe(first.ticketId);
  });

  it("updates ticket status in the database", async () => {
    const ticket = await createTicket(completeDraftFixture(), sessionId, keys[2]);
    const updated = await updateTicket(ticket.ticketId, "accepted");
    expect(updated?.ticketStatus).toBe("accepted");
  });
});
