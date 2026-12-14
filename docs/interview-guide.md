# Interview Guide

- Voice input uses browser Web Speech; spoken output uses browser SpeechSynthesis.
- The primary implementation does not call an external LLM. Deterministic extraction keeps behavior inspectable.
- Stages are GREETING, DISCOVERY, CLARIFICATION, REVIEW, CONFIRMATION, and TICKET_CREATED.
- The create API requires `confirmed: true` and independently validates required fields.
- Idempotency uses `sessionId-confirmed`.
- Zod rejects invalid categories, urgency values, and malformed requests.
- Local JSON persistence is not suitable for serverless production.
- No raw audio is retained.
- Telugu and Hindi support is not claimed verified.

Live exercises:
1. Add category: update `lib/tickets.ts`, extraction, and dashboard copy.
2. Change question: edit `nextQuestion` in `app/page.tsx`.
3. Make a field mandatory: update `missingRequired` and `nextQuestion`.
4. Simulate database failure: add a write failure branch in `lib/store.ts`.
5. Debug invalid response: inspect Zod issues in `app/api/tickets/route.ts`.
