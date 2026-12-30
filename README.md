# Awesome Blood [![Awesome](https://awesome.re/badge.svg)](https://awesome.re)

> A curated list of projects for and in [Blood](https://blood-lang.org), the language from [Anomaly](https://github.com/anomalyco).

Each entry links its name to the website (or the repo), then <img src="assets/globe.svg" width="12" height="12" alt="Website"> the website and <img src="assets/github.svg" width="12" height="12" alt="GitHub"> the repo.

## Contents

- [Language](#language)
- [Editor support](#editor-support)
- [Build and packaging](#build-and-packaging)
- [Web](#web)
- [Apps by Anomaly](#apps-by-anomaly)
- [Benchmarks and tracking](#benchmarks-and-tracking)
- [Community: browsers](#community-browsers)
- [Community: apps](#community-apps)
- [Related](#related)

## Language

The compiler, the standard library and the official site.

- [blood](https://blood-lang.org) <a href="https://blood-lang.org"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/anomalyco/blood"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A stupidly fast language for building anything. Native and WASM, ownership without a GC or lifetimes, typed effects, built-in property tests and model checking.

## Editor support

- [tree-sitter-blood](https://github.com/anomalyco/tree-sitter-blood) <a href="https://github.com/anomalyco/tree-sitter-blood"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Tree-sitter grammar for Blood (generated parser mirror).
- [blood-textmate](https://github.com/anomalyco/blood-textmate) <a href="https://github.com/anomalyco/blood-textmate"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - TextMate grammar (`source.blood`) for syntax highlighting.

## Build and packaging

- [thorn](https://github.com/anomalyco/thorn) <a href="https://github.com/anomalyco/thorn"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Package manager and build system with JavaScript recipes, written in Blood.
- [thorn-packages](https://github.com/anomalyco/thorn-packages) <a href="https://github.com/anomalyco/thorn-packages"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - The default package registry for thorn.
- [casket](https://github.com/anomalyco/casket) <a href="https://github.com/anomalyco/casket"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Native build isolation for Linux and macOS, no daemon. Written in Blood.
- [bpack](https://github.com/anomalyco/bpack) <a href="https://github.com/anomalyco/bpack"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Build Linux OCI images from Dockerfiles without Docker, BuildKit or a daemon. Written in Blood.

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

Two browsers with their own engines, both written in Blood.

- [Blood Browser](https://bloodbrowser.context.dev) <a href="https://bloodbrowser.context.dev"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/context-dot-dev/blood-browser"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A headless browser in one 26 MB file for scraping and automation. HTML, Markdown, screenshots, Playwright, Puppeteer, Selenium and MCP.
- [Hemoglobin](https://www.hemoglobin.io) <a href="https://www.hemoglobin.io"><img src="assets/globe.svg" width="16" height="16" alt="Website"></a> <a href="https://github.com/G-man3207/Hemoglobin"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - A desktop browser built from scratch, with its own engine, built-in ad blocking and tabs you can share with AI agents. No Chromium, WebKit or Gecko.

## Community: apps

- [BloodDesk](https://github.com/Dafenxz0/blooddesk) <a href="https://github.com/Dafenxz0/blooddesk"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - Remote desktop in a ~1.4 MB binary. Browser, desktop and Android viewers, H.265/HDR10 GPU encode, its own WebRTC stack.

## Related

Not written in Blood, but part of the same stack.

- [Rune](https://github.com/anomalyco/rune) <a href="https://github.com/anomalyco/rune"><img src="assets/github.svg" width="16" height="16" alt="GitHub"></a> - GPU-drawn native UI framework (Rust). A Blood `ui` package is set to become "blood rune".

## Contributing

Read [contributing.md](contributing.md). Edit `data/entries.json`, then run `bun scripts/build.ts`.
