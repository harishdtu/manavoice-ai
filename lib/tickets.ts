import { z } from "zod";

export const serviceCategories = ["electrical", "plumbing", "appliance", "other"] as const;
export const urgencies = ["routine", "today", "urgent"] as const;

export const ticketDraftSchema = z.object({
  customerName: z.string().trim().min(1).nullable(),
  serviceCategory: z.enum(serviceCategories).nullable(),
  problemDescription: z.string().trim().min(3).nullable(),
  locality: z.string().trim().min(2).nullable(),
  urgency: z.enum(urgencies).nullable(),
  preferredVisitWindow: z.string().trim().min(2).nullable(),
  additionalDetails: z.string().trim().nullable(),
  language: z.string().trim().min(2).max(20),
});

export type TicketDraft = z.infer<typeof ticketDraftSchema>;

export function missingRequired(draft: TicketDraft) {
  const missing: string[] = [];
  if (!draft.customerName) missing.push("your name");
  if (!draft.serviceCategory) missing.push("the repair category");
  if (!draft.problemDescription) missing.push("the repair problem");
  if (!draft.locality) missing.push("your area or locality");
  if (!draft.urgency) missing.push("how urgent it is");
  if (!draft.preferredVisitWindow) missing.push("a preferred visit time");
  return missing;
}
