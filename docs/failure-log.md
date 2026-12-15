# Failure Log

## Actual failures and fixes

- TypeScript initially rejected a malformed `toUpper` call; it was corrected to `toUpperCase()`.
- React lint initially rejected an effect that set state synchronously; session creation was moved to a deferred timer.
- A persistence patch temporarily left malformed TypeScript braces; the store was repaired and rebuilt.
- The first store test could not import the `server-only` marker under Vitest; the marker was removed because server API boundaries keep persistence server-side.
- Prompt-injection text was initially interpreted as urgency; extraction now rejects prompt-injection instructions before field parsing.
- Gas smell was not initially covered by the safety-detail regex; it was added.

## Conversation regression

The reported ceiling-fan conversation looped between category and locality. Replaying all seven turns against eae8cb2 preserved electrical but missed the short name, extra symptom and unfamiliar town. The extractor accepted short names only during greeting, kept only the first description and used a city list (lib/conversation.ts lines 22, 32 and 35). Automatic listening also reused callbacks holding older drafts (app/page.tsx lines 78, 166 and 227–234). The extractor replay alone did not reproduce the alternating prompts.

Speech and preview edits now share current state. The next missing field guides extraction, symptoms accumulate, and only one final result per listening session is accepted. Edits invalidate the current review. The replay now asks for urgency, then visit time before confirmation.

At e2228cf, all 32 automated tests passed, including three live Neon checks. ESLint and the production build passed. Post-fix microphone testing and other-person testing remain PENDING.

## Preferred visit time

In a reported microphone test, both “12:30 p.m.” and “12:30 p.m. today” triggered a repeat question. The e2228cf regression replay confirmed that the matcher required unpunctuated AM/PM and missed the trailing day. A separate letter check rejected numeric times like 14:30.

The conversation now normalizes the clock, combines the day and time in either order or across turns, and requests clarification for ambiguous times. A local headless Chrome text replay showed 12:30 PM in the visible preview during discovery and Today at 12:30 PM at review. Saving still requires explicit confirmation.

All 51 tests passed, including three live Neon tests. Lint and the production build passed. Post-fix microphone and other-person validation remain PENDING.
