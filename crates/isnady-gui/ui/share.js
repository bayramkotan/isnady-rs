// isnady's share cards (Bayram, 2026-12-12: "İsnady paylaş butonu olsun ama şirin birşey, whatsapp sosyal medya da
// paylaşabilsin ama profesyonel bir şekilde … güzel desenli, manzaralı, çiçekli … manzaralar"). A hadith, its chain or
// an invitation to isnady drawn on a canvas, over a pattern or a landscape that is drawn here too: nothing is
// downloaded and no picture is anyone else's. The same file is on isnady-mobile and in isnady-rs's window, and the
// Python isnady's gui/share_card.py draws the same cards with QPainter.
//
// Every background is drawn from a seed, so the small picture in the sheet and the shared one are the same picture.
// No living being is drawn on a background (the text is a hadith): skies, mountains, the sea, dunes, domes and
// minarets, trees, tulips and blossom.
(function (root) {
  "use strict";

  // every size a platform asks for (Bayram, 2026-12-12: "paylaşımları ve platformları max sayıya çıkar"): square (a
  // WhatsApp picture, an Instagram post), portrait 4:5 (Instagram's tallest post, Facebook), story 9:16 (WhatsApp status,
  // Instagram, Facebook and Snapchat stories, TikTok, YouTube Shorts), wide 16:9 (X, YouTube, Telegram), link 1.91:1
  // (Facebook, LinkedIn, a link's preview) and pin 2:3 (Pinterest)
  const SIZES = { square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920], wide: [1600, 900], link: [1200, 630], pin: [1000, 1500] };
  const GOLD = ["#F6DE95", "#D8B25B", "#A47B2A"];

  // ---------------------------------------------------------------- small helpers
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hex(c) {
    const v = parseInt(c.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function mix(a, b, k) {
    const x = hex(a), y = hex(b);
    return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",") + ")";
  }
  function rgba(c, al) {
    const x = hex(c);
    return `rgba(${x[0]},${x[1]},${x[2]},${al})`;
  }
  function vgrad(ctx, y0, y1, stops) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
  }
  function fillAll(ctx, W, H, style) {
    ctx.fillStyle = style;
    ctx.fillRect(0, 0, W, H);
  }
  function layer(W, H) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return c;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function goldFill(ctx, y0, y1) {
    return vgrad(ctx, y0, y1, [[0, GOLD[0]], [0.5, GOLD[1]], [1, GOLD[2]]]);
  }
  // a star of n points: radii r1 (points) and r2 (between them)
  function starPath(ctx, x, y, n, r1, r2, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n;
      const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  // a ridge: the sum of a few waves with seeded phases and a little noise, from x = 0 to W
  function ridge(W, y0, amp, R, rough) {
    const waves = [0, 1, 2, 3].map((i) => ({ f: (0.6 + R() * 1.4) * (i + 1), p: R() * 6.28, a: amp / (i * 1.3 + 1) }));
    const pts = [];
    const n = 90;
    for (let i = 0; i <= n; i++) {
      const x = (W * i) / n;
      let y = y0;
      waves.forEach((w) => (y -= w.a * Math.sin((x / W) * w.f * Math.PI + w.p)));
      y += (R() - 0.5) * amp * (rough || 0.12);
      pts.push([x, y]);
    }
    return pts;
  }
  function fillRidge(ctx, pts, H, style) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], H);
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(pts[pts.length - 1][0], H);
    ctx.closePath();
    ctx.fillStyle = style;
    ctx.fill();
  }
  function stars(ctx, W, H, R, count, maxY) {
    for (let i = 0; i < count; i++) {
      const x = R() * W, y = Math.pow(R(), 1.4) * maxY, r = R() < 0.92 ? 0.6 + R() * 1.4 : 1.8 + R() * 1.6;
      ctx.fillStyle = `rgba(255,248,230,${0.35 + R() * 0.6})`;
      ctx.beginPath();
      ctx.arc(x, y, r * (W / 1080), 0, 6.283);
      ctx.fill();
      if (r > 2) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 6 * (W / 1080));
        g.addColorStop(0, "rgba(255,240,210,0.35)");
        g.addColorStop(1, "rgba(255,240,210,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - 40, y - 40, 80, 80);
      }
    }
  }
  function crescent(ctx, x, y, r, sky) {
    const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 4);
    g.addColorStop(0, "rgba(255,236,190,0.28)");
    g.addColorStop(1, "rgba(255,236,190,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 4, 0, 6.283);
    ctx.fill();
    const L = layer(Math.ceil(r * 3), Math.ceil(r * 3));
    const c = L.getContext("2d");
    c.fillStyle = "#F7E7C1";
    c.beginPath();
    c.arc(r * 1.5, r * 1.5, r, 0, 6.283);
    c.fill();
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.arc(r * 1.5 + r * 0.42, r * 1.5 - r * 0.22, r * 0.86, 0, 6.283);
    c.fill();
    ctx.drawImage(L, x - r * 1.5, y - r * 1.5);
    void sky;
  }
  function glow(ctx, x, y, r, color, al) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, al));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.283);
    ctx.fill();
  }
  function mist(ctx, W, y, h, color, al) {
    ctx.fillStyle = vgrad(ctx, y - h, y + h, [[0, rgba(color, 0)], [0.5, rgba(color, al)], [1, rgba(color, 0)]]);
    ctx.fillRect(0, y - h, W, h * 2);
  }
  function cloud(ctx, x, y, w, R, al) {
    for (let i = 0; i < 14; i++) {
      const cx = x + (R() - 0.5) * w, cy = y + (R() - 0.5) * w * 0.18, r = w * (0.12 + R() * 0.16);
      glow(ctx, cx, cy, r, "#FFFFFF", al);
    }
  }

  // ---------------------------------------------------------------- landscapes
  function dawn(ctx, W, H, R) {
    const hz = H * 0.62;
    fillAll(ctx, W, H, vgrad(ctx, 0, hz, [[0, "#2C3866"], [0.35, "#7B6497"], [0.72, "#EE9C7E"], [1, "#FBD7A2"]]));
    stars(ctx, W, H, R, 60, hz * 0.3);
    const sx = W * 0.66, sy = hz - H * 0.02, sr = Math.min(W, H) * 0.075;
    glow(ctx, sx, sy, sr * 7, "#FFD9A0", 0.55);
    glow(ctx, sx, sy, sr * 2.2, "#FFF1C9", 0.8);
    ctx.fillStyle = "#FFF4D8";
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, 6.283);
    ctx.fill();
    cloud(ctx, W * 0.25, hz * 0.42, W * 0.5, R, 0.1);
    const cols = ["#C996A6", "#9C7598", "#6E5684", "#4A3B66", "#2B2343"];
    cols.forEach((c, i) => {
      const y = hz + (H - hz) * (i * 0.17) - H * 0.03;
      fillRidge(ctx, ridge(W, y, H * (0.09 - i * 0.008), R, 0.2), H, c);
      if (i < 3) mist(ctx, W, y + H * 0.03, H * 0.035, "#F6D2B8", 0.32 - i * 0.07);
    });
    // a few birds would be living beings: none
  }
  function dunes(ctx, W, H, R) {
    const hz = H * 0.6;
    fillAll(ctx, W, H, vgrad(ctx, 0, hz, [[0, "#3C2F5C"], [0.4, "#A1577A"], [0.75, "#F08A5D"], [1, "#FFD08A"]]));
    const sx = W * 0.3, sy = hz - H * 0.01, sr = Math.min(W, H) * 0.11;
    glow(ctx, sx, sy, sr * 5, "#FFC37A", 0.6);
    ctx.fillStyle = "#FFE6B0";
    ctx.beginPath();
    ctx.arc(sx, sy, sr, Math.PI, 0);
    ctx.fill();
    const lit = ["#E9A869", "#D98F57", "#BE7247", "#93533A", "#6A3B2E"];
    const shade = ["#C27F56", "#A9653F", "#8A4E35", "#653828", "#43251E"];
    lit.forEach((c, i) => {
      const y = hz + (H - hz) * (i * 0.2) - H * 0.005;
      const pts = ridge(W, y, H * (0.035 + i * 0.012), R, 0.02);
      const g = ctx.createLinearGradient(0, y - H * 0.06, W, y + H * 0.08);
      g.addColorStop(0, c);
      g.addColorStop(1, shade[i]);
      fillRidge(ctx, pts, H, g);
      // the wind's line along the crest
      ctx.strokeStyle = "rgba(255,226,170,0.35)";
      ctx.lineWidth = 1.5 * (W / 1080);
      ctx.beginPath();
      pts.forEach(([x, yy], k) => (k ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy)));
      ctx.stroke();
    });
  }
  function sea(ctx, W, H, R) {
    const hz = H * 0.58;
    fillAll(ctx, W, H, vgrad(ctx, 0, hz, [[0, "#8FB3D6"], [0.55, "#E9C9C8"], [1, "#FCE3BC"]]));
    cloud(ctx, W * 0.3, hz * 0.3, W * 0.6, R, 0.16);
    cloud(ctx, W * 0.75, hz * 0.55, W * 0.4, R, 0.12);
    const sx = W * 0.5, sr = Math.min(W, H) * 0.07;
    glow(ctx, sx, hz, sr * 6, "#FFDCA8", 0.6);
    ctx.fillStyle = "#FFF0CC";
    ctx.beginPath();
    ctx.arc(sx, hz, sr, Math.PI, 0);
    ctx.fill();
    // a headland on the left
    const land = ridge(W * 0.42, hz, H * 0.03, R, 0.1).map(([x, y]) => [x, Math.min(hz, y - (1 - x / (W * 0.42)) * H * 0.05)]);
    land.push([W * 0.46, hz]);
    fillRidge(ctx, land, hz + 1, "#6F7E9A");
    ctx.fillStyle = vgrad(ctx, hz, H, [[0, "#8DA5C2"], [0.35, "#5D7C9F"], [1, "#253F5E"]]);
    ctx.fillRect(0, hz, W, H - hz);
    // the sun's road on the water
    for (let i = 0; i < 260; i++) {
      const t = R();
      const y = hz + Math.pow(t, 1.6) * (H - hz);
      const spread = sr * (0.6 + t * 3.2);
      const x = sx + (R() - 0.5) * spread * 2;
      const w = (8 + R() * 30) * (0.4 + t) * (W / 1080);
      ctx.fillStyle = `rgba(255,226,170,${(1 - t) * 0.7 * R() + 0.1})`;
      ctx.fillRect(x - w / 2, y, w, 1.6 * (W / 1080) * (1 + t));
    }
    for (let i = 0; i < 160; i++) {
      const t = R(), y = hz + Math.pow(t, 1.4) * (H - hz), x = R() * W, w = (20 + R() * 60) * (0.3 + t) * (W / 1080);
      ctx.fillStyle = `rgba(255,255,255,${0.05 + R() * 0.1})`;
      ctx.fillRect(x, y, w, 1.2 * (W / 1080));
    }
  }
  // domes and minarets on the skyline, drawn from simple shapes
  function mosque(ctx, x, base, s, R) {
    const dome = (cx, w, h) => {
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, base - h * 0.35);
      ctx.bezierCurveTo(cx - w / 2, base - h * 1.05, cx + w / 2, base - h * 1.05, cx + w / 2, base - h * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(cx - w * 0.04, base - h * 1.15, w * 0.08, h * 0.22);
      ctx.fillRect(cx - w / 2 - w * 0.02, base - h * 0.36, w * 1.04, h * 0.36);
    };
    const minaret = (mx, h, w) => {
      ctx.fillRect(mx - w / 2, base - h, w, h);
      ctx.fillRect(mx - w * 0.9, base - h * 0.72, w * 1.8, w * 0.35);
      ctx.fillRect(mx - w * 0.9, base - h * 0.88, w * 1.8, w * 0.3);
      ctx.beginPath();
      ctx.moveTo(mx - w * 0.62, base - h);
      ctx.lineTo(mx, base - h - w * 4.2);
      ctx.lineTo(mx + w * 0.62, base - h);
      ctx.closePath();
      ctx.fill();
    };
    ctx.fillRect(x - s * 0.95, base - s * 0.28, s * 1.9, s * 0.28);
    dome(x, s * 0.95, s * 0.75);
    dome(x - s * 0.62, s * 0.5, s * 0.42);
    dome(x + s * 0.62, s * 0.5, s * 0.42);
    dome(x - s * 0.92, s * 0.26, s * 0.3);
    dome(x + s * 0.92, s * 0.26, s * 0.3);
    const mw = s * 0.055;
    const n = R() < 0.5 ? 2 : 4;
    minaret(x - s * 1.12, s * 1.35, mw);
    minaret(x + s * 1.12, s * 1.35, mw);
    if (n === 4) {
      minaret(x - s * 1.4, s * 1.05, mw * 0.9);
      minaret(x + s * 1.4, s * 1.05, mw * 0.9);
    }
  }
  function nightCity(ctx, W, H, R) {
    const hz = H * (H > W * 1.3 ? 0.86 : 0.7);
    fillAll(ctx, W, H, vgrad(ctx, 0, hz, [[0, "#070F26"], [0.5, "#16295A"], [0.85, "#3B4E86"], [1, "#6C6E9C"]]));
    stars(ctx, W, H, R, 340, hz * 0.85);
    crescent(ctx, W * 0.78, Math.min(H * 0.13, W * 0.1), Math.min(W, H) * 0.045);
    const ink = "#0A1328";
    ctx.fillStyle = "#121F40";
    const far = ridge(W, hz - H * 0.01, H * 0.012, R, 0.4);
    fillRidge(ctx, far, hz + 2, "#1A2A52");
    ctx.fillStyle = "#13203F";
    const s = Math.min(W, H) * 0.09;
    mosque(ctx, W * 0.18, hz, s * 0.7, R);
    mosque(ctx, W * 0.8, hz, s * 0.6, R);
    ctx.fillStyle = ink;
    mosque(ctx, W * 0.5, hz, s * 1.15, R);
    // houses along the shore and their windows
    for (let x = 0; x < W;) {
      const w = (18 + R() * 40) * (W / 1080), h = (10 + R() * 34) * (H / 1920) * 1.6;
      ctx.fillStyle = ink;
      ctx.fillRect(x, hz - h, w + 1, h + 1);
      if (R() < 0.55) {
        ctx.fillStyle = `rgba(255,205,130,${0.5 + R() * 0.4})`;
        ctx.fillRect(x + w * 0.3, hz - h * 0.6, 2.5 * (W / 1080), 3 * (W / 1080));
      }
      x += w;
    }
    ctx.fillStyle = vgrad(ctx, hz, H, [[0, "#1A2850"], [1, "#050A18"]]);
    ctx.fillRect(0, hz, W, H - hz);
    for (let i = 0; i < 220; i++) {
      const t = R(), y = hz + Math.pow(t, 1.3) * (H - hz), x = R() * W, w = (10 + R() * 50) * (0.3 + t) * (W / 1080);
      ctx.fillStyle = `rgba(255,214,150,${(0.05 + R() * 0.25) * (1 - t)})`;
      ctx.fillRect(x, y, w, 1.4 * (W / 1080));
    }
  }
  function tulipShape(ctx, x, y, s, color, R) {
    ctx.strokeStyle = "#4E7A3A";
    ctx.lineWidth = Math.max(1, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (R() - 0.5) * s * 0.3, y + s * 1.6);
    ctx.stroke();
    ctx.fillStyle = "#5E8C45";
    ctx.beginPath();
    ctx.ellipse(x - s * 0.25, y + s * 1.1, s * 0.14, s * 0.5, -0.4, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.42, y - s * 0.55);
    ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.2, x, y + s * 0.18);
    ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.2, x + s * 0.42, y - s * 0.55);
    ctx.lineTo(x + s * 0.2, y - s * 0.3);
    ctx.lineTo(x, y - s * 0.62);
    ctx.lineTo(x - s * 0.2, y - s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(x - s * 0.16, y - s * 0.12, s * 0.07, s * 0.22, 0.2, 0, 6.283);
    ctx.fill();
  }
  function tulips(ctx, W, H, R) {
    const hz = H * 0.5;
    fillAll(ctx, W, H, vgrad(ctx, 0, hz, [[0, "#9CC3E4"], [0.7, "#DDEBF2"], [1, "#F6F2E4"]]));
    cloud(ctx, W * 0.28, hz * 0.3, W * 0.5, R, 0.32);
    cloud(ctx, W * 0.78, hz * 0.18, W * 0.38, R, 0.28);
    fillRidge(ctx, ridge(W, hz, H * 0.03, R, 0.1), H, "#A9C79A");
    fillRidge(ctx, ridge(W, hz + H * 0.025, H * 0.02, R, 0.1), H, "#86B27A");
    const fy = hz + H * 0.05;
    ctx.fillStyle = vgrad(ctx, fy, H, [[0, "#7FA86B"], [1, "#4F7A3E"]]);
    ctx.fillRect(0, fy, W, H - fy);
    const bands = ["#D9314A", "#F2A1B6", "#F4C430", "#E8603C", "#B84A9C", "#C9A6E0"];
    const rows = [];
    for (let t = 0.0; t < 1.02;) {
      rows.push(t);
      t += 0.012 + t * 0.05;
    }
    rows.forEach((t) => {
      const y = fy + t * (H - fy);
      const s = (4 + t * 34) * (W / 1080);
      const band = bands[Math.floor((t * 7 + 0.2) % bands.length)];
      for (let x = -s; x < W + s; x += s * (0.95 + R() * 0.3)) {
        tulipShape(ctx, x + (R() - 0.5) * s * 0.4, y + (R() - 0.5) * s * 0.3, s, R() < 0.06 ? mix(band, "#FFFFFF", 0.3) : band, R);
      }
    });
    mist(ctx, W, fy, H * 0.02, "#FFFFFF", 0.35);
  }
  function blossomFlower(ctx, x, y, r, R) {
    const petal = R() < 0.3 ? "#FFFFFF" : R() < 0.6 ? "#FBD3DC" : "#F5AFC0";
    const rot = R() * 6.283;
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * 6.283) / 5;
      ctx.fillStyle = petal;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.42, a, 0, 6.283);
      ctx.fill();
    }
    ctx.fillStyle = "#D9506E";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.22, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = "#F2C25B";
    for (let i = 0; i < 6; i++) {
      const a = (i * 6.283) / 6 + rot;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3, r * 0.06, 0, 6.283);
      ctx.fill();
    }
  }
  function blossom(ctx, W, H, R) {
    fillAll(ctx, W, H, vgrad(ctx, 0, H, [[0, "#F5E9EC"], [0.6, "#EFE4E8"], [1, "#DCE8E4"]]));
    glow(ctx, W * 0.8, H * 0.15, Math.max(W, H) * 0.5, "#FFFFFF", 0.6);
    const flowers = [];
    const branch = (x, y, len, ang, w, depth) => {
      const segs = 6;
      let px = x, py = y, a = ang;
      for (let i = 0; i < segs; i++) {
        a += (R() - 0.5) * 0.35;
        const nx = px + Math.cos(a) * (len / segs), ny = py + Math.sin(a) * (len / segs);
        ctx.strokeStyle = "#4A3832";
        ctx.lineCap = "round";
        ctx.lineWidth = Math.max(1.2, w * (1 - i / (segs * 1.4)));
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        px = nx;
        py = ny;
        if (depth > 0 && R() < 0.5) branch(px, py, len * 0.55, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5), w * 0.55, depth - 1);
        if (depth < 2 || R() < 0.4) flowers.push([px + (R() - 0.5) * 30, py + (R() - 0.5) * 30]);
      }
    };
    const u = Math.min(W, H);
    branch(-u * 0.05, H * 0.08, u * 0.95, 0.25, u * 0.028, 3);
    branch(W + u * 0.05, H * 0.92, u * 0.85, Math.PI + 0.35, u * 0.024, 3);
    flowers.forEach(([x, y]) => {
      for (let k = 0; k < 2; k++) blossomFlower(ctx, x + (R() - 0.5) * u * 0.06, y + (R() - 0.5) * u * 0.06, u * (0.016 + R() * 0.014), R);
    });
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = R() < 0.5 ? "rgba(245,175,192,0.7)" : "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(R() * W, R() * H, u * 0.008, u * 0.005, R() * 6.283, 0, 6.283);
      ctx.fill();
    }
  }
  function pine(ctx, x, base, h, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < 4; i++) {
      const y = base - h * (0.25 + i * 0.22), w = h * (0.34 - i * 0.07);
      ctx.beginPath();
      ctx.moveTo(x - w, y + h * 0.18);
      ctx.lineTo(x, y - h * 0.22);
      ctx.lineTo(x + w, y + h * 0.18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(x - h * 0.025, base - h * 0.25, h * 0.05, h * 0.25);
  }
  function valley(ctx, W, H, R) {
    const hz = H * 0.45;
    fillAll(ctx, W, H, vgrad(ctx, 0, H, [[0, "#CFE2E3"], [0.45, "#F3EDDC"], [1, "#E8EDE0"]]));
    glow(ctx, W * 0.5, hz * 0.85, Math.max(W, H) * 0.35, "#FFF6DC", 0.75);
    const cols = ["#B5C9C2", "#94B1A6", "#6F9584", "#4D7564", "#2F5546"];
    cols.forEach((c, i) => {
      const y = hz + (H - hz) * i * 0.2;
      const pts = ridge(W, y, H * (0.05 - i * 0.004), R, 0.2);
      fillRidge(ctx, pts, H, c);
      if (i >= 2) {
        const h = (14 + i * 14) * (H / 1080);
        for (let k = 0; k < pts.length; k += 1 + Math.floor(R() * 2)) {
          if (R() < 0.55) pine(ctx, pts[k][0] + (R() - 0.5) * 10, pts[k][1] + h * 0.15, h * (0.7 + R() * 0.6), c);
        }
      }
      mist(ctx, W, y + H * 0.04, H * 0.04, "#FFFFFF", 0.45 - i * 0.06);
    });
  }

  // ---------------------------------------------------------------- patterns
  function lattice(ctx, W, H, s, draw) {
    for (let y = -s; y < H + s; y += s) for (let x = -s; x < W + s; x += s) draw(x, y);
  }
  function girih(ctx, W, H) {
    const u = Math.min(W, H);
    const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, "#15604F");
    g.addColorStop(0.6, "#0B3D35");
    g.addColorStop(1, "#062520");
    fillAll(ctx, W, H, g);
    const s = u / 6.5;
    ctx.lineJoin = "miter";
    lattice(ctx, W, H, s, (x, y) => {
      const cx = x + s / 2, cy = y + s / 2;
      starPath(ctx, cx, cy, 8, s * 0.5, s * 0.33, Math.PI / 8);
      ctx.fillStyle = "rgba(216,178,91,0.06)";
      ctx.fill();
      ctx.strokeStyle = "rgba(216,178,91,0.55)";
      ctx.lineWidth = s * 0.03;
      ctx.stroke();
      ctx.strokeStyle = "#0B3D35";
      ctx.lineWidth = s * 0.01;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.12, 0, 6.283);
      ctx.strokeStyle = "rgba(216,178,91,0.4)";
      ctx.lineWidth = s * 0.012;
      ctx.stroke();
    });
  }
  function zellige(ctx, W, H) {
    fillAll(ctx, W, H, "#F3EEE1");
    const u = Math.min(W, H), s = u / 5.5;
    const fills = ["#1F5C8C", "#1E7A6B"];
    lattice(ctx, W, H, s, (x, y) => {
      const i = Math.round(x / s + y / s) & 1;
      starPath(ctx, x + s / 2, y + s / 2, 8, s * 0.47, s * 0.34, Math.PI / 8);
      ctx.fillStyle = fills[i];
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = s * 0.035;
      ctx.stroke();
      starPath(ctx, x + s / 2, y + s / 2, 8, s * 0.2, s * 0.13, Math.PI / 8);
      ctx.fillStyle = "#E9C46A";
      ctx.fill();
      // the cross between four stars
      starPath(ctx, x, y, 4, s * 0.2, s * 0.1, Math.PI / 4);
      ctx.fillStyle = "#C8553D";
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = s * 0.025;
      ctx.stroke();
    });
  }
  function rosette(ctx, W, H) {
    fillAll(ctx, W, H, vgrad(ctx, 0, H, [[0, "#F6F1E6"], [1, "#ECE3D0"]]));
    const u = Math.min(W, H), r = u / 9, dx = r, dy = r * Math.sqrt(3);
    ctx.strokeStyle = "rgba(164,123,42,0.55)";
    ctx.lineWidth = u * 0.0022;
    for (let row = -2; row * dy / 2 < H + r * 2; row++) {
      for (let col = -2; col * dx < W + r * 2; col++) {
        const x = col * dx + ((row & 1) ? dx / 2 : 0), y = (row * dy) / 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.283);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "rgba(164,123,42,0.5)";
    for (let row = -2; row * dy / 2 < H + r * 2; row++) {
      for (let col = -2; col * dx < W + r * 2; col++) {
        const x = col * dx + ((row & 1) ? dx / 2 : 0), y = (row * dy) / 2;
        ctx.beginPath();
        ctx.arc(x, y, u * 0.004, 0, 6.283);
        ctx.fill();
      }
    }
  }
  function iznikTulip(ctx, x, y, s, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = "#2E8B57";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.2);
    ctx.quadraticCurveTo(-s * 0.5, s * 0.1, -s * 0.55, -s * 0.25);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.05, 0, s * 0.2);
    ctx.moveTo(0, s * 0.2);
    ctx.quadraticCurveTo(s * 0.5, s * 0.1, s * 0.55, -s * 0.25);
    ctx.quadraticCurveTo(s * 0.2, -s * 0.05, 0, s * 0.2);
    ctx.fill();
    ctx.fillStyle = "#C8372D";
    ctx.beginPath();
    ctx.moveTo(-s * 0.22, -s * 0.05);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.5, -s * 0.12, -s * 0.78);
    ctx.lineTo(-s * 0.06, -s * 0.5);
    ctx.lineTo(0, -s * 0.85);
    ctx.lineTo(s * 0.06, -s * 0.5);
    ctx.lineTo(s * 0.12, -s * 0.78);
    ctx.quadraticCurveTo(s * 0.3, -s * 0.5, s * 0.22, -s * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1D3E8A";
    ctx.lineWidth = s * 0.03;
    ctx.stroke();
    ctx.restore();
  }
  function iznik(ctx, W, H) {
    fillAll(ctx, W, H, "#FBF9F3");
    const u = Math.min(W, H), s = u / 3.2;
    lattice(ctx, W, H, s, (x, y) => {
      const cx = x + s / 2, cy = y + s / 2;
      ctx.strokeStyle = "rgba(42,140,150,0.55)";
      ctx.lineWidth = s * 0.012;
      ctx.strokeRect(x, y, s, s);
      // the rosette: eight lobes of cobalt, a coral heart
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.fillStyle = "#1D3E8A";
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * s * 0.1, cy + Math.sin(a) * s * 0.1, s * 0.085, s * 0.045, a, 0, 6.283);
        ctx.fill();
      }
      ctx.fillStyle = "#C8372D";
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.055, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = "#FBF9F3";
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.02, 0, 6.283);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        iznikTulip(ctx, cx + Math.cos(a) * s * 0.33, cy + Math.sin(a) * s * 0.33, s * 0.24, a + Math.PI / 2);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.fillStyle = "#2A8C96";
        starPath(ctx, cx + Math.cos(a) * s * 0.36, cy + Math.sin(a) * s * 0.36, 4, s * 0.05, s * 0.02, a);
        ctx.fill();
      }
    });
  }
  function plain(ctx, W, H) {
    fillAll(ctx, W, H, vgrad(ctx, 0, H, [[0, "#F5F3EC"], [1, "#E9E6DA"]]));
    const u = Math.min(W, H), m = u * 0.035;
    ctx.strokeStyle = goldFill(ctx, 0, H);
    ctx.lineWidth = u * 0.006;
    ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
    ctx.lineWidth = u * 0.002;
    ctx.strokeRect(m + u * 0.012, m + u * 0.012, W - 2 * m - u * 0.024, H - 2 * m - u * 0.024);
    [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].forEach(([x, y]) => {
      starPath(ctx, x, y, 8, u * 0.022, u * 0.011, Math.PI / 8);
      ctx.fillStyle = goldFill(ctx, y - u * 0.03, y + u * 0.03);
      ctx.fill();
    });
  }
  function emerald(ctx, W, H) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
    g.addColorStop(0, "#1A6B5A");
    g.addColorStop(0.55, "#0B3D35");
    g.addColorStop(1, "#04201B");
    fillAll(ctx, W, H, g);
    const u = Math.min(W, H), s = u / 10;
    lattice(ctx, W, H, s, (x, y) => {
      ctx.strokeStyle = "rgba(216,178,91,0.12)";
      ctx.lineWidth = u * 0.0015;
      ctx.strokeRect(x + s * 0.27, y + s * 0.27, s * 0.46, s * 0.46);
      ctx.beginPath();
      ctx.moveTo(x + s / 2, y + s * 0.17);
      ctx.lineTo(x + s * 0.83, y + s / 2);
      ctx.lineTo(x + s / 2, y + s * 0.83);
      ctx.lineTo(x + s * 0.17, y + s / 2);
      ctx.closePath();
      ctx.stroke();
    });
    const m = u * 0.035;
    ctx.strokeStyle = rgba("#D8B25B", 0.7);
    ctx.lineWidth = u * 0.003;
    ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
  }

  // id, its words (an English key the app translates), how it is drawn, light or dark under the text
  const BACKGROUNDS = [
    { id: "dawn", name: "Dawn over the mountains", kind: "scene", paint: dawn, panel: "light" },
    { id: "city", name: "A night of domes", kind: "scene", paint: nightCity, panel: "dark" },
    { id: "sea", name: "Evening by the sea", kind: "scene", paint: sea, panel: "light" },
    { id: "tulips", name: "Tulip field", kind: "scene", paint: tulips, panel: "light" },
    { id: "blossom", name: "Spring blossom", kind: "scene", paint: blossom, panel: "light" },
    { id: "dunes", name: "Desert at sunset", kind: "scene", paint: dunes, panel: "dark" },
    { id: "valley", name: "Misty valley", kind: "scene", paint: valley, panel: "light" },
    { id: "girih", name: "Girih", kind: "pattern", paint: girih, panel: "light" },
    { id: "iznik", name: "Iznik tile", kind: "pattern", paint: iznik, panel: "light" },
    { id: "zellige", name: "Zellige", kind: "pattern", paint: zellige, panel: "light" },
    { id: "rosette", name: "Rosettes", kind: "pattern", paint: rosette, panel: "light" },
    { id: "emerald", name: "Emerald", kind: "pattern", paint: emerald, panel: "dark" },
    { id: "plain", name: "Plain", kind: "pattern", paint: plain, panel: "none" },
  ];
  const byId = (id) => BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0];

  const INKS = {
    light: { panel: "rgba(255,253,248,0.9)", solid: "rgba(255,253,248,0.97)", edge: "rgba(164,123,42,0.55)", ink: "#13211C", arabic: "#0B3D35", body: "#24332D", meta: "#5E6E67", gold: "#9A7427", rule: "rgba(19,33,28,0.12)" },
    dark: { panel: "rgba(6,22,24,0.62)", solid: "rgba(6,30,27,0.93)", edge: "rgba(216,178,91,0.6)", ink: "#F5F0E3", arabic: "#FFF6DF", body: "#EDE7D8", meta: "#BAC6C0", gold: "#E2C06E", rule: "rgba(255,255,255,0.16)" },
  };
  INKS.none = INKS.light;
  // the critics' five tones, as in the app (best … bad), and the Python isnady's names for them
  const TONES = { best: "#1D7A3E", good: "#2D63B0", fair: "#9A7300", weak: "#C25A17", bad: "#C62828", none: "#7A8781" };
  TONES.sound = TONES.best;
  TONES.rejected = TONES.bad;

  // ---------------------------------------------------------------- text
  const FONTS = { arabic: '"Amiri", "Noto Naskh Arabic", serif', body: '"isnady-saw", "Newsreader", "Source Serif 4", Georgia, serif', ui: '"isnady-saw", "Public Sans", "Inter", system-ui, sans-serif' };
  function wrap(ctx, text, width) {
    const lines = [];
    String(text).split(/\n+/).forEach((para) => {
      const words = para.split(/\s+/).filter(Boolean);
      let line = "";
      words.forEach((w) => {
        const tryLine = line ? line + " " + w : w;
        if (ctx.measureText(tryLine).width <= width || !line) line = tryLine;
        else {
          lines.push(line);
          line = w;
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }
  // as many lines as fit; the last ends with … when the text goes on
  function clip(ctx, lines, max) {
    if (lines.length <= max) return { lines, cut: false };
    const out = lines.slice(0, max);
    out[max - 1] = out[max - 1].replace(/[\s,.;:،]*\S*$/, "") + " …";
    return { lines: out, cut: true };
  }

  // the isnady mark: four gilt squares turned about a medallion with إسنادي, as the app's icon
  function mark(ctx, x, y, s) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y - s * 0.05, 0, x, y, s * 0.7);
    g.addColorStop(0, "#15604F");
    g.addColorStop(0.6, "#0B3D35");
    g.addColorStop(1, "#062520");
    roundRect(ctx, x - s / 2, y - s / 2, s, s, s * 0.22);
    ctx.fillStyle = g;
    ctx.fill();
    const gold = goldFill(ctx, y - s / 2, y + s / 2);
    [0, Math.PI / 4, Math.PI / 8, (3 * Math.PI) / 8].forEach((a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = gold;
      ctx.lineWidth = s * 0.035;
      ctx.strokeRect(-s * 0.2, -s * 0.2, s * 0.4, s * 0.4);
      ctx.restore();
    });
    ctx.beginPath();
    ctx.arc(x, y, s * 0.17, 0, 6.283);
    ctx.fillStyle = "#0B3D35";
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = s * 0.012;
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.font = `700 ${s * 0.112}px ${FONTS.arabic}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.fillText("إسنادي", x, y - s * 0.004);
    ctx.restore();
  }
  // a gilt rule with a small star at its middle
  function ornament(ctx, cx, y, w, ink) {
    ctx.save();
    ctx.strokeStyle = ink.gold;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = Math.max(1, w * 0.006);
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, y);
    ctx.lineTo(cx - w * 0.07, y);
    ctx.moveTo(cx + w * 0.07, y);
    ctx.lineTo(cx + w / 2, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    starPath(ctx, cx, y, 8, w * 0.04, w * 0.02, Math.PI / 8);
    ctx.fillStyle = ink.gold;
    ctx.fill();
    ctx.restore();
  }

  function isArabic(s) {
    return /[؀-ۿ]/.test(s || "");
  }

  // the panel the words sit on: frosted over a landscape (where the canvas can blur), plain over a pattern
  function panel(ctx, bg, W, H, x, y, w, h, r, paintBg) {
    const ink = INKS[bg.panel];
    if (bg.panel === "none") return ink;
    const fill = bg.kind === "pattern" ? ink.solid : ink.panel;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = Math.min(W, H) * 0.04;
    ctx.shadowOffsetY = Math.min(W, H) * 0.01;
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
    if (bg.kind === "scene" && "filter" in ctx && canBlur()) {
      ctx.save();
      roundRect(ctx, x, y, w, h, r);
      ctx.clip();
      ctx.filter = `blur(${Math.round(Math.min(W, H) * 0.025)}px)`;
      paintBg();
      ctx.filter = "none";
      ctx.fillStyle = ink.panel;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    roundRect(ctx, x + r * 0.25, y + r * 0.25, w - r * 0.5, h - r * 0.5, r * 0.75);
    ctx.strokeStyle = ink.edge;
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0018);
    ctx.stroke();
    return ink;
  }
  let blurOk = null;
  function canBlur() {
    if (blurOk !== null) return blurOk;
    try {
      const c = layer(8, 8).getContext("2d");
      c.filter = "blur(2px)";
      blurOk = c.filter === "blur(2px)";
    } catch (e) {
      blurOk = false;
    }
    return blurOk;
  }

  // ---------------------------------------------------------------- the cards
  // spec: { kind: "hadith" | "chain" | "invite", size: "square" | "story" | "wide", bg: id, seed,
  //         hadith: { arabic, translation, source, grade: { label, tone }, rtl }, chain: { book, links: [{ name, sub, tone }], end },
  //         invite: { title, line, points: [...], store }, footer: "isnady.net", more: "Read on in isnady" }
  function draw(canvas, spec) {
    const [W, H] = SIZES[spec.size] || SIZES.square;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const bg = byId(spec.bg);
    const seed = spec.seed || 7;
    // the background once, on its own layer: drawn under the card and again, blurred, under a frosted panel
    const base = layer(W, H);
    bg.paint(base.getContext("2d"), W, H, rng(seed));
    ctx.drawImage(base, 0, 0);
    const paintBg = () => ctx.drawImage(base, 0, 0);
    const u = Math.min(W, H);
    const tall = H / W >= 1.45, broad = W / H >= 1.5;
    const margin = tall ? u * 0.08 : u * 0.075;
    const pw = broad ? Math.min(W - 2 * margin, u * 1.3) : W - 2 * margin, px = (W - pw) / 2;
    const inner = broad ? pw * 0.07 : pw * 0.085;
    const cw = pw - 2 * inner;
    const maxH = tall ? H * 0.66 : H - 2 * margin;
    const layout = spec.kind === "chain" ? chainLayout : spec.kind === "invite" ? inviteLayout : hadithLayout;
    const plan = layout(ctx, spec, cw, maxH - inner * 1.6, u);
    const ph = Math.min(maxH, plan.height + inner * 1.6);
    // on a story the card sits a little high, leaving the foot of the landscape (its horizon, its city) in sight
    const py = tall ? Math.max(margin * 1.6, (H * 0.88 - ph) / 2) : (H - ph) / 2;
    const ink = panel(ctx, bg, W, H, px, py, pw, ph, u * 0.035, paintBg);
    plan.paint(ink, px + inner, py + inner * 0.8, cw);
    return canvas;
  }

  function footerHeight(u) {
    return u * 0.075;
  }
  function footer(ctx, ink, x, y, w, u, spec) {
    ctx.strokeStyle = ink.rule;
    ctx.lineWidth = Math.max(1, u * 0.0015);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
    const s = u * 0.05, cy = y + u * 0.045;
    mark(ctx, x + s / 2, cy, s);
    ctx.fillStyle = ink.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.direction = "ltr";
    ctx.font = `600 ${u * 0.03}px ${FONTS.ui}`;
    ctx.fillText("isnady", x + s * 1.3, cy - u * 0.004);
    ctx.fillStyle = ink.meta;
    ctx.font = `400 ${u * 0.021}px ${FONTS.ui}`;
    ctx.textAlign = "right";
    ctx.fillText(spec.footer || "isnady.net", x + w, cy);
  }

  function hadithLayout(ctx, spec, cw, maxH, u) {
    const h = spec.hadith || {};
    const hasAr = !!(h.arabic && h.arabic.trim()), hasTr = !!(h.translation && h.translation.trim());
    const trRtl = isArabic(h.translation) || h.rtl;
    const foot = footerHeight(u);
    const fixed = u * 0.05 + u * 0.06 + foot + u * 0.03; // the star on top, the source line, the footer
    let best = null;
    for (let k = 1; k >= 0.42; k -= 0.04) {
      const arSize = u * 0.05 * k, trSize = u * 0.038 * k;
      ctx.font = `400 ${arSize}px ${FONTS.arabic}`;
      ctx.direction = "rtl";
      const ar = hasAr ? wrap(ctx, h.arabic, cw) : [];
      ctx.font = `400 ${trSize}px ${trRtl ? FONTS.arabic : FONTS.body}`;
      ctx.direction = trRtl ? "rtl" : "ltr";
      const tr = hasTr ? wrap(ctx, h.translation, cw) : [];
      const arLh = arSize * 1.75, trLh = trSize * (trRtl ? 1.7 : 1.45);
      const gap = hasAr && hasTr ? u * 0.06 : 0;
      const height = fixed + ar.length * arLh + tr.length * trLh + gap;
      best = { arSize, trSize, ar, tr, arLh, trLh, gap, cut: false };
      if (height <= maxH) break;
    }
    // still too long at the smallest size: the translation (or the Arabic alone) is cut, and the card says so
    const room = maxH - fixed - best.gap - (spec.more ? u * 0.04 : 0);
    if (fixed + best.ar.length * best.arLh + best.tr.length * best.trLh + best.gap > maxH) {
      best.cut = true;
      const arShare = hasTr ? Math.min(best.ar.length * best.arLh, room * 0.45) : room;
      const a = clip(ctx, best.ar, Math.max(hasAr ? 1 : 0, Math.floor(arShare / best.arLh)));
      best.ar = a.lines;
      const t = clip(ctx, best.tr, Math.max(hasTr ? 1 : 0, Math.floor((room - best.ar.length * best.arLh) / best.trLh)));
      best.tr = t.lines;
    }
    const height = fixed + best.ar.length * best.arLh + best.tr.length * best.trLh + best.gap + (best.cut && spec.more ? u * 0.04 : 0);
    return {
      height,
      paint(ink, x, y, w) {
        const cx = x + w / 2;
        let yy = y + u * 0.015;
        ornament(ctx, cx, yy, w * 0.5, ink);
        yy += u * 0.045;
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        if (best.ar.length) {
          ctx.direction = "rtl";
          ctx.fillStyle = ink.arabic;
          ctx.font = `400 ${best.arSize}px ${FONTS.arabic}`;
          best.ar.forEach((l) => {
            yy += best.arLh;
            ctx.fillText(l, cx, yy - best.arLh * 0.3);
          });
        }
        if (best.gap) {
          ornament(ctx, cx, yy + best.gap * 0.45, w * 0.18, ink);
          yy += best.gap;
        }
        if (best.tr.length) {
          ctx.direction = trRtl ? "rtl" : "ltr";
          ctx.fillStyle = ink.body;
          ctx.font = `400 ${best.trSize}px ${trRtl ? FONTS.arabic : FONTS.body}`;
          best.tr.forEach((l) => {
            yy += best.trLh;
            ctx.fillText(l, cx, yy - best.trLh * 0.28);
          });
        }
        if (best.cut && spec.more) {
          yy += u * 0.04;
          ctx.direction = "ltr";
          ctx.font = `italic 400 ${u * 0.022}px ${FONTS.body}`;
          ctx.fillStyle = ink.meta;
          ctx.fillText(spec.more, cx, yy - u * 0.01);
        }
        // the source, and the grade as a coloured pill beside it
        yy += u * 0.06;
        sourceLine(ctx, ink, cx, yy - u * 0.018, w, u, h.source, h.grade);
        footer(ctx, ink, x, yy + u * 0.02, w, u, spec);
      },
    };
  }
  function sourceLine(ctx, ink, cx, y, w, u, source, grade) {
    ctx.direction = isArabic(source) ? "rtl" : "ltr";
    ctx.font = `600 ${u * 0.026}px ${FONTS.ui}`;
    const sw = source ? ctx.measureText(source).width : 0;
    let gw = 0, gl = "";
    if (grade && grade.label) {
      gl = grade.label;
      ctx.font = `600 ${u * 0.021}px ${FONTS.ui}`;
      gw = ctx.measureText(gl).width + u * 0.036;
    }
    const gap = sw && gw ? u * 0.02 : 0;
    let x = cx - (sw + gap + gw) / 2;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if (sw) {
      ctx.font = `600 ${u * 0.026}px ${FONTS.ui}`;
      ctx.fillStyle = ink.gold;
      ctx.direction = "ltr";
      ctx.fillText(source, x, y);
      x += sw + gap;
    }
    if (gw) {
      const tone = TONES[grade.tone] || TONES.none;
      roundRect(ctx, x, y - u * 0.019, gw, u * 0.038, u * 0.019);
      ctx.fillStyle = tone;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `600 ${u * 0.021}px ${FONTS.ui}`;
      ctx.direction = isArabic(gl) ? "rtl" : "ltr";
      ctx.textAlign = "center";
      ctx.fillText(gl, x + gw / 2, y + u * 0.001);
    }
  }

  // the chain: the book at the top, each narrator a knot on a gilt thread, the Prophet ﷺ at the end in gold
  function chainLayout(ctx, spec, cw, maxH, u) {
    const c = spec.chain || { links: [] };
    const foot = footerHeight(u);
    const head = u * 0.11;
    const nodes = [{ name: c.book, sub: "", book: true }].concat(c.links || []).concat(c.end ? [{ name: c.end, end: true }] : []);
    let step = u * 0.085;
    const avail = maxH - head - foot - u * 0.03;
    let shown = nodes, skipped = 0;
    if (nodes.length * step > avail) {
      step = Math.max(u * 0.058, avail / nodes.length);
      const fit = Math.floor(avail / step);
      if (fit < nodes.length) {
        skipped = nodes.length - fit + 1;
        shown = nodes.slice(0, Math.ceil((fit - 1) / 2)).concat([{ gap: skipped }]).concat(nodes.slice(nodes.length - Math.floor((fit - 1) / 2)));
      }
    }
    const height = head + shown.length * step + foot + u * 0.03;
    return {
      height,
      paint(ink, x, y, w) {
        const cx = x + w / 2;
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.direction = "ltr";
        ctx.fillStyle = ink.ink;
        ctx.font = `600 ${u * 0.036}px ${FONTS.body}`;
        ctx.fillText(spec.title || "", cx, y + u * 0.045);
        ornament(ctx, cx, y + u * 0.075, w * 0.4, ink);
        let yy = y + head;
        const tx = x + w * 0.16;
        // the thread
        ctx.strokeStyle = ink.gold;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = u * 0.004;
        ctx.beginPath();
        ctx.moveTo(tx, yy + step * 0.5);
        ctx.lineTo(tx, yy + step * (shown.length - 0.5));
        ctx.stroke();
        ctx.globalAlpha = 1;
        shown.forEach((nd) => {
          const ny = yy + step * 0.5;
          if (nd.gap) {
            ctx.fillStyle = ink.meta;
            [-1, 0, 1].forEach((k) => {
              ctx.beginPath();
              ctx.arc(tx, ny + k * step * 0.18, u * 0.004, 0, 6.283);
              ctx.fill();
            });
            ctx.textAlign = "left";
            ctx.font = `italic 400 ${u * 0.022}px ${FONTS.body}`;
            ctx.fillText(nd.label || `+${nd.gap}`, tx + u * 0.04, ny + u * 0.008);
            yy += step;
            return;
          }
          const r = nd.end ? u * 0.02 : nd.book ? u * 0.016 : u * 0.013;
          ctx.beginPath();
          if (nd.book) roundRect(ctx, tx - r, ny - r, r * 2, r * 2, r * 0.3);
          else ctx.arc(tx, ny, r, 0, 6.283);
          ctx.fillStyle = nd.end ? goldFill(ctx, ny - r, ny + r) : nd.book ? ink.arabic : TONES[nd.tone] || TONES.none;
          ctx.fill();
          ctx.strokeStyle = ink.panel === INKS.dark.panel ? "#0B1E1C" : "#FFFFFF";
          ctx.lineWidth = u * 0.004;
          ctx.stroke();
          const nameRtl = isArabic(nd.name);
          ctx.textAlign = "left";
          ctx.direction = "ltr";
          ctx.fillStyle = nd.end ? ink.gold : ink.ink;
          const size = nd.end || nd.book ? u * 0.03 : u * 0.028;
          ctx.font = `${nd.end || nd.book ? 700 : 500} ${size}px ${nameRtl ? FONTS.arabic : FONTS.ui}`;
          const nx = tx + u * 0.04;
          let label = nd.name || "";
          while (ctx.measureText(label).width > w - (nx - x) && label.length > 4) label = label.slice(0, -2);
          ctx.fillText(label === nd.name ? label : label + "…", nx, ny + (nd.sub ? -u * 0.004 : u * 0.01));
          if (nd.sub) {
            // what the critics said can be a long Arabic line: as much of it as the card is wide
            ctx.fillStyle = ink.meta;
            ctx.font = `400 ${u * 0.02}px ${FONTS.ui}`;
            const room = w - (nx - x);
            let sub = nd.sub;
            if (ctx.measureText(sub).width > room) {
              while (sub.length > 4 && ctx.measureText(sub + "…").width > room) sub = sub.slice(0, -1);
              sub = sub.trimEnd() + "…";
            }
            ctx.fillText(sub, nx, ny + u * 0.026);
          }
          yy += step;
        });
        footer(ctx, ink, x, yy + u * 0.02, w, u, spec);
      },
    };
  }

  function inviteLayout(ctx, spec, cw, maxH, u) {
    const v = spec.invite || {};
    const foot = footerHeight(u);
    // in Arabic, Persian or Urdu the words run from the right, in their own letters
    const rtl = isArabic(v.line);
    const dir = rtl ? "rtl" : "ltr";
    const bodyF = rtl ? FONTS.arabic : FONTS.body, uiF = rtl ? FONTS.arabic : FONTS.ui;
    const k = rtl ? 1.12 : 1;
    ctx.direction = dir;
    ctx.font = `400 ${u * 0.034 * k}px ${bodyF}`;
    const line = wrap(ctx, v.line || "", cw);
    const pts = (v.points || []).map((p) => {
      ctx.font = `400 ${u * 0.027 * k}px ${uiF}`;
      return wrap(ctx, p, cw - u * 0.06);
    });
    const lh = rtl ? 1.25 : 1;
    const height = u * 0.2 + u * 0.075 + line.length * u * 0.05 * lh + u * 0.04 + pts.reduce((a, p) => a + p.length * u * 0.04 * lh + u * 0.022, 0) + (v.store ? u * 0.1 : 0) + foot;
    return {
      height,
      paint(ink, x, y, w) {
        const cx = x + w / 2;
        mark(ctx, cx, y + u * 0.09, u * 0.16);
        let yy = y + u * 0.2 + u * 0.06;
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.direction = "ltr";
        ctx.fillStyle = ink.ink;
        ctx.font = `700 ${u * 0.06}px ${FONTS.ui}`;
        ctx.fillText(v.title || "isnady", cx, yy);
        yy += u * 0.015;
        ctx.direction = dir;
        ctx.fillStyle = ink.body;
        ctx.font = `400 ${u * 0.034 * k}px ${bodyF}`;
        line.forEach((l) => {
          yy += u * 0.05 * lh;
          ctx.fillText(l, cx, yy);
        });
        yy += u * 0.04;
        ornament(ctx, cx, yy - u * 0.01, w * 0.3, ink);
        ctx.textAlign = rtl ? "right" : "left";
        ctx.font = `400 ${u * 0.027 * k}px ${uiF}`;
        const edge = rtl ? x + w * 0.92 : x + w * 0.08, step = rtl ? -u * 0.03 : u * 0.03;
        pts.forEach((p) => {
          yy += u * 0.022;
          starPath(ctx, edge, yy + u * 0.028, 8, u * 0.011, u * 0.006, Math.PI / 8);
          ctx.fillStyle = ink.gold;
          ctx.fill();
          ctx.fillStyle = ink.body;
          p.forEach((l) => {
            yy += u * 0.04 * lh;
            ctx.fillText(l, edge + step, yy);
          });
        });
        if (v.store) {
          yy += u * 0.04;
          ctx.font = `600 ${u * 0.026 * k}px ${uiF}`;
          const bw = ctx.measureText(v.store).width + u * 0.08;
          roundRect(ctx, cx - bw / 2, yy, bw, u * 0.058, u * 0.029);
          ctx.fillStyle = ink.panel === INKS.dark.panel ? GOLD[1] : "#0D5C50";
          ctx.fill();
          ctx.fillStyle = ink.panel === INKS.dark.panel ? "#0B2E28" : "#FFFFFF";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(v.store, cx, yy + u * 0.03);
          yy += u * 0.06;
        }
        ctx.direction = "ltr";
        footer(ctx, ink, x, yy + u * 0.02, w, u, spec);
      },
    };
  }

  // the fonts a card needs, loaded before it is drawn (a canvas does not wait for them)
  async function ready() {
    if (!document.fonts || !document.fonts.load) return;
    const want = ['400 40px "Amiri"', '700 40px "Amiri"', '400 40px "Newsreader"', 'italic 400 40px "Newsreader"', '600 40px "Newsreader"',
      '400 40px "Public Sans"', '500 40px "Public Sans"', '600 40px "Public Sans"', '700 40px "Public Sans"'];
    await Promise.all(want.map((f) => document.fonts.load(f, "aءşğ").catch(() => null)));
  }

  // a background alone, small, for the row the reader picks from
  function thumb(canvas, id) {
    const W = canvas.width, H = canvas.height, k = 4;
    const big = layer(W * k, H * k);
    byId(id).paint(big.getContext("2d"), W * k, H * k, rng(7));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(big, 0, 0, W, H);
    return canvas;
  }

  root.IsnadyCard = { SIZES, BACKGROUNDS, draw, ready, mark, thumb };
})(typeof window !== "undefined" ? window : this);
