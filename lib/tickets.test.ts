import { describe, expect, it } from "vitest";
import { missingRequired, ticketDraftSchema } from "./tickets";

describe("ticket validation", () => {
  it("accepts a complete request", () => {
    const draft = ticketDraftSchema.parse({
      customerName: "Harish", serviceCategory: "electrical",
      problemDescription: "Fan is not switching on", locality: "Madhapur",
      urgency: "today", preferredVisitWindow: "Today at 5 PM",
      additionalDetails: null, language: "en-IN",
    });
    expect(missingRequired(draft)).toEqual([]);
  });

  it("reports missing required fields", () => {
    expect(missingRequired({
      customerName: null, serviceCategory: null, problemDescription: null,
      locality: null, urgency: null, preferredVisitWindow: null,
      additionalDetails: null, language: "en-IN",
    })).toEqual(["your name", "the repair category", "the repair problem", "your area or locality", "how urgent it is", "a preferred visit time"]);
  });

  it("rejects invalid categories and urgency", () => {
    expect(ticketDraftSchema.safeParse({
      customerName: "A", serviceCategory: "roofing", problemDescription: "Leak",
      locality: "Area", urgency: "whenever", preferredVisitWindow: "Tomorrow",
      additionalDetails: null, language: "en-IN",
    }).success).toBe(false);
  });
});
