// Theme page (You → Theme): look tiles, appearance, accents.
import { useMemo } from "react";
import { LOOK_ACCENTS } from "../theme/accents.js";
import { usePref } from "../data/prefs.js";
import { LOOKS, accentOf, withAccent, TONES, TONED, THEME_GROUPS, THEME_BLURBS, NP_ACCENTS, lookPalette } from "../theme/registry.js";
import { Icon, I } from "../components/Icon.jsx";
import { SegRow } from "../components/controls.jsx";

function ThemeSwatch({ p, className = "" }) {
  return (
    <span className={"tt-prev " + className} style={{ background: p.bg, color: p.ink }} aria-hidden="true">
      <span className="tt-aa" style={{ fontFamily: p.disp }}>Aa</span>
      <span className="tt-pill" style={{ background: p.accBg }} />
      <span className="tt-line" style={{ background: p.acc }} />
      <span className="tt-line short" style={{ background: p.dim }} />
    </span>
  );
}
export function ThemePage() {
  const [look, setLook] = usePref("shelf-look", "archive");
  const [tone, setTone] = usePref("shelf-catalog-tone", "light");
  const [colors, setColors] = usePref("shelf-theme", "mix");
  const [npAccent, setNpAccent] = usePref("shelf-np-accent", "green");
  const [accents, setAccents] = usePref("shelf-accents", "");
  const [titles, setTitles] = usePref("shelf-title-style", "logo");
  const current = LOOKS[look] ? look : "archive";
  // Each look's colors and type, read from its own CSS so the swatches can't drift from the real thing.
  const palettes = useMemo(() => {
    const out = {};
    Object.keys(LOOKS).forEach((k) => { out[k] = lookPalette(k); if (TONED.has(k)) out[k + "-dark"] = lookPalette(k + "-dark"); });
    return out;
  }, [npAccent, colors, accents]);
  const name = (k) => LOOKS[k].name.replace(" (original)", "");
  return (
    <div className="page theme-page">
      <div className="page-head"><h1>Theme</h1></div>
      {THEME_GROUPS.map(([title, blurb, keys]) => (
        <section key={title}>
          <div className="section-label caps pref-sec">{title}</div>
          <p className="muted theme-blurb">{blurb}</p>
          <div className="theme-grid">
            {keys.filter((k) => LOOKS[k]).map((k) => {
              const on = current === k;
              return (
                <button key={k} className={"theme-tile" + (on ? " on" : "")} aria-pressed={on} onClick={() => setLook(k)}>
                  <span className="tt-frame">
                    <ThemeSwatch p={palettes[k]} />
                    {TONED.has(k) && <ThemeSwatch p={palettes[k + "-dark"]} className="tt-dark" />}
                    {on && <span className="tt-check"><Icon d={I.check} size={12} sw={3} /></span>}
                  </span>
                  <span className="tt-name">{name(k)}</span>
                  <span className="tt-blurb">{THEME_BLURBS[k]}{TONED.has(k) ? " · light & dark" : ""}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <section>
        <div className="section-label caps pref-sec">Adjust {name(current)}</div>
        <div className="you-group">
          {TONED.has(current) && (
            <div className="pref-cell pref-stack">
              <span>Appearance</span>
              <div className="seg" role="group" aria-label="Appearance">
                {TONES.map(([v, l]) => <button key={v} className={(TONES.some((t) => t[0] === tone) ? tone : "light") === v ? "on" : ""} aria-pressed={tone === v} onClick={() => setTone(v)}>{l}</button>)}
              </div>
            </div>
          )}
          {current === "archive" && <SegRow label="Colors" value={colors} options={[["mix", "Mix"], ["champagne", "Champagne"]]} onChange={setColors} />}
          {LOOK_ACCENTS[current] && (
            <div className="pref-cell">
              <span className="grow">Accent</span>
              <span className="np-dots" role="group" aria-label="Accent">
                {LOOK_ACCENTS[current].map(([k, l, c]) => {
                  const on = (accentOf(current, accents) || LOOK_ACCENTS[current][0][0]) === k;
                  return <button key={k} className={"np-dot" + (on ? " on" : "")} style={{ background: c }} aria-label={l} aria-pressed={on} onClick={() => setAccents(withAccent(accents, current, k))} />;
                })}
              </span>
            </div>
          )}
          {current === "nowplaying" && (
            <div className="pref-cell">
              <span className="grow">Accent</span>
              <span className="np-dots" role="group" aria-label="Accent">
                {NP_ACCENTS.map(([k, l, c]) => (
                  <button key={k} className={"np-dot" + (npAccent === k ? " on" : "")} style={{ background: c }} aria-label={l} aria-pressed={npAccent === k} onClick={() => setNpAccent(k)} />
                ))}
              </span>
            </div>
          )}
          <SegRow label="Film titles" value={titles === "text" ? "text" : "logo"} options={[["logo", "Logo"], ["text", "Type"]]} onChange={setTitles} />
        </div>
        <p className="foot pref-foot">{TONED.has(current) ? "Match phone follows your phone's dark mode. " : ""}Type sets every film's name in the theme's own font instead of the studio logo. You can also pick a single film's title from its artwork sheet.</p>
      </section>
    </div>
  );
}
