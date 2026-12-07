// Connector geometry extracted from src/components/canvas/MindMapCanvas.tsx
// so the icon is drawn with the app's real elbow routing. Re-extract if that
// file's bezierPoints / orthoPoints / elbowPath change.
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var shipped_helpers_exports = {};
__export(shipped_helpers_exports, {
  LEVEL_GAP: () => LEVEL_GAP,
  bezierPoints: () => bezierPoints,
  connectorPath: () => connectorPath,
  cubicPath: () => cubicPath,
  elbowPath: () => elbowPath,
  orthoPoints: () => orthoPoints,
  straightPath: () => straightPath
});
module.exports = __toCommonJS(shipped_helpers_exports);
const NODE_WIDTH = 200;
const LEVEL_SPACING = NODE_WIDTH + 80;
const LEVEL_GAP = LEVEL_SPACING - NODE_WIDTH;
const ELBOW_RADIUS = 14;
function bezierPoints(sx, sy, tx, ty, horizontal) {
  if (horizontal) {
    const mx = (sx + tx) / 2;
    return [sx, sy, mx, sy, mx, ty, tx, ty];
  }
  const my = (sy + ty) / 2;
  return [sx, sy, sx, my, tx, my, tx, ty];
}
function orthoPoints(sx, sy, tx, ty, dirX, dirY) {
  if (dirY !== 0) {
    const raw2 = sy + dirY * (LEVEL_GAP / 2);
    const my = dirY > 0 ? Math.min(raw2, ty) : Math.max(raw2, ty);
    return [sx, sy, sx, my, tx, my, tx, ty];
  }
  const raw = sx + dirX * (LEVEL_GAP / 2);
  const mx = dirX > 0 ? Math.min(raw, tx) : Math.max(raw, tx);
  return [sx, sy, mx, sy, mx, ty, tx, ty];
}
const n1 = (v) => Math.round(v * 10) / 10;
function elbowPath(pts, radius = ELBOW_RADIUS) {
  const n = pts.length / 2;
  if (n < 2) return "";
  let d = `M${n1(pts[0])},${n1(pts[1])}`;
  for (let i = 1; i < n - 1; i++) {
    const px = pts[(i - 1) * 2], py = pts[(i - 1) * 2 + 1];
    const cx = pts[i * 2], cy = pts[i * 2 + 1];
    const nx = pts[(i + 1) * 2], ny = pts[(i + 1) * 2 + 1];
    const inLen = Math.hypot(cx - px, cy - py);
    const outLen = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    if (!(r > 0.5) || inLen === 0 || outLen === 0) {
      d += `L${n1(cx)},${n1(cy)}`;
      continue;
    }
    const t1x = cx - (cx - px) / inLen * r;
    const t1y = cy - (cy - py) / inLen * r;
    const t2x = cx + (nx - cx) / outLen * r;
    const t2y = cy + (ny - cy) / outLen * r;
    d += `L${n1(t1x)},${n1(t1y)}Q${n1(cx)},${n1(cy)} ${n1(t2x)},${n1(t2y)}`;
  }
  return d + `L${n1(pts[(n - 1) * 2])},${n1(pts[(n - 1) * 2 + 1])}`;
}
function cubicPath(p) {
  return `M${n1(p[0])},${n1(p[1])}C${n1(p[2])},${n1(p[3])} ${n1(p[4])},${n1(p[5])} ${n1(p[6])},${n1(p[7])}`;
}
function straightPath(sx, sy, tx, ty) {
  return `M${n1(sx)},${n1(sy)}L${n1(tx)},${n1(ty)}`;
}
function connectorPath(lineStyle, sx, sy, tx, ty, dirX, dirY) {
  if (lineStyle === "bezier") return cubicPath(bezierPoints(sx, sy, tx, ty, dirY === 0));
  if (lineStyle === "straight") return straightPath(sx, sy, tx, ty);
  return elbowPath(orthoPoints(sx, sy, tx, ty, dirX, dirY));
}
function getColors(theme) {
  if (theme === "dark") {
    return {
      nodeBg: "#1e1e2a",
      nodeBorder: "#2e2e3e",
      titleBg: "#252535",
      titleText: "#e8e8ed",
      rowBg: "#1e1e2a",
      rowBorder: "#2a2a3a",
      rowText: "#c0c0d0",
      rowTextChecked: "#666680",
      checkboxBorder: "#555570",
      checkboxChecked: "#7c75ff",
      selectedRing: "#7c75ff",
      edgeColor: "#555570",
      edgePromoted: "#7c75ff",
      linkColor: "#ff9800",
      linkColorSelected: "#ffb74d",
      connectorBg: "#3a3a50",
      canvasBg: "#0f0f14",
      addBtnText: "#8c8c9a",
      rootText: "#ffffff",
      timeBadgePlanned: { bg: "#1e2a3a", text: "#7ab8e0" },
      // muted blue
      timeBadgeDeadline: { bg: "#3a2a1e", text: "#e0a87a" },
      // muted orange
      timeBadgeSlot: { bg: "#1e3a2a", text: "#7ae0a8" }
      // muted green
    };
  }
  return {
    nodeBg: "#ffffff",
    nodeBorder: "#e0e0e6",
    titleBg: "#f8f8fa",
    titleText: "#1a1a2e",
    rowBg: "#ffffff",
    rowBorder: "#eeeeee",
    rowText: "#333340",
    rowTextChecked: "#aaaaaa",
    checkboxBorder: "#cccccc",
    checkboxChecked: "#6c63ff",
    selectedRing: "#6c63ff",
    edgeColor: "#b0b0c0",
    edgePromoted: "#6c63ff",
    linkColor: "#f57c00",
    linkColorSelected: "#ff9800",
    connectorBg: "#d8d8e0",
    canvasBg: "#f4f4f8",
    addBtnText: "#999",
    rootText: "#ffffff",
    timeBadgePlanned: { bg: "#e0eef8", text: "#2a6595" },
    timeBadgeDeadline: { bg: "#f8ebe0", text: "#95612a" },
    timeBadgeSlot: { bg: "#e0f8eb", text: "#2a9561" }
  };
}
function darkenHex(hex, amount = 0.15) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.round((n >> 16 & 255) * (1 - amount)));
  const g = Math.max(0, Math.round((n >> 8 & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((n & 255) * (1 - amount)));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, "0")}`;
}
function getContrastColor(hexColor) {
  const cleanHex = hexColor.replace("#", "");
  const r = parseInt(cleanHex.slice(0, 2), 16);
  const g = parseInt(cleanHex.slice(2, 4), 16);
  const b = parseInt(cleanHex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? "#1a1a2e" : "#ffffff";
}
