// =====================================================================
// 構図（レイアウト）
//   実際の映画ポスターでよく使われる文字の置き方を型にしたもの。
//   どの構図も「タイトル・コピー・公開日」の三つだけで決まるように組んである。
//   サブ・出演・監督は、書いてあるときだけ小さく添える。
// =====================================================================
// 色の明るさ（#rrggbb）。暗い色は写真の上の白抜きに向かない
const lumOf = (hex) => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return 255; const v = parseInt(m[1], 16); return 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255); };
const M = 84;          // 余白
const B = H - 96;      // 公開日のベースライン（下の余白の上）

// 紙の上に、中央ぞろえでタイトル → コピー → 公開日と並べる（窓・丸窓・三枚つづきなど）
function paperCaption(c, y, { w = W * 0.74, max = 118 } = {}) {
  const tb = titleBlock(c, W / 2, y, { w, max, onPaper: true });
  taglineBlock(c, W / 2, tb.bottom + 46, { size: 38, w, onPaper: true });
  footer(c, W / 2, B, { onPaper: true, size: 38 });
}

const LAYOUTS = {
  bottom: {
    label: "王道（下にタイトル）",
    draw(c) {
      scrimTop(0.22, 0.5); scrimBottom(0.5, 0.85);
      autoInk(90, 230); taglineBlock(c, W / 2, 132, { size: 46 }); AUTO_DARK = false;
      const ft = footer(c, W / 2, B);
      rule(W / 2, ft - 44, 56);
      titleBlock(c, W / 2, ft - 92, { anchor: "bottom", w: W * 0.8, max: 170 });
    },
  },
  top: {
    label: "上にタイトル",
    draw(c) {
      scrimTop(0.44, 0.8); scrimBottom(0.8, 0.6);
      autoInk(110, 520);
      const tb = titleBlock(c, W / 2, 150, { w: W * 0.8, max: 165 });
      rule(W / 2, tb.bottom + 50, 56);
      taglineBlock(c, W / 2, tb.bottom + 96, { size: 40 });
      AUTO_DARK = false;
      footer(c, W / 2, B);
    },
  },
  center: {
    label: "中央にドン",
    draw(c) {
      scrimBand(H * 0.5, H * 0.34, 0.6); scrimBottom(0.8, 0.6);
      const tb = titleBlock(c, W / 2, H * 0.5, { anchor: "middle", w: W * 0.88, max: 230 });
      taglineBlock(c, W / 2, tb.top - 64, { anchor: "bottom", size: 42 });
      footer(c, W / 2, B);
    },
  },
  vright: {
    label: "縦書き（右）",
    draw(c) {
      scrimRadial(W, 0, W * 0.95, 0.5); scrimBottom(0.8, 0.6);
      autoInk(100, H * 0.6, W - 280, W - 40);
      const x = W - M - 78;
      halo(x - 190, 120, x + 80, H * 0.58, 0.3);
      const ts = drawVTitle(c, x, 120, { size: 150, maxH: H * 0.62 });
      drawVTagline(c, x - ts * 0.5 - 86, 128, { size: 40, maxH: H * 0.5, dir: -1 }); AUTO_DARK = false;
      footer(c, M, B, { align: "left", sub: true });
    },
  },
  vleft: {
    label: "縦書き（左）",
    draw(c) {
      scrimRadial(0, 0, W * 0.95, 0.5); scrimBottom(0.8, 0.6);
      autoInk(100, H * 0.6, 40, 280);
      const x = M + 78;
      halo(x - 80, 120, x + 190, H * 0.58, 0.3);
      const ts = drawVTitle(c, x, 120, { size: 150, maxH: H * 0.62 });
      drawVTagline(c, x + ts * 0.5 + 86, 128, { size: 40, maxH: H * 0.5, dir: 1 }); AUTO_DARK = false;
      footer(c, W - M, B, { align: "right", sub: true });
    },
  },
  yohaku: {
    label: "余白に小さく（静かな場所をさがす）",
    draw(c) {
      // 写真のいちばん静かな場所に、小さくまとめて置く
      const bw = W * 0.52, bh = 400;
      const spots = [["left", "bottom"], ["right", "bottom"], ["left", "top"], ["right", "top"], ["center", "bottom"], ["center", "top"]].map(([a, v]) => {
        const x0 = a === "left" ? M : a === "right" ? W - M - bw : (W - bw) / 2, y0 = v === "top" ? M : B - bh + 20;
        return { a, v, x0, y0, x: a === "left" ? M : a === "right" ? W - M : W / 2, score: busy(x0 - 30, y0 - 30, bw + 60, bh + 60) };
      });
      const p = spots.reduce((m, q) => (q.score < m.score * 0.92 ? q : m));
      AUTO_DARK = !!S.autoInk && isBright(p.x0, p.y0, bw, bh);
      halo(p.x0 - 40, p.y0 - 20, p.x0 + bw + 40, p.y0 + bh + 20, Math.min(0.6, 0.24 + Math.max(0, p.score - 14) / 70 + (!AUTO_DARK && isBright(p.x0, p.y0, bw, bh) ? 0.2 : 0)));
      const saved = HALO; HALO = 0;
      const o = { align: p.a, w: bw };
      if (p.v === "bottom") {
        const ft = footer(c, p.x, B, { ...o, size: 28 });
        rule(p.x, ft - 40, 44, { align: p.a, weight: 1.5, alpha: 0.8 });
        const tg = taglineBlock(c, p.x, ft - 78, { ...o, anchor: "bottom", size: 30, lead: 1.8 });
        titleBlock(c, p.x, tg.top - (tg.lines ? 40 : 0), { ...o, anchor: "bottom", max: 96, lines: 2 });
      } else {
        const tb = titleBlock(c, p.x, M + 24, { ...o, max: 96, lines: 2 });
        const tg = taglineBlock(c, p.x, tb.bottom + 40, { ...o, size: 30, lead: 1.8 });
        const ry = tg.bottom + 38;
        rule(p.x, ry, 44, { align: p.a, weight: 1.5, alpha: 0.8 });
        const extra = (creditsText(c) && !HIDE.has("credits") ? 48 : 0) + (c.cast && !HIDE.has("cast") ? 54 : 0);
        footer(c, p.x, ry + 66 + extra, { ...o, size: 28 });
      }
      HALO = saved; AUTO_DARK = false;
    },
  },
  margin: {
    label: "紙の余白に写真（縦書きを添える）",
    draw(c) {
      const snap = snapshot();
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, W, H);
      const pw = W * 0.68, ph = pw * 1.36, px = M, py = M + 36;
      drawSnapInto(snap, px, py, pw, ph);
      drawVTitle(c, W - M - 64, py - 6, { size: 96, maxH: ph, onPaper: true });
      taglineBlock(c, px, py + ph + 56, { align: "left", size: 30, w: pw, lead: 1.8, onPaper: true });
      footer(c, px, B, { align: "left", onPaper: true, size: 30, w: pw });
    },
  },
  corner: {
    label: "左下に小さく（ミニマル）",
    draw(c) {
      scrimRadial(0, H, W * 1.15, 0.7);
      const ft = footer(c, M, B, { align: "left", size: 36 });
      const tb = titleBlock(c, M, ft - 64, { anchor: "bottom", align: "left", w: W * 0.62, max: 120 });
      rule(M, tb.top - 46, 56, { align: "left" });
      taglineBlock(c, M, tb.top - 86, { anchor: "bottom", align: "left", size: 34, w: W * 0.62 });
      AUTO_DARK = false;
    },
  },
  frame: {
    label: "白枠（写真を額に）",
    draw(c) {
      const snap = snapshot();
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, W, H);
      const ph = 1150;
      drawSnapInto(snap, M, M, W - M * 2, ph);
      const tb = titleBlock(c, M, M + ph + 64, { align: "left", w: W * 0.64, max: 112, onPaper: true, lines: 2 });
      taglineBlock(c, M, tb.bottom + 44, { align: "left", size: 38, w: W * 0.64, onPaper: true });
      footer(c, W - M, B, { align: "right", onPaper: true, size: 36, w: W * 0.3 });
    },
  },
  split: {
    label: "上下分割",
    draw(c) {
      const y0 = H * 0.6;
      ctx.fillStyle = S.paper; ctx.fillRect(0, y0, W, H - y0);
      ctx.fillStyle = S.accent; ctx.fillRect(0, y0, W, 6);
      const tb = titleBlock(c, M, y0 + 84, { align: "left", w: W - M * 2, max: 150, onPaper: true, lines: 2 });
      taglineBlock(c, M, tb.bottom + 48, { align: "left", size: 44, w: W * 0.74, onPaper: true });
      footer(c, W - M, B, { align: "right", onPaper: true, w: W * 0.4 });
    },
  },
  stack: {
    label: "巨大タイポ",
    draw(c) {
      scrimTop(0.62, 0.7); scrimBottom(0.78, 0.7);
      const lines = splitTitle(c.title);
      const t = S.title;
      let y = 84;
      for (const line of lines) {
        const s = fit(line, t.weight, 300, t.family, W - M * 2, t.spacing || 0);
        y += s * 0.95;
        drawTitle({ ...c, title: line }, M, y, { size: s / (t.scale || 1), align: "left", maxW: W - M * 2 });
        y += s * 0.15;
      }
      if (c.en) { drawSub(c, M, y + 62, { size: 30, align: "left" }); y += 62; }
      const ft = footer(c, M, B, { align: "left" });
      rule(M, ft - 44, 56, { align: "left" });
      taglineBlock(c, M, ft - 88, { anchor: "bottom", align: "left", size: 42, w: W * 0.8 });
    },
  },
  arch: {
    label: "窓（アーチで切り抜き）",
    draw(c) {
      const snap = snapshot();
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, W, H);
      const x0 = W * 0.14, x1 = W * 0.86, y0 = 150, y1 = 1150, r = (x1 - x0) / 2;
      ctx.save(); ctx.beginPath();
      ctx.moveTo(x0, y1); ctx.lineTo(x0, y0 + r); ctx.arc(W / 2, y0 + r, r, Math.PI, 0); ctx.lineTo(x1, y1); ctx.closePath(); ctx.clip();
      drawSnapInto(snap, x0, y0, x1 - x0, y1 - y0);
      ctx.restore();
      paperCaption(c, y1 + 84);
    },
  },
  diagonal: {
    label: "斜めの帯",
    draw(c) {
      scrimTop(0.22, 0.5); scrimBottom(0.78, 0.7);
      autoInk(90, 230); taglineBlock(c, W / 2, 132, { size: 46 }); AUTO_DARK = false;
      const cy = H * 0.66;
      ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-0.1);
      ctx.fillStyle = S.accent; ctx.fillRect(-W, -125, W * 2, 250);
      ctx.translate(-W / 2, -cy);
      const saved = S;
      S = { ...S, autoInk: false, title: { ...saved.title, color: S.bandInk || "#fff", rotate: 0, shadow: null, deco: null } };
      titleBlock(c, W / 2, cy, { anchor: "middle", w: W * 0.78, max: 140, lines: 1 });
      S = saved;
      ctx.restore();
      footer(c, W / 2, B);
    },
  },
  letterbox: {
    label: "シネスコ（黒帯）",
    draw(c) {
      const top = H * 0.18, bot = H * 0.68;
      ctx.fillStyle = "#070707"; ctx.fillRect(0, 0, W, top); ctx.fillRect(0, bot, W, H - bot);
      const saved = S; S = { ...S, autoInk: false, tagline: { ...S.tagline, bubble: false, color: S.tagline.bubble ? "#ffffff" : S.tagline.color } };
      taglineBlock(c, W / 2, top / 2, { anchor: "middle", size: 38 });
      titleBlock(c, W / 2, bot + 96, { w: W * 0.8, max: 150, lines: 2 });
      footer(c, W / 2, B);
      S = saved;
    },
  },
  band: {
    label: "帯にタイトル（邦画風）",
    draw(c) {
      scrimTop(0.22, 0.5); scrimBottom(0.84, 0.6);
      autoInk(90, 230); taglineBlock(c, W / 2, 132, { size: 46 }); AUTO_DARK = false;
      const y0 = H * 0.68, bh = 270;
      ctx.fillStyle = S.paper; ctx.fillRect(0, y0, W, bh);
      ctx.fillStyle = S.accent; ctx.fillRect(0, y0, W, 6); ctx.fillRect(0, y0 + bh - 6, W, 6);
      titleBlock(c, W / 2, y0 + bh / 2, { anchor: "middle", w: W * 0.84, max: 130, onPaper: true, lines: 1 });
      footer(c, W / 2, B);
    },
  },

  polaroid: {
    label: "ポラロイド",
    draw(c) {
      const snap = snapshot();
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, W, H);
      const cw = 900, ch = 1040, cx = W / 2, cy = 660;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.035);
      ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
      ctx.fillStyle = "#fbfaf6"; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.shadowColor = "transparent";
      drawSnapInto(snap, -cw / 2 + 40, -ch / 2 + 40, cw - 80, cw - 80);
      as("tagline", () => text(c.tagline, -cw / 2 + 60, ch / 2 - 58, { weight: 600, size: 40, family: "'Klee One'", color: "#2c2a27", align: "left", maxW: cw - 120 }));
      ctx.restore();
      titleBlock(c, W / 2, 1296, { w: W * 0.74, max: 118, onPaper: true, lines: 2 });
      footer(c, W / 2, B, { onPaper: true, size: 36 });
    },
  },
  triptych: {
    label: "三枚つづき",
    draw(c) {
      const snap = snapshot();
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, W, H);
      const y0 = 150, y1 = 1170, x0 = M, x1 = W - M, gap = 18, pw = (x1 - x0 - gap * 2) / 3;
      for (let i = 0; i < 3; i++) {
        const px = x0 + i * (pw + gap);
        ctx.save(); ctx.beginPath(); ctx.rect(px, y0, pw, y1 - y0); ctx.clip();
        drawSnapInto(snap, x0, y0, x1 - x0, y1 - y0);
        ctx.restore();
      }
      paperCaption(c, y1 + 84);
    },
  },
  circle: {
    label: "丸窓",
    draw(c) {
      const snap = snapshot();
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = 690, r = 440;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      drawSnapInto(snap, cx - r, cy - r, r * 2, r * 2); ctx.restore();
      ctx.strokeStyle = S.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r + 22, 0, Math.PI * 2); ctx.stroke();
      paperCaption(c, cy + r + 22 + 84);
    },
  },
  outline: {
    label: "白抜きの巨大文字",
    draw(c) {
      scrimTop(0.52, 0.62); scrimBottom(0.62, 0.8);
      const lines = splitTitle(c.title);
      const t = S.title;
      const saved = S;
      S = { ...S, title: { ...t, deco: "outline", scale: 1, rotate: 0, color: lumOf(t.color) < 150 ? "#ffffff" : t.color, shadow: null } };
      let y = 110;
      for (const line of lines) {
        const s = fit(line, t.weight, 380, t.family, W - M * 2 + 40, 0);
        y += s * 0.92;
        drawTitle({ ...c, title: line }, W / 2, y, { size: s, maxW: W - M * 2 + 40 });
      }
      S = saved;
      if (c.en) drawSub(c, W / 2, y + 70, { size: 30 });
      const ft = footer(c, W / 2, B);
      rule(W / 2, ft - 44, 56);
      taglineBlock(c, W / 2, ft - 92, { anchor: "bottom", size: 44 });
    },
  },
  sideband: {
    label: "左の帯に縦書き",
    draw(c) {
      const bw = 260;
      scrimTop(0.22, 0.5); scrimBottom(0.8, 0.6);
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, bw, H);
      ctx.fillStyle = S.accent; ctx.fillRect(bw, 0, 6, H);
      drawVTitle(c, bw / 2, 110, { size: 150, maxH: H * 0.7, onPaper: true });
      const s = S.sub;
      ctx.save(); ctx.translate(bw - 36, H - 96); ctx.rotate(-Math.PI / 2);
      as("en", () => text(c.en, 0, 0, { weight: s.weight, size: 22, family: s.family, spacing: 0.2, align: "left", maxW: H * 0.5, color: S.ink }));
      ctx.restore();
      const cx = bw + (W - bw) / 2, mw = W - bw - 120;
      autoInk(90, 230, bw, W); taglineBlock(c, cx, 132, { size: 38, w: mw }); AUTO_DARK = false;
      footer(c, cx, B, { w: mw });
    },
  },
  ticket: {
    label: "チケット",
    draw(c) {
      // 半券
      const tx = 60, tw = W - 120, ty = 1170, th = H - ty - 60;
      const stub = tx + tw * 0.72;
      ctx.save();
      // 切り込み（半円）の部分だけ塗らないようにクリップする
      ctx.beginPath(); ctx.rect(0, 0, W, H);
      for (const yy of [ty, ty + th]) { ctx.moveTo(stub + 26, yy); ctx.arc(stub, yy, 26, 0, Math.PI * 2); }
      ctx.clip("evenodd");
      ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
      ctx.fillStyle = S.paper;
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 14); ctx.fill();
      ctx.restore();
      // 切り取り線
      ctx.save(); ctx.strokeStyle = S.ink; ctx.globalAlpha = 0.45; ctx.setLineDash([8, 10]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(stub, ty + 40); ctx.lineTo(stub, ty + th - 40); ctx.stroke(); ctx.restore();
      const lx = tx + 56, lw = stub - tx - 100;
      text("ADMIT ONE", lx, ty + 72, { weight: 500, size: 20, color: S.ink, align: "left", spacing: 0.5, maxW: lw });
      const tb = titleBlock(c, lx, ty + 112, { align: "left", w: lw, max: 104, onPaper: true, lines: 2 });
      taglineBlock(c, lx, tb.bottom + 30, { align: "left", size: 28, w: lw, onPaper: true, max: 2 });
      drawDate(c, lx, ty + th - 56, { size: 30, align: "left", onPaper: true });
      // 半券の右側は、今日の日付
      const d = new Date(), sx = stub + (tx + tw - stub) / 2;
      text(MONTH_EN[d.getMonth()].slice(0, 3), sx, ty + 150, { weight: 500, size: 26, color: S.ink, spacing: 0.4 });
      text(String(d.getDate()).padStart(2, "0"), sx, ty + 300, { weight: 700, size: 130, color: S.ink, family: "'Bodoni Moda'" });
      text(WEEK_EN[d.getDay()], sx, ty + 380, { weight: 500, size: 26, color: S.ink, spacing: 0.4 });
    },
  },
  filmstrip: {
    label: "フィルム",
    draw(c) {
      const snap = snapshot();
      ctx.fillStyle = "#0b0a09"; ctx.fillRect(0, 0, W, H);
      const fx = 170, fw = W - 340, fy = 130, fh = 1090;
      drawSnapInto(snap, fx, fy, fw, fh);
      ctx.fillStyle = "#f1ede6";
      for (const sx of [62, W - 102]) for (let y = 40; y < H - 40; y += 70) { ctx.beginPath(); ctx.roundRect(sx, y, 40, 44, 6); ctx.fill(); }
      ctx.save(); ctx.fillStyle = "#e88a2a"; setFont(700, 20, "'Noto Sans JP'");
      ctx.translate(142, H * 0.5); ctx.rotate(-Math.PI / 2); ctx.fillText("ONE DAY 400  ▸ 12A", 0, 0); ctx.restore();
      ctx.save(); ctx.fillStyle = "#e88a2a"; setFont(700, 20, "'Noto Sans JP'");
      ctx.translate(W - 128, H * 0.3); ctx.rotate(Math.PI / 2); ctx.fillText("▸ 13  ONE DAY SAFETY FILM", 0, 0); ctx.restore();
      const saved = S; S = { ...S, autoInk: false, tagline: { ...S.tagline, bubble: false, color: S.tagline.bubble ? "#ffffff" : S.tagline.color } };
      const tb = titleBlock(c, W / 2, fy + fh + 76, { w: fw, max: 110, lines: 2 });
      taglineBlock(c, W / 2, tb.bottom + 36, { size: 30, w: fw, max: 2 });
      footer(c, W / 2, B, { size: 34, w: fw });
      S = saved;
    },
  },
  swiss: {
    label: "スイス・グリッド",
    draw(c) {
      const snap = snapshot();
      const top = H * 0.42;
      ctx.fillStyle = S.paper; ctx.fillRect(0, 0, W, top);
      drawSnapInto(snap, 0, top, W, H - top);
      ctx.fillStyle = S.ink;
      ctx.fillRect(M, 132, W - M * 2, 2);
      as("date", () => text(c.date, M, 104, { weight: 700, size: 24, align: "left", color: S.ink, spacing: 0.06, maxW: W * 0.5 }));
      const who = [c.en, c.cast && castList(c).join("　"), creditsText(c)].filter(Boolean).join("　／　");
      if (who) text(who, W - M, 104, { weight: 500, size: 20, align: "right", color: S.ink, spacing: 0.1, maxW: W * 0.44 });
      // タイトルとコピーは紙の下端にそろえ、上を大きく空ける
      const tg = taglineBlock(c, M, top - 64, { anchor: "bottom", align: "left", size: 34, w: W * 0.7, onPaper: true, max: 2 });
      titleBlock(c, M, tg.top - (tg.lines ? 44 : 0), { anchor: "bottom", align: "left", w: W - M * 2, max: 150, onPaper: true, lines: 2, sub: false });
    },
  },
  vcenter: {
    label: "中央に縦書き",
    draw(c) {
      scrimBand(H * 0.42, H * 0.46, 0.55); scrimBottom(0.8, 0.6);
      const n = [...c.title].length;
      const s = drawVTitle(c, W / 2, 170, { size: 170, maxH: H * 0.6 });
      if (n && s) as("title", () => { rule(W / 2, 132, 90); rule(W / 2, 170 + n * s * 1.05 + 30, 90); });
      drawVTagline(c, W / 2 - s * 0.5 - 84, 178, { size: 38, maxH: H * 0.46, dir: -1 });
      footer(c, W / 2, B, { sub: true });
    },
  },
};


// =====================================================================
// 構図ごとの「なぜこの配置か」。ガイド表示で見せる短い解説
//   [考え方の名前, 説明]
// =====================================================================
const LESSONS = {
  yohaku: ["静かな場所に、小さく", "写真の中でいちばん何もない場所をさがして、文字を小さくまとめて置きます。被写体を避けると、写真も文字もお互いを邪魔しません。韓国のインディー映画のポスターによくある考え方です。"],
  margin: ["余白は、紙でつくれる", "写真を小さくして、紙の余白を広く残します。何も置かない面が大きいほど、置いたものが静かに目立ちます。"],
  bottom: ["視線は上から下へ", "まず写真で目を止め、下の文字で着地させる王道の流れ。上半分を空けるほど、写真が主役になります。"],
  top: ["名前を先に読ませる", "タイトルが先に来ると、写真はその「答え」として後から効いてきます。下の余白は、写真が呼吸する場所。"],
  center: ["中央はいちばん強い", "真ん中に置いた文字は迷わず目に入ります。そのぶん周りを空けないと、窮屈で安っぽく見えます。"],
  vright: ["縦組みは右から始まる", "日本語の縦書きは右上が読み始め。右に文字、左に余白を残すと、視線が自然に左へ流れていきます。"],
  vleft: ["流れに逆らう緊張", "縦書きを左に置くと、読み始めの位置からずれて小さな違和感が生まれます。それが緊張感になります。"],
  corner: ["小さく置くほど、大きく見える", "文字を隅に小さく寄せると、空いた面そのものが主役になります。余白は「何もない」ではなく「見せる場所」。"],
  frame: ["額縁の余白", "写真のまわりに紙の余白をつくると、写真が「作品」として切り取られます。余白は、見る人との距離です。"],
  split: ["面で分ける", "写真と色の面をはっきり分けると、情報の置き場所が一目でわかります。境目の細い線が全体を引き締めます。"],
  stack: ["文字を絵として使う", "タイトルを幅いっぱいに組むと、読む前に「形」として目に入ります。写真は文字の背景に退きます。"],
  arch: ["形で切り取る", "アーチや窓の形は、それだけで物語の気配をつくります。四角より柔らかく、視線を内側へ導きます。"],
  diagonal: ["斜めは動き", "水平と垂直でできた画面に斜めが一本入るだけで、勢いとにぎやかさが生まれます。"],
  letterbox: ["黒い帯で映画になる", "上下を黒で切ると、横長のスクリーンに見えます。写真の面積を減らして、かえって映画らしさが増えます。"],
  band: ["帯は看板", "色の帯にタイトルを載せると、どんな写真の上でも負けない強い看板になります。昭和の邦画の定番。"],
  polaroid: ["写真を「物」にする", "白いフチと影をつけるだけで、画面の中に手に取れる物が生まれます。少し傾けるのが親しみの鍵。"],
  triptych: ["くり返しとリズム", "一枚を三つに割ると、時間の流れや視点の切り替えを感じさせます。すき間の幅がリズムを決めます。"],
  circle: ["円は視線を集める", "丸い窓は中心に目を吸い寄せます。まわりの余白が広いほど、静かで上品な印象になります。"],
  outline: ["図と地をゆらす", "巨大な白抜き文字は、写真にも文字にも見えます。存在感は大きいのに、画面は重くなりません。"],
  sideband: ["一本の軸", "左の帯に縦書きをまとめると、画面に背骨ができます。残りの写真は、そのぶん大胆に広く使えます。"],
  ticket: ["形の意味を借りる", "チケットの形を借りると、ポスターそのものが「観に行く体験」を語り始めます。"],
  filmstrip: ["フレームの中のフレーム", "フィルムの穴と小さな文字が、写真に「映画の一コマ」という文脈を足します。"],
  swiss: ["見えない格子", "目に見えないグリッドに沿って文字をそろえると、情報が多くても整って見えます。罫線は整理の道具。"],
  vcenter: ["静けさの軸", "中央の縦書きは左右対称を保ちつつ、横書きより静かで凛とした印象をつくります。"],
};
