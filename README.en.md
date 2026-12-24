# EarthOnline

[Apache License 2.0](LICENSE) · [Third-party notices](NOTICE.md)

A local-first personal planner for Windows with a Chinese interface, pixel-art dashboard, projects, daily check-ins, recovery tasks and editable progress tracking.

[Download the latest Windows ZIP](../../releases/latest) · [Chinese guide](使用说明.md) · [Data handling](PRIVACY.md)

Extract the entire Windows x64 ZIP to a writable folder and open **地球online.exe**. The bundle includes Node.js. Windows Edge handles the app window. The server listens on 127.0.0.1:17863.

- Paste a multi-day journal, numbered task list or reminder schedule. Import plain text from DOCX, Markdown or TXT. Review dates and proposed records before saving.
- Use the offline parser or explicitly choose a Chat Completions endpoint. The batch API sends the supplied text and parsing instructions. The coaching features can also send personal context when enabled.
- The home page includes copyable prompts for Codex, ChatGPT Work and DeepSeek Harness. Local clients can invoke earth_import over stdio MCP. Preview first. To commit, repeat the same input with its revision, preview ID and dry_run=false.
- Optional WebDAV sync encrypts personal data before upload. It uses a common baseline and strong ETags. Remote changes win conflicting fields and a local recovery copy is retained.
- Optional stable-channel GitHub updates verify a detached Ed25519 signature and install on the next launch. The public release channel needs no token. The Windows launcher and Node runtime are updated via full ZIP releases.

All three online features are disabled by default. The local SQLite database is not encrypted. Never distribute a used application folder. The demo screenshots contain fictional data.

For development, use Node.js 24 and run `node --no-warnings tests/release.mjs`. On Windows, place node.exe under runtime and run Build/build.ps1 to rebuild the desktop components.
