# 2026-12-22 · Claude · The app in Safari's engine (WebKit)

Branch `claude/project-thread-9n5jfn`, base 2734b48, main merged in. Jack asked for it ("definitely 1 & 2"). Jack said "push". No stored-data change.

## WebKit now runs in the sandbox
- `test/visual/get-webkit.sh` (once per sandbox), then `ENGINE=webkit` in front of `shots.cjs` or `flows.cjs`. Playwright's download host is blocked, so it
  comes from Microsoft's official Playwright image. WebKit 26.6, Linux build: same CSS, layout and JavaScript as an iPhone; not iOS.
- Limits: touches are handed to the page as events (its own scrolling and taps don't follow), no home-screen app, notch, keyboard, share sheet or
  Low Power Mode. This build ignores the mouse wheel on any page whose `<html>` sets `overscroll-behavior`, even a bare one: not an app bug (`wheel` in engine.cjs).
- Shots from the two engines differ in text rendering; compare WebKit with WebKit.

## Fixed
- `useDragReorder`: auto-scroll moved a fixed distance per frame, so at 20 frames a second it ran at a third of the speed. Now per unit of time.
- Soft Focus poster tint: the 60px blur was redone on every frame of a scroll, about 3x the frame time of tint off in WebKit (software-drawn, so the ratio
  is the finding, not the milliseconds). Now blurred at a tenth of the size and scaled up: same cost as off, pixels within 2 of 255.
- Empty rating stars: found here too, but the theme polish thread shipped the same fix first; theirs is kept.
- An empty date box was a blank rectangle in WebKit. `DateField` (controls.jsx) shows "Pick a date" or the date, with the real input on top; replaces the iOS date CSS.
- Harness: `tab` awaits its click, and the On deck tests wait for the page to finish sliding in. Both raced on a slow machine and looked like lost taps.

## Checked
- WebKit: `flows.cjs`, all cover screens in Colorfield and Soft Focus, 15 in the other looks, `logos` and `intro` ×6, On deck shelf and both chip rows dragged,
  backup download, real service worker (new deploy, slow signal, server gone).
- The 560 real title logos measured in both engines: 541 the same, 19 on a threshold; the four whose dark-banner treatment could differ were looked at.
- Chromium before/after ×6 looks: only the copy, log and challenge sheets differ. `npm test` passes.
- One WebKit drag test ("Leaving soon") missed once with the machine overloaded; 32 repeats under the same load passed. Unexplained.
