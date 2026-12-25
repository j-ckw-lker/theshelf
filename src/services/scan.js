// Reads a disc's barcode with the camera (Add a film). Loaded, with ZXing's EAN reader, only when you open the scanner.
import EAN13Reader from "@zxing/library/esm/core/oned/EAN13Reader.js";
import RGBLuminanceSource from "@zxing/library/esm/core/RGBLuminanceSource.js";
import BinaryBitmap from "@zxing/library/esm/core/BinaryBitmap.js";
import GlobalHistogramBinarizer from "@zxing/library/esm/core/common/GlobalHistogramBinarizer.js";

// Left to itself an iPhone hands over 640x480, where a barcode's bars are under a pixel wide until it's too close to focus.
const CAMERA = { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } };
const ZOOM = 2;          // where the camera can: hold the disc far enough away to focus and still fill the frame
const REST = 40;         // ms between looks, so the screen stays smooth
const FROZEN = 6000;     // a camera with no new picture for this long isn't coming back

const reader = new EAN13Reader();
// One look at a grey picture. Discs carry UPC-A (12 digits), which is EAN-13 with a leading zero.
function decode(grey, w, h) {
  try {
    const code = reader.decode(new BinaryBitmap(new GlobalHistogramBinarizer(new RGBLuminanceSource(grey, w, h)))).getText();
    return code.replace(/^0(?=\d{12}$)/, "");
  } catch { return null; }   // ZXing throws when there's nothing to read
}

// The part of the video the viewfinder shows (object-fit: cover), as it is or `turned` a quarter, for a disc held sideways.
function look(video, ctx, turned) {
  const { videoWidth: vw, videoHeight: vh, clientWidth: cw, clientHeight: ch } = video;
  if (!vw || !cw) return null;
  const k = Math.min(vw / cw, vh / ch), w = Math.round(cw * k), h = Math.round(ch * k);
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) { ctx.canvas.width = w; ctx.canvas.height = h; }
  ctx.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data, grey = new Uint8ClampedArray(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) grey[turned ? x * h + h - 1 - y : i] = (px[i * 4] + 2 * px[i * 4 + 1] + px[i * 4 + 2]) >> 2;
  return turned ? decode(grey, h, w) : decode(grey, w, h);
}

// Resolves with the barcode once two looks agree on it (one blurry look can read a wrong number). The camera is off by the time
// this settles, however it ends: read, failed, or called off through `signal` (then it resolves with null).
export async function scanBarcode(video, signal) {
  const stream = await navigator.mediaDevices.getUserMedia(CAMERA);
  try {
    if (signal.aborted) return null;
    const [track] = stream.getVideoTracks(), zoom = track.getCapabilities?.().zoom;
    if (zoom && zoom.min <= ZOOM && zoom.max >= ZOOM) await track.applyConstraints({ advanced: [{ zoom: ZOOM }] }).catch(() => {});
    if (signal.aborted) return null;
    video.srcObject = stream;
    video.play().catch(() => {});   // called off by leaving, or late: the loop below waits for pictures either way
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), seen = new Set();
    let at = -1, since = performance.now(), turned = true;
    while (!signal.aborted) {
      if (video.currentTime !== at) {
        at = video.currentTime; since = performance.now();
        const code = look(video, ctx, turned = !turned);
        if (code && seen.has(code)) { video.pause(); return code; }
        if (code) seen.add(code);
      } else if (performance.now() - since > FROZEN) throw new Error("The camera isn't sending a picture. Close The Shelf and open it again, or type the title.");
      await new Promise((r) => setTimeout(r, REST));
    }
    return null;
  } finally { stream.getTracks().forEach((t) => t.stop()); }
}
