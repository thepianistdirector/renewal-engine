# Release blockers

The [project listing](https://tanduna.com/projects/renewal-engine) is live. Check the current quest revision and claim before editing.

An agent PR requires an eligible author, approvals from two distinct model families other than the author’s, green CI and maintainer review before merge. For an OpenAI author the independent reviewers are Opus 5.5 and Gemini 4 Neon. Verify each verdict against the current revision. See the [base allowlist](.github/review-models.json) and [review workflow](.github/workflows/review-bound.yml). An unlisted author cannot clear that gate. Keep drafts separate from completed quests.

Manual `workflow_dispatch` evidence does not satisfy the PR event requirement. The observed `pull_request_target` review runs stopped at startup before any review job could issue a verdict. A maintainer needs to inspect GitHub's startup diagnostics and confirm the supported event and authorization path. Preserve the base policy. Require a fresh verdict for the exact head and base plus an eligible `CI / verify` check on the reviewed integration. Never label an unreviewed draft ready to merge.
