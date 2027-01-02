# Deployment

Push to `main`. The workflow tests, builds and publishes. If any test fails, nothing is published and the last good site stays up.

**Address.** This GitHub account's main site uses the domain sahillab.com, so GitHub serves every project site under it. This one is at https://sahillab.com/naad-forge/, and the github.io address redirects there. This repository has no CNAME file and changes no DNS.

If the site moves, change `site` and `base` in `astro.config.mjs`, or set `NF_SITE` and `NF_BASE`.

**Go back a version.** Actions, Test and publish, open the last good run, Re-run all jobs. Or `git revert` the commit and push.

**Check the live site:** `node scripts/live-check.mjs https://sahillab.com/naad-forge/`

**Limits.** GitHub Pages allows a published site of 1 GB and has a soft bandwidth limit of 100 GB a month. The site is about 120 MB today. At roughly 5 MB per film view, 100 GB is about 20,000 views a month. Before 700 MB, move films to a second repository or another host. Do not commit masters: they stay in `.cache/`.

**robots.txt** only counts at the root of a domain, so search engines will read the one at sahillab.com. Submit the sitemap address by hand in Search Console.
