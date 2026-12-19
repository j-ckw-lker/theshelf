export const BACKUP_FIELDS = ["userData", "added", "want", "watchLog", "customTags", "programs", "labels", "deck", "feelPrefs", "seasonPrefs"];

const record = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const string = (value) => typeof value === "string";
const strings = (value) => Array.isArray(value) && value.every(string);
const records = (value) => Array.isArray(value) && value.every(record);
const validDate = (value) => string(value) && /^\d{4}-\d{2}-\d{2}$/.test(value);

const validPrefs = (value) => record(value)
  && (value.custom === undefined || (records(value.custom) && value.custom.every((x) => string(x.id) && string(x.name))))
  && (value.names === undefined || (record(value.names) && Object.values(value.names).every(string)))
  && (value.hidden === undefined || strings(value.hidden));

const validOverride = (value) => record(value)
  && (value.tags === undefined || strings(value.tags))
  && (value.themesAdd === undefined || strings(value.themesAdd))
  && (value.themesOff === undefined || strings(value.themesOff))
  && (value.copies === undefined || records(value.copies))
  && (value.rating === undefined || (typeof value.rating === "number" && Number.isFinite(value.rating)));

const validators = {
  userData: (value) => record(value) && Object.values(value).every(validOverride),
  added: (value) => records(value) && value.every((x) => string(x.name) && (string(x.year) || typeof x.year === "number")),
  want: (value) => records(value) && value.every((x) => string(x.film) && (x.year === undefined || string(x.year) || typeof x.year === "number")),
  watchLog: (value) => record(value) && Object.values(value).every((entries) => validDate(entries)
    || (records(entries) && entries.every((x) => validDate(x.date) && (x.rating === undefined || (typeof x.rating === "number" && Number.isFinite(x.rating)))))),
  customTags: strings,
  programs: (value) => records(value) && value.every((x) => string(x.id) && string(x.a) && string(x.b)),
  labels: strings,
  deck: (value) => records(value) && value.every((x) => string(x.key) && string(x.added)),
  feelPrefs: validPrefs,
  seasonPrefs: validPrefs,
};

const empty = (field) => field === "userData" || field === "watchLog" ? {} : field === "feelPrefs" || field === "seasonPrefs"
  ? { custom: [], names: {}, hidden: [] } : [];

export function validateBackup(value) {
  if (!record(value)) throw new Error("The backup must contain a JSON object.");
  const present = BACKUP_FIELDS.filter((field) => Object.hasOwn(value, field));
  if (!present.length) throw new Error("The file doesn't contain any Shelf backup fields.");
  for (const field of present) if (!validators[field](value[field])) throw new Error(`The backup has invalid ${field} data.`);
  return Object.fromEntries(BACKUP_FIELDS.map((field) => [field, Object.hasOwn(value, field) ? value[field] : empty(field)]));
}

export function backupSummary(data) {
  return {
    films: Object.keys(data.userData).length + data.added.length,
    watches: Object.values(data.watchLog).reduce((total, value) => total + (Array.isArray(value) ? value.length : value ? 1 : 0), 0),
    wishlist: data.want.length,
    deck: data.deck.length,
    programs: data.programs.length,
  };
}
