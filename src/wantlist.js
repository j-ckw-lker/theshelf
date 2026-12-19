// Starting want list (from the original build); edits live in localStorage.
export const SEED_WANTLIST = [
  {"film":"Innerspace","year":"1987","label":"Arrow Limited Edition 4K","note":"New 4K from 35mm negative, Dante-approved, Dolby Vision. The headliner.","kind":"upgrade"},
  {"film":"Point Blank","year":"1967","label":"Criterion 4K","note":"Boorman-supervised restoration. Upgrade over your current copy.","kind":"upgrade"},
  {"film":"Top Gun","year":"1986","label":"40th Anniversary 4K Steelbook","note":"Clean upgrade, premium packaging.","kind":"upgrade"},
  {"film":"Bullet in the Head","year":"1990","label":"Arrow Limited Edition 4K","note":"The missing John Woo. Pairs with your Killer + Hard Boiled.","kind":"new"},
  {"film":"Bringing Out the Dead","year":"1999","label":"4K UHD","note":"The missing Scorsese. Schrader script, Nic Cage.","kind":"new"},
  {"film":"Audition","year":"1999","label":"Arrow Limited Edition 4K","note":"Miike. If you own Oldboy, you should own this. 160-page book.","kind":"new"},
  {"film":"The Elephant Man","year":"1980","label":"Criterion 4K","note":"Lynch. New 4K restoration with memoir readings.","kind":"new"},
  {"film":"Falling Down","year":"1993","label":"Arrow Limited Edition 4K","note":"Schumacher, Douglas, Duvall. In your wheelhouse.","kind":"new"},
  {"film":"Lawrence of Arabia","year":"1962","label":"4K UHD","note":"5\u2605 and you don't own it. The most cinematic film ever made.","kind":"gap"},
  {"film":"The Wizard of Oz","year":"1939","label":"Warner 4K","note":"5\u2605. Reference-disc Technicolor restoration.","kind":"gap"},
  {"film":"Stop Making Sense","year":"1984","label":"A24 4K","note":"5\u2605. Your highest-rated music doc, not owned.","kind":"gap"},
  {"film":"Incendies","year":"2010","label":"Criterion","note":"The one Villeneuve you don't own. 5\u2605.","kind":"gap"}
];

// One wishlist entry's identity on this device (title + year).
export const wantId = (w) => w.film + "|" + (w.year || "");
