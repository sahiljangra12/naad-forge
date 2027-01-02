# Automation

| Workflow | Runs | Does |
|---|---|---|
| Test and publish | Each push to `main`, pull requests, by hand | Secrets, types, release gate, all tests in three browser engines, publish, then a check of the live site |
| Research desk | On the schedule below, by hand | Public research metadata. Writes to the `research-data` branch only |
| Weekly quality check | Friday 17:07, by hand | Dependency audit, live links and films, Lighthouse |

## Schedule, New York time

GitHub reads the `timezone` field, so runs follow daylight saving. Eleven jobs share five daily start times to save compute.

| Job | Due | Picked up by the run at |
|---|---|---|
| Discovery | Daily 05:30 | 05:33 |
| Duplicates | Daily 06:30 | 07:33 |
| Candidates; Monday planning | Daily 07:30; Monday 07:00 | 07:33 |
| Preparation check | Daily 08:30 | 10:03 |
| Validation; monthly review | Daily 10:00; the 1st at 09:00 | 10:03 |
| Corrections and retractions | Wednesday 12:00 | 12:03 |
| Links; technical checks; weekly report | Daily 18:00; Friday 17:00; Sunday 18:00 | 18:03 |

A ledger records when each job last succeeded, in UTC. If GitHub is late or skips a run, the next one picks the job up once. A failed job stays due.

## Rules

- Runs never write to `main`, so they cannot start a loop or publish anything.
- The `research-data` branch holds one commit that is replaced each time, so it does not grow.
- Script and storyboard drafts are not made in public runs, because this repository's logs and files are public. The "preparation" job only reports. Make drafts on your own computer.
- Films are never rendered on GitHub.

Run a job by hand: Actions, Research desk, Run workflow, and enter names such as `discover candidates`.
