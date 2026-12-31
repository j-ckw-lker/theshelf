# 2026-12-31 · Claude · Cover Flow: the poster tint changed twice

Branch `claude/project-thread-63ikw9`, base 83814d6. Jack, with a screen recording of Glasshouse's Cover Flow: "do you notice on some films the poster tint
delayed in adjusting?" Not merged; waits for "push".

- Cause: the light has two halves. Its colors (the canvas, `shine` in Flow.jsx) follow the film passing. Its strength (`--dim`, `--calm`) waited until you had
  been still for 160ms, then took 350ms. So a loud film first showed at the last film's strength, then dropped. Only films that differ much from their neighbor show it.
- Reproduced with the real posters: stepping from Before Sunrise's side to The Batman, the page went 15 → 93 → 76. Now 15 → 76, no overshoot.
- Fix: `FilmWash` gets the film passing, and the "film you stopped on" state is gone. A poster's color is also read as soon as its picture is ready, before
  it reaches the middle, so a film never read before doesn't change strength late either.
- Checked: new case in flows.cjs ("the light's strength changes with the film"), fails on main, passes in Chromium and WebKit; the other Cover Flow cases; `themes`
  and `library-flow` byte-identical in every look.
- Seen in the code, not touched: on a phone the Home banner uses the w1280 file, but its blur (`HomeWash`, `.hero-fill`) asks for w780, a second download
  that "Pick another"'s warming (`warmHero`) doesn't fetch.
