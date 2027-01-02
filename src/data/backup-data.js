export const BACKUP_FIELDS = ["userData", "added", "watchLog", "customTags", "programs", "labels", "deck", "feelPrefs", "seasonPrefs", "reviews", "pins", "cop", "lbSeen"];

const record = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const string = (value) => typeof value === "string";
const strings = (value) => Array.isArray(value) && value.every(string);
const records = (value) => Array.isArray(value) && value.every(record);
const validDate = (value) => string(value) && /^\d{4}-\d{2}-\d{2}$/.test(value);
const number = (value) => typeof value === "number" && Number.isFinite(value);
const optional = (value, valid) => value == null || valid(value);
const textFields = (value, fields) => fields.every((field) => optional(value[field], string));
const filmFields = (value) => record(value)
  && textFields(value, ["name", "edition", "poster", "backdrop", "logo", "lang", "addedAt", "lastWatched", "addedSince"])
  && ["genres", "directors", "writers", "dop", "music", "cast", "countries", "keywords", "views"].every((field) => optional(value[field], strings))
  && optional(value.rating, number) && optional(value.runtime, number);
const validCopy = (value) => record(value)
  && textFields(value, ["id", "format", "label", "note", "region", "purchased", "code"])
  && optional(value.package, (v) => string(v) || strings(v));

const validPrefs = (value) => record(value)
  && (value.custom === undefined || (records(value.custom) && value.custom.every((x) => string(x.id) && string(x.name))))
  && (value.names === undefined || (record(value.names) && Object.values(value.names).every(string)))
  && (value.hidden === undefined || strings(value.hidden));

const validOverride = (value) => record(value)
  && (value.tags === undefined || strings(value.tags))
  && (value.themesAdd === undefined || strings(value.themesAdd))
  && (value.themesOff === undefined || strings(value.themesOff))
  && (value.seasons === undefined || strings(value.seasons))
  && (value.countries === undefined || strings(value.countries))
  && (value.copies === undefined || (Array.isArray(value.copies) && value.copies.every(validCopy)))
  && textFields(value, ["note", "poster", "backdrop", "backdropPos", "logo", "digital"])
  && optional(value.match, filmFields) && optional(value.pinnedReview, validDate)
  && optional(value.rating, number);

const validFilmPick = (value) => record(value) && number(value.tmdb) && string(value.title)
  && (string(value.year) || number(value.year)) && optional(value.poster, string);
const validSlot = (value) => record(value) && optional(value.date, validDate) && optional(value.rating, number)
  && textFields(value, ["note", "credit", "poster"]) && optional(value.film, validFilmPick);

const validators = {
  userData: (value) => record(value) && Object.values(value).every(validOverride),
  added: (value) => records(value) && value.every((x) => filmFields(x) && string(x.name) && (string(x.year) || number(x.year))),
  watchLog: (value) => record(value) && Object.values(value).every((entries) => validDate(entries)
    || (records(entries) && entries.every((x) => validDate(x.date) && optional(x.rating, number)))),
  customTags: strings,
  programs: (value) => records(value) && value.every((x) => string(x.id) && string(x.a) && string(x.b)),
  labels: strings,
  deck: (value) => records(value) && value.every((x) => string(x.key) && string(x.added)),
  reviews: (value) => records(value) && value.every((x) => string(x.id) && string(x.key) && validDate(x.date) && string(x.text)
    && (x.status === "draft" || x.status === "posted") && optional(x.rating, number)),
  feelPrefs: validPrefs,
  seasonPrefs: validPrefs,
  pins: (value) => record(value) && Object.values(value).every(strings),
  cop: (value) => record(value) && Object.values(value).every(validSlot),
  lbSeen: (value) => record(value) && Object.values(value).every(string),
};

export function validateBackup(value) {
  if (!record(value)) throw new Error("The backup must contain a JSON object.");
  const present = BACKUP_FIELDS.filter((field) => Object.hasOwn(value, field));
  if (!present.length) throw new Error("The file doesn't contain any Shelf backup fields.");
  for (const field of present) if (!validators[field](value[field])) throw new Error(`The backup has invalid ${field} data.`);
  // Older backups omit fields added by later versions. Absence is not a request to clear them.
  return Object.fromEntries(present.map((field) => [field, value[field]]));
}

export function backupSummary(data) {
  return {
    films: new Set([...Object.keys(data.userData || {}), ...(data.added || []).map((f) => f.name + "|" + f.year)]).size,
    watches: Object.values(data.watchLog || {}).reduce((total, value) => total + (Array.isArray(value) ? value.length : value ? 1 : 0), 0),
    deck: data.deck?.length,
    reviews: data.reviews?.length,
    programs: data.programs?.length,
    ...(data.cop ? { cop: Object.values(data.cop).filter((u) => u.date).length } : {}),
  };
}
