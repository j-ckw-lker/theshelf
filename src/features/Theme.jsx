// Theme page (You → Theme): look tiles, appearance, accents.
import { Fragment, useMemo } from "react";
import { useWide } from "../hooks.js";
import { usePref } from "../data/prefs.js";
import { LOOKS, accentOf, flowColorOf, withAccent, TONES, GLOWS, FILM_TINTS, TONED, THEME_BLURBS, ACCENTS, LOOK_SWITCHES, useExtras, lookPalette, useLookId } from "../theme/registry.js";
import { Icon, I } from "../components/Icon.jsx";
import { SegRow, Switch } from "../components/controls.jsx";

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
  const [current, setLook] = useLookId();
  const [tone, setTone] = usePref("shelf-catalog-tone", "light");
  const [accents, setAccents] = usePref("shelf-accents", "");
  const [titles, setTitles] = usePref("shelf-title-style", "logo");
  const [glow, setGlow] = usePref("shelf-glow", "off");
  const [tint, setTint] = usePref("shelf-film-tint", FILM_TINTS.default);
  const [extras, setExtra] = useExtras();
  const darkable = !TONED.has(current) || tone !== "light";   // the glow only shows on dark pages
  // Each look's colors and type, read from its own CSS so the swatches can't drift from the real thing.
  const palettes = useMemo(() => {
    const out = {};
    Object.keys(LOOKS).forEach((k) => { out[k] = lookPalette(k); if (TONED.has(k)) out[k + "-dark"] = lookPalette(k + "-dark"); });
    return out;
  }, [accents, extras.join()]);   // eslint-disable-line react-hooks/exhaustive-deps
  const name = (k) => LOOKS[k].name;
  const wide = useWide(), system = wide ? "computer" : "phone";
  const shapes = [["Rounded", false], ["Squared off", true]].map(([label, sharp]) => [label, Object.keys(LOOKS).filter((k) => !!LOOKS[k].sharp === sharp && (LOOKS[k].wide || !wide))]).filter(([, looks]) => looks.length);
  return (
    <div className="page theme-page">
      <div className="page-head"><h1>Theme</h1></div>
      <section>
        <div className="section-label caps pref-sec">Looks</div>
        <p className="muted theme-blurb">Collage and year-in-review cards can also wear the retired looks.{wide && " Your phone has more themes, and keeps its own choice."}</p>
        {shapes.map(([label, looks]) => (
          <Fragment key={label}>
            {shapes.length > 1 && <h3 className="theme-shape">{label}</h3>}
            <div className="theme-grid">
              {looks.map((k) => {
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
          </Fragment>
        ))}
      </section>
      <section>
        <div className="section-label caps pref-sec">Adjust {name(current)}</div>
        <div className="you-group">
          {TONED.has(current) && (
            <div className="pref-cell pref-stack">
              <span>Appearance</span>
              <div className="seg" role="group" aria-label="Appearance">
                {TONES.map(([v, l]) => <button key={v} className={(TONES.some((t) => t[0] === tone) ? tone : "light") === v ? "on" : ""} aria-pressed={tone === v} onClick={() => setTone(v)}>{v === "auto" ? "Match " + system : l}</button>)}
              </div>
            </div>
          )}
          {ACCENTS[current] && (
            <div className="pref-cell">
              <span className="grow">Accent</span>
              <span className="np-dots" role="group" aria-label="Accent">
                {ACCENTS[current].map(([k, l, c]) => {
                  const on = (accentOf(current, accents) || ACCENTS[current][0][0]) === k;
                  return <button key={k} className={"np-dot" + (on ? " on" : "")} style={{ background: c }} aria-label={l} aria-pressed={on} onClick={() => setAccents(withAccent(accents, current, k))} />;
                })}
              </span>
            </div>
          )}
          {LOOK_SWITCHES[current]?.filter((s) => !(wide && s[2] === "phone")).map(([k, l]) => <Switch key={k} label={l} on={extras.includes(k)} onChange={(v) => setExtra(k, v)} />)}
          {["blur", "flat"].includes(flowColorOf(LOOKS[current])) && <SegRow label="Poster tint" value={tint} options={FILM_TINTS.options} onChange={setTint} />}
          {darkable && <SegRow label="Glow" value={GLOWS.some((g) => g[0] === glow) ? glow : "off"} options={GLOWS} onChange={setGlow} />}
          <SegRow label="Film titles" value={titles === "text" ? "text" : "logo"} options={[["logo", "Logo"], ["text", "Type"]]} onChange={setTitles} />
        </div>
        <p className="foot pref-foot">{TONED.has(current) ? `Match ${system} follows your ${system}'s dark mode. ` : ""}{darkable ? "Glow lights the edges of posters and chips in the accent color, on dark pages only. " : ""}{["blur", "flat"].includes(flowColorOf(LOOKS[current])) ? (LOOKS[current].filmColor ? "Poster tint washes Home, film pages and Cover Flow in the film's colors. " : "Poster tint washes Cover Flow in each film's colors. ") : ""}{ACCENTS[current]?.some((a) => a[0] === "film") ? "The rainbow accent takes its color from the film on screen. " : ""}Type sets every film's name in the theme's own font instead of the studio logo. You can also pick a single film's title from its artwork sheet.</p>
      </section>
    </div>
  );
}
