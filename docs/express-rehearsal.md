# Does the permanent redirect survive?

Start here if you maintain an Express service and want to see how little evidence a green build can give you. This rehearsal accepts **only the bundled synthetic app**. Run it from this branch with Node 22+ and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm run build
node dist/demo.js
```

Read the nine changed lines. The five replacements handle method names, file delivery, redirect order and status arguments for JSON and text. A second pass must leave the app unchanged.

| Run after building | Expected exit | Evidence to inspect |
| --- | --- | --- |
| `node dist/demo.js` | 0 | Eight baseline and eight candidate matches. The separate bad candidate must lose the redirect case. |
| `node dist/demo.js --broken` | 1 | The candidate itself returns 302 instead of 301 and the text changes from “Moved Permanently” to “Found”. Location remains /v2/items. |
| `node dist/demo.js --omit-redirect` | 2 | Both comparisons match seven of seven. The planted error escaped, so the result is inconclusive. |
| `node dist/demo.js --interrupt` | 2 | Stop after writing source but before switching runtimes. Rebuild the original copy and check all eight requests. |

The [contract](reference-migration-express-4-to-5.md) pins the AGPL fixture at tree `88146b9e4490fd7a979de728c9869bfd1f3bd0a8` and both MIT Express versions. The [driver](../src/demo.ts) checks the source and manual hashes before it executes either copy. It starts a fresh loopback process for each stage, in sequence, with the installed Express alias selected by the launcher. Each stage checks the same fixed expectations. The health timestamp must be canonical UTC before replacement. Redirects are never followed.

**Recovery is part of the test.** The driver restores the original source, manual and Express 4 launcher in the temporary directory, verifies their hashes and starts another process. Require `Rollback 4.21.2: 8/8`. A failed restore is inconclusive. The driver removes its own directory on normal or handled exits. The interruption case simulates a caught error. A power loss or hard kill may leave a temporary copy.

**Limits.** This is a fixture-specific preview. It never edits your project or installs a candidate into it. A child process is not a security sandbox. No user code, third-party repository, production traffic or database is needed. DELETE acknowledges an ID without mutating persistent state. A source restore cannot recover lost data. Authentication, cookies, asynchronous failures, timing, other inputs and unlisted headers remain unmeasured.
