# 2027-01-01 · Claude · Year in review: the facts as rows

Same branch, base a1d12b7. Jack, with a screenshot of the paragraph under the numbers: "should be formatted more cleanly", push when done.

- The sentence run (busiest month, biggest day, hours, most rewatched, films added) is now a labeled list, the `.dl` the film page uses, so every look styles it already.
  The most rewatched row opens the film. It says "4 watches", not "4 times": the number counts every watch that year, not only the rewatches.
- Removed: `.link.inline`, which only that paragraph used. `.stat-lede` stays, Stats uses it.
- Checked: `year-review`, `stats` and `film-facts` in every look against main, only `year-review` differs. New case in flows.cjs. Not run: Safari's engine.
