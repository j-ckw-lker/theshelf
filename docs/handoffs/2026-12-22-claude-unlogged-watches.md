# 2026-12-22 · Claude · Unlogged Letterboxd watches stay gone

Branch `claude/project-thread-8gaqlh`, on top of main 2755fbc. Not merged. Jack approved the storage addition ("yep", Dec 22).

- Cause: each device kept its own list of Letterboxd entries it had handled, so one that hadn't read an entry yet added back a watch you'd unlogged elsewhere.
- Now the list syncs: new field `lbSeen`, `{ entry id: "film@date" }`, everything in the feed plus 350 older. Existing watches are not touched.
- If two devices read the same entry before hearing from each other, the merge knows a watch only one of them still has was unlogged.
- The old per-device list is read once so earlier unlogs carry over (at the next feed check, at most 30 minutes after updating). It replaces
  `shelf-lb-feed.brought` from the bug hunt; `hasPersonalData` reads `lbSeen` instead.
- Limit: a device still on an older build keeps its own list, so it can bring a watch back until it updates.
- Checked: five new two-device cases in `test/sync-client.test.mjs` (four fail on the previous build; the fifth guards that wanted watches stay),
  full `npm test`, `flows.cjs`, and `themes` in all six looks byte-identical.
