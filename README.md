# NaadForge

Scientific films, visual stories and interactive explainers, with the evidence behind every claim. A Sahil Lab Company.

**Live site:** https://sahillab.com/naad-forge/ (https://sahiljangra12.github.io/naad-forge/ redirects there)

While a film plays, the scrubber is a waveform of the narration. Each mark on it is a claim. Open one to see its source, the calculation, the limits and when it was last checked. The build stops if any published number cannot be recomputed from the raw data.

## Start

You need Node 22 or later and Python 3.12 or later.

```bash
npm ci
pip install -r requirements.txt
npm run dev            # the site, at http://localhost:4321/naad-forge/
npm run studio         # the private Studio, at http://127.0.0.1:4777/
```

## Commands

| Task | Command |
|---|---|
| Build the site, after the release checks | `npm run build` |
| Preview the build as visitors will see it | `npm run preview`, then open http://127.0.0.1:4321/naad-forge/ |
| Find and rank research | `npm run research` |
| Check DOIs, retractions and dataset changes | `npm run sources` |
| Run the scientific release checks | `npm run gate` |
| Rebuild derived data from raw files | `npm run data` |
| Time a script and list warnings | `npm run script -- <slug>` |
| Export a storyboard and checklist | `npm run storyboard -- <slug>` |
| Export captions | `npm run captions -- <slug>` |
| Make social drafts from a verified piece | `npm run social -- the-average-wait` |
| Plan the calendar and export ICS | `npm run calendar -- --start 2027-01-04 --weeks 12` |
| Draft the weekly letter | `npm run dispatch` |
| Clean up after an interrupted run | `npm run recover` |
| Run every test | `npm test` |
| Measure Lighthouse | `CHROME_PATH=/path/to/chrome npm run lighthouse` |

Making films needs `ffmpeg`, `pip install -r requirements-media.txt` and `npx playwright install chromium`. See [docs/ANIMATION_GUIDE.md](docs/ANIMATION_GUIDE.md).

## Documents

[Architecture](docs/ARCHITECTURE.md), [brand](docs/BRAND_GUIDELINES.md), [editorial policy](docs/EDITORIAL_POLICY.md), [research methodology](docs/RESEARCH_METHODOLOGY.md), [scientific verification](docs/SCIENTIFIC_VERIFICATION.md), [content production](docs/CONTENT_PRODUCTION.md), [animation](docs/ANIMATION_GUIDE.md), [automation](docs/AUTOMATION.md), [media rights](docs/MEDIA_RIGHTS.md), [accessibility](docs/ACCESSIBILITY.md), [security](docs/SECURITY.md), [corrections](docs/CORRECTIONS.md), [deployment](docs/DEPLOYMENT.md), [operations](docs/OPERATIONS.md), [content calendar](docs/CONTENT_CALENDAR.md), [integration with Sahil Lab](docs/INTEGRATION.md), [status](docs/IMPLEMENTATION_STATUS.md), [test report](docs/TEST_REPORT.md), [changelog](CHANGELOG.md).

## What is not here

Unpublished scripts, research briefs, reviews and audience numbers live in `workspace/`, which Git ignores. This repository is public, so nothing private belongs in it.

Licence: see [LICENSE.md](LICENSE.md).
