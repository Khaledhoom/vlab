// ===== 3D view: the same project (S.P), the same simulation, seen as a real board on a bench =====
// Nothing here owns state. The board top is the 2D board drawing itself (rasterised), parts and leads are built from
// S.P each time it changes, and live readings (displays, lamps, switches) are copied from the 2D drawing, which the
// simulation keeps up to date. A tap in 3D goes through the same functions as a tap in 2D (tapSocket, selection,
// the Board 5 controls), so a wire made in either view is the same wire. three.js is loaded only when 3D is opened.
const V3 = { on: false };
const v3Low = () => store.get('v3low', false);
function v3IsSoftwareGL(gl) {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const ren = String((dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '') || gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen/i.test(ren);
  } catch (e) { return false; }
}
function v3Load() {
  return window.THREE ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/three.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}
async function toggle3D() {
  const ar = S.lang === 'ar';
  if (V3.on) return v3Close();
  try { await v3Load(); } catch (e) { toast(ar ? 'تعذّر تحميل العرض ثلاثي الأبعاد' : 'Could not load the 3D view'); return; }
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2') || cv.getContext('webgl');
  if (!gl) { toast(ar ? 'هذا الجهاز أو المتصفح لا يدعم العرض ثلاثي الأبعاد (WebGL)؛ يبقى العرض المسطح.' : 'This device or browser has no WebGL; the flat view stays.'); return; }
  V3.softGL = v3IsSoftwareGL(gl);
  v3Open();
}
function v3Open() {
  const T = THREE, host = $('#center'), low = v3Low() || !!V3.softGL;
  const wrap = document.createElement('div'); wrap.id = 'v3d';
  wrap.innerHTML = `<canvas></canvas><div class="v3bar"><button onclick="toggle3D()">2D</button><button onclick="v3Home()" data-ic="fit"></button>
    <label class="v3low"><input type="checkbox" ${low ? 'checked' : ''} onchange="store.set('v3low',this.checked);v3Close();toggle3D()"> ${S.lang === 'ar' ? 'أداء منخفض' : 'Low power'}</label></div>
    <div class="v3hint">${S.lang === 'ar' ? 'اسحب للتدوير · إصبعان أو الزر الأيمن للتحريك · العجلة أو القرص للتكبير · اضغط ثقبًا لتوصيل سلك أو تركيب عنصر' : 'Drag to orbit · two fingers or right button to pan · wheel or pinch to zoom · tap a hole to wire or place'}</div>`;
  host.appendChild(wrap); applyIcons(wrap); svg.style.visibility = 'hidden'; $('#b3d') && $('#b3d').classList.add('on');
  const canvas = wrap.querySelector('canvas'), r = new T.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1 : 2)); r.shadowMap.enabled = !low; r.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(); scene.background = new T.Color(0x151a22);
  const cam = new T.PerspectiveCamera(40, 1, 0.05, 200);
  scene.add(new T.HemisphereLight(0xffffff, 0x3a3020, 1.1));
  const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-6, 14, 8); sun.castShadow = !low;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 }); sun.shadow.mapSize.set(2048, 2048); scene.add(sun);
  const table = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshStandardMaterial({ color: 0x5a4130, roughness: 0.85 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  Object.assign(V3, { on: true, T, r, scene, cam, wrap, canvas, boardKey: '', projKey: '', board: null, parts: new T.Group(), live: new T.Group(), live2D: [], orbit: { th: 0, ph: 0.95, d: 12, tx: 0, tz: 0 } });
  scene.add(V3.parts, V3.live);
  v3Events(); v3Resize(); V3.ro = new ResizeObserver(v3Resize); V3.ro.observe(host);
  const tick = () => {
    if (!V3.on) return;
    v3Sync(); v3Live(); v3Cam(); r.render(scene, cam);
    if (V3.softGL) V3.rafTimer = setTimeout(() => { if (V3.on) V3.raf = requestAnimationFrame(tick); }, 80);
    else V3.raf = requestAnimationFrame(tick);
  };
  tick();
}
function v3Close() {
  if (!V3.on) return; V3.on = false; clearTimeout(V3.rafTimer); cancelAnimationFrame(V3.raf); V3.ro.disconnect(); V3.r.dispose(); V3.wrap.remove();
  svg.style.visibility = ''; $('#b3d') && $('#b3d').classList.remove('on');
}
function v3Resize() { const w = V3.wrap.clientWidth, h = V3.wrap.clientHeight; if (!w || !h) return; V3.r.setSize(w, h, false); V3.cam.aspect = w / h; V3.cam.updateProjectionMatrix(); if (V3.bw && !V3.touched) v3Home(); }   // until the trainee moves the camera, keep the whole board in view
// board units (2D drawing) → metres-ish 3D units; y up, the board top at TOP
const V3S = 0.01, TOP = 0.12;
const v3P = (x, y, h = 0) => new THREE.Vector3((x - V3.cx) * V3S, TOP + h, (y - V3.cy) * V3S);
function v3Home() {                                      // the whole board and bench in view, seen from the trainee's seat
  const o = V3.orbit, c = V3.cam, fv = c.fov * Math.PI / 360, fh = Math.atan(Math.tan(fv) * c.aspect), ph = 0.7;
  Object.assign(o, { th: 0, ph, tx: 0, tz: 0, d: 1.06 * (Math.max(V3.bw / 2 / Math.tan(fh), V3.bh * Math.cos(ph) / 2 / Math.tan(fv)) + V3.bh * Math.sin(ph) / 2) });   // the near edge, closest to the eye, must fit
}
function v3Cam() { const o = V3.orbit, c = V3.cam; c.position.set(o.tx + o.d * Math.sin(o.ph) * Math.sin(o.th), o.d * Math.cos(o.ph), o.tz + o.d * Math.sin(o.ph) * Math.cos(o.th)); c.lookAt(o.tx, TOP, o.tz); }

// ---------- the board: the 2D drawing rasterised onto a panel; anything with an id is live and drawn on top ----------
function v3Sync() {
  const bk = S.board + '|' + S.lang;
  if (bk !== V3.boardKey) { V3.boardKey = bk; V3.projKey = ''; v3Board(); }
  const pk = JSON.stringify([S.P.comps, S.P.wires, S.sel]);
  if (pk !== V3.projKey) { V3.projKey = pk; v3Parts(); }
}
function v3Board() {
  const T = V3.T, B = BOARDS[S.board], bx = gStatic.getBBox(), x0 = bx.x - 10, y0 = bx.y - 10, w = bx.width + 20, h = bx.height + 20;   // the board and its bench, as drawn
  V3.cx = x0 + w / 2; V3.cy = y0 + h / 2; V3.bw = w * V3S; V3.bh = h * V3S;
  if (V3.board) { V3.scene.remove(V3.board); V3.board.traverse(o => { o.geometry && o.geometry.dispose(); }); }
  const g = gStatic.cloneNode(true); g.querySelectorAll('[id]').forEach(e => { if (e.tagName !== 'g') e.remove(); });   // live items are drawn separately
  const src = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x0} ${y0} ${w} ${h}" width="${w}" height="${h}">${svg.querySelector('defs').outerHTML}${g.outerHTML}</svg>`;
  const px = V3.softGL ? 1024 : (v3Low() ? 2048 : 4096), cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = V3.softGL ? 1 : V3.r.capabilities.getMaxAnisotropy();
  const img = new Image(); img.onload = () => { const c = cv.getContext('2d'); c.fillStyle = '#2b3038'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height); tex.needsUpdate = true; URL.revokeObjectURL(img.src); };
  img.onerror = () => URL.revokeObjectURL(img.src);
  img.src = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' }));
  const side = new T.MeshStandardMaterial({ color: B.theme === 'blue' ? 0x2a55a8 : 0xc9ced6, roughness: 0.6 });
  const top = new T.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05 });
  const panel = new T.Mesh(new T.BoxGeometry(V3.bw, TOP, V3.bh), [side, side, top, side, side, side]);
  panel.position.y = TOP / 2; panel.castShadow = panel.receiveShadow = true;
  V3.board = new T.Group(); V3.board.add(panel); V3.scene.add(V3.board);
  // live items: every element of the drawing that the simulation updates by id (displays, lamps, switches, 7-segment)
  V3.live.clear(); V3.live2D = [];
  gStatic.querySelectorAll('[id]').forEach(e => { if (e.tagName !== 'g') V3.live2D.push({ e, mesh: null, key: '' }); });
  v3Home();
}
function v3Live() {                                       // copy what the 2D drawing shows now (the simulation updates it)
  const T = V3.T;
  for (const it of V3.live2D) {
    const e = it.e, tag = e.tagName, fill = e.getAttribute('fill') || '#000', key = tag === 'text' ? e.textContent + fill : [fill, e.getAttribute('cx'), e.getAttribute('cy'), e.getAttribute('x'), e.getAttribute('y')].join();
    if (key === it.key) continue; it.key = key;
    if (it.mesh) { V3.live.remove(it.mesh); it.mesh.geometry.dispose(); it.mesh.material.map && it.mesh.material.map.dispose(); }
    let bb; try { bb = e.getBBox(); } catch (er) { continue; }
    if (!bb.width && !bb.height) { it.mesh = null; continue; }
    const glow = /^#(f|e|d)|^#[0-9a-f]{2}[c-f]/i.test(fill) && /led|bcl|pwr|seg/.test(e.id);   // a lit lamp glows
    let m;
    if (tag === 'text') {
      const c = document.createElement('canvas'), fs = +(e.getAttribute('font-size') || 12), s = 4; c.width = Math.max(8, Math.ceil(bb.width * s)); c.height = Math.max(8, Math.ceil(bb.height * s));
      const x = c.getContext('2d'); x.font = `${e.getAttribute('font-weight') || ''} ${fs * s}px ${e.getAttribute('font-family') || 'monospace'}`; x.fillStyle = fill; x.textBaseline = 'middle';
      x.textAlign = 'center'; x.fillText(e.textContent, c.width / 2, c.height / 2);
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
      m = new T.Mesh(new T.PlaneGeometry(bb.width * V3S, bb.height * V3S), new T.MeshBasicMaterial({ map: tx, transparent: true }));
      m.rotation.x = -Math.PI / 2; m.position.copy(v3P(bb.x + bb.width / 2, bb.y + bb.height / 2, 0.002));
    } else {
      const col = new T.Color(fill === 'none' || fill === 'transparent' ? 0x000000 : fill);
      const mat = new T.MeshStandardMaterial({ color: col, emissive: glow ? col : 0x000000, emissiveIntensity: glow ? 1.4 : 0, roughness: 0.4 });
      if (tag === 'circle') { const rr = +e.getAttribute('r'); m = new T.Mesh(new T.CylinderGeometry(rr * V3S, rr * V3S, 0.012, 20), mat); m.position.copy(v3P(+e.getAttribute('cx'), +e.getAttribute('cy'), 0.006)); }
      else { m = new T.Mesh(new T.BoxGeometry(bb.width * V3S, 0.02, bb.height * V3S), mat); m.position.copy(v3P(bb.x + bb.width / 2, bb.y + bb.height / 2, 0.01)); }
      if (fill === 'transparent' || fill === 'none') m.visible = false;
    }
    it.mesh = m; V3.live.add(m);
  }
  for (const c of S.P.comps) {                            // LEDs glow with their simulated current, as in 2D
    const m = V3.glow && V3.glow[c.id]; if (!m) continue;
    const st = S.last && S.last.el[c.id], br = st && st.Imean > 1e-4 ? Math.min(1, st.Imean / 0.012) : 0;
    m.material.emissiveIntensity = br * 2.5;
  }
}

// ---------- parts and leads, rebuilt from S.P ----------
const V3COL = { res: 0xd8c39a, cap: 0x2d5fb0, ind: 0x9a5a2a, dio: 0x202020, trn: 0x1b1b1b, fet: 0x1b1b1b, ic: 0x161616, dig: 0x161616, sw: 0x3a3a3a, sens: 0x6b6b6b, misc: 0x777777 };
const V3BAND = [0x000000, 0x7a4a1c, 0xd32f2f, 0xf07c00, 0xf2c200, 0x2e7d32, 0x1d5fd1, 0x7b1fa2, 0x808080, 0xffffff];
function v3Bands(R) { if (!(R > 0)) return []; const e = Math.floor(Math.log10(R)) - 1, d = Math.round(R / 10 ** e); return [Math.floor(d / 10) % 10, d % 10, Math.max(0, Math.min(9, e))]; }
function v3Parts() {
  const T = V3.T, G = V3.parts; G.traverse(o => { if (o.geometry) o.geometry.dispose(); }); G.clear(); V3.glow = {};
  const metal = new T.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 0.8, roughness: 0.35 });
  const selMat = c => new T.MeshStandardMaterial({ color: c, emissive: 0x00a0ff, emissiveIntensity: 0.5 });
  const rod = (a, b, rad, mat) => { const d = b.clone().sub(a), m = new T.Mesh(new T.CylinderGeometry(rad, rad, d.length(), 8), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; return m; };
  for (const c of S.P.comps) {
    const D = PARTS[c.type], pts = c.pins.map(id => S.sockMap[id]).filter(Boolean); if (!D || !pts.length) continue;
    const sel = S.sel && S.sel.t === 'c' && S.sel.id === c.id, grp = new T.Group(); grp.userData = { comp: c.id };
    const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length, bb = pts.every(p => p.kind === 'bb');
    const lift = bb ? 0.08 : 0.14, body = v3P(mx, my, lift), col = sel ? null : V3COL[D.cat] || 0x777777;
    const mat = sel ? selMat(V3COL[D.cat] || 0x777777) : new T.MeshStandardMaterial({ color: col, roughness: 0.55 });
    if (!bb) {                                            // 4 mm systems: the part rides on a white carrier with plugs in the jacks
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y), w = (Math.max(...xs) - Math.min(...xs)) * V3S + 0.3, d = (Math.max(...ys) - Math.min(...ys)) * V3S + 0.3;
      const car = new T.Mesh(new T.BoxGeometry(w, 0.06, d), new T.MeshStandardMaterial({ color: sel ? 0xd6ecff : 0xf2f2ee, roughness: 0.5 }));
      car.position.copy(v3P(mx, my, 0.08)); car.castShadow = true; grp.add(car);
      pts.forEach(p => { const pl = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.08, 12), metal); pl.position.copy(v3P(p.x, p.y, 0.04)); grp.add(pl); });
    }
    if (pts.length === 2 && ['res', 'cap', 'ind', 'dio'].includes(D.cat)) {
      const [a, b] = pts, A = v3P(a.x, a.y, lift), Bv = v3P(b.x, b.y, lift), len = Math.min(A.distanceTo(Bv) * 0.6, 0.42);
      const dir = Bv.clone().sub(A).normalize(), mid = A.clone().add(Bv).multiplyScalar(0.5), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
      const isLed = D.sym === 'LED', isCE = /^C(E|DEC|FIL)$/.test(c.type);
      if (isLed || isCE) {                                // upright parts
        const h = isLed ? 0.12 : 0.22, rr = isLed ? 0.035 : 0.07;
        const em = isLed ? new T.MeshStandardMaterial({ color: c.p.col || '#e53935', emissive: c.p.col || '#e53935', emissiveIntensity: 0, transparent: true, opacity: 0.85, roughness: 0.2 }) : mat;
        const cyl = new T.Mesh(new T.CylinderGeometry(rr, rr, h, 18), em); cyl.position.copy(mid).setY(TOP + lift + h / 2); cyl.castShadow = true; grp.add(cyl);
        if (isLed) { const dome = new T.Mesh(new T.SphereGeometry(rr, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), em); dome.position.copy(cyl.position).setY(TOP + lift + h); grp.add(dome); V3.glow[c.id] = cyl; }
        if (bb) { grp.add(rod(A.clone().setY(TOP), mid.clone().setY(TOP + lift).add(dir.clone().multiplyScalar(-0.03)), 0.008, metal)); grp.add(rod(Bv.clone().setY(TOP), mid.clone().setY(TOP + lift).add(dir.clone().multiplyScalar(0.03)), 0.008, metal)); }
      } else {                                            // axial parts lying between the holes
        const rr = D.cat === 'res' ? 0.04 : D.cat === 'dio' ? 0.035 : 0.05;
        const cyl = new T.Mesh(new T.CylinderGeometry(rr, rr, len, 16), mat); cyl.position.copy(mid); cyl.quaternion.copy(q); cyl.castShadow = true; grp.add(cyl);
        if (D.cat === 'res' && !sel) v3Bands(c.p.R).concat([-1]).forEach((k, i) => { const band = new T.Mesh(new T.CylinderGeometry(rr * 1.06, rr * 1.06, len * 0.08, 16), new T.MeshStandardMaterial({ color: k < 0 ? 0xc9a227 : V3BAND[k], roughness: 0.5 })); band.position.copy(mid).add(dir.clone().multiplyScalar(len * (-0.3 + i * 0.18))); band.quaternion.copy(q); grp.add(band); });
        if (D.cat === 'dio') { const band = new T.Mesh(new T.CylinderGeometry(rr * 1.06, rr * 1.06, len * 0.1, 16), new T.MeshStandardMaterial({ color: 0xdddddd })); band.position.copy(mid).add(dir.clone().multiplyScalar(len * 0.36)); band.quaternion.copy(q); grp.add(band); }
        grp.add(rod(A.clone().setY(TOP + (bb ? 0 : 0.11)), A.clone().setY(TOP + lift), 0.008, metal), rod(A.clone().setY(TOP + lift), mid.clone().add(dir.clone().multiplyScalar(-len / 2)), 0.008, metal));
        grp.add(rod(Bv.clone().setY(TOP + (bb ? 0 : 0.11)), Bv.clone().setY(TOP + lift), 0.008, metal), rod(Bv.clone().setY(TOP + lift), mid.clone().add(dir.clone().multiplyScalar(len / 2)), 0.008, metal));
      }
    } else {                                              // transistors, ICs, switches and the rest: a body over the pins, legs to each hole
      const n = pts.length, w = D.cat === 'ic' || D.cat === 'dig' ? Math.max(0.25, n * 0.05) : 0.16, h = D.cat === 'ic' || D.cat === 'dig' ? 0.08 : 0.14;
      const box = D.cat === 'trn' || D.cat === 'fet' ? new T.CylinderGeometry(0.08, 0.08, h, 18, 1, false, 0, Math.PI) : new T.BoxGeometry(w, h, 0.18);
      const m = new T.Mesh(box, mat); m.position.copy(body).setY(TOP + lift + h / 2); m.castShadow = true; grp.add(m);
      pts.forEach(p => grp.add(rod(v3P(p.x, p.y, bb ? 0 : 0.11), m.position.clone().setY(TOP + lift).lerp(v3P(p.x, p.y, lift), 0.6), 0.008, metal)));
    }
    G.add(grp);
  }
  for (const w of S.P.wires) {                            // leads: a tube arched over the board, a plug at each end
    const a = S.sockMap[w.a], b = S.sockMap[w.b]; if (!a || !b) continue;
    const sel = S.sel && S.sel.t === 'w' && S.sel.id === w.id, jumper = w.type === 'jumper', A = v3P(a.x, a.y, 0), Bv = v3P(b.x, b.y, 0), d = A.distanceTo(Bv);
    const up = jumper ? Math.min(0.12, 0.03 + d * 0.08) : Math.min(1.4, 0.12 + d * 0.28), rad = jumper ? 0.012 : 0.022;
    const curve = new T.CatmullRomCurve3([A.clone().setY(TOP + 0.05), A.clone().lerp(Bv, 0.2).setY(TOP + up * 0.8), A.clone().lerp(Bv, 0.5).setY(TOP + up), A.clone().lerp(Bv, 0.8).setY(TOP + up * 0.8), Bv.clone().setY(TOP + 0.05)]);
    const mat = new T.MeshStandardMaterial({ color: w.color || '#2e7d32', roughness: 0.45, emissive: sel ? 0x00a0ff : 0x000000, emissiveIntensity: sel ? 0.6 : 0 });
    const tube = new T.Mesh(new T.TubeGeometry(curve, v3Low() ? 16 : 40, rad, 8, false), mat); tube.castShadow = true; tube.userData = { wire: w.id }; G.add(tube);
    [A, Bv].forEach(P => { const pl = new T.Mesh(new T.CylinderGeometry(rad * 2.2, rad * 2.2, 0.07, 14), mat); pl.position.copy(P).setY(TOP + 0.035); pl.userData = { wire: w.id }; G.add(pl); });
  }
}

// ---------- input: orbit / pan / zoom, and taps that go through the 2D actions ----------
function v3Events() {
  const c = V3.canvas, P = new Map(); let st = null;
  const boardPt = (cx, cy) => {                           // the board point under a screen point (ray to the board top plane)
    const T = V3.T, R = c.getBoundingClientRect(), ndc = new T.Vector2((cx - R.left) / R.width * 2 - 1, -(cy - R.top) / R.height * 2 + 1), ray = new T.Raycaster();
    ray.setFromCamera(ndc, V3.cam); const hit = new T.Vector3(); if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -TOP), hit)) return null;
    return { x: hit.x / V3S + V3.cx, y: hit.z / V3S + V3.cy, ray };
  };
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); st = { x: e.clientX, y: e.clientY, moved: false, btn: e.button, shift: e.shiftKey, o: { ...V3.orbit }, d0: P.size === 2 ? v3Dist(P) : 0 }; });
  c.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) { v3Hover(boardPt(e.clientX, e.clientY)); return; }
    P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!st) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y; if (Math.hypot(dx, dy) > 6) st.moved = V3.touched = true; if (!st.moved) return;
    const o = V3.orbit;
    if (P.size === 2) { if (!st.d0) { st.d0 = v3Dist(P); st.o = { ...o }; } o.d = Math.max(1, Math.min(40, st.o.d * st.d0 / v3Dist(P))); return; }
    if (st.btn === 2 || st.shift) { const k = o.d / 900, s = Math.sin(o.th), co = Math.cos(o.th); o.tx = st.o.tx - (dx * co + dy * s) * k; o.tz = st.o.tz - (-dx * s + dy * co) * k; }
    else { o.th = st.o.th - dx * 0.006; o.ph = Math.max(0.12, Math.min(1.45, st.o.ph - dy * 0.005)); }
  });
  c.addEventListener('pointerup', e => {
    P.delete(e.pointerId); if (!st || st.moved || P.size) { if (!P.size) st = null; return; }
    st = null; v3Tap(boardPt(e.clientX, e.clientY));
  });
  c.addEventListener('wheel', e => { e.preventDefault(); V3.touched = true; V3.orbit.d = Math.max(1, Math.min(40, V3.orbit.d * (e.deltaY > 0 ? 1.12 : 1 / 1.12))); }, { passive: false });
}
function v3Dist(P) { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
function v3Hover(pt) {                                    // the hole a tap would take: green if the action can use it, red if not
  const T = V3.T; if (!V3.ring) { V3.ring = new T.Mesh(new T.RingGeometry(0.06, 0.09, 24), new T.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.9 })); V3.ring.rotation.x = -Math.PI / 2; V3.scene.add(V3.ring); }
  const m = S.mode.k, s = pt && ['wire', 'place', 'probe', 'pick'].includes(m) && nearestSocket(pt.x, pt.y, BOARDS[S.board].pitch * 0.42);
  V3.ring.visible = !!s; if (!s) return;
  V3.ring.position.copy(v3P(s.x, s.y, 0.004)); V3.ring.material.color.set(holeRefusal(s.id) ? 0xef4444 : 0x22c55e);
}
function v3Tap(pt) {
  if (!pt) return;
  if (tapSocket(pt)) return;                              // wire / place / probe / pick: the same code as a 2D tap
  for (const el of gStatic.querySelectorAll('.d5ctl')) {  // Board 5's switches, keys and knobs
    const b = el.getBBox(), m = svg.getCTM().inverse().multiply(el.getCTM()), p = new DOMPoint(pt.x, pt.y).matrixTransform(m.inverse());
    if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) {
      if (el.getAttribute('onpointerdown')) { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); setTimeout(() => el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })), 180); }
      else el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
  }
  const hits = pt.ray.intersectObjects(V3.parts.children, true), u = hits.length && (hits[0].object.userData.wire ? hits[0].object.userData : hits[0].object.parent.userData);
  if (u && u.comp) S.sel = { t: 'c', id: u.comp }; else if (u && u.wire) S.sel = { t: 'w', id: u.wire }; else S.sel = null;
  renderDyn(); renderSide();
}
