# The Shelf — notes for coding agents

Read [CLAUDE.md](CLAUDE.md) before touching anything: it holds the architecture, Jack's working rules (side branches, nothing merges to
`main` until he says "push"), generated files (never hand-edit `src/theme/looks.css`), the title-logo pitfalls and the visual test harness.
Those rules apply to every agent, not just Claude. Work on your own branches; don't push to a branch another agent is using.
Never put API keys, tokens or the sync passphrase in code, commits or chat: they live in Vercel env vars.

## Cross-agent session handoff
Read [AGENT_HANDOFF.md](AGENT_HANDOFF.md) and recent `docs/handoffs/` entries at the start of each session. Add your own dated entry on your side branch after substantive work, and never treat another agent's unmerged branch as approved production code.
