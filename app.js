const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const T = JSON.parse($('#t').textContent), root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const COLORS = { teal: '#29c5a7', yellow: '#f5c451', white: '#ffffff', ink: '#07141b' };

/* ---------- Movimiento reducido ---------- */
const media = matchMedia('(prefers-reduced-motion: reduce)');
let calm = media.matches;
const setCalm = (v) => { calm = v; root.classList.toggle('calm', v); $('#calm').setAttribute('aria-pressed', v); };
setCalm(calm);
media.addEventListener('change', (e) => setCalm(e.matches));
$('#calm').onclick = () => setCalm(!calm);

/* ---------- Menú ---------- */
const burger = $('#burger'), menu = $('#menu');
const openMenu = (v) => { menu.classList.toggle('open', v); burger.setAttribute('aria-expanded', v); };
burger.onclick = () => openMenu(!menu.classList.contains('open'));
menu.onclick = (e) => e.target.closest('a') && openMenu(false);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) { openMenu(false); burger.focus(); } });

/* ---------- Escena: qué figura, sobre qué color y desde qué punto del scroll ---------- */
// at: fracción del tramo fijo en la que la figura ya está completa.
const SCENES = [
  { id: 'inicio', bg: 'teal', shape: 'mark' },
  { id: 'soluciones', bg: 'white', shape: 'heart' },
  { id: 'soluciones', bg: 'yellow', shape: 'car', at: 0.42 },
  { id: 'soluciones', bg: 'ink', shape: 'bubble', at: 0.8 },
  { id: 'problema', bg: 'yellow', shape: 'loose' },
  { id: 'problema', bg: 'yellow', shape: 'calendar', at: 0.68, slot: '.idea .slot' },
  { id: 'por-dentro', bg: 'white', shape: 'layers' },
  { id: 'comparar', bg: 'ink', shape: 'step' },
  { id: 'proceso', bg: 'teal', shape: 'stairs' },
  { id: 'horas', bg: 'white', shape: 'hours' },
  { id: 'galeria', bg: 'yellow', shape: 'shelf' },
  { id: 'armar', bg: 'teal', shape: 'name' },
  { id: 'modalidades', bg: 'ink', shape: 'mode' },
  { id: 'preguntas', bg: 'yellow', shape: 'ask' },
  { id: 'contacto', bg: 'teal', shape: 'end' },
].map((s) => ({ ...s, el: document.getElementById(s.id), slot: $(s.slot || '.slot', document.getElementById(s.id)) }));

let vw = innerWidth, vh = innerHeight, y = scrollY;
function measure() {
  vw = root.clientWidth; vh = innerHeight;
  for (const s of SCENES) {
    s.top = s.el.getBoundingClientRect().top + scrollY;
    s.travel = Math.max(1, s.el.offsetHeight - vh);
    s.done = s.at ? s.top + s.travel * s.at : s.top - vh * 0.08;
    s.len = s.at ? vh * 0.75 : vh * 0.82;
  }
}
const within = (id) => { const s = SCENES.find((k) => k.id === id); return (y - s.top) / s.travel; };
const morph = (s) => (s === SCENES[0] ? 1 : clamp((y - s.done + s.len) / s.len));

/* ---------- Fondo que cambia de color ---------- */
const sheets = $$('#bg i'), header = $('header'), themeColor = $('meta[name=theme-color]');
function paintBackground() {
  let base = SCENES[0], head = base, next = []; // next: colores que entran sobre la base, a lo sumo tres
  for (const s of SCENES) {
    if (s.at) {
      const p = morph(s);
      if (p >= 1) base = head = s;
      else if (p > 0) {
        const r = s.slot.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const far = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh * 1.1 - cy)), size = ease(p) * far;
        next.push([s, `circle(${size}px at ${cx}px ${cy}px)`]);
        if (size > far * 0.8) head = s;
      }
    } else {
      const edge = s.top - scrollY;
      if (edge <= 1) { base = head = s; next = []; } else if (edge < vh * 1.1) { next.push([s, `inset(${edge}px 0 0 0)`]); if (edge < 36) head = s; }
    }
  }
  sheets[0].style.background = COLORS[base.bg];
  for (let i = 1; i < sheets.length; i++) {
    const n = next[i - 1], st = sheets[i].style;
    st.visibility = n ? 'visible' : 'hidden';
    if (n) { st.background = COLORS[n[0].bg]; st.clipPath = n[1]; }
  }
  if (header.dataset.bg !== head.bg) {
    header.dataset.bg = head.bg;
    header.style.background = themeColor.content = COLORS[head.bg];
    header.style.color = head.bg === 'ink' ? '#fff' : COLORS.ink;
    header.classList.toggle('dark', head.bg === 'ink');
  }
}

/* ---------- Textos ligados al scroll ---------- */
const slides = $$('.slide'), ideas = $$('.idea article'), words = $$('.idea span'), track = $('.track'), stages = $$('.track li'), strip = $('.view');
const narrow = matchMedia('(max-width: 860px)');
// En el celular el proceso es un carrusel que se desliza con el dedo.
const progress = () => (narrow.matches ? clamp(strip.scrollLeft / Math.max(1, strip.scrollWidth - strip.clientWidth)) : clamp(within('proceso')));
function swap(els, p) {
  els.forEach((el, i) => {
    const inn = clamp((p[i] - 0.6) / 0.3), out = clamp(((p[i + 1] || 0) - 0.12) / 0.25), o = inn * (1 - out);
    el.style.opacity = o; el.style.visibility = o ? 'visible' : 'hidden';
    el.style.transform = calm ? '' : `translateY(${(1 - inn - out) * 50}px)`;
  });
}
function moveText() {
  swap(slides, [1, morph(SCENES[2]), morph(SCENES[3])]);
  swap(ideas, [1, morph(SCENES[5])]);
  const q = clamp(within('problema') * 2.4 + 0.25), r = morph(SCENES[5]); // las letras se separan y luego se juntan
  words[0].style.fontVariationSettings = `"wdth" ${mix(80, 150, calm ? 1 : q).toFixed(1)},"wght" 900`;
  words[0].style.letterSpacing = `${mix(0, 0.12, calm ? 1 : q)}em`;
  words[1].style.fontVariationSettings = `"wdth" ${mix(150, 62, calm ? 1 : r).toFixed(1)},"wght" 900`;
  const w = progress() * 3;
  track.style.transform = narrow.matches ? '' : `translateX(${-(calm ? Math.round(w) : w) * stages[0].offsetWidth}px)`;
}

/* ---------- Comparación, calculadora, configurador, modalidades y mensaje ---------- */
const events = {}; // la escena 3D se engancha aquí
const pick = (buttons, i) => buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === i));

const tabs = $('.tabs');
const setStep = (i) => { pick([...tabs.children], i); $('#old').textContent = T.steps[i].a; $('#new').textContent = T.steps[i].b; events.step?.(i); };
T.steps.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.n; b.onclick = () => setStep(i); tabs.append(b); });
setStep(0);

const ranges = ['c1', 'c2', 'c3', 'c4'].map((id) => document.getElementById(id));
let hours = 0, touched = false;
function count() {
  const [a, b, c, d] = ranges.map((r) => +r.value);
  ranges.forEach((r) => { $(`output[for=${r.id}]`).textContent = r.value + (r.id === 'c4' ? ' %' : ''); });
  const exact = (a * b * c) / 60;
  hours = Math.round(exact);
  const back = Math.round((exact * d) / 100);
  $('#h1').textContent = T.hours[hours <= 1 ? 0 : 1].replace('{n}', hours || '<1');
  $('#h2').textContent = T.back.replace('{n}', back);
  events.hours?.(Math.max(1, hours), back);
}
ranges.forEach((r) => { r.oninput = () => { touched = true; count(); }; });
count();

const shots = $('#shots');
const slide = (d) => {
  const items = [...shots.children], x = shots.scrollLeft + shots.clientWidth / 2;
  const now = items.reduce((m, el, i) => (Math.abs(el.offsetLeft + el.offsetWidth / 2 - x) < Math.abs(items[m].offsetLeft + items[m].offsetWidth / 2 - x) ? i : m), 0);
  const el = items[clamp(now + d, 0, items.length - 1)];
  shots.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - shots.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' });
};
$('#prev').onclick = () => slide(-1);
$('#next').onclick = () => slide(1);
shots.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); slide(e.key === 'ArrowRight' ? 1 : -1); } };
function tilt() { // cada pantalla gira según su distancia al centro
  if (shots.getBoundingClientRect().top > vh || shots.getBoundingClientRect().bottom < 0) return;
  const x = shots.scrollLeft + shots.clientWidth / 2;
  for (const li of shots.children) {
    const d = clamp((li.offsetLeft + li.offsetWidth / 2 - x) / shots.clientWidth, -1, 1);
    li.firstElementChild.style.transform = calm ? '' : `perspective(1400px) rotateY(${d * -38}deg) scale(${1 - Math.abs(d) * 0.12})`;
  }
}

const biz = $('#biz'), mods = $('#mods');
T.mods.forEach((m, i) => {
  const l = document.createElement('label'), c = document.createElement('input');
  c.type = 'checkbox'; c.id = 'm' + i; c.checked = i === 0 || i === 3; c.onchange = build;
  l.append(c, m); mods.append(l);
});
const chosen = () => $$('input', mods).map((c, i) => (c.checked ? i : -1)).filter((i) => i >= 0);
const list = (a) => new Intl.ListFormat(root.lang, { type: 'conjunction' }).format(a);
function build() {
  const on = chosen(), name = biz.value.trim() || T.idea;
  $('#sum').textContent = on.length ? T.sum.replace('{n}', () => name).replace('{m}', () => list(on.map((i) => T.mods[i].toLowerCase()))) : T.sumNone;
  events.name?.(name, on, !!biz.value.trim());
}
biz.oninput = build; build();
let built = false;
$('#armar .btn').onclick = () => { built = true; };

const modes = $$('#modes button'), rows = $$('#modalidades tbody tr:not(.q)'), want = $('#want');
let mode = -1;
const setMode = (i) => { pick(modes, i); rows.forEach((r) => [...r.cells].forEach((c, k) => c.classList.toggle('on', k === i))); want.textContent = T.want.replace('{m}', T.modes[i]); want.dataset.mode = i; events.mode?.(i); };
modes.forEach((b, i) => { b.onclick = () => setMode(i); });
want.onclick = () => { mode = +want.dataset.mode; };
setMode(0);

const letter = $('#contact'), copy = $('#copy');
function message() {
  const v = { a: $('#f1').value.trim(), b: $('#f2').value, c: $('#f3').value.trim() }, on = chosen();
  const out = [T.msg.replace(/\{(\w)\}/g, (_, k) => v[k] || T.blank)], add = (t, n) => out.push(t.replace('{n}', () => n));
  if (biz.value.trim()) add(T.msgBiz, biz.value.trim());
  if ((built || biz.value.trim()) && on.length) add(T.msgMods, list(on.map((i) => T.mods[i].toLowerCase())));
  if (mode >= 0) add(T.msgMode, T.modes[mode]);
  if (touched) add(T.msgHours, hours);
  return out.join('\n');
}
letter.onsubmit = (e) => {
  e.preventDefault();
  location.href = `${$('#mail').href}?subject=${encodeURIComponent(T.subject)}&body=${encodeURIComponent(message())}`;
};
const copyLabel = copy.textContent;
copy.onclick = async () => {
  let ok = true;
  try { await navigator.clipboard.writeText(message()); } catch { ok = false; }
  copy.textContent = ok ? T.copied : T.copyFail;
  setTimeout(() => { copy.textContent = copyLabel; }, 2200);
};

/* ---------- Ciclo ---------- */
const up = $('.up'), footer = $('footer');
// Aparece al dejar la portada y se va al llegar al pie, que ya tiene su propio enlace.
const showUp = () => up.classList.toggle('on', scrollY > vh * 0.8 && footer.getBoundingClientRect().top > vh);
let draw = null, before = '';
function frame(now) {
  requestAnimationFrame(frame);
  y = calm ? scrollY : mix(y, scrollY, 0.16);
  if (Math.abs(y - scrollY) < 0.3) y = scrollY;
  const key = [y, scrollY, vw, vh, calm, strip.scrollLeft, shots.scrollLeft, SCENES.at(-1).top].join();
  if (key !== before) { before = key; paintBackground(); moveText(); tilt(); showUp(); }
  draw?.(now);
}
measure();
new ResizeObserver(measure).observe(document.body);
addEventListener('resize', measure);
requestAnimationFrame(frame);

// Sin tarjeta gráfica, los bloques esperan al primer gesto; mientras tanto se ve la portada ya dibujada.
const software = (() => {
  const g = document.createElement('canvas').getContext('webgl2');
  if (!g) return false; // sin WebGL start() falla enseguida y queda la portada fija
  const info = g.getExtension('WEBGL_debug_renderer_info');
  const name = String(g.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : g.RENDERER));
  g.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
})();
if (software && !scrollY) await new Promise((go) => ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((n) => addEventListener(n, go, { once: true, passive: true })));
else await new Promise((go) => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 500 }) : setTimeout(go, 50)));

try {
  const { start } = await import('./blocks.js');
  draw = await start({ SCENES, T, events, morph, within, progress, software, isCalm: () => calm, view: () => ({ vw, vh, y }) });
  build(); count();
  root.classList.add('ready'); // el dibujo plano cede el lugar a los bloques
} catch (err) {
  console.warn('Sin escena 3D:', err); // la página se lee completa sin los bloques
}
