# Review evidence for a pull request

The consumer becomes active only after the policy reaches the default branch. It reads an owner comment on a PR and rechecks evidence after a PR run of CI when GitHub supplies the PR association. A manual run cannot qualify. The workflow reads the live PR and its merge base again before reporting. It uses the default branch for executable code and model definitions. A different target policy blocks the status.

## Before requesting reviews

Use a trusted checkout and the actual model identifiers and effort levels. Run `node scripts/review-preflight.cjs <PR> <author@effort> <first-reviewer@effort> <second-reviewer@effort>` with the GitHub CLI already authorized for reads. The order must match the owner record. A nonzero exit stops the request. The check reads the deployed files, model policy, current owner receipt, Actions run and status for this PR. It never starts an audit or posts a comment.

A producer must supply unedited owner-authenticated comments on the same PR. Each v2 record starts with the literal marker `<!-- review-bound v2 -->` on its own line followed by one fenced JSON object with the language tag `json`. Keep evidence public-safe. Omit private reports, identities, links to sessions and credentials. Never infer the author from a PR description or change historical model names.

| Record | Required evidence |
| --- | --- |
| `kind: build` | Exact `repo` in owner/repository form, numeric `pr`, `route` of `REVIEW` or `BUILDER_FIXED`, integer `round` from 1 to 3, `author_model`, `author_effort`, two `reviewers` with `model` and `effort`, and full `head_sha`, `target_sha` and `base_sha`. The target is the current branch tip. The base is the actual merge base of that tip and the head. Only one build can match. |
| `kind: verdict` | After the build, each independent reviewer needs an owner record with the matching `head_sha`, `base_sha`, `round`, `author_model`, `reviewer_model`, `effort` and original `verdict`. Ordinary v1 verdicts with these bindings remain readable. The legacy field `reviewer_effort` must agree when both appear. |
| `kind: round` | For each prior round of a final correction, record the original `round`, `author_model`, three commit fields, hexadecimal `evidence_id` of 16 to 64 characters and the separate `technical` and `supplementary` results. Each result has its exact `model`, `effort`, `verdict` and an array of `findings` with specific descriptions. |

Only high or xhigh effort qualifies. The build must agree with the standalone author declaration and the Astra effort line. The two reviewers and the author must come from three distinct families. A generic model, stale base, edited receipt, conflicting evidence or missing approval blocks success. A pending status carries the digest of the owner record for this revision.

## After the third round

A final `BUILDER_FIXED` build uses round 3 and references all three earlier owner comment IDs in chronological order in `round_ids`. Each recorded head must lead to the next and the last must precede the correction. Preserve technical outcomes `APPROVE`, `CHANGES` or `NEEDS_EVIDENCE` and supplementary outcomes `CLEAR`, `FINDINGS` or `UNVERIFIED`. Record every outstanding question or unverified check as a finding.

Include one entry in `fixes` for every distinct finding in each round. Each entry names the `round`, quotes the `finding`, describes the `correction`, and includes `before` and `after` objects with `sha`, `command`, numeric `exit` and observed `output`. Run the same check on the reviewed and corrected commits. Record the failure and the subsequent pass. Commands are evidence only. The consumer never executes them.

The two independent confirmations on the corrected head must each include `receipt_sha` from the pending status. It is the SHA-256 of the UTF-8 JSON serialization of the array containing the build followed by the three round objects in order. Historical outcomes, the builder's statement and supplementary checks supply no votes. Do not start a fourth audit. Leave the gate blocked when any evidence or confirmation is unavailable. Eligible CI and maintainer review remain required.
