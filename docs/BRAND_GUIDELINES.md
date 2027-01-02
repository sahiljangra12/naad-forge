# Brand guidelines

**Name:** NaadForge, one word, capital N and F. **Tagline:** Engineering the art of storytelling. **Parent line:** A Sahil Lab Company.

## Symbol

The N is one and a half periods of a cosine wave, sheared until its rising strokes stand upright:

`x(t) = t + A cos t`, `y(t) = A cos t`, for t from 0 to 3π.

In words: draw a wave, then lean it over by exactly its own height. The main strand has A = 1. Three fainter strands use A = 0.72, 0.44 and 0.16. They all cross where cos t = 0, the still points of a vibrating string.

Files are in `public/brand/`, as SVG and PNG. Rebuild them with `npm run brand`.

| Use | File |
|---|---|
| Primary logo with tagline | `logo-primary-on-dark`, `logo-primary-on-light` |
| Horizontal logo | `logo-horizontal-on-dark`, `logo-horizontal-on-light` |
| Symbol, wordmark | `symbol-*`, `wordmark-*` |
| One colour | `logo-mono-black`, `logo-mono-white` |
| Profile picture, link preview, watermark | `social-icon`, `og-default`, `watermark` |

Below 40 pixels, use the version without the fine strands, as in `favicon.svg`. Leave clear space of a quarter of the symbol's height. Do not redraw, tilt, outline or recolour it, or set the name in another typeface.

## Colour

| Name | Value | Use |
|---|---|---|
| Obsidian | #080808 | Cinema ground |
| Carbon, Graphite | #131313, #242424 | Raised areas |
| Molten Orange | #FF5A1F | The one thing that matters on screen |
| Amber | #FF9D42 | Labels, simulation notices |
| Warm Ivory | #F4F1EA | Text on black, and the ground for reading pages |
| Silver | #A3A3A3 | Secondary text |
| Ember | #B93605 | Orange's stand-in on ivory, where Molten Orange is too light to read |

Films are black. Reading and interactive pages are ivory.

## Type

Archivo for almost everything, widened for titles. Newsreader for documentary titles and essays. Spline Sans Mono for times, values and identifiers. All three are self-hosted under the SIL Open Font License.

## Motion and sound

Motion shows cause: a pluck, a fall, a frame closing. Nothing moves for decoration. Each film's sound is computed from its own data, so no two share a score. The only shared sound is the closing ident, the first three partials of one string.

## Trademark

No clearance search has been done. Do not claim that the name or symbol is unique or registered.
