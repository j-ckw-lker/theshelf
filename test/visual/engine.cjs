// Which browser the harness drives: Chromium, or Safari's engine with ENGINE=webkit (get it once with test/visual/get-webkit.sh).
// It is WebKit's Linux build: same layout, CSS and JavaScript as an iPhone, but not iOS itself (no home-screen app, notch, keyboard or real finger).
const pw = require('playwright');
const webkit = process.env.ENGINE === 'webkit';
const launch = () => (webkit ? pw.webkit.launch({ executablePath: process.env.WEBKIT || '/tmp/shelf-webkit/ms-playwright/webkit/pw_run.sh' }) : pw.chromium.launch());

// A finger on the glass: touch('touchStart' | 'touchMove' | 'touchEnd', x, y). Chromium gets real input; WebKit can only be handed the events, sent to the
// element the finger landed on as iOS does, so there the browser's own scrolling and taps don't follow from them.
async function finger(p) {
  if (!webkit) { const cdp = await p.context().newCDPSession(p); return (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); }
  return (type, x, y) => p.evaluate(([type, x, y]) => {
    if (type === 'touchStart') window.__finger = document.elementFromPoint(x, y);
    const target = window.__finger, on = type === 'touchEnd' ? [] : [{ identifier: 1, target, clientX: x, clientY: y, pageX: x, pageY: y }];
    const e = new Event(type.toLowerCase(), { bubbles: true, cancelable: true, composed: true });   // this build won't let a page construct a Touch
    target.dispatchEvent(Object.assign(e, { touches: on, targetTouches: on, changedTouches: on }));
  }, [type, x, y]);
}
// Scroll a tab. WebKit's Linux build ignores the mouse wheel on any page whose <html> sets overscroll-behavior (a bare test page too); an iPhone doesn't.
const wheel = (p, dy) => (webkit ? p.evaluate((dy) => window.scrollBy(0, dy), dy) : p.mouse.wheel(0, dy));
module.exports = { webkit, launch, finger, wheel };
