import type { Ticket } from "./store";
import { serviceCategories, urgencies } from "./tickets";

// Neither free-text field is safe to copy, even if other customer fields are omitted.
function problemSummary(text: string) {
  const equipment = [
    [/\bfan\b/i, "Fan"], [/\bswitch(?:es)?\b/i, "Switch"],
    [/\blights?\b/i, "Light"], [/\btap|faucet\b/i, "Tap"],
    [/\bpipes?\b/i, "Pipe"], [/\bdrain\b/i, "Drain"],
    [/\bfridge|refrigerator\b/i, "Refrigerator"], [/\bwashing machine\b/i, "Washing machine"],
    [/\bac\b|air conditioner/i, "Air conditioner"],
  ] as const;
  const item = equipment.find(([pattern]) => pattern.test(text))?.[1];
  if (/\bsparks?|burning|smoke\b/i.test(text)) return "Potential safety issue reported";
  if (/\bleak(?:ing)?\b/i.test(text)) return item ? item + " leak" : "Leak reported";
  if (/\bhumming|buzzing\b/i.test(text)) return (item || "Equipment") + " making noise";
  if (/\b(?:stopped working|not working|not rotating|broken)\b/i.test(text)) return (item || "Equipment") + " not working";
  return item ? item + " repair requested" : "Repair requested";
}

const visit = /^(?:tonight|(?:today|tomorrow|this|next|(?:next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)) (?:morning|afternoon|evening|night|anytime|noon|midnight|(?:at )?(?:(?:0?[1-9]|1[0-2])(?::[0-5]\d)? [ap]m|(?:[01]\d|2[0-3]):[0-5]\d)))$/i;

export function publicTicket(ticket: Ticket) {
  const window = ticket.preferredVisitWindow?.trim() || "";
  return {
    ticketId: /^MV-[A-F0-9]{8}$/.test(ticket.ticketId) ? ticket.ticketId : "Unavailable",
    serviceCategory: serviceCategories.find(value => value === ticket.serviceCategory) ?? "other",
    problemDescription: problemSummary(ticket.problemDescription || ""),
    urgency: urgencies.find(value => value === ticket.urgency) ?? "unspecified",
    preferredVisitWindow: visit.test(window) ? window.toLowerCase().replace(/\b[ap]m$/, m => m.toUpperCase()) : "Arranged privately",
    ticketStatus: ["pending", "accepted", "completed"].find(value => value === ticket.ticketStatus) ?? "unknown",
  };
}

export type PublicTicket = ReturnType<typeof publicTicket>;
