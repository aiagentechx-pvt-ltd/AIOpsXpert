## What and why
<!-- What does this change do, and why? One issue per pull request. -->


## Linked issue
<!-- The issue closes automatically when this merges. -->
Closes #

## Checklist
- [ ] The branch is `feature/<issue>-short-name` or `bugfix/<issue>-short-name`, and the title starts with `#<issue>:`.
- [ ] This covers one issue only, with no unrelated renames, reformatting or refactors. Formatting that `npm run format:check:changed` asks for is a commit of its own.
- [ ] I have read every line of this diff and can explain it; it passes the junior test (R25).
- [ ] New logic has tests; a bug fix has a test that failed before the fix; each test case from the issue is covered by a test named `#<issue> TCn …`.
- [ ] No `console.*`, debug code, commented-out code, or TODO without an issue number.
- [ ] No secrets, tokens, `.env` values or personal data.
- [ ] Errors are handled and logged with context; nothing fails silently.
- [ ] Architecture boundaries hold (no framework or ORM types in business libraries; tenant isolation on every query).
- [ ] Docs and rules files the change affects are updated (`FEATURES.md`, module docs).
- [ ] The `code-reviewer` and `readability-reviewer` agents ran on the diff and their findings are fixed or answered below.

## Database
- [ ] No schema change, or: a new migration is added (merged migrations are never edited), it was run locally, and the rollback is described below.

## Local gate results
<!-- Paste the summary lines from your local run, so the reviewer sees the checks passed before CI finishes. CI is the merge gate. -->
`npm run gate:local` runs all of these:
- `npm run lint`:
- `npm run format:check:changed`:
- `npm run depcruise:validate`:
- `npm run quality:knip`:
- `npm run quality:jscpd`:
- `npm run quality:baselines`:
- `npm test`:
- `npm run build`:
- other:

## Not checked and risks
<!-- What you could not verify, and anything the reviewer should look at closely. -->
