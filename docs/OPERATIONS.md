# Operations

| When | What |
|---|---|
| Monday | Open the Studio. Pick from the research queue. Plan the week |
| Wednesday | Read the retraction check in the Research desk run |
| Friday | Read the quality check |
| Sunday | Edit the Dispatch draft from `npm run dispatch` |
| Monthly | Approve or decline dependency updates. Back up `workspace/` |

**Back up `workspace/`.** It is not in Git. If the computer is lost, so are the drafts.

| Problem | Do this |
|---|---|
| A run or render was interrupted | `npm run recover` |
| The gate fails | Read the first line. It names the claim or file |
| A research source is down | Nothing. The last good copy is used and the job is tried again |
| Schedules stop | GitHub pauses them in public repositories after 60 days without activity. Open Actions and enable them |
| A correction is needed | See CORRECTIONS.md |

**Cost.** Nothing here bills. GitHub Actions minutes are free for public repositories on standard runners, Pages is free within its limits, and the voice model runs locally. If the repository is made private, Actions minutes become limited and Pages needs a paid plan.
