# Quality baselines

A baseline records the problems that were in the code when a check was added. The check fails on every new problem, and the old ones are fixed over time. So a baseline may only shrink.

| Baseline | Check | What an entry counts |
|---|---|---|
| `eslint-suppressions.json` | `npm run lint` | violations of one rule in one file |
| `quality/knip-baseline.json` | `npm run quality:knip` | unused files, exports or types of one file, and unused dependencies by name |
| `quality/jscpd-baseline.json` | `npm run quality:jscpd` | copied words and symbols in one file |

`quality/baseline-files.txt` lists the code files that existed when the last baseline was made. Only these files may have an entry. The list may not grow either.

## The check

```bash
git fetch origin
npm run quality:baselines
```

It compares your working copy with the commit where your branch left `origin/main`. It fails when an entry is new, when a count is higher, when an entry names a file that is not in the list, or when the list has a new line. Fix the code; do not change the baseline or the list to make it pass.

## Shrink a baseline

Fix the code first, then update the entry:

- **`eslint-suppressions.json`:** run `npx eslint . --suppressions-location eslint-suppressions.json --prune-suppressions`.
- **The other two:** run the check. It names the entry to remove, or the count to lower and its new value. Edit the file by hand. When you lower `copiedTokens`, also delete the `copies` lines of what you removed.

## Rename a file

A renamed file keeps its entries. Rename it with `git mv`. If a baseline has an entry of it, change its path there and in `quality/baseline-files.txt`.

Git must see the rename, so change little else in the file in the same pull request. A new file that takes over part of an old one is not a rename: it must have no entry. The same goes for a file that moves and leaves an export behind at its old path.

Git also sees a rename when a file is deleted and a similar one is added. Reviewers: when a path changes in `quality/baseline-files.txt`, check that it is the same file.

## Take a baseline again

Only the owner does this, and on purpose, for example when a new lint rule is added. The check fails on that pull request, and the owner decides to merge it anyway. Never take a baseline again to pass a failing check.

## Licences of the dependencies

`npm run quality:licenses` fails when a package has a licence that `quality/license-policy.json` does not allow. CI runs it. Run it yourself when you add or update a package.

- `allowedLicenses` holds the licences any package may have.
- `exceptions` holds packages with another licence, each with that licence and the reason. A name may end with `*` for the packages of each platform.

When it refuses a package, use another one, or ask the owner. It also fails when no package needs an exception any more: remove that exception. The output names the packages it could not check: they are for another platform, and the lock file gives no licence for them.

Only the owner adds a licence or an exception. The check cannot see who changed the file, so reviewers: look at every change to `quality/license-policy.json`.
