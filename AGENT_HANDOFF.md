# The Shelf — cross-agent session handoff

This is the shared development journal for Jack, Claude Code and Codex. `AGENTS.md` and `CLAUDE.md` remain the authoritative architecture and workflow instructions; the journal records what actually happened in individual sessions.

## Start every session

1. Fetch `origin/main`, record the exact commit, read `AGENTS.md`, `CLAUDE.md` and the latest entries under `docs/handoffs/`.
2. Check relevant **unmerged** agent branches as well as `main`. A pending branch is not production; don't assume its decisions are approved or its code is live. Ask Jack if branch ownership or parallel work is ambiguous.
3. Work only on your own branch. Never merge, deploy, discard another agent's work or make destructive data/model changes without Jack's approval. The journal does not authorize any of these actions.
4. For visual changes, capture every look configuration before/after (`LOOKS_ALL` in `test/visual/shots.cjs`; 6 as of Dec 21), inspect the intended changes, run the harness diff and use byte comparison on unaffected PNGs. Reproduce bugs before fixing; title-logo work must use actual TMDB files.

## End every substantive session

Create an independent Markdown entry at `docs/handoffs/YYYY-MM-DD-agent-short-topic.md` on your **own** branch (e.g. `2026-12-18-codex-audit.md`). Use a unique suffix if there is more than one session on the same topic that day. Do not rewrite another agent's entry or use a shared mutable branch. Separate files keep concurrent changes from conflicting. A journal-only branch is fine when no app changes are needed. Push the side branch when access permits and tell Jack its name; **Jack decides when and whether to merge**. Until merged, direct the other agent to the branch/entry explicitly.

Every entry includes:

- Date, agent, base commit and branch/commit (or clearly say read-only/no commit).
- User-approved scope and decisions vs. proposals that still need approval.
- Changes made, paths touched and why; explicitly note production/data effects (if any).
- Reproduction, root cause, automated checks and visual screenshots/diffs, including any tests not run and why.
- Open questions, limitations, next safe task and branches to leave untouched.
- If a tested hypothesis was wrong, record it so the other agent does not repeat it.

**Public repository:** no secrets, passphrases, credentials, exported user data, private diagnostics, or personal details in handoff entries. Keep entries factual and brief. User data and app settings must never be changed to make an audit easier.

## Entries

All entries live in `docs/handoffs/`, named by date, agent and topic; read the newest ones first. The first one:


- [2026-12-18 — Codex: repository and product audit](docs/handoffs/2026-12-18-codex-audit.md)
