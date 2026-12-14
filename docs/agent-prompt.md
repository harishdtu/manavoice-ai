# Agent Configuration

The primary implementation uses bounded deterministic extraction rather than a remote LLM.

One question at a time:
- Name
- Repair category
- Problem
- Locality
- Urgency
- Preferred visit window
- Review and explicit confirmation

Never invent missing fields. Cancellation creates no ticket. Prompt-like or unrelated text does not bypass confirmation or validation.
