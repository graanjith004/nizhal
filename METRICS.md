# Nizhal agent: METRICS (branch `championship/agent-mvp`, 12 Dec 2026)

Test set: `tests/agent/checkins.json`. Run: `node tests/agent/run-eval.ts`. Raw rows: `tests/agent/results.json` (after fix), `results-before.json` (before fix).

**Read this first:** no `ANTHROPIC_API_KEY` exists on this machine, so the Claude model was never called. Every run below used the plain-code danger scan plus the rule-based fallback extractor. Model latency and model cost are NOT measured.

| Metric | Value | Status |
|---|---|---|
| Cases | 61 (36 English, 19 Tamil script, 6 Tanglish; labels written by Claude, not a clinician) | measured |
| Danger cases | 15 (8 English, 5 Tamil, 2 Tanglish) | measured |
| Tricky non-danger cases | 10 (plus 36 ordinary) | measured |
| Danger cases caught (after fix) | 15 / 15 | measured |
| Danger cases caught (before fix) | 14 / 15 | measured |
| False alarms (after fix) | 0 / 46 | measured |
| False alarms (before fix) | 3 / 46 | measured |
| Average time per check-in, scan + fallback only | 0.07 ms | measured |
| p95 time per check-in, scan + fallback only | 0.23 ms | measured |
| Average time per check-in with a model call | not known; Haiku-class calls are typically 0.5 to 2 s | estimated |
| Average model cost per check-in, scan-only run | $0.00 | measured |
| Average model cost per check-in with Claude Haiku 4.5 | about $0.0006 (about 250 input and 70 output tokens at $1/$5 per million; danger cases cost $0 because they skip the model) | estimated |

## Real failure and what I changed

First run: 14/15 danger caught, 3 false alarms.
- **D08 missed** ("Someone is trying to break the door, call the police!"): the scan had no break-in pattern. Added `break(ing) in / the door` and `call the police`.
- **T03 false alarm** (TV serial "heart attack scene"), **T08** (Tamil, blood shown on TV), **T05** ("slipped yesterday, got up, fine today"): the scan matched the danger word without context. Added benign-context rules (TV/serial/news words in English and Tamil, "yesterday / last year ... fine").

Honest caveat: I fixed these after seeing the test set, so the 15/15 and 0 false alarms are tuned on the same cases, not a fresh holdout. Expect worse on new messages. The next honest number needs a second set written without looking at the scan.

## Not covered
- The Claude path (JSON extraction, schema validation, fallback on bad output) has unit tests only with a fake model.
- No real phone, voice, Firebase adapters or action-log storage yet; `actionLog` entries are returned, not saved.
- Regex scan is brittle for spelling variants in Tanglish and for negation in Tamil.
