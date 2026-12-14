import type { TicketDraft } from "./tickets";

export function completeDraftFixture(): TicketDraft {
  return {
    customerName: "Automated Test",
    serviceCategory: "electrical",
    problemDescription: "Test fan problem",
    locality: "Test Area",
    urgency: "routine",
    preferredVisitWindow: "Tomorrow morning",
    additionalDetails: null,
    language: "en-IN",
  };
}
