# 2026-12-25: Claude: five new looks

- Branch `claude/project-thread-6eks3k`, on top of the deep clean (main 7b294fe). Jack, Dec 24, 10:35 PM Central: "build all five, run a deep clean on the code, and push when complete."
  The five: **Outpost, Drive-In, Glasshouse, Reference, Nightcap**. Not picked: Matinee, Storyboard, Badlands, Lagoon (mockup CSS in this branch's history, `scripts/mock-looks.css`; pictures in project files `new-looks/`).
- All dark only, no accent choices, no component changes. Everything is in `scripts/gen-looks.py`: tokens, a headline table (`TYPE`), rules shared by group, then a block per look.
  Also `looks.js` (names, status bar), `registry.js` (Theme page blurbs), `--long-title` in styles.css (how small a long film name gets on Home), and six font packages.
  Glasshouse uses the existing `filmColor: "blur"`, so Theme's Poster tint works in it.
- Checked: `cover` on all five (190 shots, read by eye); `cover` on the four current looks against main 71e787b: 222 of 228 byte-identical, the other six are the Theme page, which lists more looks now.
  `logos`, `intro`, `GLOW=strong` and Safari's engine on all five; `flows.cjs`; `npm test` 38 of 38.
- Scrolling, Safari's engine in the sandbox: Outpost's Library took 31 ms a frame against 19 for Colorfield. Its sky was redrawn on every frame (`will-change` alone didn't help). Drawn at a tenth
  of the size and scaled up: 23 ms, about the same as Drive-In. The other three are level with Colorfield. Launch time is the same in all.
- WebKit refuses to load port 4190 (a blocked port): it looks exactly like an app that never starts. Use 4173 or 4180.
- Size: looks.css grew by about 5 KB compressed.
- To judge on Jack's iPhone: Glasshouse's floating tab bar (a sandbox browser draws a sharp ghost through that blur) and scrolling in Outpost and Drive-In.
