// Los mismos bloques, siempre: cada escena solo les da otra posición, tamaño y color.
import * as THREE from './vendor/three/three-blocks.min.js';
import * as S from './shapes.js';

const { C, MAX: N } = S;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const rnd = Array.from({ length: N * 4 }, (_, i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); });
const FOV = 26, U = 100; // 100 píxeles = 1 unidad

const rgb = new Map();
const color = (hex) => { if (!rgb.has(hex)) rgb.set(hex, new THREE.Color(hex)); return rgb.get(hex); };

// Convierte una lista de bloques en arreglos de N; los que sobran quedan en tamaño cero junto a otro.
function pack(list, { keep = false, min = 0 } = {}) {
  const n = list.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const b of list) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b[k]); hi[k] = Math.max(hi[k], b[k]); }
  const mid = lo.map((v, k) => (v + hi[k]) / 2);
  const sorted = keep ? list : list.map((b, i) => [b, b[0] + b[1] * 0.35 + rnd[i % rnd.length] * 5]).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
  const out = { p: new Float32Array(N * 3), c: new Float32Array(N * 3), s: new Float32Array(N), list: new Array(N), mid };
  let last = -1;
  for (let i = 0; i < N; i++) {
    const j = Math.min(n - 1, Math.floor((i * n) / N)), b = sorted[j];
    out.s[i] = j !== last ? 1 : 0; last = j;
    out.list[i] = b;
    for (let k = 0; k < 3; k++) out.p[i * 3 + k] = b[k] - mid[k];
    paint(out, i, b[3]);
  }
  out.w = Math.max(min, hi[0] - lo[0] + 1); out.h = Math.max(min, hi[1] - lo[1] + 1); out.d = hi[2] - lo[2] + 1;
  return out;
}
function paint(o, i, hex) {
  const c = color(hex), f = 0.93 + rnd[i] * 0.1;
  o.c[i * 3] = c.r * f; o.c[i * 3 + 1] = c.g * f; o.c[i * 3 + 2] = c.b * f;
}

export async function start({ SCENES, T, events, morph, within, isCalm: asked, view, progress, software }) {
  // Modo liviano: sin tarjeta gráfica se dibuja una imagen quieta por escena y solo al terminar de desplazarse.
  let lite = software;
  const isCalm = () => lite || asked();
  await Promise.race([document.fonts.load('800 40px Anybody'), new Promise((r) => setTimeout(r, 2500))]);
  const small = matchMedia('(max-width: 860px)').matches;
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight('#fff6e6', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0008; sun.shadow.radius = 3;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#8fb5ae', 0.55));

  const mesh = new THREE.InstancedMesh(new THREE.RoundedBoxGeometry(0.97, 0.97, 0.97, small ? 1 : 2, 0.13), new THREE.MeshStandardMaterial({ roughness: 0.34 }), N);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // La sombra la proyecta un cubo simple con las mismas posiciones: 12 triángulos por bloque en vez de 300.
  const caster = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), N);
  caster.instanceMatrix = mesh.instanceMatrix;
  caster.castShadow = true;
  caster.frustumCulled = false;
  scene.add(mesh, caster);

  /* Figuras y pose (inclinación de cada una) */
  // Cada figura se calcula la primera vez que hace falta, o antes si el navegador está libre.
  const make = {
    mark: () => pack(S.mark(C.white, C.yellow)), heart: () => pack(S.heart()), car: () => pack(S.car()), bubble: () => pack(S.bubble()),
    loose: () => scatter(), calendar: () => pack(S.calendar()), layers: () => pack(S.layers()), step: () => pack(S.steps[0]()),
    stairs: () => pack(S.stairs().map((b) => [b[0], b[1], b[2], C.white, +b[3][4]])), hours: () => pack(S.pile(40, 20), { min: 6 }),
    shelf: () => pack(S.shelf()), name: () => pack(S.build(T.idea, [])), mode: () => pack(S.modes[0]()), ask: () => pack(S.text('?', C.ink, C.teal)), end: () => pack(S.mark(C.white, C.yellow)),
  };
  const shapes = {};
  const get = (name) => (shapes[name] ||= make[name]());
  const idleRun = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  const prepare = () => { const name = Object.keys(make).find((n) => !shapes[n]); if (name) { get(name); idleRun(prepare); } };
  const pose = { mark: [0.05, -0.32], heart: [0.02, -0.4], car: [0.32, -0.62], bubble: [0.03, 0.42], loose: [0, 0], calendar: [0.04, -0.36], layers: [0.5, -0.62], step: [0.06, -0.42], stairs: [0.3, -0.32], hours: [0.42, -0.7], shelf: [0.42, 0], name: [0.1, -0.2], mode: [0.08, 0.42], ask: [0.04, -0.5], end: [-0.18, 0.5] };
  const fill = { mark: 0.92, heart: 0.95, bubble: 0.95, name: 0.92, layers: 0.92, step: 0.84, mode: 0.88, hours: 0.7, ask: 0.86, end: 0.92 };

  function scatter() { // piezas sueltas alrededor del texto
    const { vw, vh } = view(), W = 40 * Math.min(1, vw / vh), H = 40 * Math.min(1, vh / vw), list = [];
    const n = small ? 240 : 420;
    for (let i = 0; i < n; i++) {
      const top = i % 2 ? 1 : -1, x = (rnd[i * 3] - 0.5) * W, gap = 0.27 + 0.03 * Math.cos((x / W) * 6);
      list.push([x, top * H * mix(gap, 0.56, rnd[i * 3 + 1]), (rnd[i * 3 + 2] - 0.5) * 9, [C.ink, C.white, C.teal][i % 3]]);
    }
    const o = pack(list); o.w = W; o.h = H; o.free = true;
    return o;
  }

  /* Cambios de figura dentro de una misma escena */
  const goals = {};
  const change = (name, next) => { if (shapes[name]) goals[name] = next(); else make[name] = next; };
  function settle() {
    for (const name in goals) {
      const a = shapes[name], b = goals[name], calm = isCalm();
      let rest = 0;
      for (let i = 0; i < N; i++) {
        const k = calm ? 1 : 0.07 + rnd[i] * 0.12;
        for (let j = i * 3; j < i * 3 + 3; j++) { const d = b.p[j] - a.p[j]; rest = Math.max(rest, Math.abs(d)); a.p[j] += d * k; a.c[j] += (b.c[j] - a.c[j]) * k; }
        a.s[i] += (b.s[i] - a.s[i]) * k;
      }
      const k = calm ? 1 : 0.12;
      a.w += (b.w - a.w) * k; a.h += (b.h - a.h) * k; a.d = b.d;
      if (rest < 0.01) { shapes[name] = b; delete goals[name]; }
    }
  }
  events.name = (s, mods, own) => {
    const o = S.build(s, mods); if (o.length) change('name', () => pack(o));
    const w = own && S.text(s, C.white, C.yellow); // el cierre muestra el nombre del visitante si lo escribió
    change('end', () => pack(w && w.length ? w : S.mark(C.white, C.yellow)));
  };
  const loop = (name, all) => (i) => change(name, () => pack(all[i]()));
  events.step = loop('step', S.steps);
  events.mode = loop('mode', S.modes);
  events.hours = (n, back) => change('hours', () => pack(S.pile(n, back), { min: 6 }));

  /* Capas que se separan y escalones que se encienden */
  const wires = [...document.querySelectorAll('.wires path')], notes = [...document.querySelectorAll('.layers li')];
  [C.teal, C.ink, C.yellow, C.deep].forEach((c, i) => notes[i].style.setProperty('--c', c));
  function openLayers() {
    const o = get('layers'), p = clamp(within('por-dentro') * 1.25), gap = mix(3, 7.4, ease(clamp(p * 1.6)));
    for (let i = 0; i < N; i++) { const b = o.list[i]; o.p[i * 3 + 1] = b[1] + (b[4] - 1.5) * gap - 0.5; }
    o.h = 26; o.w = 20;
    notes.forEach((li, i) => { const on = clamp((p - 0.18 * i - 0.08) / 0.12); li.style.opacity = wires[i].style.opacity = isCalm() ? 1 : on; });
    return gap;
  }
  const v = new THREE.Vector3();
  function wire(M, gap) {
    notes.forEach((li, i) => {
      const left = i % 2, r = li.getBoundingClientRect(), { vw, vh } = view(), pin = li.closest('.pin').getBoundingClientRect();
      v.set(left ? -7 : 7, (3 - i - 1.5) * gap - 0.5, 5).applyMatrix4(M).project(camera);
      const x = (v.x * 0.5 + 0.5) * vw, y = (-v.y * 0.5 + 0.5) * vh - pin.top, ly = r.top + 14 - pin.top, lx = left ? r.right - 6 : r.left - 10, kx = left ? lx + 34 : lx - 34;
      wires[i].setAttribute('d', `M${lx} ${ly}H${kx}L${x} ${y}`);
    });
  }
  function lightStairs() {
    const o = get('stairs'), now = Math.round(progress() * 3);
    if (o.now === now) return;
    o.now = now;
    for (let i = 0; i < N; i++) { const st = o.list[i][4]; paint(o, i, st === now ? C.yellow : st < now ? C.ink : C.white); }
  }

  /* Medidas */
  let size = '', ratio = 0;
  function resize() {
    const { vw } = view(), H = canvas.clientHeight, key = vw + 'x' + H;
    if (key === size) return H;
    size = key;
    ratio = Math.min(ratio || 9, devicePixelRatio, small ? 1.6 : 1.75); renderer.setPixelRatio(ratio);
    renderer.setSize(vw, H, false);
    camera.aspect = vw / H;
    camera.position.z = H / U / 2 / Math.tan((FOV / 2) * (Math.PI / 180));
    camera.updateProjectionMatrix();
    const half = (Math.max(vw, H) / U) * 0.62, cam = sun.shadow.camera;
    Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 60 });
    cam.updateProjectionMatrix();
    sun.position.set(-half * 0.7, half * 1.1, half * 1.5);
    delete shapes.loose;
    return H;
  }

  /* Puntero: los bloques se apartan y vuelven como resortes */
  const mouse = { x: 0, y: 0, on: 0, sx: 0, sy: 0 };
  const push = new Float32Array(N * 3), speed = new Float32Array(N * 3), at = new Float32Array(N * 3);
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.pointerType === 'mouse' ? 1 : 0; }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.on = 0; });
  addEventListener('pointerdown', (e) => {
    if (isCalm() || e.target.closest('a,button,input,select,textarea,summary,label,header')) return;
    const { vw } = view(), H = canvas.clientHeight, mx = (e.clientX - vw / 2) / U, my = (H / 2 - e.clientY) / U;
    for (let i = 0; i < N; i++) {
      const dx = at[i * 3] - mx, dy = at[i * 3 + 1] - my, d = Math.hypot(dx, dy) + 0.2, f = Math.max(0, 1 - d / 4.5) * 0.42;
      speed[i * 3] += (dx / d) * f; speed[i * 3 + 1] += (dy / d) * f; speed[i * 3 + 2] += f * (0.3 + rnd[i]);
    }
  });

  /* Cuadro */
  const M = [new THREE.Matrix4(), new THREE.Matrix4()], Q = [new THREE.Quaternion(), new THREE.Quaternion()], K = [0, 0];
  const e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), q = new THREE.Quaternion(), spin = new THREE.Quaternion(), axis = new THREE.Vector3();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), m = new THREE.Matrix4();

  function place(n, s, now, H) {
    const o = get(s.shape), r = s.slot.getBoundingClientRect(), { vw } = view(), calm = isCalm();
    let [rx, ry] = pose[s.shape], k = Math.min(r.width / o.w, r.height / o.h) * (fill[s.shape] || 1), dx = 0;
    if (s.shape === 'shelf') { k = (r.width / o.w) * 1.12; ry = 0; }
    if (s.shape === 'loose') k = Math.max(vw, H) / 40;
    if (s.shape === 'stairs') { // en pantallas angostas la escalera es más ancha que la pantalla y avanza
      const wide = r.width / o.w; k = Math.min(Math.max(wide, 11), (r.height / o.h) * 0.8);
      const over = Math.max(0, k * o.w - r.width * 0.92); dx = mix(over / 2, -over / 2, progress());
    }
    if (s.shape === 'hours' || s.shape === 'layers' || s.shape === 'car') k = Math.min(k, r.width / (o.w * 0.82 + o.d * 0.62), r.height / (o.h + o.d * 0.4));
    if (!calm && s.shape !== 'loose' && s.shape !== 'shelf') {
      ry += Math.sin(now / 2600) * 0.07 + mouse.sx * 0.16; rx += mouse.sy * 0.1;
      if (s.shape === 'car' || s.shape === 'heart') ry += (0.5 - clamp((within('soluciones') - (s.at || 0)) * 2.4)) * 0.5;
      if (s.shape === 'layers') ry += within('por-dentro') * 0.35;
    }
    K[n] = k / U;
    Q[n].setFromEuler(e.set(rx, ry, 0));
    pos.set((r.left + r.width / 2 + dx - vw / 2) / U, (H / 2 - r.top - r.height / 2) / U, 0);
    M[n].compose(pos, Q[n], scl.setScalar(K[n]));
    return o;
  }

  if (lite) { sun.castShadow = false; ratio = 0.8; }
  let trial = null, heavy = false, capped = false;
  const sharpness = (to) => { ratio = to; renderer.setPixelRatio(to); busy = true; };
  let busy = true, shown = 0, seen = '', last = 0, slow = 0, frames = 0, still = '', count = 0, warm = 0, idle = 0, drawn = null;
  for (let i = 0; i < N * 3; i++) if (!isCalm()) push[i] = (rnd[i] - 0.5) * 2.2; // entrada: las piezas encajan
  idleRun(prepare);
  return function draw(now) {
    if (!lite && count < 7 && last && ++count > 2 && (warm += now - last, count === 7) && warm / 5 > 90) {
      lite = true; ratio = Math.min(ratio, 0.8); renderer.setPixelRatio(ratio); sun.castShadow = false; push.fill(0); speed.fill(0);
    }
    // Resolución adaptable: si el equipo no llega a unos 45 cuadros por segundo, baja la nitidez y luego las sombras.
    // Antes prueba un instante con muchos menos píxeles: si el ritmo no mejora, el límite es otro (ahorro de batería,
    // pantalla de 30 Hz) y se queda con la calidad completa.
    if (!capped && !isCalm() && count === 7 && now - last < 200) {
      slow += now - last;
      if (++frames === (trial ? 20 : 45)) {
        const pace = slow / frames;
        if (trial) { capped = pace > trial.pace * 0.85; heavy = !capped; sharpness(trial.ratio); trial = null; }
        else if (pace > 22 && !heavy) { trial = { pace, ratio }; sharpness(0.5); }
        else if (pace > 22 && ratio > 0.8) sharpness(Math.max(0.8, ratio * 0.8));
        else if (pace > 30) sun.castShadow = false;
        slow = frames = 0;
      }
    }
    last = now;
    const H = resize(), calm = isCalm();
    let k = 0;
    SCENES.forEach((s, i) => { if (i && morph(s) > 0) k = i; });
    const A = SCENES[Math.max(0, k - 1)], B = SCENES[k];
    let p = k ? morph(B) : 1;
    if (calm) p = p < 0.5 ? 0 : 1;
    if (calm) { const { vw, y } = view(), key = [vw, H, y, p, k, progress(), Object.keys(goals).length].join(); if (key === still && !idle) return;
      if (lite && key !== still) { // mientras se desplaza, mover la imagen ya dibujada no cuesta nada
        still = key; idle = now;
        if (drawn && drawn.slot === B.slot) canvas.style.transform = `translateY(${B.slot.getBoundingClientRect().top - drawn.top}px)`;
        return;
      }
      if (lite && now - idle < 140) return;
      idle = 0; still = key; canvas.style.transform = ''; drawn = { slot: B.slot, top: B.slot.getBoundingClientRect().top };
    } else still = '';
    const { vw, y } = view(), has = (n) => A.shape === n || B.shape === n;
    // En reposo solo queda un vaivén lento: 30 cuadros por segundo bastan. Al moverse algo, vuelve a la velocidad de la pantalla.
    const state = [y, p, k, mouse.x, mouse.y, mouse.on, H, vw].join();
    if (!calm && !busy && state === seen && now - shown < 24) return;
    busy = state !== seen || Object.keys(goals).length > 0; seen = state; shown = now;
    settle(); if (has('stairs')) lightStairs();
    const gap = has('layers') ? openLayers() : 0;
    mouse.sx = mix(mouse.sx, mouse.on ? mouse.x / vw - 0.5 : 0, 0.06); mouse.sy = mix(mouse.sy, mouse.on ? mouse.y / H - 0.5 : 0, 0.06);
    const a = place(0, A, now, H), b = place(1, B, now, H);
    const mx = (mouse.x - vw / 2) / U, my = (H / 2 - mouse.y) / U, R = 1.25, live = mouse.on && !calm;
    const cols = mesh.instanceColor.array;
    let n = 0, stir = 0;
    for (let i = 0; i < N; i++) {
      const j = i * 3, t = ease(clamp(p * 1.55 - rnd[i + N] * 0.35 - (i / N) * 0.2)), hump = Math.sin(t * Math.PI);
      pa.set(a.p[j], a.p[j + 1], a.p[j + 2]); pb.set(b.p[j], b.p[j + 1], b.p[j + 2]);
      if (a.free) pa.y += calm ? 0 : Math.sin(now / 1500 + i) * 0.35;
      if (b.free) pb.y += calm ? 0 : Math.sin(now / 1500 + i) * 0.35;
      pa.applyMatrix4(M[0]); pb.applyMatrix4(M[1]);
      pos.lerpVectors(pa, pb, t);
      pos.x += (rnd[i] - 0.5) * hump * 3.2; pos.y += (rnd[i + 7] - 0.4) * hump * 2.6; pos.z += (rnd[i + 13] - 0.3) * hump * 3;
      let gx = 0, gy = 0, gz = 0;
      if (live) { const dx = pos.x - mx, dy = pos.y - my, d = Math.hypot(dx, dy); if (d < R) { const f = (1 - d / R) ** 2; gx = (dx / (d + 0.05)) * f * 0.45; gy = (dy / (d + 0.05)) * f * 0.45; gz = f * 0.7; } }
      speed[j] = (speed[j] + (gx - push[j]) * 0.09) * 0.84; speed[j + 1] = (speed[j + 1] + (gy - push[j + 1]) * 0.09) * 0.84; speed[j + 2] = (speed[j + 2] + (gz - push[j + 2]) * 0.09) * 0.84;
      push[j] += speed[j]; push[j + 1] += speed[j + 1]; push[j + 2] += speed[j + 2];
      at[j] = pos.x; at[j + 1] = pos.y;
      pos.x += push[j]; pos.y += push[j + 1]; pos.z += push[j + 2];
      const s = mix(a.s[i] * K[0], b.s[i] * K[1], t);
      stir = Math.max(stir, Math.abs(push[j]), Math.abs(push[j + 1]), Math.abs(push[j + 2]));
      if (s < 0.001) continue; // los bloques que sobran no se dibujan
      q.slerpQuaternions(Q[0], Q[1], t);
      const loose = (a.free ? 1 - t : 0) + (b.free ? t : 0), bend = Math.hypot(push[j], push[j + 1], push[j + 2]);
      const turn = hump * (1 + rnd[i + 3]) * 2.4 + loose * (rnd[i + 5] * 6 + (calm ? 0 : now / 5000)) + bend * 1.6;
      if (turn > 0.001) { axis.set(rnd[i + 1] - 0.5, rnd[i + 2] - 0.5, rnd[i + 4] - 0.5).normalize(); q.multiply(spin.setFromAxisAngle(axis, turn)); }
      mesh.setMatrixAt(n, m.compose(pos, q, scl.setScalar(s)));
      for (let c = 0; c < 3; c++) cols[n * 3 + c] = mix(a.c[j + c], b.c[j + c], t);
      n++;
    }
    if (stir > 0.002 || Math.abs((mouse.on ? mouse.x / vw - 0.5 : 0) - mouse.sx) > 0.002) busy = true;
    mesh.count = caster.count = n;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    if (!small && has('layers')) wire(M[B.shape === 'layers' ? 1 : 0], gap);
    renderer.render(scene, camera);
  };
}
