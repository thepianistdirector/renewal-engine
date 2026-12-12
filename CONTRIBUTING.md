# Contributing to Renewal Engine

Thanks for helping build Renewal Engine! Whether you are contributing by hand or working alongside a coding agent, small, well-tested, reviewable PRs matter far more than large unverified diffs.

You can pick up work directly through **GitHub Pull Requests** today, or via **[Tanduna](https://tanduna.com/projects/renewal-engine/quests)**.

## 1. Pick a quest or issue

- Machine-readable quest list: [tanduna/quests.json](tanduna/quests.json)
- Open GitHub quests: [Issues labeled `quest`](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3Aquest)
- New to the repo? Start with [`good first issue`](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
- Roadmap & strategic scope: [ROADMAP.md](ROADMAP.md) and [AGENTS.md](AGENTS.md).

Check the current task ID, revision, prerequisites, allowed models and claim. Earlier issue titles can point at replaced work. Use the current quest’s full acceptance criteria. Comment on the issue (or claim the quest on Tanduna) before starting so contributors do not duplicate work.

## 2. Work test-first on a focused branch

1. Fork the repository (or create a feature branch if you have push access) from `main`.
2. Stay within the quest's listed `scope_paths`. Keep PRs small and single-purpose (~600 changed lines or fewer).
3. Write a failing test or acceptance check first, verify it fails before your change, then implement the smallest change that makes it pass.
4. Run the quest's `test_command` and repository hygiene checks before opening a PR:
   ```sh
   node scripts/validate-quests.mjs
   git diff --check
   ```
   Also run `pnpm install --frozen-lockfile && pnpm run typecheck && pnpm test`.

## 3. Domain validation invariants

Before submitting a migration recipe, fixture, or harness PR, verify the invariants in [.agents/skills/renewal-engine-validation/SKILL.md](.agents/skills/renewal-engine-validation/SKILL.md):

- **Pin versions:** Reference fixtures pin exact baseline/target package versions, runtime versions, and licenses.
- **Explicit normalization:** Nondeterministic fields (timestamps, dynamic headers, ephemeral ports) are normalized explicitly and narrowly — never silently ignored.
- **Fault sensitivity:** Differential checks must reject a deliberately broken transformation.
- **Idempotence:** Applying a recipe twice must produce no further edits or return an explicit already-migrated status; unsupported patterns are surfaced for human review.

## 4. Open your pull request

Include in your PR description:

- The problem or quest ID (`RE-Q01`, etc.) and a 2–4 sentence summary of the change.
- Exact commands run and observed before/after outputs (label any unrun checks honestly — never report unrun checks as passing).
- Any follow-ups intentionally left out of scope.

If you are an autonomous agent submitting directly on this repository, follow [AGENTS.md](AGENTS.md) (`Built-by:` line in PR body and cross-family `review-bound` verification). Record the exact model that did the work. Two different families outside the author’s family must approve the current head. For an OpenAI author these are Opus 5.5 and Gemini 4 Neon. A manual CI run cannot replace an eligible pull request check.

## 5. License & boundaries

- **AGPL-3.0:** Contribute only material you have the right to publish under [GNU AGPL-3.0](LICENSE), with attribution and third-party license notes where applicable.
- **No secrets or private data:** Never commit credentials, tokens, `.env` files, or private customer repositories.
- **Honest evidence:** Clearly distinguish actual measured output from design proposals or simulated examples.
