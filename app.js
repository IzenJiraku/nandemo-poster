// なんでもポスター：画面の操作（engine.js / layouts.js / styles.js / data.js を使う）

const state = {
  img: null, started: false,
  genre: "seishun", layout: "auto", usedLayout: null,
  titleFont: "auto", gradeKey: "auto",
  focusX: 50, focusY: 50, zoom: 1,
  content: null,
  hidden: new Set(),  // 消している項目
  offsets: {},        // 動かした項目 {role: [dx, dy]}（構図が変わったら戻す）
  offLayout: null,
  guide: false,       // しくみ（ガイド）表示中
  boxes: [],          // 最後に描いた文字の位置
  edited: new Set(), // 自分で入力した項目（ジャンルを変えても残す）
};
const $ = (s) => document.querySelector(s);
const FIELDS = ["title", "en", "tagline", "cast", "director", "date"];

// =====================================================================
// 描画
// =====================================================================
function effectiveStyle() {
  let st = STYLES[state.genre];
  const tf = TITLE_FONTS[state.titleFont];
  if (tf && tf.family) st = { ...st, title: { ...st.title, family: tf.family, weight: tf.weight } };
  const gr = GRADES[state.gradeKey];
  if (gr && gr.photo) st = { ...st, photo: gr.photo };
  return st;
}
function chooseLayout() {
  const allowed = STYLES[state.genre].layouts;
  if (state.layout !== "auto") return state.layout;
  if (state.usedLayout && allowed.includes(state.usedLayout)) return state.usedLayout;
  return allowed[Math.floor(Math.random() * allowed.length)];
}

let renderId = 0;
async function render() {
  const id = ++renderId;
  const busyTimer = setTimeout(() => $(".stage").classList.add("busy"), 180);
  const st = effectiveStyle();
  const c = state.content;
  const str = [c.title, c.en, c.tagline, c.cast, c.director, c.date, c.note || "", JSON.stringify(c.reviews || ""), JSON.stringify(c.festivals || ""), JSON.stringify(c.staff || "")].join("")
    + "監督脚本撮影音楽編集美術製作提供配給なんでもポスター委員会銀杏ピクチャーズ出演대개봉“”―ADMITONESEATNo.0123456789";
  await loadFonts(fontSpecsFor(st), str);
  clearTimeout(busyTimer);
  if (id !== renderId) return;
  draw(st);
  $(".stage").classList.remove("busy");
  syncControls();
}
function draw(st) {
  S = st;
  const layout = chooseLayout();
  state.usedLayout = layout;
  if (state.offLayout !== layout) { state.offsets = {}; state.offLayout = layout; }
  AUTO_DARK = false;
  ctx.save(); ctx.clearRect(0, 0, W, H);
  drawPhoto();
  S.photo();
  BASE = S.autoInk ? ctx.getImageData(0, 0, W, H).data : null;
  // 消している項目は空にして渡す（構図側で直接使っている所もあるため）
  const c = { ...state.content, note: GENRES[state.genre].rating ? state.content.note : null };
  const hd = state.hidden;
  if (enIsStale()) c.en = "";
  for (const f of ["title", "en", "tagline", "cast", "date"]) if (hd.has(f)) c[f] = "";
  if (hd.has("date")) c.note = null;
  if (hd.has("extras")) { c.reviews = []; c.festivals = []; }
  HIDE = hd; OFFS = state.offsets; GUIDE = [];
  LAYOUTS[layout].draw(c);
  state.boxes = GUIDE; GUIDE = null;
  if (S.after) S.after();
  ctx.restore();
  $("#keep").classList.remove("on");
  if (state.guide) drawGuide();
}
// ドラッグ中など、フォントが揃っている前提で軽く描き直す
let rafId = 0;
function quickRender() {
  if (rafId) return;
  rafId = requestAnimationFrame(() => { rafId = 0; draw(effectiveStyle()); });
}

// =====================================================================
// 戻る（履歴）
// =====================================================================
const past = [];
function takeState() {
  return { genre: state.genre, layout: state.layout, usedLayout: state.usedLayout, titleFont: state.titleFont, gradeKey: state.gradeKey,
    focusX: state.focusX, focusY: state.focusY, zoom: state.zoom, content: structuredClone(state.content), edited: [...state.edited], hidden: [...state.hidden], offsets: structuredClone(state.offsets), offLayout: state.offLayout };
}
function commit() {
  past.push(takeState());
  if (past.length > 60) past.shift();
  $("#undo").disabled = false;
}
function undo() {
  const s = past.pop();
  if (!s) return;
  Object.assign(state, s, { edited: new Set(s.edited), hidden: new Set(s.hidden) });
  syncFields(); syncChips(); syncHidden();
  render();
  $("#undo").disabled = past.length === 0;
}

// =====================================================================
// 文字
// =====================================================================
function freshContent(g) {
  const c = randomContent(g);
  if (GENRES[g].rating) c.note = GENRES[g].rating();
  // 自分で入力した文字は残す
  if (state.content) {
    for (const f of state.edited) c[f] = state.content[f];
    if (state.edited.has("title") && !state.edited.has("en")) c.en = state.content.en;
  }
  return c;
}
// タイトルとコピーは自分で書くのが基本。書くまでは欄を空にして、ポスターには仮の案を出しておく
const OWN = ["title", "tagline"];
const enIsStale = () => state.edited.has("title") && !state.edited.has("en"); // 自分の題に、仮の英題は合わない
function fieldValue(f) {
  if (OWN.includes(f) && !state.edited.has(f)) return "";
  if (f === "en" && enIsStale()) return "";
  return state.content[f];
}
function syncFields() { for (const f of FIELDS) $(`#f-${f}`).value = fieldValue(f); markEdited(); }
function markEdited() {
  for (const f of FIELDS) $(`#f-${f}`).closest(".field").classList.toggle("mine", state.edited.has(f));
  $("#mine-note").hidden = state.edited.size === 0;
}

// =====================================================================
// 操作
// =====================================================================
function pickGenre() {
  const ks = Object.keys(GENRES).filter((k) => k !== state.genre);
  return ks[Math.floor(Math.random() * ks.length)];
}
function setGenre(g) {
  commit();
  state.genre = g; state.usedLayout = null;
  state.content = freshContent(g);
  syncFields(); syncChips();
  render();
}
function shuffleAll() {
  commit();
  state.layout = "auto"; state.titleFont = "auto"; state.gradeKey = "auto";
  state.genre = pickGenre(); state.usedLayout = null;
  state.content = freshContent(state.genre);
  syncFields(); syncChips();
  render();
}
// 構図を順番に切り替える（ジャンルに似合う構図の中で。構図を固定しているときは全部の中で）
function stepLayout(dir) {
  commit();
  const list = state.layout === "auto" ? STYLES[state.genre].layouts : Object.keys(LAYOUTS);
  const i = list.indexOf(state.usedLayout);
  const next = list[(i + dir + list.length) % list.length];
  if (state.layout === "auto") state.usedLayout = next; else state.layout = next;
  render();
}
function shuffleLayout() {
  commit();
  const allowed = state.layout === "auto" ? STYLES[state.genre].layouts : Object.keys(LAYOUTS);
  const options = allowed.filter((k) => k !== state.usedLayout);
  const next = options[Math.floor(Math.random() * options.length)];
  if (state.layout === "auto") state.usedLayout = next; else state.layout = next;
  render();
}
function rollField(f) {
  commit();
  const r = randomContent(state.genre, futureDate());
  if (f === "title" || f === "en") { state.content.title = r.title; state.content.en = r.en; state.edited.delete("title"); state.edited.delete("en"); }
  else { state.content[f] = r[f]; state.edited.delete(f); }
  syncFields(); render();
}
function rollAllText() {
  commit();
  state.edited.clear();
  state.content = freshContent(state.genre);
  syncFields(); render();
}

let typingTimer = null, typingCommitted = false;
function onInput(e) {
  if (!typingCommitted) { commit(); typingCommitted = true; }
  const f = e.target.id.slice(2);
  state.content[f] = e.target.value;
  state.edited.add(f);
  if (OWN.includes(f) && !e.target.value.trim()) {
    // 消したら仮の案に戻す
    const r = randomContent(state.genre, futureDate());
    state.edited.delete(f); state.content[f] = r[f];
    if (f === "title" && !state.edited.has("en")) state.content.en = r.en;
  }
  if (f === "title" && document.activeElement !== $("#f-en")) $("#f-en").value = fieldValue("en");
  markEdited();
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => { typingCommitted = false; render(); }, 220);
}

function buildChips() {
  const box = $("#genres");
  for (const k of Object.keys(GENRES)) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.dataset.genre = k;
    b.textContent = GENRES[k].label;
    b.addEventListener("click", () => { if (k !== state.genre) setGenre(k); });
    box.appendChild(b);
  }
}
function syncChips() {
  document.querySelectorAll(".chip").forEach((b) => {
    const on = b.dataset.genre === state.genre;
    b.setAttribute("aria-pressed", on);
    if (on) { const box = b.parentElement; box.scrollTo({ left: b.offsetLeft - box.clientWidth / 2 + b.clientWidth / 2, behavior: "smooth" }); }
  });
}
function buildSelect(sel, entries, onChange) {
  for (const [k, v] of entries) { const o = document.createElement("option"); o.value = k; o.textContent = v; sel.appendChild(o); }
  sel.addEventListener("change", () => { commit(); onChange(sel.value); render(); });
}
function syncControls() {
  $("#layout").value = state.layout;
  $("#title-font").value = state.titleFont;
  $("#grade").value = state.gradeKey;
  $("#layout-now").textContent = LAYOUTS[state.usedLayout].label;
  syncLesson();
}

// =====================================================================
// 写真
// =====================================================================
function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  const img = new Image();
  img.onload = () => useImage(img);
  img.src = URL.createObjectURL(file);
}
// 見本の写真：その場で描いた風景（実在の場所や人ではない）。写真がなくても試せるように
function makeSample() {
  const c = document.createElement("canvas"); c.width = 1200; c.height = 1600;
  const x = c.getContext("2d"), w = c.width, h = c.height, r = Math.random;
  const skies = [["#f4b183", "#e8846b", "#5b4a6b"], ["#bcd9ea", "#8fb8d6", "#f3e2c4"], ["#1b2440", "#3a3f6b", "#c9785a"], ["#dfe3dc", "#b9c4bd", "#8a9a94"]];
  const sky = skies[Math.floor(r() * skies.length)], horizon = h * (0.52 + r() * 0.16);
  const g = x.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, sky[0]); g.addColorStop(0.6, sky[1]); g.addColorStop(1, sky[2]);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // 太陽／月
  const sx = w * (0.2 + r() * 0.6), sy = horizon * (0.35 + r() * 0.45), sr = 50 + r() * 60;
  const glow = x.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 5);
  glow.addColorStop(0, "rgba(255,244,220,.55)"); glow.addColorStop(1, "rgba(255,244,220,0)");
  x.fillStyle = glow; x.fillRect(0, 0, w, horizon);
  x.fillStyle = "#fff6e2"; x.beginPath(); x.arc(sx, sy, sr, 0, 7); x.fill();
  // 遠くの山なみ
  for (let k = 0; k < 3; k++) {
    x.fillStyle = `rgba(${40 + k * 8},${48 + k * 6},${72 - k * 8},${0.35 + k * 0.25})`;
    x.beginPath(); x.moveTo(0, horizon);
    const p1 = r() * 9, p2 = r() * 9;
    for (let i = 0; i <= w; i += 20) x.lineTo(i, horizon - (60 - k * 14) - Math.sin(i / (170 - k * 30) + p1) * (46 - k * 10) - Math.sin(i / 61 + p2) * 12);
    x.lineTo(w, horizon); x.fill();
  }
  // 手前：海か野原
  const sea = r() < 0.5;
  const fg = x.createLinearGradient(0, horizon, 0, h);
  if (sea) { fg.addColorStop(0, sky[2]); fg.addColorStop(1, "#1d2a3a"); } else { fg.addColorStop(0, "#6f7a52"); fg.addColorStop(1, "#262b1f"); }
  x.fillStyle = fg; x.fillRect(0, horizon, w, h - horizon);
  if (sea) {
    for (let i = 0; i < 90; i++) {
      const yy = horizon + Math.pow(r(), 1.6) * (h - horizon), ww = (20 + r() * 90) * (0.4 + (yy - horizon) / (h - horizon));
      x.fillStyle = `rgba(255,240,215,${0.08 + r() * 0.3})`;
      x.fillRect(sx + (r() - 0.5) * (60 + (yy - horizon) * 0.5) - ww / 2, yy, ww, 3);
    }
  } else {
    x.strokeStyle = "rgba(20,24,16,.5)"; x.lineWidth = 2;
    for (let i = 0; i < 500; i++) { const xx = r() * w, yy = horizon + 20 + Math.pow(r(), 0.7) * (h - horizon), l = 12 + (yy - horizon) * 0.05; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + (r() - 0.5) * 8, yy - l); x.stroke(); }
    x.strokeStyle = "rgba(235,225,200,.55)"; x.lineWidth = 26; x.beginPath(); x.moveTo(w * 0.5, h); x.quadraticCurveTo(w * (0.3 + r() * 0.4), horizon + (h - horizon) * 0.45, w * (0.4 + r() * 0.2), horizon + 6); x.stroke();
  }
  // ぽつんと立つ電柱か木（主役になるもの）
  const px = w * (r() < 0.5 ? 0.28 + r() * 0.1 : 0.62 + r() * 0.1), py = horizon + (h - horizon) * 0.3;
  x.strokeStyle = x.fillStyle = "#15171a"; x.lineWidth = 9; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - 330); x.stroke();
  if (r() < 0.5) { x.lineWidth = 6; x.beginPath(); x.moveTo(px - 60, py - 290); x.lineTo(px + 60, py - 290); x.moveTo(px - 44, py - 250); x.lineTo(px + 44, py - 250); x.stroke(); }
  else { for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(px + (r() - 0.5) * 150, py - 300 + (r() - 0.5) * 130, 30 + r() * 34, 0, 7); x.fill(); } }
  return c;
}
function useImage(img, own = true) {
  {
    const first = !state.started;
    if (state.started) commit();
    state.img = img; state.focusX = 50; state.focusY = 50; state.zoom = 1;
    document.body.dataset.mode = "studio";
    window.scrollTo(0, 0);
    if (!state.started) {
      state.started = true;
      state.genre = pickGenre(); state.content = freshContent(state.genre);
      syncFields(); syncChips();
    }
    // 自分の写真を入れたら、まず題名を書くところから
    render().then(() => { if (own && first) openSheet("title"); });
  }
}

// ポスターを直接さわって写真を動かす：ドラッグで移動、ピンチ／ホイールで拡大、ダブルタップで戻す。
// 「しくみ」表示中は、文字を押すとその項目を消せる。
function photoRoom() {
  const img = state.img, s = Math.max(W / img.width, H / img.height) * state.zoom;
  return [img.width * s - W, img.height * s - H];
}
function movePhoto(dx, dy) {
  const [rx, ry] = photoRoom();
  if (rx > 1) state.focusX = Math.min(100, Math.max(0, state.focusX - (dx * 100) / rx));
  if (ry > 1) state.focusY = Math.min(100, Math.max(0, state.focusY - (dy * 100) / ry));
}
function setZoom(z) { state.zoom = Math.min(3, Math.max(1, z)); }
function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
}
function setupDrag() {
  const pts = new Map();
  let moved = false, committed = false, pinch0 = null, lastTap = 0, dragRole = null;
  const once = () => { if (!committed) { commit(); committed = true; } };
  canvas.addEventListener("pointerdown", (e) => {
    if (!state.img) return;
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { moved = false; committed = false; dragRole = state.guide ? hitRole(...toCanvas(e)) : null; }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: state.zoom }; }
    canvas.classList.add("dragging");
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const k = W / canvas.clientWidth;
    const dx = (e.clientX - p.x) * k, dy = (e.clientY - p.y) * k;
    if (!moved && pts.size === 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
    moved = true; once();
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2 && pinch0) {
      const [a, b] = [...pts.values()];
      setZoom(pinch0.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d);
    } else if (dragRole) {
      const o = state.offsets[dragRole] || (state.offsets[dragRole] = [0, 0]);
      o[0] += dx; o[1] += dy;
    } else movePhoto(dx, dy);
    quickRender();
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch0 = null;
    if (pts.size) return;
    canvas.classList.remove("dragging");
    if (moved && dragRole) syncLesson();
    if (!moved && e.type === "pointerup") {
      const now = Date.now();
      if (now - lastTap < 320) { resetPhoto(); lastTap = 0; return; }
      lastTap = now;
      const role = hitRole(...toCanvas(e));
      if (state.guide) { if (role) toggleHidden(role); }
      else if (role) openSheet(FIELD_OF[role] || null);
    }
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("wheel", (e) => {
    if (!state.img) return;
    e.preventDefault();
    if (!wheelTimer) commit();
    clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { wheelTimer = null; }, 400);
    setZoom(state.zoom * Math.exp(-e.deltaY * 0.0015));
    quickRender();
  }, { passive: false });
}
let wheelTimer = null;
function resetPhoto() {
  if (state.zoom === 1 && state.focusX === 50 && state.focusY === 50) return;
  commit(); state.zoom = 1; state.focusX = 50; state.focusY = 50; quickRender();
}

// =====================================================================
// しくみ（ガイド）：余白・三分割・文字の位置と大きさを重ねて見せる
// =====================================================================
const ROLE_INFO = {
  title: ["タイトル", "#ff6b6b"], en: ["サブ", "#ffa94d"], tagline: ["コピー", "#4dc3ff"], cast: ["キャスト", "#8ce99a"],
  credits: ["クレジット", "#c4a7ff"], date: ["公開日", "#ffe066"], extras: ["映画祭・評", "#ff8ad8"],
};
const HIDEABLE = Object.keys(ROLE_INFO);
const FIELD_OF = { title: "title", en: "en", tagline: "tagline", cast: "cast", credits: "director", date: "date" };
function groupBoxes() {
  const g = {};
  for (const b of state.boxes) {
    const u = g[b.role] || (g[b.role] = { role: b.role, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, size: 0, min: Infinity, parts: [] });
    u.x0 = Math.min(u.x0, b.x0); u.y0 = Math.min(u.y0, b.y0); u.x1 = Math.max(u.x1, b.x1); u.y1 = Math.max(u.y1, b.y1);
    u.size = Math.max(u.size, b.size); if (b.size) u.min = Math.min(u.min, b.size); u.parts.push(b);
  }
  return g;
}
const gcv = $("#guide"); gcv.width = W; gcv.height = H;
const gx = gcv.getContext("2d");
function drawGuide() {
  gx.clearRect(0, 0, W, H);
  if (!state.guide) return;
  gx.fillStyle = "rgba(0,0,0,.42)"; gx.fillRect(0, 0, W, H);
  // 三分割
  gx.strokeStyle = "rgba(255,255,255,.28)"; gx.lineWidth = 2; gx.setLineDash([]);
  gx.beginPath();
  for (const t of [1 / 3, 2 / 3]) { gx.moveTo(W * t, 0); gx.lineTo(W * t, H); gx.moveTo(0, H * t); gx.lineTo(W, H * t); }
  gx.stroke();
  // 余白（マージン）
  gx.strokeStyle = "rgba(255,255,255,.7)"; gx.setLineDash([14, 10]);
  gx.strokeRect(M, M, W - M * 2, H - M * 2);
  gx.setLineDash([]);
  gx.font = "500 32px 'Noto Sans JP'"; gx.fillStyle = "rgba(255,255,255,.85)";
  gx.fillText("余白", M + 12, M + 40);
  const g = groupBoxes();
  // 写真の範囲（全面でないとき）
  const ph = g.photo;
  if (ph && (ph.x1 - ph.x0 < W - 4 || ph.y1 - ph.y0 < H - 4)) {
    gx.strokeStyle = "#ffffff"; gx.lineWidth = 3; gx.setLineDash([4, 8]);
    for (const b of ph.parts) gx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    gx.setLineDash([]);
  }
  for (const role of HIDEABLE) {
    const u = g[role]; if (!u) continue;
    const [name, col] = ROLE_INFO[role];
    gx.fillStyle = col + "2e"; gx.strokeStyle = col; gx.lineWidth = 3;
    for (const b of u.parts) { gx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
    gx.strokeRect(u.x0 - 6, u.y0 - 6, u.x1 - u.x0 + 12, u.y1 - u.y0 + 12);
    const label = `${name}  ${Math.round(u.size)}`;
    gx.font = "700 34px 'Noto Sans JP'";
    const lw = gx.measureText(label).width + 24;
    let lx = Math.min(Math.max(u.x0 - 6, 6), W - lw - 6), ly = u.y0 - 56;
    if (ly < 6) ly = u.y1 + 10;
    gx.fillStyle = col; gx.fillRect(lx, ly, lw, 46);
    gx.fillStyle = "#111"; gx.fillText(label, lx + 12, ly + 35);
  }
}
function lessonMetrics() {
  // 文字が占める面積（粗いマス目で数える）と、大小の差（ジャンプ率）
  const N = 60, Mh = 90, grid = new Uint8Array(N * Mh);
  let maxS = 0, minS = Infinity;
  for (const b of state.boxes) {
    if (!HIDEABLE.includes(b.role)) continue;
    if (b.size) { maxS = Math.max(maxS, b.size); minS = Math.min(minS, b.size); }
    for (let j = Math.max(0, Math.floor(b.y0 / H * Mh)); j < Math.min(Mh, Math.ceil(b.y1 / H * Mh)); j++)
      for (let i = Math.max(0, Math.floor(b.x0 / W * N)); i < Math.min(N, Math.ceil(b.x1 / W * N)); i++) grid[j * N + i] = 1;
  }
  const area = Math.round((grid.reduce((a, v) => a + v, 0) / grid.length) * 100);
  const ratio = minS < Infinity && minS > 0 ? maxS / minS : 0;
  return { area, jump: ratio, jumpText: ratio ? ratio.toFixed(1) : "–" };
}
function syncLesson() {
  const box = $("#lesson");
  box.hidden = !state.guide;
  document.body.classList.toggle("guiding", state.guide);
  $("#guide-toggle").setAttribute("aria-pressed", state.guide);
  $("#why-name").textContent = (LESSONS[state.usedLayout] || [""])[0];
  if (!state.guide) { gx.clearRect(0, 0, W, H); return; }
  const [name, body] = LESSONS[state.usedLayout] || ["", ""];
  $("#l-name").textContent = name;
  $("#l-body").textContent = body;
  const m = lessonMetrics();
  $("#l-metrics").textContent = `文字の面積 ${m.area}%　大小の差 ${m.jumpText}倍`;
  $("#l-metrics").title = "大小の差（ジャンプ率）＝いちばん大きい文字 ÷ いちばん小さい文字";
  $("#l-reset").hidden = !Object.values(state.offsets).some((o) => o[0] || o[1]);
  const hid = $("#l-hidden"); hid.innerHTML = "";
  if (!state.hidden.size) hid.textContent = "なし";
  for (const r of state.hidden) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "restore"; b.textContent = `＋ ${ROLE_INFO[r][0]}`;
    b.addEventListener("click", () => toggleHidden(r));
    hid.appendChild(b);
  }
  syncQuest(m);
}
// ---------------------------------------------------------------------
// お題：小さな課題をやってみると、そのコツがひとこと返ってくる
// ---------------------------------------------------------------------
const VERTICAL = ["vright", "vleft", "vcenter", "sideband"];
const QUESTS = [
  { id: "minus3", ask: "項目を3つ消して、それでも映画に見えるか試す", ok: () => state.hidden.size >= 3,
    got: "消しても成り立つのは、残したものが強いから。情報は少ないほど、ひとつずつが重くなります。" },
  { id: "notitle", ask: "タイトルを消してみる", ok: () => state.hidden.has("title"),
    got: "題名がなくても、写真とコピーだけで雰囲気は伝わります。何を残すかで、ポスターの性格が決まります。" },
  { id: "air", ask: "文字の面積を 5% 以下にする", ok: (m) => m.area <= 5,
    got: "文字が減ると、写真と余白が語りはじめます。静かに見せたいときは、まず文字の面積を減らします。" },
  { id: "loud", ask: "文字の面積が 20% を超える構図を探す（‹ › やジャンルを切り替えて）", ok: (m) => m.area >= 20,
    got: "文字が面を占めると、にぎやかで力強い印象に。大きな文字は、読むものであり、絵でもあります。" },
  { id: "jump", ask: "大小の差が 10倍 以上の構図を探す（‹ › やジャンルを切り替えて）", ok: (m) => m.jump >= 10,
    got: "いちばん大きい文字と小さい文字の差がジャンプ率。差が大きいほど劇的で、目を引く画面になります。" },
  { id: "calm", ask: "大小の差を 4倍 以下にする（いちばん小さい文字を消すと？）", ok: (m) => m.jump > 0 && m.jump <= 4,
    got: "ジャンプ率が小さいと、落ち着いて上品に見えます。静かな映画のポスターは、文字の差も静かです。" },
  { id: "third", ask: "タイトルを動かして、三分割の横線の上に置く", ok: () => {
      const t = groupBoxes().title, o = state.offsets.title;
      if (!t || !o || !(o[0] || o[1])) return false;
      const cy = (t.y0 + t.y1) / 2;
      return Math.min(Math.abs(cy - H / 3), Math.abs(cy - (H * 2) / 3)) < H * 0.025;
    },
    got: "三分割の線は、真ん中から少しずれた落ち着く場所。置き場所に迷ったら、まずこの線に合わせます。" },
  { id: "vertical", ask: "縦書きの構図に切り替える（‹ › で探す）", ok: () => VERTICAL.includes(state.usedLayout),
    got: "同じ言葉でも、縦に組むと読む速さがゆっくりになります。縦書きは日本語のポスターならではの武器。" },
  { id: "edge", ask: "公開日を、余白の点線の外まで動かしてみる", ok: () => {
      const d = groupBoxes().date;
      return !!d && (d.x0 < M - 8 || d.x1 > W - M + 8 || d.y0 < M - 8 || d.y1 > H - M + 8);
    },
    got: "端に寄りすぎた文字は、窮屈で落ちそうに見えませんか。余白の線は「ここから内側に置く」という約束です。" },
];
const quest = { id: null, done: false, cleared: new Set() };
try { quest.cleared = new Set(JSON.parse(localStorage.getItem("nandemo-quests") || "[]")); } catch (e) {}
function nextQuest() {
  const m = lessonMetrics();
  let pool = QUESTS.filter((q) => q.id !== quest.id && !q.ok(m));
  const fresh = pool.filter((q) => !quest.cleared.has(q.id));
  if (fresh.length) pool = fresh;
  if (!pool.length) pool = QUESTS.filter((q) => q.id !== quest.id);
  quest.id = pool[Math.floor(Math.random() * pool.length)].id; quest.done = false;
}
function syncQuest(m) {
  if (!quest.id) nextQuest();
  const q = QUESTS.find((v) => v.id === quest.id);
  if (!quest.done && q.ok(m)) {
    quest.done = true; quest.cleared.add(q.id);
    try { localStorage.setItem("nandemo-quests", JSON.stringify([...quest.cleared])); } catch (e) {}
    toast("お題クリア", 1600);
  }
  $("#quest").classList.toggle("done", quest.done);
  $("#q-ask").textContent = q.ask;
  $("#q-got").textContent = q.got; $("#q-got").hidden = !quest.done;
  $("#q-next").textContent = quest.done ? "次のお題" : "別のお題";
  $("#q-count").textContent = `${quest.cleared.size} / ${QUESTS.length}`;
}
function tapToHide(x, y) { const r = hitRole(x, y); if (r) toggleHidden(r); }
function hitRole(x, y) {
  let best = null, area = Infinity;
  for (const b of state.boxes) {
    if (!HIDEABLE.includes(b.role)) continue;
    const pad = 18;
    if (x >= b.x0 - pad && x <= b.x1 + pad && y >= b.y0 - pad && y <= b.y1 + pad) {
      const a = (b.x1 - b.x0) * (b.y1 - b.y0);
      if (a < area) { area = a; best = b.role; }
    }
  }
  return best;
}
function toggleHidden(role) {
  commit();
  state.hidden.has(role) ? state.hidden.delete(role) : state.hidden.add(role);
  syncHidden();
  render();
}
function syncHidden() {
  document.querySelectorAll("[data-hide]").forEach((b) => {
    const off = state.hidden.has(b.dataset.hide);
    b.setAttribute("aria-pressed", !off);
    b.closest(".field").classList.toggle("off", off);
  });
}

// =====================================================================
// 保存
// =====================================================================
async function saveBlob(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function toast(msg, ms = 1800) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), ms);
}

// =====================================================================
// 上映表（入れたポスターを端末に保存しておく）
// =====================================================================
const Basket = {
  db: null, mem: [],
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open("nandemo-poster", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("basket", { keyPath: "id", autoIncrement: true });
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) { this.db = null; }
  },
  tx(mode) { return this.db.transaction("basket", mode).objectStore("basket"); },
  async all() {
    if (!this.db) return [...this.mem];
    return new Promise((res) => { const r = this.tx("readonly").getAll(); r.onsuccess = () => res(r.result); r.onerror = () => res([]); });
  },
  async add(item) {
    if (!this.db) { item.id = Date.now(); this.mem.push(item); return; }
    return new Promise((res) => { const r = this.tx("readwrite").add(item); r.onsuccess = () => res(); r.onerror = () => res(); });
  },
  async remove(id) {
    if (!this.db) { this.mem = this.mem.filter((i) => i.id !== id); return; }
    return new Promise((res) => { const r = this.tx("readwrite").delete(id); r.onsuccess = () => res(); r.onerror = () => res(); });
  },
};
async function addToBasket() {
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.92));
  const design = { genre: state.genre, layout: state.usedLayout, titleFont: state.titleFont, gradeKey: state.gradeKey,
    hidden: [...state.hidden], offsets: structuredClone(state.offsets) };
  await Basket.add({ blob, design, title: state.content.title, genre: GENRES[state.genre].label, layout: LAYOUTS[state.usedLayout].label, created: Date.now() });
  const btn = $("#keep");
  btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop", "on");
  const d = new Date();
  toast(`${d.getMonth() + 1}月${d.getDate()}日の一本として、上映表に入れました`, 2400);
  updateBasketCount();
}
// 上映表：入れたポスターを「その日に公開された一本」として日付で並べる
const DOW_JA = ["日", "月", "火", "水", "木", "金", "土"], DOW_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
async function updateBasketCount() {
  const items = await Basket.all(), n = items.length;
  $("#basket-count").textContent = n;
  $("#open-basket").classList.toggle("has", n > 0);
  // はじめの画面：今日の日付と、今日の一本があるかどうか
  const now = new Date(), p2 = (v) => String(v).padStart(2, "0");
  $("#today").textContent = `${now.getFullYear()}.${p2(now.getMonth() + 1)}.${p2(now.getDate())} ${DOW_EN[now.getDay()]}`;
}
// 上映表の一本の「構成」（ジャンル・構図・書体・色調・消した項目・動かした位置）を今の写真に当てはめる
function applyDesign(d) {
  commit();
  const changeGenre = d.genre !== state.genre;
  Object.assign(state, { genre: d.genre, layout: d.layout, usedLayout: d.layout, titleFont: d.titleFont, gradeKey: d.gradeKey,
    hidden: new Set(d.hidden || []), offsets: structuredClone(d.offsets || {}), offLayout: d.layout });
  if (changeGenre) state.content = freshContent(state.genre);
  syncFields(); syncChips(); syncHidden();
  render();
}
let basketUrls = [];
async function renderBasket() {
  basketUrls.forEach((u) => URL.revokeObjectURL(u)); basketUrls = [];
  const items = (await Basket.all()).sort((a, b) => b.created - a.created);
  const box = $("#basket-grid");
  box.innerHTML = ""; box.className = "";
  $("#basket-empty").hidden = items.length > 0;
  $("#basket-sum").textContent = items.length ? `${new Set(items.map((i) => dayKey(i.created))).size}日・${items.length}本。` : "";
  const todayKey = dayKey(Date.now());
  let grid = null, monthKey = "";
  for (const it of items) {
    const d = new Date(it.created), mk = `${d.getFullYear()}年${d.getMonth() + 1}月`;
    if (mk !== monthKey) {
      monthKey = mk;
      const h = document.createElement("h3"); h.className = "month";
      const cnt = items.filter((i) => { const e = new Date(i.created); return e.getFullYear() === d.getFullYear() && e.getMonth() === d.getMonth(); }).length;
      h.innerHTML = "<span></span><span></span>"; h.firstChild.textContent = mk; h.lastChild.textContent = `${cnt}本`;
      box.appendChild(h);
      grid = document.createElement("div"); grid.className = "basket-grid"; box.appendChild(grid);
    }
    const url = URL.createObjectURL(it.blob); basketUrls.push(url);
    const card = document.createElement("figure");
    card.className = "kept" + (dayKey(it.created) === todayKey ? " today" : "");
    card.innerHTML = `<p class="day"><b></b><span></span></p><img alt=""><figcaption><span class="t"></span><span class="m"></span></figcaption>
      <div class="kept-actions"><button type="button" class="use">この構成を使う</button><button type="button" class="save">保存</button><button type="button" class="del">削除</button></div>`;
    card.querySelector("img").src = url;
    card.querySelector("img").alt = it.title;
    card.querySelector(".t").textContent = it.title;
    card.querySelector(".day b").textContent = d.getDate();
    card.querySelector(".day span").textContent = `${DOW_JA[d.getDay()]}${dayKey(it.created) === todayKey ? "　本日公開" : ""}`;
    card.querySelector(".m").textContent = `${it.genre} ／ ${it.layout}`;
    const use = card.querySelector(".use");
    if (!it.design || !state.img) use.remove();
    else use.addEventListener("click", () => { applyDesign(it.design); basket.close(); toast("構成を呼び出しました"); });
    card.querySelector(".save").addEventListener("click", () => saveBlob(it.blob, `${it.title}.jpg`));
    card.querySelector(".del").addEventListener("click", async () => { await Basket.remove(it.id); renderBasket(); updateBasketCount(); });
    grid.appendChild(card);
  }
}

// =====================================================================
// つなぎこみ
// =====================================================================
document.querySelectorAll("input[type=file]").forEach((inp) => inp.addEventListener("change", (e) => { loadFile(e.target.files[0]); e.target.value = ""; }));
window.addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("dropping"); });
window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("dropping"); });
window.addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("dropping"); loadFile(e.dataTransfer.files[0]); });

for (const f of FIELDS) $(`#f-${f}`).addEventListener("input", onInput);
document.querySelectorAll("[data-roll]").forEach((b) => b.addEventListener("click", () => rollField(b.dataset.roll)));
$("#shuffle").addEventListener("click", shuffleAll);
$("#undo").addEventListener("click", undo);
$("#text-random").addEventListener("click", rollAllText);
$("#lay-prev").addEventListener("click", () => stepLayout(-1));
$("#lay-next").addEventListener("click", () => stepLayout(1));
$("#keep").addEventListener("click", () => { if (!$("#keep").classList.contains("on")) addToBasket(); });
$("#l-reset").addEventListener("click", () => { commit(); state.offsets = {}; render(); });
const toggleGuide = () => { state.guide = !state.guide; syncLesson(); drawGuide(); };
$("#guide-toggle").addEventListener("click", toggleGuide);
$("#why").addEventListener("click", toggleGuide);
$("#q-next").addEventListener("click", () => { nextQuest(); syncQuest(lessonMetrics()); });
$("#try-sample").addEventListener("click", () => useImage(makeSample(), false));
document.querySelectorAll("[data-hide]").forEach((b) => b.addEventListener("click", () => toggleHidden(b.dataset.hide)));
$("#save").addEventListener("click", () => canvas.toBlob((b) => saveBlob(b, `${state.content.title || "poster"}.png`), "image/png"));

// 文字のシート：開いていてもポスターが見えるように、モーダルにしない
const sheet = $("#sheet");
function openSheet(field) {
  if (!sheet.open) { sheet.show(); document.body.classList.add("editing"); }
  if (field) { const el = $(`#f-${field}`); if (el) { el.focus({ preventScroll: true }); el.closest(".field").scrollIntoView({ block: "center", behavior: "smooth" }); el.select(); } }
}
$("#close-edit").addEventListener("click", () => sheet.close());
sheet.addEventListener("close", () => document.body.classList.remove("editing"));

const basket = $("#basket");
const openBasket = async () => { await renderBasket(); basket.showModal(); };
$("#open-basket").addEventListener("click", openBasket);
$("#close-basket").addEventListener("click", () => basket.close());
basket.addEventListener("click", (e) => { if (e.target === basket) basket.close(); });

document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.target.matches("input")) { e.preventDefault(); undo(); }
});

buildChips();
buildSelect($("#layout"), [["auto", "ジャンルに合わせる（自動）"], ...Object.entries(LAYOUTS).map(([k, l]) => [k, l.label])], (v) => { state.layout = v; state.usedLayout = null; });
buildSelect($("#title-font"), Object.entries(TITLE_FONTS).map(([k, v]) => [k, v.label]), (v) => { state.titleFont = v; });
buildSelect($("#grade"), Object.entries(GRADES).map(([k, v]) => [k, v.label]), (v) => { state.gradeKey = v; });
setupDrag();
Basket.open().then(updateBasketCount);

state.content = freshContent(state.genre);
syncFields(); syncChips();
render();

// 確認用
window.nandemo = { state, render, LAYOUTS, STYLES, GENRES, QUESTS, quest, lessonMetrics, setGenre, loadFile, undo };
