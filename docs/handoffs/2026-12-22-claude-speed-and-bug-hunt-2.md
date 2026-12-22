# 2026-12-22 · Claude · Second speed test and bug hunt

Branch `claude/project-thread-3ld5ks`, base 0dc5d08. Jack asked for it once the day's queue had shipped. No stored-data change. Waiting for "push".

## Speed
Builds 2755fbc (before the speed pass), 44856a4 (after it) and 0dc5d08 (after the polish, WebKit and reorder work), same method, 4x CPU slowdown, median ms.
Compare only within the table; not an iPhone.

| Colorfield, 5 runs | 2755fbc | 44856a4 | 0dc5d08 |
|---|---|---|---|
| launch, app drawn | 1246 | 833 | 847 |
| open a film | 155 | 165 | 144 |
| Library tab | 164 | 194 | 163 |
| Library scroll, average frame | 36 | 33 | 29 |
| stalled signal, app drawn | 4979 | 1717 | 1676 |

Soft Focus and Now Playing (3 runs, 44856a4 against 0dc5d08) are within noise too; so is this branch against 0dc5d08 in Soft Focus (4 runs: launch 844 against 946,
Library scroll 33 against 40). The runs overlap, so none of these gaps is a claimed gain.

## Fixed (each reproduced on the live build first)
- **Title logo picked on the film page didn't show right.** `LogoTitleArt` kept what it knew of the last logo: from "Text only" the new logo never appeared,
  and a white logo picked after a black one was color-flipped, so black on dark. It is now keyed by the logo.
- **Tapping the tab you're on with two or more pages open** swapped the page on screen for a fresh copy, scrolled to the top, as it slid away. The stack is no
  longer cut before the slide (`leaving` is "page" or "all" in App.jsx); the two copies of that code are one.
- **Undo after removing a film** didn't put it back On deck. It returns to its old spot.
- **You's draft count** left out drafts for films you don't own, which the Reviews page lists.
- **Old builds piled up on the phone**: the service worker never dropped a deploy's scripts. It keeps the current build and the one before (`/saved-builds`
  in the shell cache); fonts and pictures are untouched. The first open after this ships only takes note, so clearing starts with the deploy after.
- Read in the code, not reproduced: a share-card poster that failed once stayed blank until restart; a draft's own date could be missing from its date chips on a film with
  many watches; Preferences named a "Digital only" filter that is called "Digital".

## Checked
- `npm test` 27 pass (new: old builds are dropped, the last two and fonts stay). `flows.cjs` 27 pass in both engines; four new cases, each fails on 0dc5d08.
- Before/after in Chromium: `themes` and `cover` ×6 looks and `logos` ×4 looks, byte-identical (266 shots). WebKit `themes` in Colorfield and Soft Focus: identical but for Soft
  Focus's Home, where the banner has two renderings at most 6/255 apart; 0dc5d08 flips between the same two, so `same` can fail there by chance.
- The new service worker in a real browser over four builds in a row: only two builds' files kept, and Stats opened offline.
- About 760 random taps, typing and tab switches over all looks, both engines: no crash, stuck page, locked scroll or overflow. (A throwaway script, not kept.)
- The "Leaving soon" WebKit drag test that missed once in the WebKit session passed.

## Left alone
- A renamed feel or season isn't saved if you leave without Save. Could be meant; ask Jack.
- One failed image load at launch sends color and logo measuring through `/api/img` until restart. Slower, not broken.
