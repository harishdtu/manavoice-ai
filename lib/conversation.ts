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

export type ExpectedField =
  | "customerName"
  | "serviceCategory"
  | "problemDescription"
  | "locality"
  | "urgency"
  | "preferredVisitWindow"
  | "review";

export type ConversationState = {
  draft: ConversationDraft;
  stage: "GREETING" | "DISCOVERY" | "REVIEW" | "TICKET_CREATED";
  expectedField: ExpectedField;
};

const categoryPatterns: Array<[ConversationDraft["serviceCategory"], RegExp]> = [
  ["electrical", /\b(?:electrical|electrician|ceiling fan|fan motor|fan|switch(?:es)?|light(?:s|ing)?|wiring|wires?|socket|outlet|circuit|power)\b/i],
  ["plumbing", /\b(?:plumb(?:er|ing)?|pipe|tap|faucet|water leak|leak|drain|toilet|sink)\b/i],
  ["appliance", /\b(?:appliance|air conditioner|\bac\b|fridge|refrigerator|washing machine|oven|geyser|microwave)\b/i],
];

const problemPattern = /\b(?:burning|exposed wires?|stopped working|not working|not (?:rotating|turning|switching on)|humming|buzzing|sparks?|smoke|leak(?:ing)?|broken|damaged|making (?:a )?(?:noise|sound)|doesn't work|won't (?:start|turn|switch))\b/i;
const urgencyPatterns: Array<[ConversationDraft["urgency"], RegExp]> = [
  ["urgent", /\b(?:(?<!not )urgent|immediately|right now|emergency)\b/i],
  ["today", /\b(?:today|as soon as possible)\b/i],
  ["routine", /\b(?:routine|later|sometime|not urgent|whenever convenient)\b/i],
];
const hours = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const minutes: Record<string, string> = { fifteen: "15", thirty: "30", forty: "40", "forty five": "45" };

function visitParts(input: string) {
  const text = input.trim().replace(/\s+/g, " ")
    .replace(/(?<=\d|\s)\s*([ap])\.?\s*m\b\.?/gi, (_, marker) => " " + marker.toUpperCase() + "M")
    .replace(/\s+/g, " ")
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?: (fifteen|thirty|forty five|forty))?/gi,
      (_, word, minute) => String(hours.indexOf(word.toLowerCase()) + 1) + (minute ? ":" + minutes[minute.toLowerCase()] : ""));
  const days = text.match(/\b(?:today|tomorrow|tonight|(?:next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:this|next)(?= (?:morning|afternoon|evening|night)))\b/gi) ?? [];
  const periods = text.match(/\b(?:morning|afternoon|evening|night|any ?time|noon|midnight)\b/gi) ?? [];
  const clocks = [...text.matchAll(/\b(\d+)(?::(\d+))?(?: (AM|PM))?\b/gi)]
    .filter(match => match[2] || match[3] || /^(?: (?:in the )?(?:morning|afternoon|evening|night))\b/i.test(text.slice(match.index! + match[0].length)));
  if (days.length > 1 || periods.length > 1 || clocks.length > 1) return null;
  const day = days[0] || "";
  const period = periods[0]?.toLowerCase() || "";
  const clock = clocks[0];
  if (!clock) {
    if (/\d\s*:|\bat \d+\b/i.test(text)) return null;
    return { day, time: period || (/^tonight$/i.test(day) ? "tonight" : "") };
  }

  const [, hour, minute, suffix] = clock;
  const marker = suffix || (period === "morning" ? "AM" : period ? "PM" : "");
  const h = Number(hour);
  if (hour.length > 2 || (minute && (minute.length !== 2 || Number(minute) > 59)) ||
      (marker ? h < 1 || h > 12 : h > 23 || (h >= 1 && h <= 12 && !hour.startsWith("0"))) ||
      (suffix && period && (period === "morning") !== (suffix === "AM"))) return null;
  return { day, time: (marker ? String(h) : hour) + (minute ? ":" + minute : "") + (marker ? " " + marker : "") };
}

function visitWindow(raw: string, previous: string | null, awaiting: boolean) {
  const parts = visitParts(raw);
  if (!parts || (!parts.day && !parts.time)) return null;
  if (!awaiting && !parts.time && /^today$/i.test(parts.day)) return null;
  const prior = previous ? visitParts(previous) : null;
  const day = parts.day || prior?.day;
  const time = parts.time || prior?.time;
  if (!day || !time) return day || time || null;
  if (time === "tonight") return day;
  if (/\d/.test(time)) return day[0].toUpperCase() + day.slice(1) + " at " + time;
  return day + " " + time;
}
const indianStatePattern = /\b(?:andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|punjab|rajasthan|sikkim|tamil nadu|telangana|tripura|uttar pradesh|uttarakhand|west bengal)\s*$/i;

export function emptyConversationDraft(language = "en-IN"): ConversationDraft {
  return {
    customerName: null,
    serviceCategory: null,
    problemDescription: null,
    locality: null,
    urgency: null,
    preferredVisitWindow: null,
    additionalDetails: null,
    language,
  };
}

export function nextExpectedField(draft: ConversationDraft): ExpectedField {
  if (!draft.customerName?.trim()) return "customerName";
  if (!draft.serviceCategory) return "serviceCategory";
  if ((draft.problemDescription?.trim().length ?? 0) < 3) return "problemDescription";
  if ((draft.locality?.trim().length ?? 0) < 2) return "locality";
  if (!draft.urgency) return "urgency";
  const visit = visitParts(draft.preferredVisitWindow || "");
  if (!visit?.day || !visit.time) return "preferredVisitWindow";
  return "review";
}

export function createConversationState(draft = emptyConversationDraft()): ConversationState {
  const expectedField = nextExpectedField(draft);
  return {
    draft,
    expectedField,
    stage: expectedField === "review" ? "REVIEW" : "GREETING",
  };
}

export function isCancellation(text: string) {
  return /^(cancel|stop|never mind|quit|no,?\s+cancel)\b/i.test(text.trim());
}

export function createFinalResultGate() {
  let handled = false;
  return {
    accept(isFinal: boolean) {
      if (!isFinal || handled) return false;
      handled = true;
      return true;
    },
  };
}

function categoryFrom(text: string): ConversationDraft["serviceCategory"] {
  for (const [category, pattern] of categoryPatterns) {
    if (pattern.test(text)) return category;
  }
  if (/^(?:other|something else)$/i.test(text.trim())) return "other";
  return null;
}

export function isConfirmation(text: string) {
  return /^(?:yes|confirm|create(?: the ticket)?|okay|ok|correct|go ahead)(?:,? please)?[.!]?$/i.test(text.trim());
}

function explicitCorrection(text: string, field: ExpectedField) {
  const lower = text.toLowerCase();
  const explicit = /\b(?:actually|correction|i meant|change|update|instead)\b/.test(lower);
  if (!explicit) return false;
  if (field === "serviceCategory") return /\b(?:category|type of repair|repair type|electrical|plumbing|appliance)\b/.test(lower);
  if (field === "locality") return /\b(?:area|locality|location|live|stay|in|at)\b/.test(lower);
  if (field === "customerName") return /\b(?:name|call me)\b/.test(lower);
  if (field === "urgency") return /\b(?:urgency|urgent|today|routine)\b/.test(lower);
  if (field === "preferredVisitWindow") return /\b(?:visit|time|morning|afternoon|evening|tomorrow)\b/.test(lower);
  return false;
}

function appendUnique(existing: string | null, addition: string) {
  const clean = addition.trim().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
  if (!clean) return existing;
  if (!existing) return clean;
  const key = clean.toLowerCase();
  if (existing.toLowerCase().includes(key)) return existing;
  return `${existing.replace(/[.!?]+$/, "")}; ${clean}`;
}

function serviceDescription(text: string) {
  const clean = text.trim().replace(/^(?:hey|hi|hello)[, ]*/i, "");
  return clean.length >= 4 ? clean : "";
}

function fillFromText(text: string, state: ConversationState): ConversationDraft {
  const raw = text.trim();
  const lower = raw.toLowerCase();
  const draft = { ...state.draft };
  if (!raw || /ignore previous|create.*ticket.*immediately|system prompt|developer message/i.test(lower)) return draft;

  if (/^(?:um+|uh+|hmm+|mm+|i don't know|not sure|yes|no|okay|ok|correct|hi|hello|hey|sorry|repeat)[.!?]*$/i.test(raw) || (!/\p{L}/u.test(raw) && !/\d:\d/.test(raw))) return draft;

  const expected = state.expectedField;
  const place = raw.match(/\b(?:(?:area|locality|location)\s+(?:is|to)|i live in|i stay in|in(?!\s+(?:the\s+)?(?:morning|afternoon|evening|night)\b))\s+(.+?)(?=[,;]|\s+(?:urgent|today|tomorrow|routine|next|this)\b|$)/i);
  const content = place ? raw.slice(0, place.index) : raw;
  const name = content.match(/\b(?:name is|name to|i am|i'm|call me)\s+([a-zA-Z][a-zA-Z .'-]{0,58}?)(?=\s+(?:and|but|in|from|my|the)\b|[,;.]|$)/i);
  if (name && (!draft.customerName || explicitCorrection(content, "customerName"))) {
    draft.customerName = name[1].trim();
  }

  const category = categoryFrom(content);
  const urgency = urgencyPatterns.find(([, pattern]) => pattern.test(raw))?.[0];
  const visit = visitWindow(raw, draft.preferredVisitWindow, expected === "preferredVisitWindow");
  const hasProblem = problemPattern.test(content);
  const categoryCorrection = explicitCorrection(content, "serviceCategory");
  const clean = raw.replace(/[.!?,]+$/, "").trim();
  const barePlace = !name && !hasProblem && !urgency && !visit && !categoryCorrection &&
    !/^(?:electrical|plumbing|appliance|other|something else|electrician|plumber)$/i.test(clean);
  const locality = place?.[1].replace(/[.!?,]+$/, "").trim() ||
    (barePlace && (expected === "locality" || indianStatePattern.test(clean)) ? clean : "");
  if (locality.length >= 2 && (!draft.locality || explicitCorrection(raw, "locality") ||
      (barePlace && indianStatePattern.test(clean) && expected === "urgency"))) {
    draft.locality = locality;
  }
  if (locality && !place) return draft;
  if (category && (!draft.serviceCategory || categoryCorrection)) draft.serviceCategory = category;
  if (urgency && (!draft.urgency || explicitCorrection(content, "urgency"))) draft.urgency = urgency;
  if (visit && (expected === "preferredVisitWindow" || !draft.preferredVisitWindow || explicitCorrection(content, "preferredVisitWindow"))) {
    draft.preferredVisitWindow = visit;
  }

  if (hasProblem || (expected === "problemDescription" && !name && !urgency && !visit && !place && !categoryCorrection && !category)) {
    const description = serviceDescription(raw);
    const previous = draft.problemDescription;
    draft.problemDescription = appendUnique(previous, description);
    if (previous && draft.problemDescription !== previous) {
      draft.additionalDetails = appendUnique(draft.additionalDetails, description);
    }
  } else if (!draft.customerName && expected === "customerName" && !category && !urgency && !visit &&
      !place && /^[\p{L}\p{M} .'-]{1,60}$/u.test(clean)) {
    draft.customerName = clean;
  }
  if (/exposed wire|sparks?|smoke|gas leak|burning|\bgas\b/i.test(lower)) {
    draft.additionalDetails = appendUnique(
      draft.additionalDetails,
      "Safety concern reported: move away from danger and contact emergency/professional assistance",
    );
  }


  return draft;
}

function questionFor(field: ExpectedField) {
  switch (field) {
    case "customerName": return "What name should I use for the service request?";
    case "serviceCategory": return "What needs repair: electrical, plumbing, appliance, or something else?";
    case "problemDescription": return "Please describe what is happening with the repair.";
    case "locality": return "Which area, town, or village should the technician visit?";
    case "urgency": return "How urgent is this: routine, today, or urgent?";
    case "preferredVisitWindow": return "What day and time work well for a visit?";
    case "review": return "I have the details. Please review the request and say confirm when it is correct.";
  }
}

export function processCurrentTurn(source: { current: ConversationState }, text: string) {
  return processConversationTurn(source.current, text);
}

export function processConversationTurn(state: ConversationState, text: string) {
  const draft = fillFromText(text, state);
  const expectedField = nextExpectedField(draft);
  const changed = Object.keys(draft).some(
    (key) => draft[key as keyof ConversationDraft] !== state.draft[key as keyof ConversationDraft],
  );
  const nextState: ConversationState = {
    draft,
    expectedField,
    stage: expectedField === "review" ? "REVIEW" : "DISCOVERY",
  };
  const safetyGuidance = /exposed wire|sparks?|smoke|gas leak|burning|\bgas\b/i.test(text)
    ? "Move away from the danger. Do not touch damaged wiring or switches. Contact qualified emergency or professional assistance."
    : null;
  let question = questionFor(expectedField);
  if (expectedField === "preferredVisitWindow") {
    const partial = visitParts(draft.preferredVisitWindow || "");
    if (partial?.time) question = "Which day works for " + partial.time + "?";
    else if (partial?.day) question = "What time works on " + partial.day + "?";
    else if (!changed) question = "Please give a day and a valid time, including AM or PM or using a 24-hour clock.";
  }
  const response = changed
    ? `Thanks, I’ve noted that. ${question}`
    : `I didn’t catch that detail. ${question}`;
  return { state: nextState, response, changed, safetyGuidance };
}

export function extractConversationDraft(
  text: string,
  current: ConversationDraft,
  stage: string,
  expectedField = nextExpectedField(current),
): ConversationDraft {
  return fillFromText(text, {
    draft: current,
    stage: stage === "GREETING" || stage === "REVIEW" || stage === "TICKET_CREATED" ? stage : "DISCOVERY",
    expectedField,
  });
}
