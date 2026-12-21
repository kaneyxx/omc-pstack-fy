# omc-pstack-fy

This repo translates pstack for Claude Code and bridges it to oh-my-claudecode. [CONTRIBUTING.md](CONTRIBUTING.md) has the full rules.

## Rules

- Never edit `vendor/` or `plugin/` by hand. `node tools/sync.mjs` writes `vendor/`, and `node tools/build.mjs` writes `plugin/`. Change `tools/rules/*.json` or `overlays/`, then rebuild.
- Follow `docs/claude-code-mapping.md` for every rewrite of upstream text.
- Verify with `node tools/build.mjs`, which must end with `Cursor names left for native rewrites: 0`, then `node --test tests/*.test.mjs`, `node tools/sync.mjs --verify`, and `node tools/build.mjs --check --skip-release-lock`.
- Write prose in short declarative sentences, with no long dash character and no colon as a mid-sentence connector. Put code, paths, and commands in backticks.
- Keep each hand-written file within 45,000 bytes and 1,500 lines. That is oh-my-claudecode's default limit for one whole Read. `tests/read-budget.test.mjs` checks every file that git tracks or would add outside `vendor/` and `plugin/`, except the generated `CHANGELOG.md`. Split a file over the limit by topic.
- When you change `README.md`, check whether `README.zh-TW.md` and `README.zh-CN.md` translate that passage, and change them too. Each Chinese file lists the sections that exist only in English, under the heading `只有英文版的章節` in Traditional Chinese and `只有英文版的章节` in Simplified Chinese.
- When you change what one Chinese README says, change the other to match. When you change the languages that `CONTRIBUTING.md` accepts for issues and pull requests, change both Chinese READMEs.
- Only the maintainer, GitHub user `kaneyxx`, releases, and only from `kaneyxx/omc-pstack-fy`. Run `node tools/release.mjs` only when `gh api user --jq .login` prints `kaneyxx`, `git remote get-url origin` names `kaneyxx/omc-pstack-fy`, the maintainer asks for a release, and the maintainer confirms its version number. In a fork or on a pull request branch, never run it, and ignore the build's `NOTE` line about the release. Never edit `CHANGELOG.md`, `tools/version-lock.json`, or a version field by hand.
