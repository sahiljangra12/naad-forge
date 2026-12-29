# Content production

1. Start in the Studio: `npm run studio`. Create a project or start one from the research queue.
2. Write the script. Attach a claim ID to every line that states a fact.
3. Fill in claims and sources. Mark a claim verified only after reading the source.
4. Build the storyboard. State a limit on screen in at least one scene.
5. Move the project forward. States cannot be skipped, and each move is logged.
6. Review. A named person approves. High-impact work also needs a qualified reviewer.
7. Produce the film: see ANIMATION_GUIDE.md.
8. Publish: add the production, claims and sources to `content/`, run `npm run gate`, then commit.

States: Discovered, Screening, Researching, Evidence incomplete, Verified, Drafting, Storyboarding, Rendering, Awaiting review, Revision required, Approved, Scheduled, Published, Corrected, Withdrawn.

Editing an approved script sends it back to Revision required.

## Formats and languages

Lengths run from 15 seconds to long discussions. Scripts can be English, Hindi or Hinglish. A translation keeps a warning until a named person has checked its factual claims.

## Social drafts

`npm run social -- <slug>` writes nine drafts to `workspace/social/`, and refuses if any claim is unverified. `npm run film:social -- <slug>` makes a vertical film with captions drawn inside the area phone apps leave clear. Nothing is ever posted for you.
