# Implementation status

29 December 2026, version 1.0.0. "Verified" means it was run and its result was looked at.

## Implemented and verified

- New repository, live site, pipeline that tests before it publishes and keeps the last good site when a test fails. This happened for real on the first run: a Safari-engine test failed and nothing was published.
- Brand kit, films, logo reveal, opening title, credits, end card
- 17 fixed pages, 12 production pages, 3 research pages, 12 series pages, 13 subject pages, archive search, feeds, sitemap, public JSON
- Player: play, seek, volume, speed, quality, captions, chapters, transcript search, resume, timed links, evidence line. Real playback was checked in Chrome and on the live site
- Three short films (tall and wide), one original film, two stories, six interactive demonstrations, three research summaries
- 25 claims, each with a source. 22 are numerical and are recomputed from raw data on every build
- Discovery from Crossref, Europe PMC, arXiv, PubMed and OpenAlex, duplicate removal, ranking
- Workflow states, release gate, Studio, calendar with ICS, social drafts, newsletter drafts
- Research desk: all 11 jobs, started by hand on GitHub

## Implemented but not verified

- **Scheduled runs.** The schedule is on GitHub, but no run has started by itself yet. The first is due at 05:33 New York time on 30 December 2026. Until the Actions page shows a run marked "schedule", treat it as untested.
- **Audience imports.** Tested with made-up files only. Real exports may use column names we have not seen.
- **Picture in picture, full screen** on real phones, and films in desktop Safari and Firefox by hand
- **Hindi and Hinglish.** The tools support them. No translation has been written.
- Square, portrait and 4K rendering: supported by the renderer, not used for a finished film

## Requires editorial review

- **All launch content.** Automated checks passed, but no outside expert has reviewed it.
- Nine draft scripts, four documentary briefs, first Dispatch issue
- "The Shortcut Machine" is high-impact and needs a qualified reviewer

## Pending external authorization

- Posting to Instagram, LinkedIn or YouTube
- An email list
- Contacting anyone for interviews

## Blocked by a technical dependency

- Clickjacking headers and a robots.txt that search engines will read: GitHub Pages does not allow either for a site under a folder.

## Not implemented

- Connectors for Semantic Scholar, NOAA, USGS, World Bank, OECD, UN, WHO, CDC and national statistics agencies
- Film templates for optimisation, neural networks, population pyramids and orbital motion
- Finished long documentaries, interviews, audio description tracks
- WAV and WebM downloads
- Trademark clearance

## Isolation

Every commit is in this repository. No other repository was cloned, changed or pushed to. No DNS record, CNAME, domain or Netlify project was changed. The site appears under sahillab.com only because the account's main site already uses that domain.
