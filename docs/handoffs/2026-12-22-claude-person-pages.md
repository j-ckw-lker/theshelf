# 2026-12-22 · Claude · A person's page opens on a picture

Jack picked this from three mockups and asked for it to be built and pushed. Binned from the same batch: one heading style on film pages, Diary month pictures.

- `ListPage` (features/Library.jsx): for a person, the banner of your top-rated film of theirs (last watched breaks a tie), its name in the corner,
  the person's photo and name where the banner fades out. It reuses the film page's banner rules (`.film-hero`). Labels and Home shelves stay plain, and so does
  a person none of whose films has a banner.
- Also live just before this: Diary's Posters view. The Library's `content-visibility` padding had moved the day badges off their posters; the rule now skips `.diary-wall`.
- New: `person` screen in shots.cjs, two flows in flows.cjs.
- Not checked on Jack's iPhone.
