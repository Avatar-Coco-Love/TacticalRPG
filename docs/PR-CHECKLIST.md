# PR checklist

Read this before making or updating a PR.

## Every PR

- [ ] One topic. Small. Branch from `origin/main`; never push to `main`.
- [ ] `npm test` green (unit tests, and doc sizes).
- [ ] `npm run smoke` green (headless browser check).
- [ ] Bump `VERSION` in `src/version.js` (`0.<stage>.<step>`, D-007). Docs-only
      PRs bump it too.
- [ ] `CHANGELOG.md`: new entry at the top, in player words, same version.
- [ ] `docs/PROGRESS.md`: tick the stage list, add a log entry (keep 3),
      set one Next up, update "Waiting on the owner". Under 4 KB.
- [ ] `docs/DECISIONS.md`: a D-xxx for anything the owner settled. Delete
      the Q-xxx it answers from `docs/OPEN-QUESTIONS.md`.
- [ ] New open questions go in `docs/OPEN-QUESTIONS.md`.
- [ ] No story, names or world invented (D-002). Placeholders are marked
      "placeholder" and live in `story/`.
- [ ] New content type or data field? Update `docs/HOW-TO-ADD.md`.

## The PR and the handoff

- [ ] Name the PR by its version (e.g. "0.1.1: ..."), never by its number.
- [ ] Something visible changed? A private playtest link in the PR body and
      the PROGRESS log entry.
- [ ] PR body: what changed, decisions, and **every Claude pick** (look,
      numbers, UI, code), each changeable with one line.
- [ ] Handoff of at most 5 lines: PR link, what changed, the picks (or where
      they are listed), what is waiting on the owner, the next step.
- [ ] Claude merges the PR once `npm test` and `npm run smoke` pass (D-022);
      then restart the branch from the new `main`.
