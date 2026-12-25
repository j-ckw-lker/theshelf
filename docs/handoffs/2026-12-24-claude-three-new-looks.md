# Three new looks, mockups only (Claude, Dec 24 2026)

Branch `claude/project-thread-6eks3k`. **Not approved, not for merging as is.** Jack asked for three fresh looks to pick from.

- **Matinee** (light + dark): ticket pink and red, Barlow Condensed. Home's info and buttons sit on a torn ticket, shelves are rolls of tickets, Library has an awning.
- **Drive-In** (dark only): the page is a fixed dusk sky, the banner dissolves into it. Shrikhand + Outfit.
- **Storyboard** (paper, dark = blueprint): numbered hand-drawn panels, Architects Daughter + Karla.

CSS only: tokens in `scripts/gen-looks.py`, hand-written rules in `scripts/mock-looks.css` (appended to looks.css), entries in `looks.js` / `registry.js`. No component changes.
Pictures: project files `new-looks/`.

If one is picked: move its rules into gen-looks.py, drop the others and their fonts, add accents, run the full harness (cover, logos, all looks before/after),
time scrolling (Matinee masks every shelf tile), check sheets, Theme tile, share cards and the intro. Tried and dropped: stars and a treeline in Drive-In (looked like dust and grass over posters).
