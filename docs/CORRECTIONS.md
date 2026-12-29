# Corrections

When something is wrong:

1. Add the finding to the piece's record in `content/productions/productions.json` under `corrections`, with the date, claim ID and time in the film.
2. Do not share it further. Remove it from any planned posts.
3. Keep the old record. Never edit history.
4. Fix the claim, recompute it and run `npm run gate`.
5. Add a version, set `state` to `Corrected`, and add an entry to `content/corrections/log.json`:

```json
{ "date": "2027-02-01", "id": "NF-0001", "note": "What was wrong, what it is now, and why." }
```

6. A named person approves the release.

If it cannot be repaired, set `withdrawn` to `true`, set `state` to `Withdrawn` and explain why in `corrections`. The page stays up with the reason, and the piece leaves lists and feeds.

The research desk checks cited DOIs for corrections and retractions every Wednesday, and links and datasets every day. It reports. It does not change published work.
