# Showing NaadForge on the Sahil Lab site

Nothing has been added to the Sahil Lab website. When you want to, these public files hold everything it needs. They contain published work only.

| File | Holds |
|---|---|
| `division.json` | Name, tagline, logos, colours, feeds |
| `productions.json` | Every published piece with links, pictures, length and claim count |
| `latest.json` | The six newest |
| `series.json`, `research.json` | Series, research summaries |
| `status.json` | Counts, version, corrections |
| `feed.xml`, `atom.xml` | Feeds |

Base address: `https://sahillab.com/naad-forge/`.

The parent site is on the same domain, so a script there can read them directly:

```js
const { items } = await (await fetch("/naad-forge/latest.json")).json();
for (const i of items) addCard(i.title, i.description, i.url, i.thumbnail);
```

Show documentaries with `kind === "Original film"`, shorts with `"Short film"` and demos with `"Interactive"`. If the fetch fails, show a plain link to NaadForge. Set titles as text, not HTML. `schemaVersion` changes if a field is removed or renamed.
