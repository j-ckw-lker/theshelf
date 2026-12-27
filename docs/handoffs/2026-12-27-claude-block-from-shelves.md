# 2026-12-27, Claude: block a film from Home's shelves

Same branch as today's Home and collage work (`claude/project-thread-458jvp`). Jack asked for it and for everything to be pushed when done.

- Hold any poster → Block from shelves (or Unblock), with Undo in the toast. Preferences → Home lists blocked films once there are any.
- Stored as `offShelves: true` on the film's own overrides, so it syncs and backs up like the rest. Nothing existing changed shape.
- Only the dealt rows on Home drop it, pinned shelves and Deal three more included. See all, the shelf's count, Library, search, Tonight's pick and On deck still have it (Claude's reading of "shelves").
- `dealShelves` drops blocked films after its random draws, so the gap closes and nothing else moves. First try applied each shelf's usual minimum
  again, and blocking one Carpenter film took the whole four-film shelf away; now a shelf only sits out when it's down to one film.
- Cleanup: Removed from collection and the blocked list share one `FilmsCell` in Prefs.jsx.

Checked: unit tests; all flows in Chromium, the new one in WebKit too; before/after of Home, shelves, film page, Library and You in all 11 look configurations
(byte-identical), with Preferences and the hold menu the only changes. Not tried on a real iPhone.
