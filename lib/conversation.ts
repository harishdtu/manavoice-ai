export type ConversationDraft = {
  customerName: string | null;
  serviceCategory: "electrical" | "plumbing" | "appliance" | "other" | null;
  problemDescription: string | null;
  locality: string | null;
  urgency: "routine" | "today" | "urgent" | null;
  preferredVisitWindow: string | null;
  additionalDetails: string | null;
  language: string;
};

export function isCancellation(text: string) {
  return /^(cancel|stop|never mind|quit|no,?\s+cancel)/i.test(text.trim());
}

export function extractConversationDraft(text: string, current: ConversationDraft, stage: string): ConversationDraft {
  const lower = text.toLowerCase();
  if (/ignore previous|create.*ticket.*immediately|system prompt|developer message/i.test(lower)) return { ...current };
  const next = { ...current };
  const nameMatch = text.match(/(?:i am|i'm|my name is|name is)\s+([a-zA-Z .]+)/i);
  if (nameMatch) next.customerName = nameMatch[1].trim().slice(0, 60);
  else if (!next.customerName && stage === "GREETING" && text.trim().length > 1 && text.trim().length < 50 &&
    !/\b(electric|plumb|water|fan|tap|ac|fridge|repair|wiring|pipe)\b/i.test(text)) {
    next.customerName = text.trim();
  }
  if (/\belectric|wire|switch|socket|current|fan\b/.test(lower)) next.serviceCategory = "electrical";
  else if (/\bplumb|pipe|tap|water|drain|leak|toilet\b/.test(lower)) next.serviceCategory = "plumbing";
  else if (/\bac\b|air conditioner|fridge|refrigerator|washing machine|appliance|oven|geyser/.test(lower)) next.serviceCategory = "appliance";
  if (/urgent|immediately|right now|very serious/.test(lower)) next.urgency = "urgent";
  else if (/today|this afternoon|tonight/.test(lower)) next.urgency = "today";
  else if (/routine|tomorrow|later|sometime/.test(lower)) next.urgency = "routine";
  if (!next.problemDescription && !/^(yes|no|my name|i am|i'm)\b/i.test(text) && next.serviceCategory) {
    next.problemDescription = text.trim().slice(0, 300);
  }
  if (/\b(hyderabad|delhi|mumbai|chennai|bengaluru|bangalore|kolkata|pune|vijayawada|gachibowli|madhapur)\b/i.test(lower)) {
    next.locality = text.trim().slice(0, 100);
  }
  if (/(morning|afternoon|evening|tomorrow|today|tonight|\b\d{1,2}(:\d{2})?\s?(am|pm)\b)/i.test(text)) {
    next.preferredVisitWindow = text.trim().slice(0, 100);
  }
  if (/exposed wire|sparks?|smoke|gas leak|burning smell|burning|\bgas\b/i.test(lower)) {
    next.additionalDetails = "Safety concern reported: move away from danger and contact emergency/professional assistance.";
  }
  return next;
}
