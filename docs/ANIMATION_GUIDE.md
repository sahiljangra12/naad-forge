# Animation guide

A film is a function: given a time, it draws a frame. The same time always gives the same frame.

```bash
npm run film:setup                                   # voice model, once, about 350 MB
npm run film:narrate -- the-average-wait             # voice and exact caption times
npm run film:score -- the-average-wait               # score, mixed under the voice
npm run film:still -- the-average-wait vertical out 8.5 26
npm run film:render -- the-average-wait vertical     # also landscape, square, portrait, uhd
npm run film:package -- the-average-wait             # captions, posters, web files, manifest
```

- Scripts: `production/films/<slug>.json`. Drawing: `production/animation/films/<slug>.ts`. Shared kit: `production/animation/engine.ts`.
- Use `safeArea()` for anything that must be read. On tall frames it avoids the parts phone apps cover.
- Take times from the narration with `line(e, "a1").start`, never from fixed numbers.
- Draw from `data/derived/`. Do not type data into a film.
- When a chart is on screen, nothing else may look like a data point.
- Label simulations and illustrations in the script's `label` field.
- Look at stills at full size before a full render. A one-minute film took two to three minutes to render on two cores.

Rendering writes to a temporary name and renames only after a clean finish. `npm run recover` removes leftovers.

## Templates ready to reuse

In films: distribution as stacked grains, scatter, repeated intervals, a field of 10,000 outcomes, a moving chart frame, trend with uncertainty. On the site: central limit theorem, stratified rates, regression, forecast range, selection, Bayes, country map, time series.

Not built yet: optimisation, neural networks, population pyramids and orbital motion. Build each with the first film that needs it.
