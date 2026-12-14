import { afterAll, describe, expect, it } from "vitest";
import { rm } from "fs/promises";
import path from "path";
import { createTicket, listTickets, updateTicket } from "./store";
import { completeDraftFixture } from "./test-fixtures";

const dataFile = path.join(process.cwd(), ".data");

afterAll(async () => {
  await rm(dataFile, { recursive: true, force: true });
});

describe("ticket persistence", () => {
  it("creates and retrieves a ticket", async () => {
    const ticket = await createTicket(completeDraftFixture(), "session-store-test", "store-test-unique");
    expect(ticket.ticketId).toMatch(/^MV-/);
    expect((await listTickets()).some((item) => item.ticketId === ticket.ticketId)).toBe(true);
  });

  it("prevents duplicate persisted submissions", async () => {
    const first = await createTicket(completeDraftFixture(), "session-store-test", "store-test-duplicate");
    const second = await createTicket(completeDraftFixture(), "session-store-test", "store-test-duplicate");
    expect(second.ticketId).toBe(first.ticketId);
  });

  it("updates an existing ticket status", async () => {
    const ticket = await createTicket(completeDraftFixture(), "session-store-test", "store-test-status");
    const updated = await updateTicket(ticket.ticketId, "accepted");
    expect(updated?.ticketStatus).toBe("accepted");
  });
});
