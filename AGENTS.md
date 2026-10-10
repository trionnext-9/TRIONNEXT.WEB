# AGENTS.md

กฎทั้งหมดสำหรับ AI coding agent (Copilot, Cursor, Codex, Claude ฯลฯ) อยู่ใน **[CLAUDE.md](./CLAUDE.md)** — อ่านไฟล์นั้นก่อนเริ่มงานทุกครั้ง

ลำดับการอ่าน:
1. `CLAUDE.md` — กฎเหล็กและ conventions
2. `docs/progress.md` — ทำถึงไหนแล้ว
3. ไฟล์ใน `docs/` ตามที่ prompt ระบุ
4. Prompt ปัจจุบันใน `prompts/`

คำสั่งมาตรฐาน:
```bash
pnpm install
pnpm dev            # รันทุก app (web :3000, admin :3001, api :4000, worker)
pnpm db:migrate     # prisma migrate dev
pnpm db:seed
pnpm lint && pnpm typecheck && pnpm test
pnpm test:e2e       # Playwright
```

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
