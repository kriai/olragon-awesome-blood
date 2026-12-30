# Contributing

- One project per entry, in `data/entries.json`: `section`, `repo` (`owner/name` on GitHub), `path` (optional folder inside the repo), `name` (optional display name), `site` (optional), `desc`.
- The project is written in Blood, or exists for Blood (grammar, tooling). Say what it does in one sentence, no hype.
- Run `bun scripts/build.ts` to regenerate README.md, and `bun scripts/build.ts --check` before you open a pull request.
