# Scientific verification

Two checks, kept apart.

**A. Evidence.** The source exists, its identifier resolves, it has not been retracted, it says what we say, and we record how much of it we read.

**B. Computation and presentation.** Numbers are recomputed from the raw file by code that does not share a path with the display code. Units, denominators, periods, axes, captions and narration are checked against the claim.

Asking two AI systems, or one twice, is not independent verification and is not used.

## The ledger

`content/evidence/claims.json`. Each entry has an ID, the exact claim, source, place in the source, evidence, calculation name, expected values with tolerance, status, limits, time and method of review, and the reviewer's name or `null`. No entry has a human reviewer today.

## What stops a release

`npm run gate` fails on a missing, unknown or retracted source, a malformed DOI, a number that does not recompute, a spoken number no claim contains, an unverified or high-impact claim without a reviewer, missing or overlapping captions, missing or altered media, unclear rights, duplicate episodes, stale derived data, or a draft in the public folder. `tests/py/test_gates.py` breaks a good record in each of these ways and checks that it is stopped.

## What this cannot do

It cannot tell whether we asked the right question or missed an important study. Written evidence for text claims is compared with the source once, by hand, and the gate can only check that it is there.

## Known limits of the launch numbers

- Trend uncertainty for temperature uses ordinary least squares. It ignores year-to-year correlation, so true uncertainty is wider.
- The 100-study simulation gave 99 hits. The seed was fixed first and the result was kept.
- The 2025 emissions are early estimates.
