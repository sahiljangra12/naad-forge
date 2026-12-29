# Test report

29 December 2026.

| Suite | Result | Where |
|---|---|---|
| Release gate | 12 productions, 25 claims, 13 sources, no problems | Local, GitHub |
| Python: rules, connectors, schedule, exports, Studio | 74 passed | Local, GitHub |
| TypeScript: calculations, helpers | 11 passed | Local, GitHub |
| Browser and accessibility | 49 tests in Chromium, 48 each in Firefox and WebKit | GitHub |
| Live site | 92 checks: every page, film, caption file and outside link | GitHub, against the live address |
| Real playback | Play, seek, change quality, captions | Chrome, locally and on the live site |

Five outside links answered with a refusal to robots (Instagram, LinkedIn, three journals) and could not be confirmed by machine. The three DOIs were confirmed through Crossref.

## Negative tests

Missing, unknown and retracted sources, invalid DOIs, numbers that do not recompute, spoken numbers with no claim, missing and overlapping captions, missing and altered media, drafts in the public folder, duplicate episodes, unclear rights, stale data, skipped review states, approval by software, high-impact work without a reviewer, unavailable and rate-limited sources, bad imports, failed scheduled jobs, path escapes and cross-site requests to the Studio.

## Accessibility

No axe violations on 15 page types with all panels open, against WCAG 2.0, 2.1 and 2.2 A and AA plus best-practice rules. No sideways scrolling at 320, 375, 390, 430, 768, 1024, 1440 and 1920 pixels. Automated tools find only part of what can go wrong. No screen-reader user has tested the site.

## Lighthouse, live site

Median of three runs from a GitHub runner, default mobile throttling and a desktop profile.

| Page | Mobile performance | Desktop performance | Mobile LCP | Mobile CLS |
|---|---|---|---|---|
| Home | 100 | 100 | 0.92 s | 0 |
| Film | 100 | 100 | 1.81 s | 0 |
| Demonstration | 100 | 100 | 0.91 s | 0 |
| Data story | 100 | 100 | 0.91 s | 0.007 |
| Archive | 100 | 100 | 0.91 s | 0 |
| Research | 100 | 100 | 0.91 s | 0 |

Accessibility, best practices and SEO scored 100 on every page. The first live run gave the film page 96 with a shift of 0.122. It had two causes: the phone menu showed for an instant before it closed, and the player controls arrived late. Both were fixed, and the table shows the run after the fix.

Interaction delay (INP) needs real visitors and was not measured. Total blocking time was at most 8 ms.

## What the tests found

Safari's engine fetched part of a film before Play. Overlapping evidence marks. Overflow at 320 pixels. Two controls whose spoken names did not match their labels. Two spoken numbers with no claim behind them. A chart scale that did not match the data beside it. All were fixed before or just after release.
