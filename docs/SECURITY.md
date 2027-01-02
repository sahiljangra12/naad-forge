# Security

- The site has no forms that send data, no accounts, no cookies and no third-party scripts. A content security policy in each page allows only our own files.
- GitHub Pages cannot send custom headers, so clickjacking protection (`frame-ancestors`) is not available on the live site.
- Workflows get read access unless a job needs more. Actions are pinned to exact commits.
- `scripts/secrets.mjs` scans tracked files on every build. No secret is needed to run anything here.
- Text from research indexes is stripped of markup, cut to length and stored as data. No code executes it or treats it as an instruction.
- The Studio listens on 127.0.0.1, checks the host and origin of each request, limits upload size, accepts only CSV and JSON, and writes only to `workspace/`. It has no password: anyone who can use your computer account can open it.

Report a problem through GitHub's private vulnerability reporting, if it is switched on for this repository, or by direct message to the owner. Do not open a public issue for a security problem.
