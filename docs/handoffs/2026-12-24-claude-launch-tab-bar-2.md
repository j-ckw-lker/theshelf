# 2026-12-24: Claude: launch timed on the iPhone; the tab bar flash, second try

- Jack's recording of a launch on c8e0fc1, against last night's (one launch each): app opening to the page color 0.7 s, was 1.7; to the mark rising 0.8 s, was 2.1.
- The box-shadow fix (4645ae4) did not hold: the bottom of the tab bar still shows for 1 frame (was 9), cut off at the same line. So the idea that the intro
  merely stopped short was incomplete: iOS shows the bar past what's laid over it. Why exactly isn't known, and it doesn't happen in the sandbox.
- Now the app itself is `visibility: hidden` until the rise is done (`html[data-intro=""] #root`; index.html sets `data-intro="over"` then, or on a tap), so there
  is nothing to show, whatever iOS does. It gets 300 ms to draw before the intro fades. The box-shadow is gone.
- `shots.cjs intro`: `--intro-under` (replaces `--intro-short`) takes the intro away in its first frame. Live build: the whole Home screen. This one: one flat color.
- Checked: `intro` in all 6 look/tone combinations, the 42 ordinary frames byte-identical to live; Glow Strong; Safari's engine in two looks; tap to skip; `npm test`; `flows.cjs`.
- SHIPPED Dec 24 at Jack's "push": main be6b3c2, live per version.json. Confirmed by his recording that night, see the follow-up.

## Follow-up (Dec 24, 10:13 PM): Jack's 33 s recording on the iPhone (launch, Shuffle, Library, film pages), read as stills
- Tab bar flash: gone in every launch frame. Confirmed fixed.
- This launch was slow again: 2.05 s of black, 2.3 s to the mark (that morning 0.7 and 0.8). Low Power Mode was on (yellow battery). Cause not established.
- Titles arrive late the first time a film is shown: "When Harry Met Sally" had no title for about 0.6 s after Shuffle, then its name, then the logo; MaXXXine's page the same.
  Posters are saved ahead (data/chores.js), logos and banners aren't. All 560 logos at w500 are about 32 MB (sample of 60). Proposed to Jack, nothing built.
- A hard fling in the Library leaves the wall blank for 0.18 and 0.27 s: iOS scrolls faster than it draws. Low Power Mode may add to it.
