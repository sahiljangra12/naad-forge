# Research methodology

## Finding work

`npm run research` asks public indexes for recent papers on the topics in `content/discovery.json`, removes duplicates and ranks the rest.

| Source | State | Notes |
|---|---|---|
| Crossref | Working | Metadata, licences, corrections |
| Europe PMC | Working | Abstracts, open-access flags, preprints |
| arXiv | Working | Preprints, three seconds between requests |
| PubMed | Working | Metadata through E-utilities |
| OpenAlex | Built, not confirmed | Refused the build machine with HTTP 403. See IMPLEMENTATION_STATUS.md |
| NASA GISTEMP | Working | Change detection against our copy |
| Our World in Data CO₂ | Loaded once | The GitHub copy was archived on 15 December 2026. Future updates come from ourworldindata.org |
| Semantic Scholar, NOAA, USGS, World Bank, OECD, UN, WHO, CDC, statistical agencies | Not built | No published piece uses them yet. Add a connector when a story needs one |

A connector must use HTTPS, a listed host, spacing between calls, four tries at most with growing pauses, and a size limit. A source that fails keeps its last good copy.

## Ranking

`content/editorial-weights.json` holds seven weights that add to 100. The score is a to-do list. It does not measure truth. Items with a retraction, no identifier or no usable abstract cannot start production.

The text measures are word lists. They are crude, and an editor should expect odd results.

## Reading

Record what was read, the method, sample, place, period, funding and conflicts when stated, and what is missing. Leave gaps blank. Never fill them in.
