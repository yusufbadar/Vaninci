// Things Quick, Draw! has no category for (hearts, stick figures, conifers), and tidy versions of things its players had no
// time for: lollipop trees, cypresses, daisies ringed with petals, tulips, houses seen from the side.
// Built from real hand-drawn circles and lines where possible, so the wobble is a real hand's.
// Every drawing is a list of strokes {x: [], y: []}, y down, like the dataset.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const box = (s) => [Math.min(...s.x), Math.min(...s.y), Math.max(...s.x), Math.max(...s.y)];

export function makeSynth({ circles, lines, seed = 1 }) {
  const r = rng(seed), pick = (a) => a[(r() * a.length) | 0], u = (a, b) => a + (b - a) * r();
  const loops = circles.filter((d) => d.length === 1).map((d) => d[0]).filter((s) => s.x.length > 6);
  const rulers = lines.filter((d) => d.length === 1).map((d) => d[0]).filter((s) => { const e = s.x.length - 1, c = Math.hypot(s.x[e] - s.x[0], s.y[e] - s.y[0]); let l = 0; for (let i = 1; i <= e; i++) l += Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]); return c / l > 0.94; });
  /** a real circle, stretched into place */
  const loop = (cx, cy, rx, ry) => { const s = pick(loops), b = box(s), w = b[2] - b[0] || 1, h = b[3] - b[1] || 1, f = r() < 0.5 ? -1 : 1; return { x: s.x.map((v) => cx + f * ((v - b[0]) / w - 0.5) * 2 * rx), y: s.y.map((v) => cy + ((v - b[1]) / h - 0.5) * 2 * ry) }; };
  /** a real line, turned and scaled to run from a to b */
  const line = (ax, ay, bx, by) => {
    const s = pick(rulers), e = s.x.length - 1, px = s.x[e] - s.x[0], py = s.y[e] - s.y[0], q = px * px + py * py, dx = bx - ax, dy = by - ay, c = (px * dx + py * dy) / q, k = (px * dy - py * dx) / q;
    return { x: s.x.map((v, i) => ax + (v - s.x[0]) * c - (s.y[i] - s.y[0]) * k), y: s.x.map((v, i) => ay + (v - s.x[0]) * k + (s.y[i] - s.y[0]) * c) };
  };
  /** an unsteady hand along a polyline */
  const hand = (p, amp) => { const x = [], y = [], f1 = u(0.5, 1.6), f2 = u(2, 4), a = u(0, 6.3), b = u(0, 6.3); let L = 0, tot = 0; for (let i = 2; i < p.length; i += 2) tot += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); for (let i = 0; i < p.length; i += 2) { if (i) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); const t = (L / (tot || 1)) * 6.3; x.push(p[i] + amp * (Math.sin(f1 * t + a) + 0.4 * Math.sin(f2 * t + b))); y.push(p[i + 1] + amp * (Math.cos(f1 * t + b) + 0.4 * Math.sin(f2 * t + a))); } return { x, y }; };
  const dense = (p) => { const o = []; for (let i = 0; i + 3 < p.length; i += 2) for (let k = 0; k < 6; k++) o.push(p[i] + ((p[i + 2] - p[i]) * k) / 6, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / 6); o.push(p[p.length - 2], p[p.length - 1]); return o; };
  const join = (...s) => ({ x: s.flatMap((v) => v.x), y: s.flatMap((v) => v.y) });

  /** Two halves, each from the notch over a lobe and down a side to the tip. */
  function heart() {
    const w = u(80, 128), h = w * u(0.8, 1.15), notch = -u(0.3, 0.78), tilt = u(-0.24, 0.24), lop = u(-0.12, 0.12), hollow = u(0.15, 0.7), high = u(1.0, 1.3), amp = u(0.4, 3), q = r();
    const bez = (a, b, c, d, n, o) => { for (let i = o.length ? 1 : 0; i <= n; i++) { const t = i / n, v = 1 - t; for (const k of [0, 1]) o.push(v * v * v * a[k] + 3 * v * v * t * b[k] + 3 * v * t * t * c[k] + t * t * t * d[k]); } return o; };
    const half = (d) => { const m = 1 + d * lop, o = bez([0, notch], [0.12 * d * m, -high], [1.02 * d * m, -high], [d * m, -0.35], 12, []); return bez([d * m, -0.35], [0.98 * d * m, 0.12], [hollow * d * m, 0.55], [0, 1], 12, o); };
    const place = (p) => { const c = Math.cos(tilt), s = Math.sin(tilt), o = []; for (let i = 0; i < p.length; i += 2) o.push(128 + p[i] * w * c - p[i + 1] * h * s, 128 + p[i] * w * s + p[i + 1] * h * c); return o; };
    const back = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; }, L = half(-1), R = half(1);
    if (q < 0.18) return [hand(place(L), amp), hand(place(R), amp)];
    let p = q < 0.82 ? [...L, ...back(R)] : [...back(L), ...R]; // begun at the notch, or at the tip
    if (r() < 0.5) p = back(p);
    const cut = Math.floor(u(0, 0.06) * (p.length / 2)) * 2;
    return [hand(place(cut ? p.slice(0, -cut) : p), amp)];
  }

  function figure() {
    const s = u(0.85, 1.15), hr = u(18, 38) * s, cx = 128 + u(-10, 10), hy = 40, neck = hy + hr * u(0.9, 1.05), tall = u(70, 115), hip = [cx + u(-8, 8), neck + tall], out = [];
    const head = loop(cx, hy, hr * u(0.85, 1.05), hr), sh = neck + tall * u(0.08, 0.4), aw = u(38, 72), ay = () => sh + u(-46, 44), ll = u(52, 95), lw = u(16, 46);
    const body = r(), arms = r(), legs = r(); out.push(head);
    if (body < 0.86) out.push(line(cx + u(-3, 3), neck, hip[0], hip[1])); // one line
    else if (body < 0.94) { const w = u(24, 44); out.push(hand(dense([cx, neck, cx - w, hip[1], cx + w, hip[1], cx, neck]), 1.5)); } // a dress
    else out.push(hand(dense([cx - 18, neck, cx + 18, neck, cx + 16, hip[1], cx - 16, hip[1], cx - 18, neck]), 1.5)); // a box
    const A = arms < 0.42 ? [line(cx - aw, ay(), cx + aw, ay())] : arms < 0.92 ? [line(cx, sh, cx - aw, ay()), line(cx, sh + u(-4, 4), cx + aw, ay())] : [join(line(cx - aw, ay(), cx, sh), line(cx, sh, cx + aw, ay()))];
    const l = [hip[0] - lw, hip[1] + ll * u(0.9, 1.05)], q = [hip[0] + lw, hip[1] + ll * u(0.9, 1.05)], G = legs < 0.68 ? [line(...hip, ...l), line(...hip, ...q)] : [join(line(...l, ...hip), line(...hip, ...q))];
    if (r() < 0.6) out.push(...A, ...G); else out.push(...G, ...A);
    if (r() < 0.22) { const e = hr * 0.35; out.push(loop(cx - e, hy - e * 0.5, 2.5, 2.5), loop(cx + e, hy - e * 0.5, 2.5, 2.5)); if (r() < 0.7) out.push(hand([cx - e, hy + e, cx - e * 0.3, hy + e * 1.5, cx + e * 0.4, hy + e * 1.5, cx + e, hy + e], 0.5)); } // a face
    if (r() < 0.1) out.push(hand(dense([l[0] - 14, l[1], l[0], l[1] - 2]), 0.6), hand(dense([q[0], q[1] - 2, q[0] + 14, q[1]]), 0.6)); // feet
    return out;
  }

  function conifer() {
    const H = u(170, 215), W = u(48, 88), cx = 128, top = 14, base = top + H * u(0.74, 0.86), n = 2 + ((r() * 4) | 0), amp = u(0.8, 3), out = [], q = r(), tw = u(8, 18);
    if (q < 0.45) { // serrated outline
      const side = (d) => { const p = []; for (let i = 0; i < n; i++) { const y1 = top + ((base - top) * (i + 1)) / n, w1 = (W * (i + 1)) / n; p.push(cx + d * w1, y1); if (i < n - 1) p.push(cx + d * w1 * u(0.42, 0.62), y1 - u(0, 8)); } return p; }, L = side(-1), R = side(1), back = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
      if (r() < 0.8) out.push(hand(dense([cx, top, ...R, ...back(L), cx, top]), amp)); else out.push(hand(dense([cx, top, ...L]), amp), hand(dense([cx, top, ...R]), amp), line(cx - W, base, cx + W, base));
    } else if (q < 0.68) for (let i = 0; i < Math.max(2, n - 1); i++) { const k = Math.max(2, n - 1), y0 = top + ((base - top) * i * 0.82) / k, y1 = y0 + ((base - top) * 1.18) / k, w = W * (0.55 + (0.45 * (i + 1)) / k); out.push(hand(dense([cx, y0, cx + w, y1, cx - w, y1, cx, y0]), amp)); } // stacked triangles
    else if (q < 0.82) { out.push(line(cx, top, cx, top + H)); const k = 3 + ((r() * 4) | 0); for (let i = 1; i <= k; i++) { const y = top + ((base - top) * i) / (k + 0.4), w = (W * i) / k, d = w * u(0.25, 0.7); out.push(line(cx, y - d * 0.6, cx - w, y + d * 0.4), line(cx, y - d * 0.6, cx + w, y + d * 0.4)); } return out; } // spine and branches
    else out.push(hand(dense([cx, top, cx + W, base, cx - W, base, cx, top]), amp)); // one triangle
    const f = top + H; if (r() < 0.55) out.push(hand(dense([cx - tw, base, cx - tw, f, cx + tw, f, cx + tw, base]), 1)); else out.push(line(cx - tw, base, cx - tw, f), line(cx + tw, base, cx + tw, f));
    if (r() < 0.25) out.reverse();
    return out;
  }
  /** a ring with `n` round bumps; `deep` 0 is an ellipse */
  const bumpy = (cx, cy, rx, ry, n, deep, a0 = 0) => { const p = [], lobe = Array.from({ length: n }, () => u(0.88, 1.1)); for (let i = 0; i <= n * 9; i++) { const t = i / 9, k = Math.floor(t) % n, s = Math.sin((t - Math.floor(t)) * Math.PI), a = a0 + (t / n) * Math.PI * 2, q = 1 - deep + deep * s ** 0.7 * lobe[k]; p.push(cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q); } return p; };
  const shuffleHalf = (a) => (r() < 0.5 ? a : a.reverse()), amp = () => u(0.5, 3);

  function tree() {
    const rx = u(34, 66), ry = rx * u(0.72, 1.35), cx = 128 + u(-6, 6), cy = 86, up = ry * u(-0.08, 0.35), y0 = cy + ry - up, y1 = cy + ry + rx * u(0.5, 2.1), tw = rx * u(0.09, 0.42), out = tw * u(0, 1.1), lean = u(-6, 6), q = r(), t = r();
    const crown = q < 0.5 ? loop(cx, cy, rx, ry) : q < 0.92 ? hand(bumpy(cx, cy, rx * 1.1, ry * 1.1, 5 + ((r() * 7) | 0), u(0.1, 0.24), u(0, 6)), amp()) : hand(bumpy(cx, cy, rx, ry, 3, 0.5, u(0, 6)).concat(bumpy(cx, cy, rx, ry, 4, 0.4, u(0, 6))), 3);
    const trunk = t < 0.56 ? [line(cx - tw, y0 + u(-3, 3), cx - tw - out + lean, y1 + u(-4, 4)), line(cx + tw, y0 + u(-3, 3), cx + tw + out + lean, y1 + u(-4, 4))] : t < 0.76 ? [line(cx, y0, cx + lean, y1)] : t < 0.9 ? [hand(dense([cx - tw, y0, cx - tw - out, y1, cx + tw + out, y1, cx + tw, y0]), 1.5)] : [hand(dense([cx - tw, y0, cx - tw, y1, cx + tw, y1, cx + tw, y0, cx - tw, y0]), 1.5)];
    const o = r() < 0.5 ? [crown, ...trunk] : [...trunk, crown];
    if (r() < 0.16) for (let k = 3 + ((r() * 4) | 0); k > 0; k--) o.push(loop(cx + u(-0.6, 0.6) * rx, cy + u(-0.6, 0.6) * ry, rx * 0.09, rx * 0.09)); // fruit
    return o;
  }

  function flower() {
    const q = r(), R = u(20, 40), cx = 128 + u(-6, 6), cy = 60, long = R * u(1.6, 4.4), foot = cx + u(-0.2, 0.2) * long, out = [];
    if (q < 0.45) { // petals one by one round a core
      const n = 5 + ((r() * 4) | 0), c = R * u(0.28, 0.5), a0 = u(0, 6.3), pr = Math.min((R + c) * Math.sin(Math.PI / n) * u(0.75, 1.15), R * 0.62), P = [];
      for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.283, d = c + pr * u(0.75, 1); P.push(loop(cx + Math.cos(a) * d, cy + Math.sin(a) * d, pr * u(0.85, 1.1), pr * u(0.85, 1.1))); }
      out.push(...(r() < 0.75 ? [loop(cx, cy, c, c), ...P] : [...P, loop(cx, cy, c, c)]));
    } else if (q < 0.72) { const n = 4 + ((r() * 5) | 0), ring = hand(bumpy(cx, cy, R, R, n, u(0.25, 0.5), u(0, 6)), 1.2), c = R * u(0.2, 0.42); out.push(...(r() < 0.6 ? shuffleHalf([loop(cx, cy, c, c), ring]) : [ring])); } // petals in one line
    else { const w = R * u(0.7, 1.05), h = R * u(1, 1.5), d = h * u(0.25, 0.55), t = cy - h * 0.6; out.push(hand(dense([cx - w, t, cx - w * 0.45, t + d, cx, t - d * u(0, 0.3), cx + w * 0.45, t + d, cx + w, t, cx + w * u(0.8, 1), cy + h * 0.25, cx, cy + h * 0.6, cx - w * u(0.8, 1), cy + h * 0.25, cx - w, t]), 1.5)); } // a tulip
    const y0 = cy + R * u(0.75, 1.1), stem = line(cx, y0, foot, y0 + long), all = r() < 0.72 ? [...out, stem] : [stem, ...out];
    if (r() < 0.4) for (const d of r() < 0.5 ? [1] : [1, -1]) { const y = y0 + long * u(0.4, 0.75), x = cx + (foot - cx) * 0.6, l = long * u(0.2, 0.42); all.push(hand(dense([x, y, x + d * l * 0.5, y - l * 0.65, x + d * l, y - l * 0.5, x + d * l * 0.6, y - l * 0.08, x, y]), 0.8)); }
    return all;
  }

  /** Tall and dark, in one line: pointed, widest low down, on a narrow foot. */
  function cypress() {
    const H = u(150, 220), W = H * u(0.1, 0.24), low = u(0.55, 0.8), foot = u(0.3, 0.75), cx = 128, side = (d) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10, w = t < low ? Math.sin((t / low) * Math.PI * 0.5) ** u(0.75, 0.95) : 1 - (1 - foot) * ((t - low) / (1 - low)) ** 1.3; p.push(cx + d * W * w, 18 + H * t); } return p; }, L = side(-1), R = side(1), back = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
    const o = [hand(r() < 0.6 ? [...back(L), ...R.slice(2), ...L.slice(-2)] : [...L, ...back(R)], amp())];
    if (r() < 0.3) { const f = 18 + H, tw = W * foot * 0.6; o.push(line(cx - tw, f, cx - tw, f + H * 0.12), line(cx + tw, f, cx + tw, f + H * 0.12)); }
    return o;
  }

  function house() {
    const q = r(), W = u(70, 110), H = W * u(0.45, 0.9), x = 128 - W, y = 200, w = W * 2, out = [], a = amp(), rect = (x, y, w, h, k = 1) => hand(dense([x, y, x + w, y, x + w, y + h, x, y + h, x, y]), k);
    const holes = (x, w, y, h, door) => { const o = [], n = 1 + ((r() * 3) | 0), s = Math.min(w / (n + 1.6), h * 0.36); for (let k = 0; k < n; k++) o.push(rect(x + (w * (k + 0.75)) / (n + 0.5) - s / 2, y + h * u(0.16, 0.3), s, s)); if (door) { const dw = w * u(0.12, 0.22), dh = h * u(0.45, 0.62), dx = x + w * u(0.3, 0.6); o.push(r() < 0.6 ? hand(dense([dx, y + h, dx, y + h - dh, dx + dw, y + h - dh, dx + dw, y + h]), 1) : rect(dx, y + h - dh, dw, dh)); } return shuffleHalf(o); };
    if (q < 0.4) { const over = W * u(0, 0.16), rh = H * u(0.45, 0.9), cut = W * u(0.18, 0.5), wall = rect(x, y - H, w, H, a), roof = hand(dense([x - over, y - H, x + cut, y - H - rh, x + w - cut, y - H - rh, x + w + over, y - H, x - over, y - H]), a); out.push(...(r() < 0.7 ? [wall, roof] : [roof, wall]), ...holes(x, w, y - H, H, true)); } // seen from the side
    else if (q < 0.7) { const f = w * u(0.36, 0.5), rh = f * u(0.4, 0.8), d = w * u(0.02, 0.08), T = y - H, p = x + f / 2, wall = rect(x, T, f, H, a), gable = hand(dense([x - 5, T, p, T - rh, x + f + 5, T]), a), far = hand(dense([p, T - rh, x + w - f * 0.3, T - rh - d, x + w, T - d, x + f, T]), a), side = hand(dense([x + w, T - d, x + w, y - d * 2, x + f, y]), a); out.push(wall, gable, far, side, ...holes(x, f, T, H, true), ...holes(x + f, w - f, T, H * 0.9, false)); } // round the corner
    else { const over = W * u(0, 0.2), rh = H * u(0.5, 1.1), wall = rect(x, y - H, w, H, a), roof = r() < 0.5 ? hand(dense([x - over, y - H, 128, y - H - rh, x + w + over, y - H, x - over, y - H]), a) : hand(dense([x - over, y - H + 3, 128, y - H - rh, x + w + over, y - H + 3]), a); out.push(...(r() < 0.8 ? [wall, roof] : [roof, wall]), ...holes(x, w, y - H, H, r() < 0.9)); if (r() < 0.3) { const cx = 128 + W * u(0.3, 0.6), cy = y - H - rh * 0.35, cw = W * 0.16; out.push(hand(dense([cx, cy, cx, cy - rh * 0.6, cx + cw, cy - rh * 0.6, cx + cw, cy + rh * 0.12]), 0.8)); } }
    return out;
  }
  return { heart, figure, conifer, cypress, tree, flower, house };
}
