/* Despensa de casa — lógica de la app.
 * Sin dependencias ni servidor: todo se guarda en localStorage del navegador.
 * Estructura: constantes → utilidades → datos → persistencia → acciones → pintado → eventos → arranque.
 */
(() => {
'use strict';

/* ───────── Constantes ───────── */
const APP_VERSION = '2.3.0';
const UNITS = ['unidades', 'paquetes', 'latas', 'botellas', 'bricks', 'botes', 'kg', 'g', 'l', 'ml'];
const SINGULAR = { unidades: 'unidad', paquetes: 'paquete', latas: 'lata', botellas: 'botella', bricks: 'brick', botes: 'bote' };
const STEP = { kg: 0.5, l: 0.5, g: 100, ml: 100 };
const CONVERT = { 'g>kg': 0.001, 'kg>g': 1000, 'ml>l': 0.001, 'l>ml': 1000 };
const LOCS = ['Despensa', 'Nevera', 'Congelador', 'Otro'];
const DEFAULT_CATS = ['Lácteos y huevos', 'Carnes y pescados', 'Frutas y verduras', 'Pan y bollería', 'Pasta, arroz y legumbres', 'Conservas', 'Aceites, especias y salsas', 'Desayuno y dulces', 'Bebidas', 'Congelados', 'Limpieza e higiene', 'Otros'];
const CAT_LOC = { 'congelados': 'Congelador', 'lacteos y huevos': 'Nevera', 'carnes y pescados': 'Nevera', 'limpieza e higiene': 'Otro' };
const DAY_OPTIONS = [3, 5, 7, 10, 14];
const LS_KEY = 'despensa.v2', LS_UI = 'despensa.ui', LS_SYNC = 'despensa.hogar';
/* Base de datos (Supabase) para la despensa compartida. La clave es pública por diseño:
   los datos solo se leen o escriben con el código secreto de cada despensa. */
const SB_URL = 'https://tbianqrdhrcorrefjtor.supabase.co';
const SB_KEY = 'sb_publishable_3NJpk7JxGRx03PRx2YK6Hw_S_ETd1zM';
const POLL_MS = 8000, TOMB_DAYS = 60;
/* Despensa común de casa: todos los que abren la app se conectan a ella automáticamente. */
const HOGAR = 'casa-luisfergcc-despensa-casa', LS_NOAUTO = 'despensa.noauto';
const MAX_NAME = 150, MAX_CAT = 50, MAX_NOTE = 120, MAX_QTY = 1000000, MAX_PRICE = 100000, MAX_KNOWN = 500;

/* ───────── Utilidades ───────── */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
const nf = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 });
const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const clean = (s, max) => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const round3 = n => Math.round(n * 1000) / 1000;
const round2 = n => Math.round(n * 100) / 100;
const plural = (n, one, many) => n === 1 ? one : many;
const short = (s, n = 50) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const fmtQty = n => nf.format(n);
const fmtInput = n => n ? String(n).replace('.', ',') : '';
const unitLabel = (unit, qty) => qty === 1 ? (SINGULAR[unit] || unit) : unit;
const qtyText = (qty, unit) => fmtQty(qty) + ' ' + unitLabel(unit, qty);
const cssEsc = s => (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^\w-]/g, '\\$&');
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2, '0');
const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const isoIn = days => { const d = new Date(); d.setDate(d.getDate() + days); return isoOf(d); };
const num = (v, max) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
const okId = (id, set) => typeof id === 'string' && id && id.length <= 40 && !set.has(id);

function parseNum(s, max = MAX_QTY) {
  const t = String(s == null ? '' : s).trim().replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return NaN;
  const n = Number(t);
  return n <= max ? round3(n) : NaN;
}
const isoRe = /^(\d{4})-(\d{2})-(\d{2})$/;
function validIso(s) {
  const m = isoRe.exec(s || '');
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function daysUntil(iso) {
  const m = isoRe.exec(iso), n = new Date();
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
}
function fmtDate(iso) { const m = isoRe.exec(iso); return m[3] + '/' + m[2] + '/' + m[1]; }
function expiryInfo(iso) {
  if (!iso) return null;
  const d = daysUntil(iso), lim = state.settings.days;
  if (d < 0) return { level: 'bad', icon: 'alert', d, text: d === -1 ? 'Caducó ayer' : 'Caducó hace ' + (-d) + ' días' };
  if (d === 0) return { level: 'bad', icon: 'clock', d, text: 'Caduca hoy' };
  if (d === 1) return { level: 'warn', icon: 'clock', d, text: 'Caduca mañana' };
  if (d <= lim) return { level: 'warn', icon: 'clock', d, text: 'Caduca en ' + d + ' días' };
  return { level: 'none', d, text: 'Caduca el ' + fmtDate(iso) };
}
const convFactor = (from, to) => from === to ? 1 : (CONVERT[from + '>' + to] || 0);
const isOut = it => it.qty <= 0;
const isLow = it => it.min > 0 && it.qty < it.min;
const isSoon = it => { const e = expiryInfo(it.exp); return !!e && e.level !== 'none'; };

/* ───────── DOM seguro (nunca innerHTML con datos del usuario) ───────── */
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const k in (props || {})) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c));
  return n;
}
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  cart: '<path d="M3 4h2.5l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L21 8H6.3"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  share: '<path d="M12 15V3M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 19.5h14"/>',
  table: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M4 14.5h16M10 10v9"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
  eat: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-1.7 0-3 2-3 5s1.3 4 3 4v9"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'
};
function icon(name, cls) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'i' + (cls ? ' ' + cls : ''));
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.innerHTML = ICONS[name] || '';
  return s;
}
function hydrateIcons(root = document) {
  for (const n of $$('[data-icon]', root)) { n.prepend(icon(n.dataset.icon)); n.removeAttribute('data-icon'); }
}

/* ───────── Diccionario de productos ───────── */
const DICT = new Map();
for (const [name, v] of Object.entries(window.PRODUCTOS || {})) {
  const rec = { name, cat: v[0], unit: v[1], loc: v[2] }, k = norm(name);
  DICT.set(k, rec);
  // Alias en singular: «tomates» → «tomate», «plátanos» → «platano»
  if (k.endsWith('es') && !DICT.has(k.slice(0, -2))) DICT.set(k.slice(0, -2), rec);
  if (k.endsWith('s') && !DICT.has(k.slice(0, -1))) DICT.set(k.slice(0, -1), rec);
}

/* ───────── Datos ───────── */
function newState() {
  const categories = DEFAULT_CATS.map(name => ({ id: uid(), name, collapsed: false }));
  return {
    app: 'despensa', version: 2, categories, items: [], shopping: [], known: {}, del: {}, catUpd: 0,
    settings: { theme: 'auto', days: 7, lastBackup: 0, since: Date.now() },
    lastCat: categories[0].id, savedAt: 0
  };
}
function locForCat(catName, itemName) {
  const g = itemName ? DICT.get(norm(itemName)) : null;
  if (g) return g.loc;
  return CAT_LOC[norm(catName)] || 'Despensa';
}

/* Acepta datos de esta versión, de la anterior (artefacto, versión 1) y de enlaces compartidos. */
function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.categories) || !Array.isArray(raw.items)) return null;
  const ids = new Set(), idMap = new Map(), categories = [];
  for (const c of raw.categories) {
    const name = clean(c && c.name, MAX_CAT);
    if (!name) continue;
    const dup = categories.find(x => norm(x.name) === norm(name));
    if (dup) { if (c.id) idMap.set(c.id, dup.id); continue; }
    const id = okId(c.id, ids) ? c.id : uid();
    ids.add(id); if (c.id) idMap.set(c.id, id);
    categories.push({ id, name, collapsed: !!c.collapsed, upd: Number(c.upd) || 0 });
  }
  let otrosId = null;
  const otros = () => {
    if (otrosId) return otrosId;
    let o = categories.find(c => norm(c.name) === 'otros');
    if (!o) { o = { id: uid(), name: 'Otros', collapsed: false }; ids.add(o.id); categories.push(o); }
    return (otrosId = o.id);
  };
  const catName = id => (categories.find(c => c.id === id) || {}).name || '';
  const itemIds = new Set(), items = [];
  for (const it of raw.items) {
    const name = clean(it && it.name, MAX_NAME);
    if (!name) continue;
    let qty = Number(it.qty);
    qty = Number.isFinite(qty) ? round3(Math.min(Math.max(qty, 0), MAX_QTY)) : 1;
    const unit = UNITS.includes(it.unit) ? it.unit : 'unidades';
    const cat = idMap.get(it.cat) || otros();
    const id = okId(it.id, itemIds) ? it.id : uid();
    itemIds.add(id);
    items.push({
      id, name, qty, unit, cat,
      loc: LOCS.includes(it.loc) ? it.loc : locForCat(catName(cat), name),
      exp: validIso(it.exp) ? it.exp : '',
      min: round3(num(it.min, MAX_QTY)),
      price: round2(num(it.price, MAX_PRICE)),
      note: clean(it.note, MAX_NOTE),
      upd: Number(it.upd) || 0
    });
  }
  const shopIds = new Set(), shopping = [];
  for (const s of (Array.isArray(raw.shopping) ? raw.shopping : [])) {
    const name = clean(s && s.name, MAX_NAME);
    if (!name) continue;
    const id = okId(s.id, shopIds) ? s.id : uid();
    shopIds.add(id);
    shopping.push({
      id, name,
      qty: round3(num(s.qty, MAX_QTY)) || 1,
      unit: UNITS.includes(s.unit) ? s.unit : 'unidades',
      cat: idMap.get(s.cat) || '',
      itemId: (typeof s.itemId === 'string' && itemIds.has(s.itemId)) ? s.itemId : '',
      done: !!s.done,
      price: round2(num(s.price, MAX_PRICE)),
      upd: Number(s.upd) || 0
    });
  }
  const known = {};
  if (raw.known && typeof raw.known === 'object') {
    for (const [k, v] of Object.entries(raw.known).slice(-MAX_KNOWN)) {
      if (!v || typeof v !== 'object') continue;
      const name = clean(v.name, MAX_NAME);
      if (!name || norm(name) !== k) continue;
      known[k] = { name, cat: clean(v.cat, MAX_CAT), unit: UNITS.includes(v.unit) ? v.unit : '', loc: LOCS.includes(v.loc) ? v.loc : '', price: round2(num(v.price, MAX_PRICE)) };
    }
  }
  const del = {}, oldest = Date.now() - TOMB_DAYS * 86400000;
  if (raw.del && typeof raw.del === 'object') {
    for (const [k, v] of Object.entries(raw.del)) { const t = Number(v); if (k.length <= 40 && t > oldest) del[k] = t; }
  }
  if (!categories.length) otros();
  const st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  return {
    app: 'despensa', version: 2, categories, items, shopping, known, del, catUpd: Number(raw.catUpd) || 0,
    settings: {
      theme: ['auto', 'light', 'dark'].includes(st.theme) ? st.theme : 'auto',
      days: DAY_OPTIONS.includes(Number(st.days)) ? Number(st.days) : 7,
      lastBackup: Number(st.lastBackup) || 0,
      since: Number(st.since) || Date.now()
    },
    lastCat: idMap.get(raw.lastCat) || categories[0].id,
    savedAt: Number(raw.savedAt) || 0
  };
}

let state = newState();
const ui = {
  tab: 'pantry', q: '', sort: 'name', loc: 'all', flt: '', flashId: null, scrollFlash: false,
  editId: null, touched: { cat: false, unit: false, loc: false }, shopUnitTouched: false, installEvt: null
};
const store = { ok: false, fail: false, timer: null };

/* ───────── Persistencia ───────── */
function probeLocal() {
  try { const k = '__despensa_test'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; }
  catch (e) { return false; }
}
function loadLocal() {
  try {
    const t = localStorage.getItem(LS_KEY);
    return t ? sanitize(JSON.parse(t)) : null;
  } catch (e) { return null; }
}
function save() {
  clearTimeout(store.timer); store.timer = null;
  if (!store.ok) return;
  try { state.savedAt = Date.now(); localStorage.setItem(LS_KEY, JSON.stringify(state)); store.fail = false; }
  catch (e) { store.fail = true; }
  renderStatus();
}
function scheduleSave() { clearTimeout(store.timer); store.timer = setTimeout(save, 250); }
function saveUi() {
  try { localStorage.setItem(LS_UI, JSON.stringify({ tab: ui.tab, sort: ui.sort })); } catch (e) { /* sin almacenamiento */ }
}
function loadUi() {
  try {
    const u = JSON.parse(localStorage.getItem(LS_UI) || '{}');
    if (['pantry', 'shop', 'exp', 'more'].includes(u.tab)) ui.tab = u.tab;
    if (['name', 'exp', 'qty', 'recent'].includes(u.sort)) ui.sort = u.sort;
  } catch (e) { /* valores por defecto */ }
}

/* ───────── Avisos ───────── */
function announce(msg) {
  const sr = $('#sr'); sr.textContent = '';
  setTimeout(() => { sr.textContent = msg; }, 30);
}
function toast(msg, action) {
  const box = $('#toasts'), t = el('div', { class: 'toast' }, el('span', { class: 'msg', text: msg }));
  let timer;
  const close = () => { clearTimeout(timer); t.remove(); };
  const arm = () => { clearTimeout(timer); timer = setTimeout(close, action ? 8000 : 4000); };
  if (action) t.append(el('button', { type: 'button', text: action.label, onclick: () => { close(); action.fn(); } }));
  t.addEventListener('mouseenter', () => clearTimeout(timer));
  t.addEventListener('mouseleave', arm);
  t.addEventListener('focusin', () => clearTimeout(timer));
  t.addEventListener('focusout', arm);
  box.append(t);
  while (box.children.length > 3) box.firstElementChild.remove();
  arm();
  announce(msg);
}

/* Ejecuta un cambio con opción de deshacer (guarda una foto del estado antes). */
function undoable(fn) {
  const before = clone(state);
  const msg = fn();
  if (!msg) return;
  commit();
  toast(msg, { label: 'Deshacer', fn: () => { state = sanitize(before) || state; commit(); announce('Cambio deshecho.'); } });
}

/* Diálogo de confirmación que devuelve una promesa con el valor del botón pulsado. */
function ask(title, text, buttons) {
  const dlg = $('#confirm-dlg');
  $('#confirm-title').textContent = title;
  $('#confirm-text').textContent = text;
  const box = $('#confirm-actions');
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; if (dlg.open) dlg.close(); resolve(v); };
    box.replaceChildren(...buttons.map(b => el('button', { type: 'button', class: 'btn ' + (b.cls || ''), text: b.label, onclick: () => finish(b.value) })),
      el('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => finish(null) }));
    dlg.addEventListener('close', () => finish(null), { once: true });
    dlg.showModal();
    box.firstElementChild.focus();
  });
}

/* ───────── Consultas ───────── */
const findItem = id => state.items.find(i => i.id === id);
const findCat = id => state.categories.find(c => c.id === id);
const catIdByName = name => (state.categories.find(c => norm(c.name) === norm(name)) || {}).id;
const inShop = it => state.shopping.some(s => s.itemId === it.id || (!s.itemId && norm(s.name) === norm(it.name)));
function ensureOtros() {
  let o = state.categories.find(c => norm(c.name) === 'otros');
  if (!o) { o = { id: uid(), name: 'Otros', collapsed: false }; state.categories.push(o); }
  return o.id;
}
function remember(it) {
  const k = norm(it.name); if (!k) return;
  const cat = findCat(it.cat), prev = state.known[k];
  delete state.known[k];
  state.known[k] = { name: it.name, cat: cat ? cat.name : '', unit: it.unit, loc: it.loc || '', price: it.price || (prev && prev.price) || 0 };
  const keys = Object.keys(state.known);
  for (let i = 0; i < keys.length - MAX_KNOWN; i++) delete state.known[keys[i]];
}
/* Sugiere categoría, unidad y ubicación a partir de lo ya usado o del diccionario. */
function guess(name) {
  const k = norm(name);
  if (k.length < 2) return null;
  if (state.known[k]) return state.known[k];
  if (DICT.has(k)) return DICT.get(k);
  let best = null;
  for (const [key, v] of DICT) {
    if (key.length < 3) continue;
    if ((k.startsWith(key + ' ') || k.endsWith(' ' + key) || k.includes(' ' + key + ' ')) && (!best || key.length > best.k.length)) best = { k: key, v };
  }
  return best ? best.v : null;
}
function suggestions() {
  return state.items.filter(it => (isOut(it) || isLow(it)) && !inShop(it));
}
function suggestQty(it) {
  const step = STEP[it.unit] || 1;
  if (it.min > 0) return Math.max(step, Math.ceil(round3(it.min - it.qty) / step) * step);
  return step;
}
function priceOf(s) {
  if (s.price) return s.price;
  const it = s.itemId && findItem(s.itemId);
  if (it && it.price && it.unit === s.unit) return it.price;
  const k = state.known[norm(s.name)];
  return k && k.price && (!k.unit || k.unit === s.unit) ? k.price : 0;
}
function counts() {
  let out = 0, low = 0, soon = 0, bad = 0, value = 0;
  for (const it of state.items) {
    if (isOut(it)) out++;
    else if (isLow(it)) low++;
    const e = expiryInfo(it.exp);
    if (e && e.level !== 'none') { soon++; if (e.d < 0) bad++; }
    if (it.price) value += it.qty * it.price;
  }
  return { total: state.items.length, out, low, soon, bad, value };
}

/* ───────── Acciones: despensa ───────── */
function commit() {
  const changed = stampChanges();
  render(); scheduleSave();
  if (changed) markDirty();
}

/* ───────── Marcas de cambio (para fusionar con otros dispositivos) ─────────
 * Compara con la última foto: lo que cambia recibe la hora actual (upd) y lo que desaparece
 * deja una «lápida» en state.del para que el borrado llegue también a los demás. */
let snap = null;
const keyOf = o => { const c = Object.assign({}, o); delete c.upd; delete c.collapsed; return JSON.stringify(c); };
function snapshot() {
  return {
    items: new Map(state.items.map(i => [i.id, keyOf(i)])),
    shop: new Map(state.shopping.map(x => [x.id, keyOf(x)])),
    cats: new Map(state.categories.map(c => [c.id, keyOf(c)])),
    order: state.categories.map(c => c.id).join(',')
  };
}
function stampChanges() {
  if (!snap) { snap = snapshot(); return false; }
  const now = Date.now();
  let changed = false;
  const scan = (list, old) => {
    const ids = new Set();
    for (const x of list) {
      ids.add(x.id);
      if (old.get(x.id) !== keyOf(x)) { x.upd = now; delete state.del[x.id]; changed = true; }
    }
    for (const id of old.keys()) if (!ids.has(id)) { state.del[id] = now; changed = true; }
  };
  scan(state.items, snap.items);
  scan(state.shopping, snap.shop);
  const before = changed;
  scan(state.categories, snap.cats);
  if (changed !== before || state.categories.map(c => c.id).join(',') !== snap.order) { state.catUpd = now; changed = true; }
  snap = snapshot();
  return changed;
}
/* Junta dos versiones de la despensa: gana el cambio más reciente de cada producto. */
function mergeDocs(a, b) {
  const del = Object.assign({}, b.del || {});
  for (const [k, v] of Object.entries(a.del || {})) if (!del[k] || v > del[k]) del[k] = v;
  const pick = (la, lb) => {
    const m = new Map();
    for (const x of lb || []) m.set(x.id, x);
    for (const x of la || []) { const y = m.get(x.id); if (!y || (x.upd || 0) >= (y.upd || 0)) m.set(x.id, x); }
    return [...m.values()].filter(x => !(del[x.id] && del[x.id] >= (x.upd || 0)));
  };
  const cats = pick(a.categories, b.categories);
  const first = (a.catUpd || 0) >= (b.catUpd || 0) ? a : b, second = first === a ? b : a;
  const order = [...(first.categories || []), ...(second.categories || [])].map(c => c.id);
  cats.sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
  return {
    app: 'despensa', version: 2, categories: cats,
    items: pick(a.items, b.items), shopping: pick(a.shopping, b.shopping),
    known: Object.assign({}, b.known, a.known), del, catUpd: Math.max(a.catUpd || 0, b.catUpd || 0)
  };
}

/* ───────── Despensa compartida (sincronización) ───────── */
const sync = { code: '', rev: 0, dirty: false, busy: false, again: false, timer: null, last: 0, err: '' };
function loadSync() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_SYNC) || 'null');
    if (v && typeof v.code === 'string' && /^[a-z0-9-]{16,64}$/.test(v.code)) { sync.code = v.code; sync.rev = Number(v.rev) || 0; sync.dirty = !!v.dirty; }
  } catch (e) { /* sin compartir */ }
}
function saveSync() {
  try {
    if (sync.code) localStorage.setItem(LS_SYNC, JSON.stringify({ code: sync.code, rev: sync.rev, dirty: sync.dirty }));
    else localStorage.removeItem(LS_SYNC);
  } catch (e) { /* nada */ }
}
async function rpc(fn, args) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(SB_URL + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal: ctrl.signal, cache: 'no-store'
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const txt = await r.text();
    return txt ? JSON.parse(txt) : null;
  } finally { clearTimeout(t); }
}
const docOf = (s = state) => ({ app: 'despensa', version: 2, categories: s.categories, items: s.items, shopping: s.shopping, known: s.known, del: s.del, catUpd: s.catUpd || 0 });
function markDirty() {
  if (!sync.code) return;
  sync.dirty = true; saveSync();
  clearTimeout(sync.timer); sync.timer = setTimeout(push, 700);
  renderStatus();
}
function applyRemote(doc, rev, dirty) {
  const s = sanitize(Object.assign({}, doc, { settings: state.settings, lastCat: state.lastCat }));
  if (!s) return;
  for (const c of s.categories) { const l = findCat(c.id); c.collapsed = l ? l.collapsed : false; }
  const changed = JSON.stringify(docOf(s)) !== JSON.stringify(docOf());
  state = s; snap = snapshot();
  sync.rev = rev; sync.dirty = dirty; sync.err = ''; sync.last = Date.now(); saveSync();
  save();
  if (changed) render(); else renderStatus();
}
async function push() {
  clearTimeout(sync.timer); sync.timer = null;
  if (!sync.code || !sync.dirty) return;
  if (sync.busy) { sync.again = true; return; }
  sync.busy = true; renderStatus();
  try {
    for (let i = 0; i < 5 && sync.dirty && sync.code; i++) {
      sync.dirty = false; saveSync();
      const res = await rpc('despensa_guardar', { p_id: sync.code, p_data: docOf(), p_rev: sync.rev });
      if (res && res.ok) { sync.rev = res.rev; sync.last = Date.now(); sync.err = ''; saveSync(); continue; }
      if (!res || res.missing) { sync.err = 'missing'; break; }
      applyRemote(mergeDocs(docOf(), res.data), res.rev, true); // alguien guardó antes: se juntan y se reintenta
    }
  } catch (e) { sync.dirty = true; sync.err = 'offline'; saveSync(); }
  finally {
    sync.busy = false; renderStatus();
    if (sync.again) { sync.again = false; if (sync.dirty) push(); }
  }
}
async function pull(force) {
  if (!sync.code || sync.busy) return;
  try {
    const rev = await rpc('despensa_rev', { p_id: sync.code });
    if (rev == null) { sync.err = 'missing'; renderStatus(); return; }
    sync.err = ''; sync.last = Date.now();
    if (rev === sync.rev && !force) { renderStatus(); if (sync.dirty) push(); return; }
    const full = await rpc('despensa_leer', { p_id: sync.code });
    if (!full || sync.busy) return;
    if (sync.dirty) { applyRemote(mergeDocs(docOf(), full.data), full.rev, true); push(); }
    else applyRemote(full.data, full.rev, false);
  } catch (e) { sync.err = 'offline'; renderStatus(); }
}
function newCode() {
  const a = new Uint8Array(16), abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  crypto.getRandomValues(a);
  return 'casa-' + Array.from(a, b => abc[b % 32]).join('');
}
const inviteUrl = () => location.href.split('#')[0] + '#h=' + sync.code;
async function createShared() {
  if (sync.code) return;
  const code = newCode();
  try { await rpc('despensa_crear', { p_id: code, p_data: docOf() }); }
  catch (e) { toast('No se pudo crear la despensa compartida. Comprueba la conexión.'); return; }
  sync.code = code; sync.rev = 1; sync.dirty = false; sync.last = Date.now(); sync.err = ''; saveSync();
  render();
  toast('Despensa compartida creada. Ahora invita a quien quieras.');
}
function parseCode(text) {
  const t = String(text || '').trim().toLowerCase();
  const m = /#h=([a-z0-9-]{16,64})/.exec(t) || /\b(casa-[a-z0-9]{10,59})\b/.exec(t);
  return m ? m[1] : '';
}
async function joinShared(code) {
  if (!code) { toast('Ese enlace o código no es válido.'); return; }
  if (sync.code === code) { toast('Ya estás en esta despensa compartida.'); return; }
  let full;
  try { full = await rpc('despensa_leer', { p_id: code }); }
  catch (e) { toast('No hay conexión. Inténtalo de nuevo.'); return; }
  if (!full || !full.data) { toast('No existe ninguna despensa compartida con ese código.'); return; }
  const n = (full.data.items || []).length, mine = state.items.length;
  let choice = 'replace';
  if (mine) {
    choice = await ask('Unirte a la despensa compartida',
      'La despensa compartida tiene ' + n + ' ' + plural(n, 'producto', 'productos') + '. ¿Qué hago con los ' + mine + ' que tienes en este dispositivo?',
      [{ label: 'Usar solo la compartida', value: 'replace', cls: 'primary' }, { label: 'Añadir los míos a la compartida', value: 'merge' }]);
    if (!choice) return;
  }
  const local = sanitize(clone(state));
  try { localStorage.removeItem(LS_NOAUTO); } catch (e) { /* nada */ }
  sync.code = code; sync.dirty = false;
  applyRemote(full.data, full.rev, false);
  if (choice === 'merge' && local) { mergeIn(local); commit(); }
  setTab('pantry');
  toast('Ya estás en la despensa compartida: ' + state.items.length + ' ' + plural(state.items.length, 'producto', 'productos') + '.');
}
async function leaveShared() {
  const ok = await ask('Dejar de compartir', 'Este dispositivo dejará de sincronizarse. Te quedas con una copia de lo que hay ahora; los demás siguen con la despensa compartida.', [{ label: 'Dejar de compartir', value: 'yes', cls: 'danger' }]);
  if (!ok) return;
  if (sync.dirty) await push();
  clearTimeout(sync.timer);
  sync.code = ''; sync.rev = 0; sync.dirty = false; sync.err = ''; saveSync();
  try { localStorage.setItem(LS_NOAUTO, '1'); } catch (e) { /* nada */ }
  render();
  toast('Este dispositivo ya no comparte la despensa.');
}
/* Conecta sola la app a la despensa común (si no existe, la crea con lo que haya aquí). */
async function autoJoin(firstRun) {
  let noauto = false;
  try { noauto = localStorage.getItem(LS_NOAUTO) === '1'; } catch (e) { /* nada */ }
  if (sync.code || noauto || !store.ok) return;
  let full;
  try {
    full = await rpc('despensa_leer', { p_id: HOGAR });
    if (!full) {
      try {
        await rpc('despensa_crear', { p_id: HOGAR, p_data: docOf() });
        sync.code = HOGAR; sync.rev = 1; sync.dirty = false; sync.last = Date.now(); sync.err = ''; saveSync();
        render(); toast('Despensa de casa conectada: los cambios se comparten con todos.');
        return;
      } catch (e) { full = await rpc('despensa_leer', { p_id: HOGAR }); } // otro la creó a la vez
    }
  } catch (e) { setTimeout(() => autoJoin(false), 30000); return; } // sin conexión: se reintenta
  if (!full || !full.data || sync.code) return;
  // Lo que este dispositivo tenía y había tocado el usuario se añade a la despensa común
  const local = sanitize(clone(state));
  sync.code = HOGAR; sync.dirty = false;
  applyRemote(full.data, full.rev, false);
  if (local && !firstRun) {
    local.items = local.items.filter(i => i.upd > 0);
    local.shopping = local.shopping.filter(x => x.upd > 0);
    if (local.items.length || local.shopping.length) { mergeIn(local); commit(); }
  }
  toast('Despensa de casa conectada: ' + state.items.length + ' ' + plural(state.items.length, 'producto', 'productos') + '. Los cambios se comparten con todos.');
}
function ago(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 10) return 'ahora mismo';
  if (s < 60) return 'hace ' + s + ' s';
  const m = Math.round(s / 60);
  return m < 60 ? 'hace ' + m + ' min' : 'hace ' + Math.round(m / 60) + ' h';
}

function addItem(d) {
  const key = norm(d.name), cat = findCat(d.cat);
  const same = state.items.filter(i => i.cat === d.cat && norm(i.name) === key);
  let target = same.find(i => i.unit === d.unit) || null, factor = 1;
  if (!target && same.length && !d.unitTouched) target = same[0];
  if (!target) for (const i of same) { const f = convFactor(d.unit, i.unit); if (f) { target = i; factor = f; break; } }
  state.lastCat = d.cat; cat.collapsed = false;
  let it, msg;
  if (target) {
    it = target;
    it.qty = Math.min(MAX_QTY, round3(it.qty + d.qty * factor));
    if (d.exp && (!it.exp || d.exp < it.exp)) it.exp = d.exp;
    if (d.min) it.min = d.min;
    if (d.price) it.price = d.price;
    if (d.note) it.note = d.note;
    it.upd = Date.now();
    msg = '«' + short(it.name) + '»: ahora ' + qtyText(it.qty, it.unit) + '.';
  } else {
    it = { id: uid(), name: cap(d.name), qty: d.qty, unit: d.unit, cat: d.cat, loc: d.loc, exp: d.exp || '', min: d.min || 0, price: d.price || 0, note: d.note || '', upd: Date.now() };
    state.items.push(it);
    msg = '«' + short(it.name) + '» añadido: ' + qtyText(d.qty, d.unit) + ' en ' + cat.name + '.';
  }
  remember(it);
  ui.flashId = it.id; ui.scrollFlash = true;
  commit(); toast(msg);
}

function bump(id, dir) {
  const it = findItem(id); if (!it) return;
  const step = STEP[it.unit] || 1;
  const prev = it.qty, next = Math.min(MAX_QTY, Math.max(0, round3(it.qty + dir * step)));
  if (next === prev) return;
  it.qty = next; it.upd = Date.now();
  commit();
  const crossedLow = it.min > 0 && prev >= it.min && next < it.min && next > 0;
  if ((next <= 0 || crossedLow) && dir < 0 && !inShop(it)) {
    toast(next <= 0 ? '«' + short(it.name) + '» agotado.' : '«' + short(it.name) + '» por debajo del mínimo.', { label: 'Añadir a la compra', fn: () => addToShopFromItem(it.id) });
  } else announce(next <= 0 ? it.name + ': agotado.' : it.name + ': ' + qtyText(next, it.unit) + '.');
}

function deleteItem(id) {
  const it = findItem(id); if (!it) return;
  undoable(() => {
    state.items = state.items.filter(i => i.id !== id);
    state.shopping.forEach(s => { if (s.itemId === id) s.itemId = ''; });
    return '«' + short(it.name) + '» eliminado.';
  });
}

function toggleCat(id) { const c = findCat(id); if (!c) return; c.collapsed = !c.collapsed; commit(); }

/* ───────── Acciones: lista de la compra ───────── */
function addShop(name, qty, unit, unitTouched, item) {
  const key = norm(name);
  item = item || state.items.find(i => norm(i.name) === key) || null;
  if (item && !unitTouched) unit = item.unit;
  const ex = state.shopping.find(s => !s.done && norm(s.name) === key);
  if (ex) {
    const f = convFactor(unit, ex.unit);
    if (f) { ex.qty = Math.min(MAX_QTY, round3(ex.qty + qty * f)); commit(); toast('«' + short(ex.name) + '» en la lista: ' + qtyText(ex.qty, ex.unit) + '.'); return; }
  }
  const g = item ? null : guess(name);
  state.shopping.push({
    id: uid(), name: item ? item.name : cap(clean(name, MAX_NAME)), qty, unit,
    cat: item ? item.cat : ((g && catIdByName(g.cat)) || ''), itemId: item ? item.id : '', done: false, price: 0
  });
  commit();
  toast('«' + short(item ? item.name : name) + '» añadido a la compra.');
}
function addToShopFromItem(id) {
  const it = findItem(id); if (!it) return;
  if (inShop(it)) { toast('«' + short(it.name) + '» ya está en la lista de la compra.'); return; }
  addShop(it.name, suggestQty(it), it.unit, true, it);
}
function shopBump(id, dir) {
  const s = state.shopping.find(x => x.id === id); if (!s) return;
  const step = STEP[s.unit] || 1, next = round3(s.qty + dir * step);
  if (next <= 0) { removeShop(id); return; }
  s.qty = Math.min(MAX_QTY, next); commit();
  announce(s.name + ': ' + qtyText(s.qty, s.unit) + '.');
}
function removeShop(id) {
  const s = state.shopping.find(x => x.id === id); if (!s) return;
  undoable(() => { state.shopping = state.shopping.filter(x => x.id !== id); return '«' + short(s.name) + '» quitado de la lista.'; });
}
function toggleDone(id) {
  const s = state.shopping.find(x => x.id === id); if (!s) return;
  s.done = !s.done; commit();
  announce(s.name + (s.done ? ': marcado como comprado.' : ': pendiente.'));
}
/* Pasa a la despensa lo marcado como comprado. */
function finishShopping() {
  const done = state.shopping.filter(s => s.done);
  if (!done.length) return;
  undoable(() => {
    for (const s of done) {
      let it = (s.itemId && findItem(s.itemId)) || state.items.find(i => norm(i.name) === norm(s.name) && (!s.cat || i.cat === s.cat)) || state.items.find(i => norm(i.name) === norm(s.name));
      const f = it ? convFactor(s.unit, it.unit) : 0;
      if (it && f) it.qty = Math.min(MAX_QTY, round3(it.qty + s.qty * f));
      else if (it && it.qty <= 0) { it.unit = s.unit; it.qty = s.qty; }
      else {
        const g = guess(s.name);
        const cat = s.cat && findCat(s.cat) ? s.cat : ((g && catIdByName(g.cat)) || ensureOtros());
        it = { id: uid(), name: s.name, qty: s.qty, unit: s.unit, cat, loc: (g && g.loc) || locForCat(findCat(cat).name, s.name), exp: '', min: 0, price: 0, note: '', upd: 0 };
        state.items.push(it);
      }
      if (s.price) it.price = s.price;
      it.upd = Date.now();
      remember(it);
    }
    state.shopping = state.shopping.filter(s => !s.done);
    return 'Compra guardada: ' + done.length + ' ' + plural(done.length, 'producto actualizado', 'productos actualizados') + ' en la despensa.';
  });
}
function shoppingText() {
  const pending = state.shopping.filter(s => !s.done);
  if (!pending.length) return '';
  const groups = new Map();
  for (const s of pending) {
    const c = findCat(s.cat), k = c ? c.name : 'Otros';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  const order = state.categories.map(c => c.name);
  const lines = ['🛒 Lista de la compra', ''];
  for (const k of [...groups.keys()].sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999))) {
    lines.push(k.toUpperCase());
    for (const s of groups.get(k)) lines.push('• ' + s.name + ' — ' + qtyText(s.qty, s.unit));
    lines.push('');
  }
  return lines.join('\n').trim();
}

/* ───────── Pintado general ───────── */
function render() {
  const c = counts(), pending = state.shopping.filter(s => !s.done).length;
  $('#summary').textContent = c.total
    ? c.total + ' ' + plural(c.total, 'producto', 'productos') + (c.out ? ' · ' + c.out + ' ' + plural(c.out, 'agotado', 'agotados') : '') + (pending ? ' · ' + pending + ' por comprar' : '')
    : 'Todavía no hay productos';
  const bs = $('#badge-shop'), be = $('#badge-exp');
  bs.hidden = !pending; bs.textContent = pending;
  be.hidden = !c.soon; be.textContent = c.soon;
  $('#tab-shop').setAttribute('aria-label', 'Compra' + (pending ? ', ' + pending + ' pendientes' : ''));
  $('#tab-exp').setAttribute('aria-label', 'Caducidad' + (c.soon ? ', ' + c.soon + ' avisos' : ''));
  applyTheme();
  syncSelects();
  renderStatus();
  renderBanner(c);
  if (ui.tab === 'pantry') renderPantry();
  else if (ui.tab === 'shop') renderShop();
  else if (ui.tab === 'exp') renderExp();
  else renderMore(c);
}

/* Repinta un contenedor conservando el foco en el mismo control (atributo data-fk). */
function paint(box, frag) {
  const a = document.activeElement, fk = a && box.contains(a) ? a.dataset.fk : null;
  box.replaceChildren(frag);
  if (fk) {
    let t = $('[data-fk="' + cssEsc(fk) + '"]', box);
    if (!t && fk.startsWith('dec:')) t = $('[data-fk="inc:' + cssEsc(fk.slice(4)) + '"]', box);
    if (t) t.focus();
  }
  if (ui.flashId) {
    const li = $('[data-id="' + cssEsc(ui.flashId) + '"]', box);
    if (li) {
      li.classList.add('flash');
      setTimeout(() => li.classList.remove('flash'), 1700);
      if (ui.scrollFlash && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    }
    ui.flashId = null; ui.scrollFlash = false;
  }
}

function renderStatus() {
  const box = $('#status');
  let lvl = 'ok', ic = 'check', text;
  if (!store.ok) { lvl = 'bad'; ic = 'alert'; text = 'Este navegador no permite guardar datos (¿modo privado?). Descarga una copia antes de cerrar.'; }
  else if (store.fail) { lvl = 'bad'; ic = 'alert'; text = 'No se pudo guardar el último cambio. Descarga una copia de seguridad.'; }
  else if (sync.code) {
    if (sync.err === 'missing') { lvl = 'bad'; ic = 'alert'; text = 'La despensa compartida ya no existe. Sal de ella en «Más».'; }
    else if (sync.err === 'offline') { lvl = 'warn'; ic = 'alert'; text = 'Sin conexión: los cambios se guardan aquí y se enviarán al volver.'; }
    else if (sync.busy || sync.dirty) { ic = 'clock'; text = 'Sincronizando con la despensa compartida…'; }
    else text = 'Despensa compartida · sincronizada' + (sync.last ? ' ' + ago(sync.last) : '');
  }
  else {
    const lb = state.settings.lastBackup, days = lb ? Math.floor((Date.now() - lb) / 86400000) : null;
    text = 'Guardado en este dispositivo';
    const usedDays = Math.floor((Date.now() - (state.settings.since || Date.now())) / 86400000);
    if (state.items.length >= 5 && (days === null ? usedDays >= 7 : days >= 30)) {
      lvl = 'warn'; ic = 'alert';
      text = days === null ? 'Aún no has descargado ninguna copia de seguridad. Hazlo en «Más».' : 'Tu última copia de seguridad es de hace ' + days + ' días. Haz una nueva en «Más».';
    }
  }
  box.className = 'status' + (lvl === 'ok' ? '' : ' ' + lvl);
  box.replaceChildren(icon(ic), el('span', { text }));
}
function renderBanner(c) {
  const box = $('#alert-banner');
  if (ui.tab !== 'pantry' || !c.soon) { box.replaceChildren(); return; }
  const soonOnly = c.soon - c.bad;
  const parts = [];
  if (c.bad) parts.push(c.bad + ' ' + plural(c.bad, 'producto caducado', 'productos caducados'));
  if (soonOnly) parts.push(soonOnly + ' ' + plural(soonOnly, 'caduca pronto', 'caducan pronto'));
  box.replaceChildren(el('div', { class: 'banner ' + (c.bad ? 'bad' : 'warn') }, icon(c.bad ? 'alert' : 'clock'),
    el('span', { text: cap(parts.join(' y ')) + '.' }),
    el('button', { type: 'button', class: 'btn small', dataset: { act: 'goto', tab: 'exp' }, text: 'Ver' })));
}
function syncSelects() {
  for (const sel of [$('#add-cat')]) {
    const prev = sel.value;
    sel.replaceChildren(...state.categories.map(c => el('option', { value: c.id, text: c.name })));
    sel.value = state.categories.some(c => c.id === prev) ? prev : state.lastCat;
  }
  const dl = $('#known-products'), names = new Map();
  for (const v of DICT.values()) names.set(norm(v.name), v.name);
  for (const v of Object.values(state.known)) names.set(norm(v.name), v.name);
  for (const it of state.items) names.set(norm(it.name), it.name);
  if (dl.childElementCount !== names.size) dl.replaceChildren(...[...names.values()].sort(collator.compare).map(n => el('option', { value: n })));
}
function applyTheme() {
  const t = state.settings.theme, root = document.documentElement;
  if (t === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = t;
  const b = $('#theme-btn'), next = { auto: 'claro', light: 'oscuro', dark: 'automático' }[t];
  b.replaceChildren(icon(t === 'auto' ? 'auto' : t === 'light' ? 'sun' : 'moon'));
  b.setAttribute('aria-label', 'Tema: ' + { auto: 'automático', light: 'claro', dark: 'oscuro' }[t] + '. Pulsa para cambiar a ' + next);
  b.title = b.getAttribute('aria-label');
  $('#set-theme').value = t;
  $('#set-days').value = String(state.settings.days);
}

/* ───────── Pintado: despensa ───────── */
function renderPantry() {
  const q = norm(ui.q), searching = q !== '';
  // Filtros
  const locCount = l => state.items.filter(i => i.loc === l).length;
  const c = counts();
  const fbox = $('#filters');
  const chip = (label, n, pressed, ds) => el('button', { type: 'button', class: 'fchip', 'aria-pressed': String(pressed), dataset: ds },
    label, n != null ? el('span', { class: 'n', text: '(' + n + ')' }) : null);
  const fr = document.createDocumentFragment();
  fr.append(chip('Todo', state.items.length, ui.loc === 'all', { act: 'loc', loc: 'all', fk: 'loc:all' }));
  for (const l of LOCS) { const n = locCount(l); if (n || ui.loc === l) fr.append(chip(l, n, ui.loc === l, { act: 'loc', loc: l, fk: 'loc:' + l })); }
  const sf = [['out', 'Agotados', c.out], ['low', 'Bajo mínimo', c.low], ['soon', 'Caducan pronto', c.soon]];
  let first = true;
  for (const [k, label, n] of sf) {
    if (!n && ui.flt !== k) continue;
    const b = chip(label, n, ui.flt === k, { act: 'flt', flt: k, fk: 'flt:' + k });
    if (first) { b.classList.add('sep'); first = false; }
    fr.append(b);
  }
  fbox.replaceChildren(fr);
  fbox.hidden = state.items.length === 0;
  $('#sort').value = ui.sort;

  // Productos visibles
  const test = it => (!searching || norm(it.name).includes(q) || norm(it.note).includes(q))
    && (ui.loc === 'all' || it.loc === ui.loc)
    && (!ui.flt || (ui.flt === 'out' ? isOut(it) : ui.flt === 'low' ? (isLow(it) && !isOut(it)) : isSoon(it)));
  const visible = state.items.filter(test);
  const filtering = searching || ui.loc !== 'all' || !!ui.flt;
  const sorter = {
    name: (a, b) => collator.compare(a.name, b.name),
    exp: (a, b) => (a.exp || '9999') < (b.exp || '9999') ? -1 : (a.exp || '9999') > (b.exp || '9999') ? 1 : collator.compare(a.name, b.name),
    qty: (a, b) => a.qty - b.qty || collator.compare(a.name, b.name),
    recent: (a, b) => (b.upd || 0) - (a.upd || 0) || collator.compare(a.name, b.name)
  }[ui.sort];
  visible.sort(sorter);

  const frag = document.createDocumentFragment();
  if (!state.items.length) frag.append(welcomeCard());
  else if (!visible.length) frag.append(el('div', { class: 'card note-card' }, el('h2', { text: 'Sin resultados' }),
    el('p', { text: searching ? 'Ningún producto coincide con «' + ui.q.trim() + '».' : 'No hay productos con este filtro.' }),
    el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', dataset: { act: 'clear-filters' }, text: 'Quitar filtros' }))));
  else if (ui.sort === 'name') {
    const byCat = new Map(state.categories.map(c => [c.id, []]));
    for (const it of visible) { const a = byCat.get(it.cat); if (a) a.push(it); }
    for (const cat of state.categories) { const list = byCat.get(cat.id); if (list.length) frag.append(groupEl(cat, list, filtering)); }
  } else {
    const label = { exp: 'Por fecha de caducidad', qty: 'De menos a más cantidad', recent: 'Cambiados recientemente' }[ui.sort];
    const sec = el('section', { class: 'card group' },
      el('div', { class: 'group-head' }, el('h2', {}, el('div', { class: 'group-toggle static' }, el('span', { class: 'name', text: label }), countEl(visible.length)))));
    const ul = el('ul', { class: 'items' });
    for (const it of visible) ul.append(itemEl(it, true));
    sec.append(ul); frag.append(sec);
  }
  const n = visible.length;
  $('#search-info').textContent = filtering && state.items.length ? n + ' ' + plural(n, 'producto', 'productos') + ' ' + plural(n, 'mostrado', 'mostrados') + ' de ' + state.items.length + '.' : '';
  $('#search-clear').hidden = !ui.q;
  paint($('#pantry-list'), frag);
}
function welcomeCard() {
  return el('div', { class: 'card note-card' },
    el('h2', { text: 'Tu despensa está vacía' }),
    el('p', { text: 'Escribe un producto arriba y pulsa Intro. La app sugiere la categoría, la unidad y dónde se guarda. Si ya lo tienes, la cantidad se suma.' }),
    el('p', { text: 'Ajusta cantidades con + y −, pon fecha de caducidad y stock mínimo para recibir avisos y sugerencias de compra.' }),
    el('div', { class: 'actions' },
      el('button', { type: 'button', class: 'btn', dataset: { act: 'demo' } }, icon('sparkle'), 'Probar con datos de ejemplo'),
      el('button', { type: 'button', class: 'btn', dataset: { act: 'goto', tab: 'more' } }, icon('upload'), 'Importar una copia')));
}
const countEl = (n, alt) => el('span', { class: 'count' + (alt ? ' alt' : ''), 'aria-label': n + ' ' + plural(n, 'producto', 'productos'), text: String(n) });
const iconBtn = (ic, label, ds, cls) => el('button', { type: 'button', class: 'icon-btn' + (cls ? ' ' + cls : ''), 'aria-label': label, title: label, dataset: ds }, icon(ic));

function groupEl(c, items, filtering) {
  const open = filtering || !c.collapsed, bodyId = 'g-' + c.id;
  const sec = el('section', { class: 'card group' });
  const head = el('div', { class: 'group-head' });
  if (filtering) head.append(el('h2', {}, el('div', { class: 'group-toggle static' }, el('span', { class: 'name', text: c.name }), countEl(items.length))));
  else head.append(el('h2', {}, el('button', { type: 'button', class: 'group-toggle', 'aria-expanded': String(open), 'aria-controls': bodyId, dataset: { act: 'toggle', cat: c.id, fk: 'toggle:' + c.id } },
    icon('chev', 'chev'), el('span', { class: 'name', text: c.name }), countEl(items.length))));
  sec.append(head);
  const ul = el('ul', { class: 'items', id: bodyId, hidden: !open });
  for (const it of items) ul.append(itemEl(it, false));
  sec.append(ul);
  return sec;
}
function chipEl(kind, ic, text, title) { return el('span', { class: 'chip ' + kind, title }, icon(ic, 'sm'), text); }
function stepBtn(it, dir, prefix = '') {
  const step = STEP[it.unit] || 1, amount = qtyText(step, it.unit);
  const label = dir > 0 ? 'Añadir ' + amount + ' a ' + it.name : 'Quitar ' + amount + ' de ' + it.name;
  return el('button', { type: 'button', class: 'step', 'aria-label': label, 'aria-disabled': (dir < 0 && it.qty <= 0) ? 'true' : null,
    dataset: { act: prefix + (dir > 0 ? 'inc' : 'dec'), id: it.id, fk: prefix + (dir > 0 ? 'inc:' : 'dec:') + it.id } }, icon(dir > 0 ? 'plus' : 'minus'));
}
function itemEl(it, showCat) {
  const out = isOut(it), low = !out && isLow(it), ex = expiryInfo(it.exp), cart = inShop(it);
  const li = el('li', { class: 'item' + (out ? ' is-out' : ''), dataset: { id: it.id } });
  const cat = findCat(it.cat);
  li.append(el('div', { class: 'item-name' }, el('span', { text: it.name }),
    (it.note || showCat) ? el('span', { class: 'note', text: [showCat && cat ? cat.name : '', it.note].filter(Boolean).join(' · ') }) : null));
  li.append(el('div', { class: 'item-tools' },
    iconBtn('cart', cart ? it.name + ' ya está en la lista de la compra' : 'Añadir ' + it.name + ' a la compra', { act: 'tocart', id: it.id, fk: 'cart:' + it.id }, cart ? 'on' : ''),
    iconBtn('pencil', 'Editar ' + it.name, { act: 'edit', id: it.id, fk: 'edit:' + it.id }),
    iconBtn('trash', 'Eliminar ' + it.name, { act: 'del', id: it.id, fk: 'del:' + it.id })));
  const chips = el('div', { class: 'chips' });
  if (ui.loc === 'all') chips.append(chipEl('loc', 'pin', it.loc));
  if (out) chips.append(chipEl('out', 'ban', 'Agotado'));
  if (low) chips.append(chipEl('info', 'alert', 'Bajo mínimo (' + fmtQty(it.min) + ')', 'Stock mínimo: ' + qtyText(it.min, it.unit)));
  if (ex) chips.append(ex.level === 'none' ? el('span', { class: 'date-muted', text: ex.text }) : chipEl(ex.level, ex.icon, ex.text, 'Caducidad: ' + fmtDate(it.exp)));
  li.append(el('div', { class: 'item-meta' }, chips,
    el('div', { class: 'stepper' }, stepBtn(it, -1), el('span', { class: 'qty', text: qtyText(it.qty, it.unit) }), stepBtn(it, 1))));
  return li;
}

/* ───────── Pintado: compra ───────── */
function renderShop() {
  const frag = document.createDocumentFragment();
  const list = state.shopping, sugg = suggestions();
  if (!list.length && !sugg.length) {
    frag.append(el('div', { class: 'card note-card' }, el('h2', { text: 'La lista está vacía' }),
      el('p', { text: 'Añade productos arriba o pulsa el carrito de cualquier producto de la despensa. Los productos agotados o por debajo de su stock mínimo aparecerán aquí como sugerencias.' })));
  }
  if (list.length) {
    const order = new Map(state.categories.map((c, i) => [c.id, i]));
    const sorted = [...list].sort((a, b) => (a.done - b.done) || ((order.has(a.cat) ? order.get(a.cat) : 999) - (order.has(b.cat) ? order.get(b.cat) : 999)) || collator.compare(a.name, b.name));
    const pending = list.filter(s => !s.done).length, done = list.length - pending;
    const sec = el('section', { class: 'card group' });
    sec.append(el('div', { class: 'shop-head' },
      el('h2', { text: 'Por comprar' }), el('span', { class: 'count', text: pending + (done ? ' + ' + done + ' ✓' : '') }),
      el('span', { style: 'flex:1' }),
      iconBtn('share', 'Enviar la lista', { act: 'share-shop', fk: 'share-shop' })));
    const ul = el('ul', { class: 'items' });
    let lastCat = null;
    for (const s of sorted) {
      const c = s.done ? '__done' : (findCat(s.cat) ? s.cat : '');
      if (c !== lastCat) {
        lastCat = c;
        const label = c === '__done' ? 'En el carro' : c ? findCat(c).name : 'Sin categoría';
        ul.append(el('li', { class: 'hint', style: 'padding:8px 14px 4px;font-weight:800;font-size:.8rem;text-transform:uppercase;letter-spacing:.04em', 'aria-hidden': 'true', text: label }));
      }
      const p = priceOf(s);
      ul.append(el('li', { class: 'shop-item' + (s.done ? ' done' : ''), dataset: { id: s.id } },
        el('button', { type: 'button', class: 'check', role: 'checkbox', 'aria-checked': String(s.done), 'aria-label': (s.done ? 'Desmarcar ' : 'Marcar como comprado ') + s.name, dataset: { act: 'done', id: s.id, fk: 'done:' + s.id } },
          el('span', { class: 'box' }, s.done ? icon('check') : null)),
        el('div', { class: 'txt' }, el('div', { class: 'nm', text: s.name }),
          el('div', { class: 'ds', text: qtyText(s.qty, s.unit) + (p ? ' · ' + money.format(p * s.qty) : '') })),
        el('div', { class: 'item-tools' },
          stepBtn(s, -1, 's'), stepBtn(s, 1, 's'),
          iconBtn('x', 'Quitar ' + s.name + ' de la lista', { act: 'sdel', id: s.id, fk: 'sdel:' + s.id }))));
    }
    sec.append(ul);
    let total = 0, missing = 0;
    for (const s of list) { const p = priceOf(s); if (p) total += p * s.qty; else missing++; }
    const foot = el('div', { class: 'shop-foot' },
      el('span', { class: 'total', text: total ? 'Total estimado: ' + money.format(total) + (missing ? ' (' + missing + ' sin precio)' : '') : 'Pon precios en los productos para ver un total estimado.' }));
    sec.append(foot);
    const acts = el('div', { class: 'actions', style: 'padding:12px 14px 14px' },
      el('button', { type: 'button', class: 'btn primary', 'aria-disabled': done ? null : 'true', dataset: { act: 'finish', fk: 'finish' } }, icon('box'),
        done ? 'Guardar ' + done + ' ' + plural(done, 'comprado', 'comprados') + ' en la despensa' : 'Marca lo que compres'),
      el('button', { type: 'button', class: 'btn quiet', dataset: { act: 'clear-shop', fk: 'clear-shop' } }, icon('trash'), 'Vaciar lista'));
    sec.append(acts);
    frag.append(sec);
  }
  if (sugg.length) {
    const sec = el('section', { class: 'card group' });
    sec.append(el('div', { class: 'shop-head' }, el('h2', { text: 'Sugerencias' }), el('span', { class: 'count alt', text: String(sugg.length) }), el('span', { style: 'flex:1' }),
      el('button', { type: 'button', class: 'btn small', dataset: { act: 'add-all-sugg', fk: 'add-all-sugg' } }, icon('plus', 'sm'), 'Añadir todas')));
    sec.append(el('p', { class: 'hint', style: 'padding:0 14px 8px', text: 'Productos agotados o por debajo de su stock mínimo.' }));
    const ul = el('ul', { class: 'items' });
    for (const it of sugg.sort((a, b) => collator.compare(a.name, b.name))) {
      ul.append(el('li', { class: 'shop-item sugg', dataset: { id: 'sg-' + it.id } },
        el('span', { class: 'chip ' + (isOut(it) ? 'out' : 'info') }, icon(isOut(it) ? 'ban' : 'alert', 'sm'), isOut(it) ? 'Agotado' : 'Bajo'),
        el('div', { class: 'txt' }, el('div', { class: 'nm', text: it.name }),
          el('div', { class: 'ds', text: 'Tienes ' + qtyText(it.qty, it.unit) + (it.min ? ' · mínimo ' + fmtQty(it.min) : '') })),
        el('button', { type: 'button', class: 'btn small', 'aria-label': 'Añadir ' + qtyText(suggestQty(it), it.unit) + ' de ' + it.name + ' a la compra', dataset: { act: 'sugg', id: it.id, fk: 'sugg:' + it.id } },
          icon('plus', 'sm'), fmtQty(suggestQty(it)))));
    }
    sec.append(ul);
    frag.append(sec);
  }
  paint($('#shop-list'), frag);
}

/* ───────── Pintado: caducidades ───────── */
function renderExp() {
  const frag = document.createDocumentFragment();
  const withExp = state.items.filter(i => i.exp).sort((a, b) => a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : collator.compare(a.name, b.name));
  if (!withExp.length) {
    frag.append(el('div', { class: 'card note-card' }, el('h2', { text: 'Nada que vigilar' }),
      el('p', { text: 'Ningún producto tiene fecha de caducidad. Añádela al crear o editar un producto (en «Más datos») y aquí verás lo que conviene gastar primero.' })));
    paint($('#exp-list'), frag); return;
  }
  const lim = state.settings.days;
  const buckets = [
    ['Caducados', 'bad', it => daysUntil(it.exp) < 0],
    ['Hoy y mañana', 'warn', it => { const d = daysUntil(it.exp); return d >= 0 && d <= 1; }],
    ['Próximos ' + lim + ' días', 'warn', it => { const d = daysUntil(it.exp); return d > 1 && d <= lim; }],
    ['Más adelante', '', it => daysUntil(it.exp) > lim]
  ];
  for (const [title, lvl, fn] of buckets) {
    const list = withExp.filter(fn);
    if (!list.length) continue;
    const sec = el('section', { class: 'card group' });
    sec.append(el('div', { class: 'shop-head' }, el('h2', { text: title }), el('span', { class: 'count ' + (lvl || 'alt'), text: String(list.length) })));
    const ul = el('ul', { class: 'items' });
    for (const it of list) {
      const ex = expiryInfo(it.exp), cat = findCat(it.cat);
      ul.append(el('li', { class: 'item', dataset: { id: it.id } },
        el('div', { class: 'item-name' }, el('span', { text: it.name }), el('span', { class: 'note', text: qtyText(it.qty, it.unit) + ' · ' + it.loc + (cat ? ' · ' + cat.name : '') })),
        el('div', { class: 'item-tools' },
          iconBtn('eat', 'Gastado: quitar ' + it.name + ' de la despensa', { act: 'used', id: it.id, fk: 'used:' + it.id }),
          iconBtn('pencil', 'Editar ' + it.name, { act: 'edit', id: it.id, fk: 'edit:' + it.id })),
        el('div', { class: 'item-meta' }, el('div', { class: 'chips' },
          ex.level === 'none' ? el('span', { class: 'date-muted', text: ex.text }) : chipEl(ex.level, ex.icon, ex.text),
          ex.level !== 'none' ? el('span', { class: 'date-muted', text: fmtDate(it.exp) }) : null))));
    }
    sec.append(ul);
    frag.append(sec);
  }
  frag.append(el('p', { class: 'hint', style: 'margin:12px 4px', text: 'Consejo: el botón del cubierto marca un producto como gastado (pasa a cantidad 0 y se quita la fecha). Puedes deshacerlo.' }));
  paint($('#exp-list'), frag);
}

/* ───────── Pintado: más ───────── */
function renderMore(c) {
  c = c || counts();
  const frag = document.createDocumentFragment();
  const stat = (v, l, lvl, ds) => el('button', { type: 'button', class: 'card stat' + (lvl ? ' ' + lvl : ''), dataset: ds }, el('span', { class: 'v', text: v }), el('span', { class: 'l', text: l }));
  frag.append(el('div', { class: 'stat-grid' },
    stat(String(c.total), plural(c.total, 'Producto', 'Productos'), '', { act: 'stat', flt: '' }),
    stat(String(c.out), plural(c.out, 'Agotado', 'Agotados'), c.out ? 'bad' : '', { act: 'stat', flt: 'out' }),
    stat(String(c.low), 'Bajo mínimo', c.low ? 'warn' : '', { act: 'stat', flt: 'low' }),
    stat(String(c.soon), 'Caducan pronto', c.soon ? 'warn' : '', { act: 'goto', tab: 'exp' })));
  if (c.total) {
    const panel = el('div', { class: 'card panel' }, el('h2', { text: 'Por categoría' }));
    const rows = state.categories.map(cat => [cat, state.items.filter(i => i.cat === cat.id).length]).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
    const max = rows.length ? rows[0][1] : 1;
    panel.append(el('ul', { class: 'bars' }, rows.map(([cat, n]) => el('li', {},
      el('span', { text: cat.name }), el('span', { class: 'n', text: String(n) }),
      el('span', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(4, Math.round(n / max * 100)) + '%' }))))));
    const byLoc = LOCS.map(l => l + ': ' + state.items.filter(i => i.loc === l).length).join(' · ');
    panel.append(el('p', { class: 'hint', text: byLoc }));
    if (c.value) panel.append(el('p', { class: 'hint', text: 'Valor estimado de lo que tienes (productos con precio): ' + money.format(c.value) + '.' }));
    frag.append(panel);
  }
  paint($('#stats'), frag);
  renderSyncPanel();
  renderCatAdmin();
  $('#version').textContent = 'Despensa de casa v' + APP_VERSION + ' · Tus datos no salen de este dispositivo salvo que los compartas tú.';
}
function renderSyncPanel() {
  const frag = document.createDocumentFragment();
  if (!sync.code) {
    frag.append(
      el('p', { class: 'hint', text: 'Comparte la misma despensa con tu familia: lo que uno añade, gasta o compra le aparece al otro en unos segundos. Se guarda en internet con un código secreto; sin tu enlace nadie puede verla.' }),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn primary', dataset: { act: 'sync-home', fk: 'sync-home' } }, icon('box'), 'Conectar a la despensa de casa'),
        el('button', { type: 'button', class: 'btn', dataset: { act: 'sync-create', fk: 'sync-create' } }, icon('share'), 'Crear otra despensa aparte')),
      el('form', { class: 'inline-form', id: 'join-form', novalidate: true },
        el('label', { class: 'f', for: 'join-code', style: 'flex-basis:100%' }, el('span', { text: '¿Te han invitado? Pega aquí el enlace o el código' })),
        el('input', { id: 'join-code', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'https://… o casa-…', dataset: { fk: 'join-code' } }),
        el('button', { type: 'submit', class: 'btn', dataset: { fk: 'join-btn' } }, 'Unirme')));
  } else {
    frag.append(
      el('p', { class: 'hint', text: sync.code === HOGAR
        ? 'Conectada a la despensa de casa. Todo el que abre esta app ve y cambia la misma despensa: lo que añadas, gastes o compres les aparece a los demás en unos segundos.'
        : 'Este dispositivo está conectado a una despensa compartida. Los cambios se envían solos y los de los demás llegan en unos segundos.' }),
      el('p', { class: 'hint small', text: (sync.last ? 'Última sincronización: ' + ago(sync.last) + ' · ' : '') + 'Código: ' + sync.code }),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn primary', dataset: { act: 'sync-invite', fk: 'sync-invite' } }, icon('share'), 'Invitar a alguien'),
        el('button', { type: 'button', class: 'btn', dataset: { act: 'sync-now', fk: 'sync-now' } }, icon('clock'), 'Sincronizar ahora'),
        el('button', { type: 'button', class: 'btn danger', dataset: { act: 'sync-leave', fk: 'sync-leave' } }, icon('x'), 'Dejar de compartir aquí')));
  }
  paint($('#sync-body'), frag);
}
function renderCatAdmin() {
  const box = $('#cat-admin'), frag = document.createDocumentFragment();
  state.categories.forEach((c, i) => {
    const n = state.items.filter(it => it.cat === c.id).length;
    const isOtros = norm(c.name) === 'otros';
    const canDel = state.categories.length > 1 && !(isOtros && n);
    frag.append(el('li', {},
      el('label', { class: 'sr', for: 'cat-' + c.id, text: 'Nombre de la categoría ' + c.name }),
      el('input', { id: 'cat-' + c.id, type: 'text', value: c.name, maxlength: String(MAX_CAT), autocomplete: 'off', dataset: { act: 'rename', cat: c.id, fk: 'rn:' + c.id } }),
      el('div', { class: 'tools' },
        el('span', { class: 'count alt', style: 'align-self:center;margin:0 4px', title: n + ' productos', text: String(n) }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Subir ' + c.name, disabled: i === 0, dataset: { act: 'cat-up', cat: c.id, fk: 'up:' + c.id } }, icon('up')),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Bajar ' + c.name, disabled: i === state.categories.length - 1, dataset: { act: 'cat-down', cat: c.id, fk: 'down:' + c.id } }, icon('down')),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Eliminar ' + c.name, disabled: !canDel, title: canDel ? null : (isOtros ? '«Otros» recoge los productos de las categorías eliminadas' : 'Debe quedar al menos una categoría'), dataset: { act: 'cat-del', cat: c.id, fk: 'cdel:' + c.id } }, icon('trash')))));
  });
  paint(box, frag);
}

/* ───────── Pestañas ───────── */
function setTab(tab, focus) {
  ui.tab = tab; saveUi();
  for (const b of $$('.tabs [role="tab"]')) {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  for (const v of $$('.view')) v.hidden = v.dataset.view !== tab;
  render();
  window.scrollTo(0, 0);
  if (focus) $('#main').focus({ preventScroll: true });
}

/* ───────── Editar producto (diálogo) ───────── */
const itemDlg = $('#item-dlg'), itemForm = $('#item-form'), eErr = $('#e-error');
function openEdit(id) {
  const it = findItem(id); if (!it) return;
  ui.editId = id;
  const f = itemForm.elements;
  f.unit.replaceChildren(...UNITS.map(u => el('option', { value: u, text: u })));
  f.loc.replaceChildren(...LOCS.map(l => el('option', { value: l, text: l })));
  f.cat.replaceChildren(...state.categories.map(c => el('option', { value: c.id, text: c.name })));
  f.pname.value = it.name; f.qty.value = fmtInput(it.qty) || '0'; f.unit.value = it.unit; f.loc.value = it.loc; f.cat.value = it.cat;
  f.exp.value = it.exp; f.min.value = fmtInput(it.min); f.price.value = fmtInput(it.price); f.note.value = it.note;
  $('#item-dlg-title').textContent = 'Editar «' + short(it.name, 30) + '»';
  eErr.hidden = true;
  itemDlg.showModal();
  f.pname.focus();
}
function editFail(msg, field) { eErr.textContent = msg; eErr.hidden = false; itemForm.elements[field].focus(); }
itemForm.addEventListener('submit', e => {
  e.preventDefault();
  const it = findItem(ui.editId); if (!it) { itemDlg.close(); return; }
  const f = itemForm.elements;
  const name = clean(f.pname.value, MAX_NAME);
  if (!name) return editFail('Escribe un nombre para el producto.', 'pname');
  const qty = parseNum(f.qty.value);
  if (Number.isNaN(qty)) return editFail('La cantidad debe ser un número, por ejemplo 2 o 0,5.', 'qty');
  const min = f.min.value.trim() ? parseNum(f.min.value) : 0;
  if (Number.isNaN(min)) return editFail('El stock mínimo debe ser un número o quedar vacío.', 'min');
  const price = f.price.value.trim() ? parseNum(f.price.value.replace('€', ''), MAX_PRICE) : 0;
  if (Number.isNaN(price)) return editFail('El precio debe ser un número, por ejemplo 1,25.', 'price');
  Object.assign(it, {
    name, qty, min, price: round2(price),
    unit: UNITS.includes(f.unit.value) ? f.unit.value : it.unit,
    loc: LOCS.includes(f.loc.value) ? f.loc.value : it.loc,
    cat: findCat(f.cat.value) ? f.cat.value : it.cat,
    exp: validIso(f.exp.value) ? f.exp.value : '',
    note: clean(f.note.value, MAX_NOTE), upd: Date.now()
  });
  findCat(it.cat).collapsed = false;
  remember(it);
  ui.flashId = it.id; ui.scrollFlash = true;
  itemDlg.close();
  commit();
  announce('«' + it.name + '» guardado.');
});
itemDlg.addEventListener('close', () => {
  const id = ui.editId; ui.editId = null;
  const t = id && $('[data-fk="edit:' + cssEsc(id) + '"]');
  if (t) t.focus();
});
for (const b of $$('[data-close]')) b.addEventListener('click', () => b.closest('dialog').close());
for (const d of $$('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

/* ───────── Eventos delegados ───────── */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.tagName === 'INPUT') return;
  if (b.getAttribute('aria-disabled') === 'true' || b.disabled) return;
  const { act, id, cat } = b.dataset;
  switch (act) {
    case 'inc': bump(id, 1); break;
    case 'dec': bump(id, -1); break;
    case 'edit': openEdit(id); break;
    case 'del': deleteItem(id); break;
    case 'tocart': addToShopFromItem(id); break;
    case 'toggle': toggleCat(cat); break;
    case 'loc': ui.loc = b.dataset.loc; renderPantry(); break;
    case 'flt': ui.flt = ui.flt === b.dataset.flt ? '' : b.dataset.flt; renderPantry(); break;
    case 'clear-filters': ui.flt = ''; ui.loc = 'all'; ui.q = ''; $('#search').value = ''; renderPantry(); break;
    case 'goto': setTab(b.dataset.tab, true); break;
    case 'stat': ui.flt = b.dataset.flt; ui.loc = 'all'; setTab('pantry', true); break;
    case 'demo': loadDemo(); break;
    // compra
    case 'done': toggleDone(id); break;
    case 'sinc': shopBump(id, 1); break;
    case 'sdec': shopBump(id, -1); break;
    case 'sdel': removeShop(id); break;
    case 'sugg': addToShopFromItem(id); break;
    case 'add-all-sugg': {
      const list = suggestions();
      undoable(() => {
        for (const it of list) state.shopping.push({ id: uid(), name: it.name, qty: suggestQty(it), unit: it.unit, cat: it.cat, itemId: it.id, done: false, price: 0 });
        return list.length + ' ' + plural(list.length, 'producto añadido', 'productos añadidos') + ' a la compra.';
      });
      break;
    }
    case 'finish': finishShopping(); break;
    case 'clear-shop': undoable(() => { const n = state.shopping.length; state.shopping = []; return 'Lista vaciada (' + n + ' ' + plural(n, 'producto', 'productos') + ').'; }); break;
    case 'share-shop': shareShopping(); break;
    // caducidad
    case 'used': {
      const it = findItem(id); if (!it) break;
      undoable(() => { it.qty = 0; it.exp = ''; it.upd = Date.now(); return '«' + short(it.name) + '» marcado como gastado.'; });
      break;
    }
    // categorías
    case 'cat-up': case 'cat-down': {
      const i = state.categories.findIndex(c => c.id === cat), j = act === 'cat-up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= state.categories.length) break;
      [state.categories[i], state.categories[j]] = [state.categories[j], state.categories[i]];
      commit(); break;
    }
    case 'cat-del': deleteCat(cat); break;
    // despensa compartida
    case 'sync-create': createShared(); break;
    case 'sync-home': try { localStorage.removeItem(LS_NOAUTO); } catch (e) { /* nada */ } autoJoin(false); break;
    case 'sync-invite': shareOrCopy({ title: 'Despensa de casa', text: 'Únete a nuestra despensa compartida:', url: inviteUrl() }, 'Enlace de invitación copiado. Mándaselo por WhatsApp.'); break;
    case 'sync-now': pull(true).then(() => toast(sync.err ? 'No se pudo sincronizar.' : 'Despensa al día.')); break;
    case 'sync-leave': leaveShared(); break;
  }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'join-form') return;
  e.preventDefault();
  joinShared(parseCode($('#join-code').value));
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.act === 'rename') {
    const c = findCat(t.dataset.cat); if (!c) return;
    const name = clean(t.value, MAX_CAT);
    if (!name || state.categories.some(x => x.id !== c.id && norm(x.name) === norm(name))) {
      t.value = c.name;
      toast(!name ? 'El nombre no puede quedar vacío.' : 'Ya existe una categoría con ese nombre.');
      return;
    }
    if (name !== c.name) { c.name = name; commit(); announce('Categoría renombrada a «' + name + '».'); }
  }
});
function deleteCat(id) {
  const c = findCat(id); if (!c || state.categories.length <= 1) return;
  const n = state.items.filter(i => i.cat === id).length;
  undoable(() => {
    state.categories = state.categories.filter(x => x.id !== id);
    if (n) { const o = ensureOtros(); state.items.forEach(i => { if (i.cat === id) i.cat = o; }); }
    state.shopping.forEach(s => { if (s.cat === id) s.cat = ''; });
    if (state.lastCat === id) state.lastCat = state.categories[0].id;
    return 'Categoría «' + short(c.name) + '» eliminada' + (n ? '; ' + n + ' ' + plural(n, 'producto pasa', 'productos pasan') + ' a «Otros».' : '.');
  });
}
$('#newcat-form').addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('#newcat-name'), err = $('#newcat-error'), name = clean(inp.value, MAX_CAT);
  const msg = !name ? 'Escribe un nombre.' : state.categories.some(c => norm(c.name) === norm(name)) ? 'Ya existe una categoría con ese nombre.' : '';
  if (msg) { err.textContent = msg; err.hidden = false; inp.focus(); return; }
  err.hidden = true;
  state.categories.push({ id: uid(), name, collapsed: false });
  inp.value = '';
  commit(); toast('Categoría «' + short(name) + '» creada.');
});

/* ───────── Formulario de alta ───────── */
const addName = $('#add-name'), addQty = $('#add-qty'), addUnit = $('#add-unit'), addCat = $('#add-cat'), addLoc = $('#add-loc'),
  addExp = $('#add-exp'), addMin = $('#add-min'), addPrice = $('#add-price'), addNote = $('#add-note'), addErr = $('#add-error'), addGuess = $('#add-guess');
addUnit.replaceChildren(...UNITS.map(u => el('option', { value: u, text: u })));
addLoc.replaceChildren(...LOCS.map(l => el('option', { value: l, text: l })));
addUnit.addEventListener('change', () => { ui.touched.unit = true; updateAddHint(); });
addCat.addEventListener('change', () => { ui.touched.cat = true; updateAddHint(); });
addLoc.addEventListener('change', () => { ui.touched.loc = true; });
function updateAddHint() {
  const name = clean(addName.value, MAX_NAME), k = norm(name);
  const ex = k && state.items.find(i => i.cat === addCat.value && norm(i.name) === k);
  addGuess.textContent = ex ? 'Ya tienes ' + qtyText(ex.qty, ex.unit) + ' de «' + short(ex.name) + '»: se sumará.' : '';
}
addName.addEventListener('input', () => {
  addErr.hidden = true;
  // Sugerencia automática; si deja de haber coincidencia, vuelve a los valores por defecto
  const g = guess(addName.value), cid = g && g.cat && catIdByName(g.cat);
  if (!ui.touched.cat) addCat.value = cid || state.lastCat;
  if (!ui.touched.unit) addUnit.value = (g && g.unit) || 'unidades';
  if (!ui.touched.loc) addLoc.value = (g && g.loc) || 'Despensa';
  updateAddHint();
});
function addFail(msg, field) { addErr.textContent = msg; addErr.hidden = false; field.focus(); }
[addQty, addMin, addPrice].forEach(f => f.addEventListener('input', () => { addErr.hidden = true; }));
$('#add-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = clean(addName.value, MAX_NAME);
  if (!name) return addFail('Escribe el nombre del producto.', addName);
  const qty = addQty.value.trim() === '' ? 1 : parseNum(addQty.value);
  if (!(qty > 0)) return addFail('La cantidad debe ser un número mayor que 0, por ejemplo 2 o 0,5.', addQty);
  const min = addMin.value.trim() ? parseNum(addMin.value) : 0;
  if (Number.isNaN(min)) { $('#add-more').open = true; return addFail('El stock mínimo debe ser un número.', addMin); }
  const price = addPrice.value.trim() ? parseNum(addPrice.value.replace('€', ''), MAX_PRICE) : 0;
  if (Number.isNaN(price)) { $('#add-more').open = true; return addFail('El precio debe ser un número, por ejemplo 1,25.', addPrice); }
  const catId = findCat(addCat.value) ? addCat.value : state.lastCat;
  addErr.hidden = true;
  addItem({ name, qty, unit: addUnit.value, unitTouched: ui.touched.unit, cat: catId, loc: addLoc.value, exp: validIso(addExp.value) ? addExp.value : '', min, price: round2(price), note: clean(addNote.value, MAX_NOTE) });
  addName.value = ''; addQty.value = '1'; addUnit.value = 'unidades'; addExp.value = ''; addMin.value = ''; addPrice.value = ''; addNote.value = ''; addLoc.value = 'Despensa';
  ui.touched = { cat: false, unit: false, loc: false };
  addCat.value = state.lastCat; addGuess.textContent = '';
  addName.focus();
});

/* ───────── Formulario de la compra ───────── */
const shopName = $('#shop-name'), shopQty = $('#shop-qty'), shopUnit = $('#shop-unit'), shopErr = $('#shop-error');
shopUnit.replaceChildren(...UNITS.map(u => el('option', { value: u, text: u })));
shopUnit.addEventListener('change', () => { ui.shopUnitTouched = true; });
shopName.addEventListener('input', () => {
  shopErr.hidden = true;
  if (ui.shopUnitTouched) return;
  const k = norm(shopName.value), it = state.items.find(i => norm(i.name) === k), g = it || guess(shopName.value);
  if (g && g.unit) shopUnit.value = g.unit;
});
$('#shop-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = clean(shopName.value, MAX_NAME);
  if (!name) { shopErr.textContent = 'Escribe qué quieres comprar.'; shopErr.hidden = false; shopName.focus(); return; }
  const qty = shopQty.value.trim() === '' ? 1 : parseNum(shopQty.value);
  if (!(qty > 0)) { shopErr.textContent = 'La cantidad debe ser un número mayor que 0.'; shopErr.hidden = false; shopQty.focus(); return; }
  addShop(name, qty, shopUnit.value, ui.shopUnitTouched || !!guess(name), null);
  shopName.value = ''; shopQty.value = '1'; shopUnit.value = 'unidades'; ui.shopUnitTouched = false;
  shopName.focus();
});

/* ───────── Buscador y orden ───────── */
const search = $('#search');
search.addEventListener('input', () => { ui.q = search.value; renderPantry(); });
$('#search-clear').addEventListener('click', () => { search.value = ''; ui.q = ''; renderPantry(); search.focus(); });
$('#sort').addEventListener('change', e => { ui.sort = e.target.value; saveUi(); renderPantry(); });

/* ───────── Compartir ───────── */
function b64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
async function encodeData(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if ('CompressionStream' in window) {
    try {
      const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
      return 'z' + b64u(new Uint8Array(buf));
    } catch (e) { /* sin compresión */ }
  }
  return 'j' + b64u(bytes);
}
async function decodeData(code) {
  let bytes = unb64u(code.slice(1));
  if (code[0] === 'z') bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  else if (code[0] !== 'j') throw new Error('formato');
  return JSON.parse(new TextDecoder().decode(bytes));
}
function compactPayload() {
  // Solo los campos con valor, para que el enlace sea lo más corto posible.
  const items = state.items.map(i => {
    const o = { id: i.id, name: i.name, qty: i.qty, unit: i.unit, cat: i.cat, loc: i.loc };
    if (i.exp) o.exp = i.exp; if (i.min) o.min = i.min; if (i.price) o.price = i.price; if (i.note) o.note = i.note;
    return o;
  });
  return { app: 'despensa', version: 2, categories: state.categories.map(c => ({ id: c.id, name: c.name })), items, shopping: state.shopping.map(s => ({ name: s.name, qty: s.qty, unit: s.unit, cat: s.cat })) };
}
async function shareOrCopy(data, okMsg) {
  const msg = $('#share-msg');
  if (navigator.share) {
    try { await navigator.share(data); msg.className = 'hint'; msg.textContent = ''; return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(data.url || data.text); msg.className = 'hint'; msg.textContent = okMsg; toast(okMsg); }
  catch (e) { msg.className = 'hint bad'; msg.textContent = 'No se pudo copiar automáticamente. ' + (data.url ? 'Enlace: ' + data.url : ''); }
}
async function shareLink() {
  if (!state.items.length && !state.shopping.length) { toast('No hay nada que compartir todavía.'); return; }
  const code = await encodeData(compactPayload());
  const url = location.href.split('#')[0] + '#d=' + code;
  if (url.length > 60000) toast('Aviso: el enlace es muy largo y algunas apps podrían cortarlo. Usa mejor la copia de seguridad.');
  await shareOrCopy({ title: 'Mi despensa', text: 'Te paso mi despensa (' + state.items.length + ' productos). Ábrelo para importarla:', url }, 'Enlace copiado. Pégalo en WhatsApp, un correo…');
}
async function shareShopping() {
  const text = shoppingText();
  if (!text) { toast('No hay productos pendientes en la lista.'); return; }
  await shareOrCopy({ title: 'Lista de la compra', text }, 'Lista copiada. Pégala donde quieras.');
}
$('#share-link').addEventListener('click', shareLink);
$('#share-shop').addEventListener('click', shareShopping);

function mergeIn(inc) {
  const idMap = new Map();
  for (const c of inc.categories) {
    let ex = state.categories.find(x => norm(x.name) === norm(c.name));
    if (!ex) { ex = { id: uid(), name: c.name, collapsed: false }; state.categories.push(ex); }
    idMap.set(c.id, ex.id);
  }
  let added = 0;
  for (const it of inc.items) {
    const cat = idMap.get(it.cat) || ensureOtros();
    if (state.items.some(x => x.cat === cat && norm(x.name) === norm(it.name))) continue;
    state.items.push(Object.assign({}, it, { id: uid(), cat }));
    added++;
  }
  for (const s of inc.shopping) {
    if (state.shopping.some(x => norm(x.name) === norm(s.name))) continue;
    state.shopping.push(Object.assign({}, s, { id: uid(), cat: idMap.get(s.cat) || '', itemId: '', done: false }));
  }
  return added;
}
async function checkIncomingLink() {
  const h = /^#h=([a-z0-9-]{16,64})$/i.exec(location.hash);
  if (h) { history.replaceState(null, '', location.pathname + location.search); joinShared(h[1].toLowerCase()); return; }
  const m = /^#d=(.+)$/.exec(location.hash);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  let inc = null;
  try { inc = sanitize(await decodeData(decodeURIComponent(m[1]))); } catch (e) { inc = null; }
  if (!inc) { toast('El enlace compartido está incompleto o dañado.'); return; }
  const n = inc.items.length, sn = inc.shopping.length;
  const desc = 'Contiene ' + n + ' ' + plural(n, 'producto', 'productos') + (sn ? ' y ' + sn + ' en la lista de la compra' : '') + '.';
  const hasData = state.items.length || state.shopping.length;
  const choice = await ask('Importar despensa compartida', desc + (hasData ? ' Puedes añadir solo lo que no tengas o sustituir tu despensa actual.' : ''),
    hasData ? [{ label: 'Añadir lo que falta', value: 'merge', cls: 'primary' }, { label: 'Sustituir la mía', value: 'replace', cls: 'danger' }]
      : [{ label: 'Importar', value: 'replace', cls: 'primary' }]);
  if (!choice) return;
  undoable(() => {
    if (choice === 'merge') { const a = mergeIn(inc); return a + ' ' + plural(a, 'producto nuevo añadido', 'productos nuevos añadidos') + '.'; }
    const keep = state.settings;
    state = inc; state.settings = keep;
    return 'Despensa importada: ' + n + ' ' + plural(n, 'producto', 'productos') + '.';
  });
}

/* ───────── Copia de seguridad ───────── */
const bkMsg = $('#bk-msg');
function bkSay(msg, bad) { bkMsg.textContent = msg; bkMsg.className = bad ? 'bad' : ''; }
function stamp() { const n = new Date(); return isoOf(n); }
function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a', { href: url, download: filename }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
$('#bk-download').addEventListener('click', () => {
  try {
    const data = Object.assign({}, state, { exportedAt: new Date().toISOString() });
    download('despensa-' + stamp() + '.json', JSON.stringify(data, null, 2), 'application/json');
    state.settings.lastBackup = Date.now(); scheduleSave(); renderStatus();
    bkSay('Copia descargada. Guárdala en iCloud Drive, Google Drive o similar.');
  } catch (e) { bkSay('No se pudo descargar el archivo.', true); }
});
$('#bk-csv').addEventListener('click', () => {
  const q = v => { const s = String(v == null ? '' : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const nfc = v => v ? String(v).replace('.', ',') : '';
  const rows = [['Producto', 'Categoría', 'Ubicación', 'Cantidad', 'Unidad', 'Caducidad', 'Stock mínimo', 'Precio por unidad (€)', 'Nota']];
  const sorted = [...state.items].sort((a, b) => collator.compare((findCat(a.cat) || {}).name || '', (findCat(b.cat) || {}).name || '') || collator.compare(a.name, b.name));
  for (const i of sorted) rows.push([i.name, (findCat(i.cat) || {}).name || '', i.loc, nfc(i.qty) || '0', i.unit, i.exp ? fmtDate(i.exp) : '', nfc(i.min), nfc(i.price), i.note]);
  download('despensa-' + stamp() + '.csv', '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  bkSay('CSV descargado. Ábrelo con Excel o Numbers.');
});
async function importText(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { bkSay('El texto no es JSON válido. Comprueba que está completo.', true); return; }
  const next = sanitize(parsed);
  if (!next) { bkSay('El contenido no parece una copia de la despensa.', true); return; }
  if (state.items.length || state.shopping.length) {
    const ok = await ask('Importar copia', 'La copia tiene ' + next.items.length + ' productos. Sustituirá lo que tienes ahora (podrás deshacerlo).', [{ label: 'Sustituir', value: 'yes', cls: 'primary' }]);
    if (!ok) return;
  }
  undoable(() => {
    const keep = state.settings;
    state = next;
    if (!parsed.settings) state.settings = keep;
    return 'Importados ' + state.items.length + ' ' + plural(state.items.length, 'producto', 'productos') + ' y ' + state.categories.length + ' categorías.';
  });
  bkSay('Copia importada.');
  $('#bk-text').value = '';
}
$('#bk-import').addEventListener('click', () => importText($('#bk-text').value));
$('#bk-file').addEventListener('change', async e => {
  const file = e.target.files && e.target.files[0]; if (!file) return;
  try { await importText(await file.text()); } catch (err) { bkSay('No se pudo leer el archivo.', true); }
  e.target.value = '';
});

/* ───────── Ajustes ───────── */
$('#set-theme').addEventListener('change', e => { state.settings.theme = e.target.value; commit(); });
$('#set-days').addEventListener('change', e => { state.settings.days = Number(e.target.value) || 7; commit(); });
$('#theme-btn').addEventListener('click', () => {
  state.settings.theme = { auto: 'light', light: 'dark', dark: 'auto' }[state.settings.theme];
  commit();
  announce($('#theme-btn').getAttribute('aria-label'));
});
$('#wipe').addEventListener('click', async () => {
  const ok = await ask('¿Borrar todo?', 'Se eliminarán todos los productos, la lista de la compra y tus categorías. Podrás deshacerlo justo después.', [{ label: 'Borrar todo', value: 'yes', cls: 'danger' }]);
  if (!ok) return;
  undoable(() => { const keep = state.settings; state = newState(); state.settings = keep; return 'Se ha borrado todo.'; });
});
$('#load-demo').addEventListener('click', loadDemo);
async function loadDemo() {
  if (state.items.length) {
    const ok = await ask('Cargar ejemplo', 'Los datos de ejemplo sustituirán tu despensa actual (podrás deshacerlo).', [{ label: 'Cargar ejemplo', value: 'yes', cls: 'primary' }]);
    if (!ok) return;
  }
  undoable(() => {
    const keep = state.settings, s = newState(), cid = n => s.categories.find(c => c.name === n).id;
    const mk = (name, qty, unit, cat, loc, extra) => Object.assign({ id: uid(), name, qty, unit, cat: cid(cat), loc, exp: '', min: 0, price: 0, note: '', upd: Date.now() }, extra || {});
    s.items = [
      mk('Leche', 4, 'bricks', 'Lácteos y huevos', 'Despensa', { min: 3, price: 0.95, exp: isoIn(40) }),
      mk('Huevos', 4, 'unidades', 'Lácteos y huevos', 'Nevera', { min: 6, price: 0.25, exp: isoIn(9) }),
      mk('Yogures', 2, 'unidades', 'Lácteos y huevos', 'Nevera', { exp: isoIn(1), price: 0.4 }),
      mk('Pechuga de pollo', 0.5, 'kg', 'Carnes y pescados', 'Nevera', { exp: isoIn(2), price: 7.5 }),
      mk('Plátanos', 5, 'unidades', 'Frutas y verduras', 'Despensa', { price: 0.3 }),
      mk('Tomates', 1, 'kg', 'Frutas y verduras', 'Despensa', { exp: isoIn(4), price: 2.2 }),
      mk('Arroz', 2, 'kg', 'Pasta, arroz y legumbres', 'Despensa', { min: 1, price: 1.3 }),
      mk('Macarrones', 0, 'paquetes', 'Pasta, arroz y legumbres', 'Despensa', { min: 1, price: 0.9 }),
      mk('Atún', 6, 'latas', 'Conservas', 'Despensa', { min: 3, exp: isoIn(400), price: 1.1 }),
      mk('Tomate frito', 1, 'botes', 'Conservas', 'Despensa', { min: 2, price: 1 }),
      mk('Aceite de oliva', 1, 'botellas', 'Aceites, especias y salsas', 'Despensa', { min: 1, price: 8.5 }),
      mk('Café', 1, 'paquetes', 'Desayuno y dulces', 'Despensa', { min: 2, price: 3.2, note: 'Molido natural' }),
      mk('Pizza congelada', 2, 'unidades', 'Congelados', 'Congelador', { exp: isoIn(-1) }),
      mk('Guisantes congelados', 1, 'paquetes', 'Congelados', 'Congelador', { exp: isoIn(120) }),
      mk('Papel higiénico', 1, 'paquetes', 'Limpieza e higiene', 'Otro', { min: 1, price: 4.5 }),
      mk('Detergente', 0, 'botellas', 'Limpieza e higiene', 'Otro', { price: 6 })
    ];
    s.shopping = [
      { id: uid(), name: 'Pan', qty: 1, unit: 'unidades', cat: cid('Pan y bollería'), itemId: '', done: false, price: 1.1 },
      { id: uid(), name: 'Manzanas', qty: 6, unit: 'unidades', cat: cid('Frutas y verduras'), itemId: '', done: false, price: 0.35 }
    ];
    s.settings = keep;
    state = s;
    for (const it of state.items) remember(it);
    return 'Datos de ejemplo cargados.';
  });
}

/* ───────── Teclado, pestañas e instalación ───────── */
for (const b of $$('.tabs [role="tab"]')) b.addEventListener('click', () => setTab(b.dataset.tab, false));
$('.tabs-in').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const tabs = $$('.tabs [role="tab"]'), i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
  setTab(n.dataset.tab, false); n.focus();
});
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
  const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (typing) {
    if (e.key === 'Escape' && t === search && search.value) { search.value = ''; ui.q = ''; renderPantry(); }
    return;
  }
  const tabKeys = { '1': 'pantry', '2': 'shop', '3': 'exp', '4': 'more' };
  if (e.key === '/') { e.preventDefault(); if (ui.tab !== 'pantry') setTab('pantry'); search.focus(); }
  else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); if (ui.tab === 'shop') shopName.focus(); else { if (ui.tab !== 'pantry') setTab('pantry'); addName.focus(); } }
  else if (tabKeys[e.key]) { e.preventDefault(); setTab(tabKeys[e.key], true); }
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.installEvt = e; $('#install-btn').hidden = false; });
$('#install-btn').addEventListener('click', async () => {
  if (!ui.installEvt) return;
  ui.installEvt.prompt();
  try { await ui.installEvt.userChoice; } catch (e) { /* nada */ }
  ui.installEvt = null; $('#install-btn').hidden = true;
});
window.addEventListener('scroll', () => { $('.appbar').classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });

/* Sincroniza entre pestañas abiertas del mismo navegador. */
window.addEventListener('storage', e => {
  if (e.key !== LS_KEY || !e.newValue) return;
  try { const s = sanitize(JSON.parse(e.newValue)); if (s) { state = s; snap = snapshot(); loadSync(); render(); } } catch (err) { /* ignorar */ }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (store.timer) save(); }
  else { render(); pull(); } // recalcula «caduca hoy/mañana» y trae cambios de los demás
});
window.addEventListener('online', () => { if (sync.dirty) push(); else pull(); });
setInterval(() => { if (sync.code && document.visibilityState === 'visible') pull(); }, POLL_MS);
window.addEventListener('pagehide', () => { if (store.timer) save(); });

/* ───────── Arranque ───────── */
hydrateIcons();
store.ok = probeLocal();
const cached = store.ok ? loadLocal() : null;
let firstRun = false;
loadSync();
if (cached) state = cached;
else if (window.DESPENSA_INICIAL && !sync.code && !/^#h=/i.test(location.hash)) {
  // Primera vez en este navegador: empieza con los productos de inicial.js
  const inc = sanitize(window.DESPENSA_INICIAL);
  if (inc && inc.items.length) { mergeIn(inc); state.items.forEach(remember); firstRun = true; }
}
loadUi();
addCat.value = state.lastCat;
setTab(ui.tab, false);
snap = snapshot();
if (sync.code) { if (sync.dirty) push(); else pull(); }
else if (!/^#h=/i.test(location.hash)) autoJoin(firstRun);
if (firstRun) {
  save();
  toast('Tu despensa empieza con ' + state.items.length + ' productos de casa. Cámbialos o bórralos cuando quieras.');
}
checkIncomingLink();
window.addEventListener('hashchange', checkIncomingLink);
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo offline */ }); });
}
})();
