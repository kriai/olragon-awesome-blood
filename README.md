# Awesome Blood [![Awesome](https://awesome.re/badge.svg)](https://awesome.re)

> A curated list of projects for and in [Blood](https://blood-lang.org), the language from [Anomaly](https://github.com/anomalyco).

Each entry links its name to the website (or the repo), then <img src="assets/globe.svg" width="12" height="12" alt="Website"> the website and <img src="assets/github.svg" width="12" height="12" alt="GitHub"> the repo.

## Contents

- [Language](#language)
- [Learn](#learn)
- [Editor support](#editor-support)
- [Packages](#packages)
- [Command-line tools](#command-line-tools)
- [Build and packaging](#build-and-packaging)
- [Web](#web)
- [Apps by Anomaly](#apps-by-anomaly)
- [Benchmarks and tracking](#benchmarks-and-tracking)
- [Community: browsers](#community-browsers)
- [Community: apps](#community-apps)
- [Related](#related)

## Language

- [blood](https://blood-lang.org) <a href="https://blood-lang.org"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/anomalyco/blood"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A stupidly fast language for building anything. Compiles to native code and WebAssembly; ownership checked at compile time with no GC and no lifetime parameters; functions list the services they use, so tests can swap them; property tests, model checking and structured concurrency built in. Early pre-alpha.

## Learn

- [Guide](https://github.com/anomalyco/blood/tree/HEAD/docs/guide) <a href="https://github.com/anomalyco/blood/tree/HEAD/docs/guide"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - The language guide, also in the terminal as `blood guide`.
- [Examples](https://github.com/anomalyco/blood/tree/HEAD/examples) <a href="https://github.com/anomalyco/blood/tree/HEAD/examples"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Starter programs from hello world to a CLI, plus C interop, EasyRacer and a streaming LLM gateway.
- [Agent skill](https://github.com/anomalyco/blood/tree/HEAD/skills/blood) <a href="https://github.com/anomalyco/blood/tree/HEAD/skills/blood"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - The skill a coding agent reads to set up and write Blood.

## Editor support

- [tree-sitter-blood](https://github.com/anomalyco/tree-sitter-blood) <a href="https://github.com/anomalyco/tree-sitter-blood"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Tree-sitter grammar (generated parser mirror).
- [blood-textmate](https://github.com/anomalyco/blood-textmate) <a href="https://github.com/anomalyco/blood-textmate"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - TextMate grammar (`source.blood`).
- [VS Code](https://github.com/anomalyco/blood/tree/HEAD/editors/textmate) <a href="https://github.com/anomalyco/blood/tree/HEAD/editors/textmate"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Syntax highlighting and bracket and comment rules.
- [Neovim](https://github.com/anomalyco/blood/tree/HEAD/editors/nvim) <a href="https://github.com/anomalyco/blood/tree/HEAD/editors/nvim"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Filetype, indent and comment settings, Tree-sitter highlighting and the `blood lsp` language server.
- [Zed](https://github.com/anomalyco/blood/tree/HEAD/editors/zed) <a href="https://github.com/anomalyco/blood/tree/HEAD/editors/zed"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Zed extension.
- [Sublime Text](https://github.com/anomalyco/blood/tree/HEAD/editors/sublime) <a href="https://github.com/anomalyco/blood/tree/HEAD/editors/sublime"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Syntax highlighting.

## Packages

A few of the 90-odd libraries that ship in the Blood repo, next to the compiler.

- [ui](https://github.com/anomalyco/blood/tree/HEAD/pkg/ui) <a href="https://github.com/anomalyco/blood/tree/HEAD/pkg/ui"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Native windows drawn on the GPU, with controls, layout, text and animation; `ui.web` for the browser.
- [sql](https://github.com/anomalyco/blood/tree/HEAD/pkg/sql) <a href="https://github.com/anomalyco/blood/tree/HEAD/pkg/sql"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Maps query results to structs, over `bsqlite` (SQLite written in Blood) or the PostgreSQL client `pg`.
- [http](https://github.com/anomalyco/blood/tree/HEAD/pkg/http) <a href="https://github.com/anomalyco/blood/tree/HEAD/pkg/http"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - HTTP client and server with WebSockets. Its TLS is unaudited pre-alpha.
- [mcp](https://github.com/anomalyco/blood/tree/HEAD/pkg/mcp) <a href="https://github.com/anomalyco/blood/tree/HEAD/pkg/mcp"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Model Context Protocol server core over `jsonrpc`, with a stdio transport.
- [verify](https://github.com/anomalyco/blood/tree/HEAD/pkg/verify) <a href="https://github.com/anomalyco/blood/tree/HEAD/pkg/verify"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Model checking: test a condition in every reachable state of a finite model.
- [tui](https://github.com/anomalyco/blood/tree/HEAD/pkg/tui) <a href="https://github.com/anomalyco/blood/tree/HEAD/pkg/tui"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Terminal UI toolkit on `terminal`, with no C sources.

## Command-line tools

Rewrites of everyday Unix tools, in the Blood repo under `apps/`.

- [bgrep](https://github.com/anomalyco/blood/tree/HEAD/apps/bgrep) <a href="https://github.com/anomalyco/blood/tree/HEAD/apps/bgrep"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Search files with ripgrep's flags and output, `.gitignore` aware.
- [bfd](https://github.com/anomalyco/blood/tree/HEAD/apps/bfd) <a href="https://github.com/anomalyco/blood/tree/HEAD/apps/bfd"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A fast, `fd`-compatible file finder.
- [bjq](https://github.com/anomalyco/blood/tree/HEAD/apps/bjq) <a href="https://github.com/anomalyco/blood/tree/HEAD/apps/bjq"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Run jq filters over JSON.
- [bbat](https://github.com/anomalyco/blood/tree/HEAD/apps/bbat) <a href="https://github.com/anomalyco/blood/tree/HEAD/apps/bbat"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - `cat` with syntax highlighting for 24 languages, git marks and a pager, behind `bat`'s command line.
- [bdu](https://github.com/anomalyco/blood/tree/HEAD/apps/bdu) <a href="https://github.com/anomalyco/blood/tree/HEAD/apps/bdu"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Interactive and scriptable disk usage analyzer.
- [bterm](https://github.com/anomalyco/blood/tree/HEAD/apps/bterm) <a href="https://github.com/anomalyco/blood/tree/HEAD/apps/bterm"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A terminal emulator in native `ui` windows.
- [blood-tools](https://github.com/anomalyco/blood/tree/HEAD/apps/blood-tools) <a href="https://github.com/anomalyco/blood/tree/HEAD/apps/blood-tools"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Installs shims or aliases so `rg`, `fd`, `du`, `jq` and `awk` run the Blood versions.

## Build and packaging

- [thorn](https://github.com/anomalyco/thorn) <a href="https://github.com/anomalyco/thorn"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Package manager and build system with JavaScript recipes, written in Blood.
- [thorn-packages](https://github.com/anomalyco/thorn-packages) <a href="https://github.com/anomalyco/thorn-packages"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - The default package registry for thorn.
- [casket](https://github.com/anomalyco/casket) <a href="https://github.com/anomalyco/casket"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Native build isolation for Linux and macOS, no daemon.
- [bpack](https://github.com/anomalyco/bpack) <a href="https://github.com/anomalyco/bpack"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Build Linux OCI images from Dockerfiles without Docker, BuildKit or a daemon.

## Web

- [blood-web](https://github.com/anomalyco/blood-web) <a href="https://github.com/anomalyco/blood-web"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Unified web framework: SSG, SSR, streaming, islands, live and SPA.

## Apps by Anomaly

- [switchblade](https://anoma.ly/switchblade/) <a href="https://anoma.ly/switchblade/"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/anomalyco/switchblade"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Native keyboard launcher for macOS, Windows and Linux.
- [bloodshot](https://github.com/anomalyco/bloodshot) <a href="https://github.com/anomalyco/bloodshot"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A code-first film studio.
- [blood-discord-bot](https://github.com/anomalyco/blood-discord-bot) <a href="https://github.com/anomalyco/blood-discord-bot"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Zero-dependency Discord REST API v10 MCP server.

## Benchmarks and tracking

- [blood-benchmarks](https://github.com/anomalyco/blood-benchmarks) <a href="https://github.com/anomalyco/blood-benchmarks"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Reproducible, zero-unsafe benchmarks against Rust, C, C++, Go and Zig.
- [blood-watch](https://blood-watch.kit-langton.workers.dev) <a href="https://blood-watch.kit-langton.workers.dev"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/anomalyco/blood-watch"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Tracks public Blood repositories on GitHub. Written in Blood.

## Community: browsers

Two browsers with engines of their own, both written in Blood.

- [Blood Browser](https://bloodbrowser.context.dev) <a href="https://bloodbrowser.context.dev"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/context-dot-dev/blood-browser"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A whole headless browser in one 26 MB file, for scraping and automation: HTML, text, screenshots, crawling, MCP, and your Playwright, Puppeteer or Selenium scripts. No Chromium inside. Linux, macOS, Windows, or `npx`.
- [Hemoglobin](https://www.hemoglobin.io) <a href="https://www.hemoglobin.io"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/G-man3207/Hemoglobin"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A desktop browser you can share with your coding agent: it joins the tab you have open, once you say yes. Its own HTML, CSS, layout, JavaScript, video and network code in one 38 MB program, built-in ad blocking. Linux, macOS, Windows.

## Community: apps

- [BloodDesk](https://github.com/Dafenxz0/blooddesk) <a href="https://github.com/Dafenxz0/blooddesk"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Remote desktop in a ~1.4 MB binary: browser, desktop and Android viewers, H.265/HDR10 GPU encode, its own WebRTC stack.
- [Bleed](https://bleed.build) <a href="https://bleed.build"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/R44VC0RP/bleed"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A design tool for people and agents: layout, photo editing, live shaders and code on one canvas, with an MCP server and a CLI. Runs in the browser; the desktop builds are written in Blood.
- [Transfuse](https://github.com/s-kris/transfuse) <a href="https://github.com/s-kris/transfuse"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A 1.7 MB API client for Mac, Windows and Linux. Imports Postman and Bruno collections, keeps requests as `.http` files, no account.
- [Bloodcast](https://github.com/ChloeVPin/Bloodcast) <a href="https://github.com/ChloeVPin/Bloodcast"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A small launcher for macOS and Linux with native Liquid Glass: apps, answers, clipboard history kept in memory only, files, windows, your own commands.
- [firecrawl-blood](https://github.com/kllymx/firecrawl-blood) <a href="https://github.com/kllymx/firecrawl-blood"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Firecrawl Local rebuilt in Blood as `fcb`, an 8.8 MB binary: scrape, crawl, map, the Firecrawl API with `serve`, and an MCP server. A personal experiment, not an official release.
- [Blood Trail](https://github.com/YAN-XBT/bloodtrail) <a href="https://github.com/YAN-XBT/bloodtrail"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A CCleaner alternative for Windows and Mac that also shows what apps do behind your back: memory, CPU, servers they talk to, microphone and camera use, junk, startup items. No telemetry, no admin rights.
- [BloodBag](https://blood.so/) <a href="https://blood.so/"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/ItIsCuthNotCup/bloodbag"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - An agent skill and plugin that makes coding agents default to Blood and to SHA-256-verified Blood CLI tools, for Claude Code, Codex, Cursor, OpenCode and others.

## Related

Not written in Blood, but part of the same stack.

- [Rune](https://github.com/anomalyco/rune) <a href="https://github.com/anomalyco/rune"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - GPU-rendered Rust UI framework for macOS, Windows, Linux, iOS, Android and the web; every app can run headless for agents. A Blood `ui` package is set to become "blood rune".

## Contributing

Read [contributing.md](contributing.md). Edit `data/entries.json`, then run `bun scripts/build.ts`.
