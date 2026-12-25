# 2026-12-24 · Claude · Scanner rebuilt, fourth bug hunt

Branch `claude/project-thread-amseki`, base 9374331. Jack: "run full test for bugs, scanner felt buggy", "ui starting freakin, scanner wasnt scanning efficiently". Waiting for "push".

## Scanner: what was wrong (each reproduced on 9374331)
- **It could barely see.** No resolution was asked for, and an iPhone's default is 640x480. With a fake camera at that size, a barcode under about a third of the picture's width never read. It also looked
  only twice a second, and never read a disc held sideways. Now 1080p, zoom 2 where the camera has it, about 15 looks a second, upright and turned by turns; two looks must agree.
- **The camera stayed on** if you left while the scanner was loading, if its code failed to load, or while the app was in the background. `scanBarcode` owns the stream and always stops it; it restarts on return.
- **Titles were mangled.** The database's real titles run on ("Mulholland Drive (Criterion Collection) (Blu-ray)  Criterion Collection  Mystery & Suspense"), which searched for "Mulholland Drive Collection Mystery & Suspense".
  Label words were cut out of film names: Broken Arrow became "Broken", Universal Soldier "Soldier". The title is now what comes before the disc talk (`cleanRetailTitle`, services/upc.js).
- **"Used up for today" after six scans.** The free database allows 6 a minute and 100 a day, both 429. The app now waits out the first by itself and says so; only the day's limit says "today".
- **The sheet flipped** camera, one line of text, empty search, result. The camera's picture now stays up until there is a result.
- A second scan of the same disc lost its packaging and your corrected title; "88 Films 4K" was read as six copies, and most labels left a stray note on the copy (`parseEdition`).

## Tried, not worth it
- zxing-wasm (416 KB gzipped): same reads as the JavaScript reader on 36 blurry/tilted/small cases. Pixels per bar decide it, not the decoder. We import only its EAN-13 reader now (14 KB gzipped, was about 460 KB raw),
  so the scanner is saved with the app and remembered discs scan offline. `@zxing/browser` and the BarcodeDetector path are gone.

## Checked
- `npm test` (new test/upc.test.mjs); 5 new `scan:` cases in flows.cjs, a stand-in camera, both engines. The rest of flows.cjs in both. About 900 random taps, all looks, both engines: clean.
- `themes` x 6 looks and `cover` (add-film, film, copy-sheet, library) x 6 looks: byte-identical to 9374331.
- Read everything shipped since af086a9 (launch, synopsis, Tonight, stars rail): no bugs found. The stars rail test used a mouse wheel WebKit lacks; fixed.
- **Not checked: a real iPhone camera.** Zoom and focus there are the open question; `ZOOM` in services/scan.js is the one knob.

## Notes
- `shelf-upc` (this device only) entries now hold title, year, edition; older ones still read.
- Scanning a film already on the shelf says so and stops. Adding the scanned disc to it as another copy would be a feature: ask Jack.
