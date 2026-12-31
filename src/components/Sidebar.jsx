// The wide layout's sidebar, in place of the tab bar: the tabs, plus two slots the Library fills through a portal
// (its search box, there on every tab, and its filters, there on its own), so what they hold stays the Library's.
import { Icon } from "./Icon.jsx";
import { lookOf, useLookId } from "../theme/registry.js";

export function Sidebar({ tabs, tab, onTab, searchSlot, filterSlot }) {
  const { brand } = lookOf(useLookId()[0]);
  return (
    <nav className="side" aria-label="Sections">
      <div className="side-brand hero-top"><span className="brand">{brand[0]} <em>{brand[1]}</em></span></div>
      <div className="side-search" ref={searchSlot} />
      {tabs.map(([k, l, ic]) => (
        <button key={k} className={"side-tab" + (tab === k ? " on" : "")} aria-current={tab === k ? "page" : undefined} onClick={() => onTab(k)}>
          <Icon d={ic} size={20} sw={tab === k ? 2 : 1.7} />{l}
        </button>
      ))}
      <div className="side-filters" ref={filterSlot} hidden={tab !== "library"} />
    </nav>
  );
}
