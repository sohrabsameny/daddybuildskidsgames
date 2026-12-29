/*
 * The paper engine: a pop-up book that lies open on a desk. One page is the ground, one stands
 * upright behind it as the sky, and every solved puzzle folds a new piece of paper out of it.
 *
 * Nothing moves by itself. While a piece unfolds the picture is drawn "live"; as soon as everything
 * rests, the light is calculated properly: many soft shadows are added up one after the other, like a
 * photo that slowly develops. After about a second the picture is finished and the computer rests too.
 *
 * Measures: the book is 3 wide (x from -1.5 to 1.5), 2 deep (z from -1 at the back to 1 in front) and
 * the sky is 1.75 high. y points up. The worlds themselves are in the other files of this folder.
 */
(function (PW) {
  'use strict';
  PW.worlds = {};
  PW.worldOrder = ['meadow', 'sea', 'forest', 'snow', 'town', 'space', 'savanna', 'castle'];
  const BOOK = { w: 3, d: 2, sky: 1.75 };
  let T, R, canvas, scene, cam, sun, sky, env, one, sum, quad, flat, lampPool = [], add, show, glowMap, grain, bump, bumpPage;
  let book = null, raf = 0, samples = 0, dirty = true, scale = 1, soft = true, slow = 0;
  const jobs = new Set(), mats = new Map();
  const view = { yaw: 0, pitch: 0.2, zoom: 1, x: 0, y: 0.7, z: -0.15, dist: 6 };
  let STILL = 72;                                        // how many shadows make one finished picture

  /* ------------------------------------------- paper */
  function noiseMap(lo, hi, lines) {
    const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d'), d = g.createImageData(n, n), r = PW.random(7);
    for (let i = 0; i < n * n; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = lo + r.f() * (hi - lo); d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    // fibres, also over the edge so that the pattern can be repeated
    for (let i = 0; i < lines; i++) {
      g.strokeStyle = i % 2 ? `rgba(255,255,255,.5)` : `rgba(${lo * 0.7 | 0},${lo * 0.7 | 0},${lo * 0.7 | 0},.4)`; g.lineWidth = 0.8; const x = r.f() * n, y = r.f() * n, a = r.f() * 6.3;
      for (const [ox, oy] of [[0, 0], [n, 0], [0, n], [-n, 0], [0, -n]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * 9, y + oy + Math.sin(a) * 9, x + ox + Math.cos(a + 0.7) * 18, y + oy + Math.sin(a + 0.7) * 18); g.stroke(); }
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1.7, 1.7); t.anisotropy = 4; return t;
  }
  const tone = (hex) => new T.Color(hex);
  function paper(hex, o = {}) {
    const key = [hex, o.glow, o.foil, o.map ? o.map.uuid : '', o.edge, o.tint].join();
    if (!mats.has(key)) {
      let m; const c = tone(hex); if (o.edge) c.lerp(new T.Color('#fff'), 0.58);
      if (o.foil) m = new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 1.7, side: T.DoubleSide });
      else m = new T.MeshLambertMaterial({ color: c, map: o.map || grain, bumpMap: o.map ? null : bump, bumpScale: 0.7, side: T.DoubleSide });
      if (o.glow) { m.emissive = new T.Color(o.glow === true ? '#ffc766' : o.glow); m.emissiveIntensity = 0; m.userData.glow = 1; }
      if (book) m.emissiveIntensity = o.glow ? book.night : 1;
      if (o.tint) m.vertexColors = true;
      mats.set(key, m);
    }
    return mats.get(key);
  }

  /* ------------------------------------------- outlines: the "d" of an svg path, but with y pointing up */
  function outlines(d) {
    const t = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g), out = []; let i = 0, c = 'M', x = 0, y = 0, x0 = 0, y0 = 0, px = 0, py = 0, p = null, last = '';
    const n = () => +t[i++];
    while (i < t.length) {
      if (/[a-zA-Z]/.test(t[i])) c = t[i++];
      const C = c.toUpperCase(), r = c !== C, X = r ? x : 0, Y = r ? y : 0;
      if (C !== 'M' && C !== 'Z' && !p) { p = new T.Shape(); p.moveTo(x, y); out.push(p); }
      if (C === 'M') { x = x0 = X + n(); y = y0 = Y + n(); p = new T.Shape(); p.moveTo(x, y); out.push(p); c = r ? 'l' : 'L'; }
      else if (C === 'L') { x = X + n(); y = Y + n(); p.lineTo(x, y); }
      else if (C === 'H') { x = X + n(); p.lineTo(x, y); }
      else if (C === 'V') { y = Y + n(); p.lineTo(x, y); }
      else if (C === 'C' || C === 'S') { let a, b; if (C === 'C') { a = X + n(); b = Y + n(); } else { const s = 'CS'.includes(last); a = s ? 2 * x - px : x; b = s ? 2 * y - py : y; } px = X + n(); py = Y + n(); x = X + n(); y = Y + n(); p.bezierCurveTo(a, b, px, py, x, y); }
      else if (C === 'Q' || C === 'T') { if (C === 'Q') { px = X + n(); py = Y + n(); } else { const s = 'QT'.includes(last); px = s ? 2 * x - px : x; py = s ? 2 * y - py : y; } x = X + n(); y = Y + n(); p.quadraticCurveTo(px, py, x, y); }
      else if (C === 'A') { const rx = n(), ry = n(), rot = (n() * Math.PI) / 180, big = n(), sweep = n(), ex = X + n(), ey = Y + n(); arc(p, x, y, rx, ry, rot, big, sweep, ex, ey); x = ex; y = ey; }
      else if (C === 'Z') { p.closePath(); x = x0; y = y0; p = null; }
      else throw new Error('path command ' + c);
      last = C;
    }
    return out;
  }
  /** an elliptic arc in short straight steps; sweep 1 turns clockwise on the screen of a drawing program, here (y up) the other way round */
  function arc(p, x1, y1, rx, ry, rot, big, sweep, x2, y2) {
    const co = Math.cos(rot), si = Math.sin(rot), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, a = co * dx + si * dy, b = -si * dx + co * dy;
    const l = (a * a) / (rx * rx) + (b * b) / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * b * b - ry * ry * a * a) / (rx * rx * b * b + ry * ry * a * a))) * (big === sweep ? -1 : 1);
    const cx1 = (q * rx * b) / ry, cy1 = (-q * ry * a) / rx, cx = co * cx1 - si * cy1 + (x1 + x2) / 2, cy = si * cx1 + co * cy1 + (y1 + y2) / 2;
    const a0 = Math.atan2((b - cy1) / ry, (a - cx1) / rx); let da = Math.atan2((-b - cy1) / ry, (-a - cx1) / rx) - a0;
    if (!sweep && da > 0) da -= 2 * Math.PI; if (sweep && da < 0) da += 2 * Math.PI;
    const n = Math.max(3, Math.ceil(Math.abs(da) / 0.26));
    for (let i = 1; i <= n; i++) { const w = a0 + (da * i) / n; p.lineTo(cx + co * rx * Math.cos(w) - si * ry * Math.sin(w), cy + si * rx * Math.cos(w) + co * ry * Math.sin(w)); }
  }
  const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m; };

  /* ------------------------------------------- drawing animals and plants: PW.paths makes outlines */
  /* u() turns a path written in hundredths into book measures; all others give the path of one shape */
  const f4 = (v) => +v.toFixed(4), u = (d, s = 0.01) => d.replace(/-?(?:\d+\.?\d*|\.\d+)/g, (q) => ' ' + f4(q * s));
  const poly = (list) => 'M' + list.map(([x, y]) => `${f4(x)} ${f4(y)}`).join('L') + 'Z';
  const dot = (x, y, r, q = r, n = 14) => poly(PW.range(n, (i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * q]; }));
  /** a pointed leaf from (x, y) in the direction a (0 = right, a quarter = up) */
  const leaf = (x, y, l, w, a) => { const c = Math.cos(a), s = Math.sin(a), p = (q, r) => `${f4(x + c * q - s * r)} ${f4(y + s * q + c * r)}`; return `M${p(0, 0)}C${p(l * 0.25, w)} ${p(l * 0.7, w * 0.8)} ${p(l, 0)}C${p(l * 0.7, -w * 0.8)} ${p(l * 0.25, -w)} ${p(0, 0)}Z`; };
  /** the soft line through points [x, y, half width]; bone(p)(t) gives [x, y, half width, sideways x, sideways y] */
  const bone = (p) => {
    const n = p.length - 1, at = (i) => p[Math.max(0, Math.min(n, i))], raw = (t) => { const w = Math.max(0, Math.min(n - 1e-6, t * n)), i = Math.floor(w), v = w - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * v + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * v * v + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * v * v * v)); };
    return (t) => { const [x, y, r] = raw(t), a = raw(t - 0.02), b = raw(t + 0.02), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x, y, r, -(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  };
  /** a limb: the outline around such a line, from t0 to t1; teeth: a furry edge at the beginning instead of a round one */
  const limb = (p, t0 = 0, t1 = 1, teeth = 0) => {
    const at = bone(p), n = Math.max(3, Math.round((p.length - 1) * 5 * (t1 - t0))), L = [], R = [], cap = (q, s) => { const [x, y, r, nx, ny] = at(q); return [0.75, 0.5, 0.25].map((v) => { const a = v * Math.PI - Math.PI / 2; return [x + (nx * Math.sin(a) + ny * Math.cos(a)) * r * s, y + (ny * Math.sin(a) - nx * Math.cos(a)) * r * s]; }); };
    for (let i = 0; i <= n; i++) { const [x, y, r, nx, ny] = at(t0 + ((t1 - t0) * i) / n); L.push([x + nx * r, y + ny * r]); R.push([x - nx * r, y - ny * r]); }
    const [x, y, r, nx, ny] = at(t0), first = teeth ? PW.range(teeth * 2 - 1, (i) => { const q = -1 + (i + 1) / teeth, o = i % 2 ? -0.1 : 0.55; return [x + (nx * q - ny * o) * r, y + (ny * q + nx * o) * r]; }) : cap(t0, -1);
    return poly([...L, ...cap(t1, 1), ...R.reverse(), ...first]);
  };
  /** leaves of a tree as one round cloud with n bumps */
  const puff = (x, y, rx, ry, n = 10, v = 0) => { const at = (i, q) => { const a = ((i + 0.22 * Math.sin(i * 2.4 + v)) / n) * Math.PI * 2 + v; return `${f4(x + Math.cos(a) * rx * q)} ${f4(y + Math.sin(a) * ry * q)}`; }; let d = `M${at(0, 1)}`; for (let i = 0; i < n; i++) d += `Q${at(i + 0.5, 1.13 + 2.6 / n)} ${i === n - 1 ? at(0, 1) : at(i + 1, 1)}`; return d + 'Z'; };
  PW.paths = { f4, u, poly, dot, leaf, bone, limb, puff };

  /** a cut-out of many shapes: first all faces, then all edges, so it is drawn in two strokes instead of two for every shape */
  function sorted(g) {
    if (g.groups.length < 3) return g;
    const by = [0, 1].map((m) => g.groups.filter((q) => q.materialIndex === m));
    for (const [name, a] of Object.entries(g.attributes)) {
      const out = new Float32Array(a.array.length); let at = 0;
      for (const q of by.flat()) { out.set(a.array.subarray(q.start * a.itemSize, (q.start + q.count) * a.itemSize), at); at += q.count * a.itemSize; }
      g.setAttribute(name, new T.BufferAttribute(out, a.itemSize));
    }
    g.clearGroups(); let from = 0; by.forEach((l, m) => { const n = l.reduce((sum, q) => sum + q.count, 0); g.addGroup(from, n, m); from += n; }); return g;
  }

  /* ------------------------------------------- the tools with which the worlds are built */
  /*
   * Every piece of a world is a function (k) => { ... }. "k" makes paper and says how it unfolds:
   *
   * making                                                   (0,0 is the middle of the lower edge)
   *   k.cut(path, color, o)       a flat cut-out, standing upright, y up. o: { holes: path, thick, glow, foil, side }
   *                               thick: 0.2 with side: 'another colour' makes a folded box in the shape of the path
   *   k.sheet(nx, ny, f, color)   a bent sheet: f(u, v) gives [x, y, z] for u, v from 0 to 1
   *   k.lathe([[r, y], ...], n, colors)   a folded round body with n flat sides (tower, cone, balloon)
   *   k.box(w, h, d, color, o)    a box; o: { side, top } other colours for the side walls and the top
   *   k.house(w, h, d, color, o)  a box with a gable roof; o: { roof, rise, over, side }
   *   k.stick(x1, y1, z1, x2, y2, z2, r, color)    a rolled paper stick, k.thread(...) a thin white thread
   *   k.group(part, part, ...)    puts parts together; k.at(part, x, y, z, turn, tilt, roll) moves a part (radians)
   *   k.drawing(w, h)             a paper with the picture that the child has drawn
   *   k.lay(path, color, x, z, o) a cut-out lying on the ground
   *   k.cutter(s)                 gives c(path or [paths], color, z, o): cut-outs written in hundredths (or in s), z in front of each other
   *   k.glue(part, part, ...)     joins parts that never move against each other to one sheet of many colours: details for no extra work
   * unfolding                                                (o.from, o.to: when, from 0 to 1)
   *   k.pop(part, x, z, o)        rises from lying flat, like a real pop-up. o: { turn, y, back, from, to }
   *   k.hang(part, x, y, z, o)    comes down on a thread
   *   k.slide(part, x, y, z, o)   slides in from { dx, dz }
   *   k.move((t) => ..., from, to) anything else, t runs softly from 0 to 1
   * later
   *   k.act((t, s) => ..., seconds)  what it does when it is touched; t from 0 to 1, must end where it began
   *   k.lamp(x, y, z, { color, size, light })   shines in the evening; o.glow lets paper itself shine
   *   k.night((n) => ...)         changes something with the evening, n from 0 (day) to 1 (night)
   *   k.sunmoon(x, y, z, o)       a sun on a thread that turns round in the evening: its back is a moon
   */
  function tools(P) {
    const k = {
      T, cut(d, color, o = {}) {
        const shapes = typeof d === 'string' ? outlines(d) : [d].flat();
        if (o.holes) for (const q of outlines(o.holes)) (shapes.find((x) => inside(x, q)) || shapes[0]).holes.push(q);
        const g = sorted(new T.ExtrudeGeometry(shapes, { depth: o.thick || 0.012, bevelEnabled: false, curveSegments: o.fine || 9 }));
        return shadowed(new T.Mesh(g, [paper(color, o), o.foil ? paper(color, o) : o.side ? paper(o.side, {}) : paper(color, { edge: 1 })]));
      },
      sheet(nx, ny, f, color, o = {}) {
        const pos = [], uv = [], idx = [];
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(...f(i / nx, j / ny)); uv.push(i / nx, j / ny); }
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
        let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
        if (o.folded) g = g.toNonIndexed(); g.computeVertexNormals(); return shadowed(new T.Mesh(g, paper(color, o)));
      },
      lathe(line, n, colors, o = {}) {
        const all = new T.Group(), by = new Map(), a0 = o.turn || Math.PI / 2 - Math.PI / n;
        const at = (i, [r, y]) => { const a = a0 + (i / n) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
        for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < n; i++) {
          const col = typeof colors === 'function' ? colors(i, j) : Array.isArray(colors) ? colors[(o.rings ? j : i) % colors.length] : colors; if (!col) continue;
          if (!by.has(col)) by.set(col, { p: [], u: [] }); const { p, u } = by.get(col), a = at(i, line[j]), b = at(i + 1, line[j]), c = at(i + 1, line[j + 1]), d = at(i, line[j + 1]);
          p.push(...a, ...c, ...b, ...a, ...d, ...c); u.push(0, 0, 0.3, 0.3, 0.3, 0, 0, 0, 0, 0.3, 0.3, 0.3);
        }
        for (const [col, { p, u }] of by) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); all.add(shadowed(new T.Mesh(g, paper(col, o)))); }
        return all;
      },
      box(w, h, d, color, o = {}) {
        const m = shadowed(new T.Mesh(new T.BoxGeometry(w, h, d), o.side || o.top || o.back ? [o.side || color, o.side || color, o.top || color, color, color, o.back || color].map((c) => paper(c, o)) : paper(color, o))); m.position.y = h / 2;
        return k.group(m);
      },
      house(w, h, d, color, o = {}) {
        const rise = o.rise ?? w * 0.42, over = o.over ?? 0.03, roof = o.roof || '#e5573c', wall = `M${-w / 2} 0H${w / 2}V${h}L0 ${h + rise}L${-w / 2} ${h}Z`, len = Math.hypot(w / 2, rise), a = Math.atan2(rise, w / 2);
        const front = k.cut(wall, color, o), back = k.cut(wall, color, o); front.position.z = d / 2 - 0.012; back.position.z = -d / 2;
        const side = (s) => { const m = shadowed(new T.Mesh(new T.PlaneGeometry(d, h), paper(o.side || color, o))); m.position.set((s * w) / 2, h / 2, 0); m.rotation.y = Math.PI / 2; return m; };
        const tile = (s) => { const L = len + over, m = shadowed(new T.Mesh(new T.BoxGeometry(L, 0.012, d + 2 * over), paper(roof, {}))); m.position.set((s * Math.cos(a) * L) / 2, h + rise - (Math.sin(a) * L) / 2 + 0.008, 0); m.rotation.z = -s * a; return m; };
        return k.group(front, back, side(-1), side(1), tile(-1), tile(1));
      },
      stick(x1, y1, z1, x2, y2, z2, r = 0.012, color = '#d9a066') {
        const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2), m = shadowed(new T.Mesh(new T.CylinderGeometry(r, r, a.distanceTo(b), 7), paper(color, {})));
        m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); return m;
      },
      thread: (x1, y1, z1, x2, y2, z2) => { const m = k.stick(x1, y1, z1, x2, y2, z2, 0.0022, '#f3efe6'); m.castShadow = false; return m; },
      group(...parts) { const g = new T.Group(); for (const p of parts.flat(4)) if (p) g.add(p); return g; },
      at(part, x = 0, y = 0, z = 0, turn = 0, tilt = 0, roll = 0) { part.position.set(x, y, z); part.rotation.set(tilt, turn, roll, 'YXZ'); return part; },
      copy: (part) => part.clone(),
      cutter: (size = 0.01) => (d, color, z = 0, o = {}) => k.at(k.cut(u([d].flat().join(''), size), color, o), 0, 0, z),
      glue(...parts) {
        const all = k.group(...parts), by = new Map(), v = new T.Vector3(), N = new T.Matrix3(), one = paper('#ffffff', { tint: 1 }), plain = (m) => m.map === grain && !m.userData.glow; all.updateMatrixWorld(true);
        all.traverse((m) => {
          if (!m.isMesh) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, list = [m.material].flat(), { position: p, normal: q, uv, color: tint } = g.attributes, back = m.matrixWorld.determinant() < 0; N.getNormalMatrix(m.matrixWorld);
          for (const r of list.length > 1 ? g.groups : [{ start: 0, count: p.count, materialIndex: 0 }]) {
            const mat = list[r.materialIndex], key = plain(mat) ? one : mat, c = mat.color; if (!by.has(key)) by.set(key, [[], [], [], []]); const [P, Q, U, C] = by.get(key);
            for (let i = 0; i < r.count; i++) {
              const j = r.start + (back ? i - (i % 3) + [0, 2, 1][i % 3] : i); v.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z);
              v.fromBufferAttribute(q, j).applyMatrix3(N).normalize(); Q.push(v.x, v.y, v.z); U.push(uv.getX(j), uv.getY(j)); if (tint) C.push(tint.getX(j), tint.getY(j), tint.getZ(j)); else C.push(c.r, c.g, c.b);
            }
          }
        });
        return k.group(...[...by].map(([mat, [P, Q, U, C]]) => { const g = new T.BufferGeometry(); for (const [name, l, n] of [['position', P, 3], ['normal', Q, 3], ['uv', U, 2], ...(mat === one ? [['color', C, 3]] : [])]) g.setAttribute(name, new T.Float32BufferAttribute(l, n)); return shadowed(new T.Mesh(g, mat)); }));
      },
      drawing(w, h) { const m = shadowed(new T.Mesh(new T.PlaneGeometry(w, h), paper('#ffffff', { map: P.book.art }))); m.position.y = h / 2; const b = shadowed(new T.Mesh(new T.PlaneGeometry(w, h), paper('#e9efe9', {}))); b.position.set(0, h / 2, -0.004); return k.group(m, b); },
      lay(d, color, x = 0, z = 0, o = {}) {
        const m = k.cut(d, color, { thick: 0.006, ...o }); m.rotation.set(-Math.PI / 2, 0, o.turn || 0); m.position.set(x, 0.007 + (o.y || 0), z);
        P.root.add(m); k.move((t) => { m.scale.set(Math.max(0.001, t), Math.max(0.001, t), 1); m.visible = t > 0.002; }, o.from ?? 0, o.to ?? 0.45); return m;
      },
      pop(part, x, z, o = {}) {
        const place = new T.Group(), fold = new T.Group(), dir = o.back ? -1 : 1; place.position.set(x, 0.008 + (o.y || 0), z); place.rotation.y = o.turn || 0;
        fold.matrixAutoUpdate = false; fold.add(part); place.add(fold); (o.on || P.root).add(place);
        // a real pop-up is pushed over sideways: every height y goes to (y sin a) up and (y cos a) forward
        k.move((t) => { const a = (t * Math.PI) / 2, s = Math.max(0.012, Math.sin(a)); fold.matrix.set(1, 0, 0, 0, 0, s, 0, 0, 0, dir * Math.cos(a), 1, 0, 0, 0, 0, 1); fold.matrixWorldNeedsUpdate = true; place.visible = t > 0.004; }, o.from ?? 0, o.to ?? 1, true);
        return place;
      },
      hang(part, x, y, z, o = {}) {
        const g = k.group(part, o.nothread ? null : k.thread(0, o.top ?? 0, 0, 0, 4, 0)); g.position.set(x, y, z); (o.on || P.root).add(g);
        k.move((t, u) => { g.position.y = y + (1 - t) * 1.6; g.rotation.z = Math.sin(u * 9) * (1 - u) * (o.sway ?? 0.09); g.visible = t > 0.001; }, o.from ?? 0, o.to ?? 1); return g;
      },
      slide(part, x, y, z, o = {}) {
        const g = k.group(part); (o.on || P.root).add(g); g.rotation.y = o.turn || 0;
        k.move((t) => { g.position.set(x + (1 - t) * (o.dx || 0), y + (1 - t) * (o.dy || 0), z + (1 - t) * (o.dz || 0)); g.visible = t > 0.001; }, o.from ?? 0, o.to ?? 1); return g;
      },
      move(fn, from = 0, to = 1, settle = false) { P.movers.push({ fn, from, to, settle }); },
      act(fn, seconds = 1.8) { P.act = { fn, seconds }; },
      night(fn) { P.nights.push(fn); fn(P.book.night); },
      sunmoon(x, y, z, o = {}) {
        const r = o.r || 0.2, ring = (q, a = 0, b = 0) => `M${a + q} ${b}A${q} ${q} 0 1 1 ${a - q} ${b}A${q} ${q} 0 1 1 ${a + q} ${b}Z`, both = k.group(), rays = k.group(); let ray = '';
        both.add(k.cut(ring(r), o.color || '#f8bb32', { thick: 0.01 }), k.at(k.cut(ring(r), '#fdf3d3', { thick: 0.01, glow: '#ffe9b0' }), 0, 0, -0.002, Math.PI));
        both.add(k.at(k.cut([[-0.42, 0.3, 0.2], [0.35, 0.36, 0.14], [0.1, -0.4, 0.24], [-0.45, -0.25, 0.1]].map(([a, b, q]) => ring(r * q, a * r, b * r)).join(''), '#ead9a6', { thick: 0.003, glow: '#d9b974' }), 0, 0, -0.012, Math.PI));
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r, at = (out, side) => `${(c * out - s * side).toFixed(5)} ${(s * out + c * side).toFixed(5)}`; ray += `M${at(1.13, 0.09)}L${at(1.55, 0)}L${at(1.13, -0.09)}Z`; }
        rays.add(k.at(k.cut(ray, o.ray || '#f8c545', { thick: 0.007 }), 0, 0, 0.002));
        const g = k.group(both, rays); k.hang(g, x, y, z, { top: r, ...o }); k.lamp(x, y, z + 0.08, { color: '#ffe3a0', size: r * 5, light: 0.35, bright: 0.3 });
        k.night((n) => { both.rotation.y = PW.ease.inOut(n) * Math.PI; rays.scale.setScalar(Math.max(0.001, 1 - PW.ease.inOut(PW.clamp(n * 1.8, 0, 1)))); rays.visible = n < 0.6; });
        k.act((t) => { rays.rotation.z = t < 1 ? (PW.ease.inOut(t) * Math.PI) / 3 : 0; }, 2); return g;
      },
      lamp(x, y, z, o = {}) {
        const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color: new T.Color(o.color || '#ffb648'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        s.scale.setScalar(o.size || 0.5); s.position.set(x, y, z); (o.on || P.root).add(s); P.lamps.push({ sprite: s, color: o.color || '#ffb648', light: o.light ?? 0.5, bright: o.bright ?? 0.55 }); return s;
      },
    };
    return k;
  }
  const inside = (shape, hole) => { const p = hole.getPoints(4)[0], q = shape.getPoints(8); let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i].y > p.y) !== (q[j].y > p.y) && p.x < ((q[j].x - q[i].x) * (p.y - q[i].y)) / (q[j].y - q[i].y) + q[i].x) c = !c; return c; };

  /* ------------------------------------------- the book itself */
  function printed(w, h, back, draw, px = 1024) {
    const c = document.createElement('canvas'); c.width = px; c.height = Math.round((px * h) / w); const g = c.getContext('2d');
    g.fillStyle = '#' + tone(back).getHexString(); g.fillRect(0, 0, c.width, c.height); g.save(); g.scale(px / w, px / w); draw?.(g, w, h, (x) => '#' + tone(x).getHexString()); g.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function bind(def) {
    const root = new T.Group(), k = tools({ root, movers: [], lamps: [], nights: [], book });
    const slab = (w, h, d, c, x, y, z) => { const m = shadowed(new T.Mesh(new T.BoxGeometry(w, h, d), paper(c, {}))); m.position.set(x, y, z); root.add(m); return m; };
    slab(3.14, 0.03, 2.1, def.cover || '#c4472f', 0, -0.145, 0.01);
    slab(3.0, 0.124, 2.0, '#f1ede2', 0, -0.068, 0);
    for (let i = 0; i < 6; i++) slab(3.006, 0.0035, 2.006, '#cfc8b8', 0, -0.122 + i * 0.019, 0);
    const page = new T.Mesh(new T.PlaneGeometry(2.97, 1.97), new T.MeshLambertMaterial({ map: printed(2.97, 1.97, def.ground, def.printGround), bumpMap: bumpPage, bumpScale: 0.7 })); page.rotation.x = -Math.PI / 2; page.position.y = -0.0045; page.receiveShadow = true; root.add(page);
    // the sky: the day in front of the same paper at night
    const wall = new T.Group(); wall.position.set(0, -0.006, -1); root.add(wall);
    const H = BOOK.sky, card = shadowed(new T.Mesh(new T.BoxGeometry(3.0, H, 0.022), [0, 0, 0, 0, 0, 0].map(() => paper('#f1ede2', {})))); card.position.set(0, H / 2, -0.013); wall.add(card);
    const day = new T.Mesh(new T.PlaneGeometry(2.97, H - 0.03), new T.MeshLambertMaterial({ map: printed(2.97, H - 0.03, def.sky, def.printSky), bumpMap: bumpPage, bumpScale: 0.7 })); day.position.set(0, H / 2, 0); day.receiveShadow = true; wall.add(day);
    const dark = printed(2.97, H - 0.03, def.nightSky || '#2a3f63', def.printNight || stars), night = new T.Mesh(day.geometry, new T.MeshLambertMaterial({ map: dark, emissive: new T.Color('#fff'), emissiveMap: dark, emissiveIntensity: 0.42, transparent: true, opacity: 0 })); night.position.set(0, H / 2, 0.002); night.receiveShadow = true; night.visible = false; wall.add(night);
    book.nightSky = night; book.wall = wall; book.hinge = k; return root;
  }
  function stars(g, w, h) { const r = PW.random(11); for (let i = 0; i < 46; i++) { const q = r.f() * 0.011 + 0.005; g.fillStyle = i % 5 ? '#fff6dc' : '#ffd98a'; g.beginPath(); g.arc(r.f() * w, r.f() * h * 0.8, q, 0, 7); g.fill(); } }

  /** makes piece number i; it is not visible until pose(1) */
  function build(def, i) {
    const P = { i, root: new T.Group(), movers: [], lamps: [], nights: [], act: null, book }; P.root.userData.piece = P;
    def.pieces[i](tools(P)); scene.add(P.root);
    P.pose = (t) => { for (const m of P.movers) { const u = PW.clamp((t - m.from) / Math.max(0.001, m.to - m.from), 0, 1); m.fn(m.settle ? PW.ease.settle(u) : PW.ease.inOut(u), u); } P.root.visible = t > 0; };
    P.pose(0); book.pieces[i] = P; return P;
  }
  function goldStar(i) {
    const k = tools({ root: new T.Group(), movers: [], lamps: [], nights: [], book }), d = PW.range(10, (j) => { const a = Math.PI / 2 + (j * Math.PI) / 5, r = j % 2 ? 0.024 : 0.052; return `${j ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(4)} ${(Math.sin(a) * r + 0.13).toFixed(4)}`; }).join('') + 'Z';
    const g = k.group(k.cut(d, '#ffd45e', { foil: 1, thick: 0.008 }), k.stick(0, 0, 0.002, 0, 0.1, 0.002, 0.004, '#f1ede2')); g.position.set(-1.35 + i * 0.3, 0.004, 0.93); scene.add(g); book.stars[i] = g; return g;
  }

  /* ------------------------------------------- setting up */
  function start(c) {
    if (R) return true; T = globalThis.THREE; canvas = c; if (!T) return false;
    try { R = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false }); } catch (e) { R = null; return false; }
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.outputColorSpace = T.SRGBColorSpace;
    // bright paper is squeezed a little instead of being cut off at white; the finished picture (show, below) does the same
    const CURVE = 'vec3 c1=max(color,vec3(0.));return c1/(1.+max(vec3(0.),c1-.74)*.86);';
    T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*{[^}]*}/, `vec3 CustomToneMapping( vec3 color ) { ${CURVE} }`); R.toneMapping = T.CustomToneMapping;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 1, 0.5, 60);
    grain = noiseMap(228, 255, 200); grain.colorSpace = T.SRGBColorSpace; bump = noiseMap(110, 255, 260); bumpPage = bump.clone(); bumpPage.repeat.set(5, 3.2);
    sun = new T.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.35, right: 2.35, top: 2.35, bottom: -2.35, near: 0.5, far: 14 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.014; scene.add(sun, sun.target);
    sky = new T.HemisphereLight('#fff', '#fff', 1); scene.add(sky);
    for (let i = 0; i < 6; i++) { const l = new T.PointLight('#ffb648', 0, 2.6, 1.6); l.position.set(0, -5, 0); scene.add(l); lampPool.push(l); }
    const g = document.createElement('canvas'); g.width = g.height = 128; const q = g.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.12, 0.62], [0.35, 0.2], [0.7, 0.045], [1, 0]].forEach(([a, b]) => gr.addColorStop(a, `rgba(255,255,255,${b})`)); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); glowMap = new T.CanvasTexture(g);
    // what the gold foil mirrors: a plain bright room
    const room = new T.Scene(), wall = (c1, x, y, z, s) => { const m = new T.Mesh(new T.BoxGeometry(s, s, s), new T.MeshBasicMaterial({ color: c1, side: T.BackSide })); m.position.set(x, y, z); room.add(m); }; wall('#8a7a62', 0, 0, 0, 20); for (const [x, y, z, s] of [[-5, 6, 5, 5], [6, 3, 4, 3], [0, 8, -2, 4]]) { const m = new T.Mesh(new T.BoxGeometry(s, s, s), new T.MeshBasicMaterial({ color: new T.Color(5, 4.6, 4) })); m.position.set(x, y, z); room.add(m); }
    const mirror = () => { const pm = new T.PMREMGenerator(R); env = pm.fromScene(room, 0.03).texture; pm.dispose(); for (const m of mats.values()) if (m.envMap) m.envMap = env; }; mirror();
    // the calculated picture needs exact numbers; without them the live picture is good enough
    flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false;
    const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
    add = new T.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: vs, fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float a;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(8.)),a);}', transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false });
    show = new T.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: vs, fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float a;vec3 curve(vec3 color){${CURVE}}vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}void main(){gl_FragColor=vec4(enc(clamp(curve(texture2D(t,v).rgb),0.,1.)),a);}`, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    const gl = R.getContext(); soft = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); }); c.addEventListener('webglcontextrestored', () => { samples = 0; dirty = true; one = sum = null; mirror(); need(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { dirty = true; need(); } });
    return true;
  }
  function targets(w, h) {
    if (one && one.width === w && one.height === h) return; one?.dispose(); sum?.dispose();
    const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    one = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true }); sum = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: false });
  }

  /* ------------------------------------------- light */
  const DAY = { key: [-0.5, 0.78, 0.86], keyC: '#fff0dc', keyV: 1.02, skyC: '#e6f1ff', skyV: 0.56, ground: 0.2 };
  /** the second book of worlds shows the same places at sunrise, the third in winter light */
  const DAYS = [DAY, { ...DAY, key: [-0.8, 0.52, 0.8], keyC: '#ffc890', keyV: 1.16, skyC: '#ffd9dc', skyV: 0.5 }, { ...DAY, key: [0.55, 0.7, 0.86], keyC: '#fbfdff', keyV: 0.9, skyC: '#c4dcff', skyV: 0.72 }];
  const NIGHT = { key: [0.55, 0.9, 0.7], keyC: '#b4caff', keyV: 0.36, skyC: '#9dbaff', skyV: 0.27, ground: 0.12 };
  let L = null;
  function light() {
    const n = book.night, D = DAYS[book.no % DAYS.length], mix = (a, b) => a + (b - a) * n, c = (a, b) => new T.Color(a).lerp(new T.Color(b), n);
    const key = new T.Vector3(...D.key).normalize().lerp(new T.Vector3(...NIGHT.key).normalize(), n).normalize();
    L = { key, keyC: c(D.keyC, NIGHT.keyC), keyV: mix(D.keyV, NIGHT.keyV), skyC: c(D.skyC, NIGHT.skyC), skyV: mix(D.skyV, NIGHT.skyV), ground: mix(D.ground, NIGHT.ground) };
    book.nightSky.visible = n > 0.001; book.nightSky.material.opacity = PW.ease.inOut(n);
    for (const m of mats.values()) if (m.userData.glow) m.emissiveIntensity = n * 0.92;
    for (const P of book.pieces) if (P) for (const f of P.nights) f(n);
    let i = 0; const p = new T.Vector3();
    for (const P of book.pieces) if (P) for (const q of P.lamps) { const on = P.shown ? n : 0; q.sprite.material.opacity = on * q.bright; q.sprite.visible = on > 0.01; if (q.light && i < lampPool.length) { const l = lampPool[i++]; q.sprite.getWorldPosition(p); l.position.copy(p); l.color.set(q.color); l.intensity = on * q.light; } }
    for (; i < lampPool.length; i++) lampPool[i].intensity = 0;
    // the desk far away, so that no edge can be seen
    const d = tone(book.def.desk).lerp(tone(book.def.nightDesk || '#2a4a63'), n), lit = L.keyV * L.key.y, far = d.clone(); far.r *= lit * L.keyC.r + L.skyV * L.skyC.r; far.g *= lit * L.keyC.g + L.skyV * L.skyC.g; far.b *= lit * L.keyC.b + L.skyV * L.skyC.b;
    book.desk.material.color.copy(d); scene.fog.color.copy(far); book.far = far;
  }
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  /** one of many lights: some from around the sun (soft shadow), the others from everywhere in the sky */
  function lightFrom(i) {
    const key = i % 5 < 2, a = halton(i + 1, 2) * Math.PI * 2, b = halton(i + 1, 3), v = new T.Vector3();
    if (key) { const r = Math.sqrt(b) * 0.1; v.copy(L.key); v.x += Math.cos(a) * r; v.y += Math.sin(a) * r * 0.7; v.normalize(); sun.color.copy(L.keyC); sun.intensity = Math.PI * L.keyV * 2.5; }
    else { const z = 0.04 + 0.96 * b, r = Math.sqrt(1 - z * z); v.set(Math.cos(a) * r, z, Math.sin(a) * r); sun.color.copy(L.skyC); sun.intensity = (Math.PI * L.skyV * 2 * 5) / 3; }
    aim(v); sky.color.set('#000'); sky.groundColor.copy(L.skyC); sky.intensity = Math.PI * L.ground * 1.4;
  }
  function lightLive() { sun.color.copy(L.keyC); sun.intensity = Math.PI * L.keyV; aim(L.key); sky.color.copy(L.skyC); sky.groundColor.copy(L.skyC).multiplyScalar(0.35); sky.intensity = Math.PI * L.skyV * 0.93; }
  function aim(v) { sun.position.copy(v).multiplyScalar(7); sun.position.y += 0.4; sun.target.position.set(0, 0.4, 0); }

  /* ------------------------------------------- the camera shows the whole book on every screen */
  function eye(jx = 0, jy = 0) {
    const cp = Math.cos(view.pitch), d = view.dist * view.zoom; const x = Math.sin(view.yaw) * cp, y = Math.sin(view.pitch), z = Math.cos(view.yaw) * cp;
    cam.position.set(view.x + x * d + jx * Math.cos(view.yaw), view.y + y * d + jy, view.z + z * d - jx * Math.sin(view.yaw)); cam.lookAt(view.x, view.y, view.z);
  }
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2), most = 1.9e6 * scale, s = Math.min(dpr, Math.sqrt(most / (w * h)));
    R.setPixelRatio(1); const W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s)); if (canvas.width !== W || canvas.height !== H) R.setSize(W, H, false);
    cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
    // step back until the four corners of the ground and of the sky are inside, a little room is left for the buttons
    const keep = { yaw: view.yaw, pitch: view.pitch, zoom: view.zoom, x: view.x, y: view.y, z: view.z }; Object.assign(view, HOME); view.dist = 3.6; const p = new T.Vector3(), low = w / h > 1 ? 0.9 : 0.96;
    for (let i = 0; i < 60; i++) { eye(); cam.updateMatrixWorld(); let ok = true; for (const x of [-1.58, 1.58]) for (const [y, z] of [[-0.16, 1.06], [BOOK.sky + 0.02, -1], [-0.16, -1]]) { p.set(x, y, z).project(cam); if (Math.abs(p.x) > 0.965 || p.y > 0.93 || p.y < -low) ok = false; } if (ok) break; view.dist *= 1.03; }
    Object.assign(view, keep); return true;
  }
  const HOME = { yaw: 0, pitch: 0.24, zoom: 1, x: 0, y: 0.66, z: -0.1 };

  /* ------------------------------------------- drawing, only when something has changed */
  let asleep = false;
  function need() { if (!raf && !asleep && book && R && !document.hidden) raf = requestAnimationFrame(step); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function live() { lightLive(); eye(); scene.background = book.tone1; R.setRenderTarget(null); R.shadowMap.needsUpdate = true; R.render(scene, cam); }
  function paint(mat, a, target) { quad.material = mat; mat.uniforms.t.value = (target ? one : sum).texture; mat.uniforms.a.value = a; const auto = R.autoClear; R.autoClear = false; R.setRenderTarget(target || null); R.render(quad, flat); R.autoClear = auto; }
  function step(now) {
    raf = 0; if (!book || !canvas.clientWidth) return;
    for (const j of [...jobs]) { const t = PW.clamp((now - j.t0) / j.ms, 0, 1); j.fn(t); dirty = true; if (t >= 1) { jobs.delete(j); j.ok(); } }
    if (dirty) {
      dirty = false; samples = 0; const t0 = performance.now(); light(); fixTone(); live(); const ms = now - (step.last || 0); step.last = now;
      if (jobs.size && ms > 60 && ms < 900) { if (++slow > 8 && scale > 0.3) { scale *= 0.6; slow = 0; fit(); } } else slow = Math.max(0, slow - 1);
      step.cost = performance.now() - t0; if (jobs.size || (soft && STILL)) need(); else ready.splice(0).forEach((q) => q()); return;
    }
    if (!soft || samples >= STILL) return;
    const w = canvas.width, h = canvas.height; targets(w, h);
    for (let n = 0; n < (step.cost < 5 ? 2 : 1) && samples < STILL; n++) {
      const i = samples++; lightFrom(i); const a = halton(i + 1, 5) * 6.283, r = Math.sqrt(halton(i + 1, 7)) * 0.008; eye(Math.cos(a) * r, Math.sin(a) * r);
      cam.setViewOffset(w, h, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, w, h); scene.background = book.far; R.setRenderTarget(one); R.clear(); R.render(scene, cam); cam.clearViewOffset(); cam.updateProjectionMatrix();
      paint(add, 1 / (i + 1), sum);
    }
    const f = PW.ease.inOut(PW.clamp((samples - 10) / 26, 0, 1)); if (f < 1) live(); if (f > 0) paint(show, f, null);
    if (samples < STILL) need(); else { R.setRenderTarget(null); ready.splice(0).forEach((q) => q()); }
  }
  const ready = [];
  function fixTone() { const c = book.far.clone(); for (const q of ['r', 'g', 'b']) c[q] = c[q] / (1 + Math.max(0, c[q] - 0.74) * 0.86); book.tone1 = c; }
  /** runs fn(t) with t from 0 to 1; the promise is kept at the end */
  function during(ms, fn) { ms = Math.max(1, (PW.calm ? Math.min(ms, 300) : ms) / PW.speed); if (!R || !book) { fn(1); return Promise.resolve(); } return new Promise((ok) => { const b = book; jobs.add({ t0: performance.now(), ms, fn: (t) => { if (b === book) fn(t); }, ok }); need(); }); }

  /* ------------------------------------------- what the game calls */
  const W = PW.world = {
    /** false when this device cannot draw 3D */
    start, get ready() { return !!R; }, set still(n) { STILL = n; }, get calls() { return R.info.render.calls; }, get book() { return book; }, view,
    /** opens a book: o = { world, no, got: how many pieces already stand, gold: [0, 1, ...], art: canvas, evening } */
    open(o) {
      W.close(); if (!R) return; const def = PW.worlds[o.world];
      book = { name: o.world, def, no: o.no || 0, pieces: [], stars: [], night: 0, art: null }; mats.clear();
      if (o.art) { book.art = new T.CanvasTexture(o.art); book.art.colorSpace = T.SRGBColorSpace; book.art.anisotropy = 8; } else book.art = printed(1, 1, '#ffffff', plainArt, 256);
      scene.fog = new T.Fog('#000', 8, 20);
      book.desk = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshLambertMaterial({ color: '#fff' })); book.desk.rotation.x = -Math.PI / 2; book.desk.position.y = -0.161; book.desk.receiveShadow = true; scene.add(book.desk);
      scene.add(book.root = bind(def));
      for (let i = 0; i < (o.got || 0); i++) { const P = build(def, i); P.pose(1); P.shown = true; if (o.gold && o.gold[i]) goldStar(i); }
      Object.assign(view, HOME); book.night = o.evening ? 1 : 0; fit(); scene.fog.near = view.dist + 3; scene.fog.far = view.dist + 12; dirty = true; need();
    },
    close() {
      stop(); jobs.forEach((j) => j.ok()); jobs.clear(); if (!book) return;
      scene.traverse((m) => { if (m.geometry && m !== quad) m.geometry.dispose(); const l = m.material ? [m.material].flat() : []; for (const q of l) { if (q.map && q.map !== grain && q.map !== glowMap) q.map.dispose(); q.dispose(); } });
      for (const m of [...scene.children]) if (!m.isLight && m !== sun.target) scene.remove(m); mats.clear(); book = null;
    },
    resize() { if (book && fit()) { dirty = true; need(); } },
    /** nothing is drawn while a puzzle hides the book. Without this the work piles up behind the puzzle, and on a slow tablet the next gift comes late */
    sleep(on) { asleep = on; if (on) stop(); else need(); },
    redraw() { dirty = true; need(); },
    /** the picture that the child has drawn, for the pieces that are not built yet */
    art(c) { if (!book) return; book.art?.dispose(); book.art = new T.CanvasTexture(c); book.art.colorSpace = T.SRGBColorSpace; book.art.anisotropy = 8; },
    /** the next piece unfolds: first near, then the view goes back to the whole book */
    async rise(i, gold) {
      if (!R || !book) return; const b = book, P = build(b.def, i); P.shown = true; P.pose(1); P.root.updateMatrixWorld(true);
      const box = new T.Box3(); P.root.traverse((m) => { if (m.isMesh && m.castShadow) box.expandByObject(m); }); const c = box.isEmpty() ? new T.Vector3(0, 0.5, 0) : box.getCenter(new T.Vector3()); P.pose(0);
      const near = { x: PW.clamp(c.x, -1, 1) * 0.62, y: PW.lerp(HOME.y, PW.clamp(c.y, 0.2, 1.3), 0.5), z: PW.lerp(HOME.z, c.z, 0.3), zoom: 0.74 }, from = { ...view }, s = Math.max(1.5, b.def.seconds || 2.4);
      const go = (a, z, t) => { for (const q of ['x', 'y', 'z', 'zoom']) view[q] = PW.lerp(a[q], z[q], t); };
      await during(900, (t) => { go(from, near, PW.ease.inOut(t)); view.yaw = PW.lerp(from.yaw, 0, PW.ease.inOut(t)); view.pitch = PW.lerp(from.pitch, HOME.pitch, PW.ease.inOut(t)); }); if (book !== b) return;
      const heard = P.movers.map((m) => m.from).filter((x, q, all) => all.findIndex((y) => Math.abs(y - x) < 0.09) === q).sort((x, y) => x - y).slice(0, 5);
      await during(s * 1000, (t) => { P.pose(t); while (heard.length && t >= heard[0]) PW.audio.play('fold', heard.shift()); }); if (book !== b) return;
      if (gold) { const g = goldStar(i), y = g.position.y; await during(700, (t) => { const q = PW.ease.settle(t); g.scale.setScalar(Math.max(0.001, q)); g.rotation.y = (1 - PW.ease.out(t)) * 5; g.position.y = y; }); if (book !== b) return; }
      const now = { ...view }; await during(1500, (t) => go(now, HOME, PW.ease.inOut(t)));
    },
    /** 1: evening, lamps and windows shine; 0: day */
    async evening(on, ms = 3200) { if (!book) return; const b = book, a = b.night, z = on ? 1 : 0; await during(ms, (t) => { b.night = PW.lerp(a, z, t); }); },
    /** turning the book with a finger, in parts of the screen */
    turn(dx, dy) { if (!book) return; view.yaw = PW.clamp(view.yaw - dx * 1.6, -0.75, 0.75); view.pitch = PW.clamp(view.pitch + dy * 1.1, 0.06, 0.95); dirty = true; need(); },
    /** which piece is at this place of the screen? */
    pick(x, y) {
      if (!book) return null; const r = canvas.getBoundingClientRect(), ray = new T.Raycaster(); eye(); cam.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), cam);
      for (const h of ray.intersectObjects(book.pieces.filter(Boolean).map((p) => p.root), true)) { if (h.object.isSprite) continue; let o = h.object; while (o && !o.userData.piece) o = o.parent; if (o) return o.userData.piece; } return null;
    },
    /** a touched piece shows what it can do */
    async act(P) { if (!P || P.busy || !book) return; const a = P.act || { seconds: 1.2, fn: (t) => { P.root.position.y = Math.sin(t * Math.PI) * 0.04; } }; P.busy = true; PW.audio.play('fold', 0.5); await during(a.seconds * 1000, (t) => a.fn(t, t * a.seconds)); a.fn(0, 0); P.busy = false; dirty = true; need(); },
    /** waits until the picture is finished (used for small pictures of the shelf and by the tests) */
    done: () => new Promise((ok) => { if (!book || !R || !soft) return ok(); ready.push(ok); need(); }),
    /** a small picture of the book as it is now; nothing when the device has just lost its 3-D (then the picture is made later) */
    photo(w, h) { try { if (R.getContext().isContextLost()) return ''; light(); fixTone(); live(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), s = Math.max(w / canvas.width, h / canvas.height); g.drawImage(canvas, (w - canvas.width * s) / 2, (h - canvas.height * s) / 2, canvas.width * s, canvas.height * s); dirty = true; need(); return c.toDataURL('image/jpeg', 0.8); } catch (e) { return ''; } },
  };
  /** when there is no drawing yet */
  function plainArt(g, w, h) { ['#e5573c', '#f8c545', '#46b29d', '#2f63b0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w * (0.32 + 0.36 * (i % 2)), h * (0.32 + 0.36 * (i > 1)), w * 0.14, 0, 7); g.fill(); }); }
}(globalThis.PW = globalThis.PW || {}));
