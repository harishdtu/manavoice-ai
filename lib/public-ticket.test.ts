import { describe, expect, it } from "vitest";
import { completeDraftFixture } from "./test-fixtures";
import { publicTicket } from "./public-ticket";
import type { Ticket } from "./store";

const privateTicket: Ticket = {
  ...completeDraftFixture(),
  ticketId: "MV-A0B1C2D3",
  problemDescription: "I am Example at 42 Example Road. My fan is humming. Call 0000000000",
  preferredVisitWindow: "Tomorrow morning, contact example@example.org",
  additionalDetails: "Private transcript",
  sessionId: "private-session",
  idempotencyKey: "private-key",
  ticketStatus: "accepted",
  confirmationStatus: "confirmed",
  createdAt: "private",
  updatedAt: "private",
};

describe("public dashboard", () => {
  it("returns only safe fields and never echoes free-form text", () => {
    expect(publicTicket(privateTicket)).toEqual({
      ticketId: "MV-A0B1C2D3", serviceCategory: "electrical", urgency: "routine",
      problemDescription: "Fan making noise", preferredVisitWindow: "Arranged privately", ticketStatus: "accepted",
    });
  });

  it("uses a generic summary for unknown issues and hides malformed IDs", () => {
    const result = publicTicket({ ...privateTicket, ticketId: "private", problemDescription: "example@example.org" });
    expect(result.problemDescription).toBe("Repair requested");
    expect(result.ticketId).toBe("Unavailable");
  });

  it.each(["Today at 12:30 PM", "Monday at 14:30", "Tomorrow morning"])("shows the scheduled visit %s", preferredVisitWindow => {
    const result = publicTicket({ ...privateTicket, preferredVisitWindow });
    expect(result.preferredVisitWindow.toLowerCase()).toBe(preferredVisitWindow.toLowerCase());
  });
});
