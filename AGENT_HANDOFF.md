# The Shelf — cross-agent session handoff

This is the shared development journal for Jack, Claude Code and Codex. `AGENTS.md` and `CLAUDE.md` remain the authoritative architecture and workflow instructions; the journal records what actually happened in individual sessions.

## Start every session

1. Fetch `origin/main`, record the exact commit, read `AGENTS.md`, `CLAUDE.md` and the latest entries under `docs/handoffs/`.
2. Check relevant **unmerged** agent branches as well as `main`. A pending branch is not production; don't assume its decisions are approved or its code is live. Ask Jack if branch ownership or parallel work is ambiguous.
3. Work only on your own branch. Never merge, deploy, discard another agent's work or make destructive data/model changes without Jack's approval. The journal does not authorize any of these actions.
4. For visual changes, capture every look configuration before/after (`LOOKS_ALL` in `test/visual/shots.cjs`; 5 as of Dec 31), inspect the intended changes, run the harness diff and use byte comparison on unaffected PNGs. Reproduce bugs before fixing; title-logo work must use actual TMDB files.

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

## Where things stand (Dec 31, 2026)

- The laptop layout (windows 1000px and wider) is on `main`, with editing several films at once from its list.
- Everything built so far is on `main` and live, the Dec 25 deep clean and the five new looks included.
- Four looks live: Colorfield (default), Soft Focus, Now Playing, Glasshouse. Glasshouse has switches for a serif, liquid glass, bubbles and more (first built as a look of its own, Royale). Retired ones are in `archive/looks/`, most still on share cards.
- Cut or binned by Jack, don't bring back: Wishlist, Store mode, "Limited" packaging, a landscape mode, the Log a watch button on film pages, drafts on the Reviews page.
- Speed and bugs were last checked on Dec 23, over everything shipped up to then.
- Not confirmed on Jack's iPhone yet: Dec 22's film page changes, the You, Reviews and person banners, Dec 23's Library scrolling fix, the first-open stutter fix, the rebuilt scanner (Dec 24), Cover Flow (Dec 25), and the five new looks (Glasshouse's tab bar blur above all).
- Open question: 36 films' bundled data lacks fall 2026 watches (see the Dec 23 entry). A data change, so ask first.

Update this section when a session changes any of it.

## Entries

All entries live in `docs/handoffs/`, named by date, agent and topic; read the newest ones first. One line per day:

- **2027-01-02:** [several films in one day](docs/handoffs/2027-01-02-claude-same-day-order.md).
- **2027-01-01:** [half-blank film pages](docs/handoffs/2027-01-01-claude-half-blank-film-pages.md), [pinned reviews](docs/handoffs/2027-01-01-claude-pinned-reviews.md), [year facts as rows](docs/handoffs/2027-01-01-claude-year-facts.md), [the new year in review](docs/handoffs/2027-01-01-claude-new-year-review.md)
- **2026-12-31:** [Cover Flow tint lag](docs/handoffs/2026-12-31-claude-cover-flow-tint-lag.md), [reorder pinned shelves](docs/handoffs/2026-12-31-claude-reorder-pinned-shelves.md), [five looks cut, bigger film line](docs/handoffs/2026-12-31-claude-cut-five-looks.md), [laptop mockups](docs/handoffs/2026-12-31-claude-laptop-mockups.md), [laptop layout](docs/handoffs/2026-12-31-claude-laptop-layout.md), [bulk edit, mouse drag, blank posters](docs/handoffs/2026-12-31-claude-laptop-bulk-edit.md), [Royale, then Glasshouse's switches](docs/handoffs/2026-12-31-claude-royale.md)
- **2026-12-30:** [double feature layouts](docs/handoffs/2026-12-30-claude-double-feature-layouts.md), [poster tint](docs/handoffs/2026-12-30-claude-poster-tint.md), [Glasshouse evened out](docs/handoffs/2026-12-30-claude-glasshouse-even.md), [late wall posters](docs/handoffs/2026-12-30-claude-late-wall-posters.md), [deck: no day limit](docs/handoffs/2026-12-30-claude-deck-no-limit.md)
- **2026-12-28:** [edit a film's country](docs/handoffs/2026-12-28-claude-edit-country.md)
- **2026-12-27:** [Home stays still, first watches](docs/handoffs/2026-12-27-claude-home-still-first-watches.md), [block from shelves](docs/handoffs/2026-12-27-claude-block-from-shelves.md)
- **2026-12-25:** [deep clean](docs/handoffs/2026-12-25-claude-deep-clean.md), [five new looks](docs/handoffs/2026-12-25-claude-five-new-looks.md), [accents and a calmer Drive-In](docs/handoffs/2026-12-25-claude-accents-drive-in.md), [Cover Flow](docs/handoffs/2026-12-25-claude-cover-flow.md), [year card](docs/handoffs/2026-12-25-claude-year-card.md), [Glasshouse second light](docs/handoffs/2026-12-25-claude-glasshouse-second-light.md)
- **2026-12-24:** [tonight bias](docs/handoffs/2026-12-24-claude-tonight-bias.md), [stars rail](docs/handoffs/2026-12-24-claude-stars-rail.md), [scanner](docs/handoffs/2026-12-24-claude-scanner.md), [three new looks, mockups](docs/handoffs/2026-12-24-claude-three-new-looks.md)
- **2026-12-23:** [speed and bug hunt 3](docs/handoffs/2026-12-23-claude-speed-and-bug-hunt-3.md), [first open stutter](docs/handoffs/2026-12-23-claude-first-open-stutter.md), [synopsis ready](docs/handoffs/2026-12-23-claude-synopsis-ready.md), [launch tab bar](docs/handoffs/2026-12-23-claude-launch-tab-bar.md), [launch black, measured](docs/handoffs/2026-12-24-claude-launch-black.md), [launch from the saved copy](docs/handoffs/2026-12-24-claude-launch-saved-first.md), [launch tab bar, second try](docs/handoffs/2026-12-24-claude-launch-tab-bar-2.md), [title logos saved ahead](docs/handoffs/2026-12-24-claude-logos-ahead.md)
- **2026-12-22:** [bug hunt](docs/handoffs/2026-12-22-claude-bug-hunt.md), [deck page reorder](docs/handoffs/2026-12-22-claude-deck-page-reorder.md), [deck watched](docs/handoffs/2026-12-22-claude-deck-watched.md), [faster taps](docs/handoffs/2026-12-22-claude-faster-taps.md), [film data](docs/handoffs/2026-12-22-claude-film-data.md), [person pages](docs/handoffs/2026-12-22-claude-person-pages.md), [polish cleanup](docs/handoffs/2026-12-22-claude-polish-cleanup.md), [small fixes](docs/handoffs/2026-12-22-claude-small-fixes.md), [smooth loading](docs/handoffs/2026-12-22-claude-smooth-loading.md), [speed and bug hunt 2](docs/handoffs/2026-12-22-claude-speed-and-bug-hunt-2.md), [speed](docs/handoffs/2026-12-22-claude-speed.md), [sync lost edits](docs/handoffs/2026-12-22-claude-sync-lost-edits.md), [theme polish](docs/handoffs/2026-12-22-claude-theme-polish.md), [unlogged watches](docs/handoffs/2026-12-22-claude-unlogged-watches.md), [webkit](docs/handoffs/2026-12-22-claude-webkit.md)
- **2026-12-21:** [cult of personality](docs/handoffs/2026-12-21-claude-cult-of-personality.md), [deck drag ends](docs/handoffs/2026-12-21-claude-deck-drag-ends.md)
- **2026-12-20:** [cleanup trim](docs/handoffs/2026-12-20-claude-cleanup-trim.md), [code review](docs/handoffs/2026-12-20-claude-code-review.md), [cold start intro](docs/handoffs/2026-12-20-claude-cold-start-intro.md), [cut store mode](docs/handoffs/2026-12-20-claude-cut-store-mode.md), [drop limited](docs/handoffs/2026-12-20-claude-drop-limited.md), [evening small changes](docs/handoffs/2026-12-20-claude-evening-small-changes.md), [format pills](docs/handoffs/2026-12-20-claude-format-pills.md), [glow setting](docs/handoffs/2026-12-20-claude-glow-setting.md), [halation pass](docs/handoffs/2026-12-20-claude-halation-pass.md), [pin reorder](docs/handoffs/2026-12-20-claude-pin-reorder.md), [pinned filters](docs/handoffs/2026-12-20-claude-pinned-filters.md), [poster framing](docs/handoffs/2026-12-20-claude-poster-framing.md), [share studio](docs/handoffs/2026-12-20-claude-share-studio.md), [tonight 2](docs/handoffs/2026-12-20-claude-tonight-2.md), [tonight meta line](docs/handoffs/2026-12-20-claude-tonight-meta-line.md)
- **2026-12-19:** [app split](docs/handoffs/2026-12-19-claude-app-split.md), [sync hardening](docs/handoffs/2026-12-19-claude-sync-hardening.md), [api reliability](docs/handoffs/2026-12-19-codex-api-reliability.md), [stability sprint](docs/handoffs/2026-12-19-codex-stability-sprint.md), [sync first connect](docs/handoffs/2026-12-19-codex-sync-first-connect.md), [tmdb discovery](docs/handoffs/2026-12-19-codex-tmdb-discovery.md)
- **2026-12-18:** [audit](docs/handoffs/2026-12-18-codex-audit.md)
