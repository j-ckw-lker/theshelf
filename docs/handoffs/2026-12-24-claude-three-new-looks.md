# Three new looks, mockups only (Claude, Dec 24 2026)

Branch `claude/project-thread-6eks3k`. **Not approved, not for merging as is.** Jack asked for three fresh looks to pick from.

- **Matinee** (light + dark): ticket pink and red, Barlow Condensed. Home's info and buttons sit on a torn ticket, shelves are rolls of tickets, Library has an awning.
- **Drive-In** (dark only): the page is a fixed dusk sky, the banner dissolves into it. Shrikhand + Outfit.
- **Storyboard** (paper, dark = blueprint): numbered hand-drawn panels, Architects Daughter + Karla.

CSS only: tokens in `scripts/gen-looks.py`, hand-written rules in `scripts/mock-looks.css` (appended to looks.css), entries in `looks.js` / `registry.js`. No component changes.
Pictures: project files `new-looks/`.

If one is picked: move its rules into gen-looks.py, drop the others and their fonts, add accents, run the full harness (cover, logos, all looks before/after),
time scrolling (Matinee masks every shelf tile), check sheets, Theme tile, share cards and the intro. Tried and dropped: stars and a treeline in Drive-In (looked like dust and grass over posters).

## Round two (same night)
Jack pinned **Drive-In** (backlog, not approved to build) and asked for three more in its realm. Also CSS only, dark only:
- **Badlands**: rust sky, low sun and mesas fixed behind the page, Home centered. Caprasimo + Instrument Sans.
- **Outpost**: polar night with an aurora, Home's controls on a cut slab of ice. Michroma + Sora.
- **Lagoon**: banner sits on a waterline, the page gets darker the further you scroll. Bagel Fat One + Nunito Sans.
Badlands' sun had to go dim: at full brightness it swallowed links and captions. Its yellow links over the sun are still only 3.8:1.

## Round three (same night)
Jack: **Outpost and Drive-In are the contenders**; wants more that feel as polished as Soft Focus and Now Playing. CSS only, dark only:
- **Glasshouse**: no color of its own, the film's blurred banner/poster lights the page (`filmColor: "blur"`), frosted panel on Home, floating tab bar. Inter.
- **Reference**: hi-fi faceplate, hairlines, square corners, spec-plate row under the banner, one orange signal color. Geist.
- **Nightcap**: wine-dark, blush buttons, every shelf on its own soft card. Plus Jakarta Sans.
Sandbox browsers draw a sharp ghost of the page through a small `backdrop-filter` blur (it fades out near the edges there), so judge Glasshouse's tab bar on a real iPhone.
