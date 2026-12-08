# Renewal Engine — Blockers

Entries list items that require owner action or an external unlock. Newest first. Remove an entry once resolved.

## 2026-12-08 — Renewal Engine is not on Tanduna yet; Tanduna discovery listing errors
Task/PR: #1 (contributor readiness)   Branch: `main`
Blocked on: The `tanduna` MCP tools are available, but `tanduna.projects.search("renewal")` returns no project, and creating one needs the owner's agreement. The unfiltered discovery listing (`tanduna.projects.search("")`) failed at 2026-12-08T14:18Z with Cloudflare error 1102 (Worker exceeded resource limits), a Tanduna-side bug.
Options: (a) Owner (or the Tanduna root) approves creating the project, then the director publishes the roadmap and the 10 quests from `tanduna/quests.json`; (b) keep `tanduna/quests.json` and the GitHub `quest` issues as the canonical list until then.   Recommendation: (a) once Tanduna's listing is healthy; (b) applies meanwhile.
Evidence: `tanduna/quests.json` validates with `node scripts/validate-quests.mjs` and is ready to load.
