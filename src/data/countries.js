// Countries as TMDB codes them: ISO 3166-1, plus a few that no longer exist but still made films.
// The phone names the ISO ones. It gets the gone ones wrong (SU reads as Russia) and is long-winded about others.
const NAMES = {
  US: "US", GB: "UK", HK: "Hong Kong", MO: "Macao", PS: "Palestine", CD: "DR Congo", CG: "Congo",
  SU: "Soviet Union", XC: "Czechoslovakia", XG: "East Germany", YU: "Yugoslavia", AN: "Netherlands Antilles",
};
const CODES = [...Object.keys(NAMES), ...(
  "AD AE AF AG AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CF CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ "
  + "EC EE EG ER ES ET FI FJ FO FR GA GD GE GH GL GM GN GP GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ "
  + "LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MQ MR MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PT PW PY "
  + "QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW").split(" ")];

let regionNames = null;
export const countryName = (code) => {
  if (NAMES[code]) return NAMES[code];
  try { regionNames ||= new Intl.DisplayNames(["en"], { type: "region" }); return regionNames.of(code) || code; } catch { return code; }
};
// Every country there is to pick, by name.
export const allCountries = () => CODES.map((c) => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
// What to store when a film's countries are edited: nothing at all once they're back to TMDB's own.
export const countriesUpdate = (film, list) => {
  const same = list.length === film.tmdbCountries.length && list.every((c) => film.tmdbCountries.includes(c));
  return { countries: same ? undefined : list };
};
