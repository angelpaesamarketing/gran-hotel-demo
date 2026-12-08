import { createHotel } from './fachada.js';
import { crearVisor, EASE, CALMA } from './visor.js';
import { ESCENAS, RECORRIDO, VISTAS, uiPuntos, precargar } from './escenas.js';
import { HOTEL, TIPOS, HABITACIONES, PLANTA_INFO, SERVICIOS_HOTEL, ESPACIOS, GALERIA, FICHA, porPlanta } from './data.js';
import { crearDemo } from './demo.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const eur = n => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const fecha = d => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const MOVIL = matchMedia('(max-width: 900px)');

/* ---------------- estado ---------------- */
const state = {
  cart: JSON.parse(localStorage.getItem('granhotel.cart') || '[]'),
  entrada: null, salida: null, huespedes: '2 adultos', tipo: '',
  habActual: null, tour: null,
};
const save = () => localStorage.setItem('granhotel.cart', JSON.stringify(state.cart));
const noches = () => Math.max(1, Math.round((state.salida - state.entrada) / 86400000));

/* ---------------- toasts ---------------- */
function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .4s,transform .4s'; el.style.opacity = 0; el.style.transform = 'translateY(10px)'; }, 2600);
  setTimeout(() => el.remove(), 3100);
}

/* ---------------- fechas por defecto ---------------- */
(function initDates() {
  const a = new Date(); a.setDate(a.getDate() + 14);
  const b = new Date(a); b.setDate(b.getDate() + 3);
  state.entrada = a; state.salida = b;
  $('#fIn').value = a.toISOString().slice(0, 10);
  $('#fOut').value = b.toISOString().slice(0, 10);
})();

/* ---------------- modo cine (?cine): solo la imagen y lo imprescindible, para grabar la web como fondo ---------------- */
const cine = /[?&]cine(?:=([\d.]+))?/.exec(location.search);
if (cine) {
  document.body.classList.add('cine');
  if (cine[1]) document.documentElement.style.setProperty('--cine', cine[1]);
}

/* ---------------- la fachada ---------------- */
const hotel = createHotel($('#hotelVisor'));
window.__hotel = hotel;

hotel.lista.then(() => {
  setTimeout(() => $('#loader').classList.add('off'), 350);
  setTimeout(() => { const l = $('#loader'); if (l) l.hidden = true; }, 1200);
  // solo se adelanta lo que viene a continuación; el resto se pide al acercarse
  precargar('entrada');
});

/* ---------------- selector de plantas ---------------- */
const floorsEl = $('#floors');
for (let p = HOTEL.plantas; p >= 1; p--) {
  const hs = porPlanta(p);
  const libres = hs.filter(h => h.estado !== 'ocupada').length;
  const cls = libres === 0 ? 'none' : (libres <= 3 ? 'few' : '');
  const el = document.createElement('button');
  el.className = 'fl'; el.dataset.p = p;
  el.innerHTML = `<div class="t">${PLANTA_INFO[p].nombre}<small>${PLANTA_INFO[p].nota}</small>
    <span class="d ${cls}">${libres ? libres + ' disponibles' : 'completa'}</span></div><div class="n">${p}</div>`;
  el.addEventListener('mouseenter', () => { hotel.highlightFloor(p); el.classList.add('on'); });
  el.addEventListener('mouseleave', () => { hotel.highlightFloor(0); el.classList.remove('on'); });
  el.addEventListener('click', () => {
    if (MOVIL.matches) {                 // sin ratón: el botón enciende y apaga su planta
      pisoMovil = pisoMovil === p ? 0 : p;
      hotel.highlightFloor(pisoMovil); marcarPlanta(pisoMovil);
      return;
    }
    const libre = hs.find(h => h.estado !== 'ocupada') || hs[0];
    abrirHabitacion(HABITACIONES.indexOf(libre));
  });
  floorsEl.appendChild(el);
}
let pisoMovil = 0;
function marcarPlanta(p) {
  $$('.fl', floorsEl).forEach(el => el.classList.toggle('on', +el.dataset.p === p));
}

/* ---------------- tooltip ---------------- */
const tip = $('#tip');
hotel.on('hover', (id, pos) => {
  if (MOVIL.matches) { tip.classList.remove('on'); return; }   // en móvil informa la barra de debajo
  if (id < 0) { tip.classList.remove('on'); marcarPlanta(0); return; }
  const h = HABITACIONES[id], t = TIPOS[h.tipo];
  const estado = h.estado === 'ocupada' ? 'Ocupada estas fechas'
    : h.estado === 'ultima' ? 'Última habitación libre' : 'Disponible';
  tip.className = 'tip on ' + (h.estado === 'ocupada' ? 'busy' : h.estado === 'ultima' ? 'few' : '');
  tip.innerHTML = `<div class="r1"><span class="num">${h.id}</span>
      <span class="pr">${eur(h.precio)}<s>por noche</s></span></div>
    <div class="ty">${t.nombre} · ${h.orientacion}</div>
    <div class="st"><i></i>${estado}</div>
    ${h.estado !== 'ocupada' ? '<div class="go">Clic para entrar →</div>' : ''}`;
  // la etiqueta no se sale por los lados cuando la ventana está junto al borde
  const esc = parseFloat(getComputedStyle(document.body).getPropertyValue('--cine')) || 1;
  const medio = tip.offsetWidth * esc / 2 + 12;
  tip.style.left = Math.min(Math.max(pos.x, medio), innerWidth - medio) + 'px';
  tip.style.top = pos.y + 'px';
  marcarPlanta(h.planta);
  if (h.estado !== 'ocupada') precargar(VISTAS[h.tipo][0]);   // lista para cuando se haga clic
});
hotel.on('pick', (id) => {
  const h = HABITACIONES[id];
  if (MOVIL.matches) {
    // Las ventanas son pequeñas en un móvil: el primer toque selecciona y lo
    // cuenta en la barra; se entra con su botón o tocando otra vez la misma.
    if (selMovil === id && h.estado !== 'ocupada') { abrirHabitacion(id); return; }
    selMovil = id; hotel.select(id); pintarSel();
    if (h.estado !== 'ocupada') precargar(VISTAS[h.tipo][0]);
    return;
  }
  if (h.estado === 'ocupada') { toast(`La ${h.id} está ocupada. Prueba otra de la planta ${h.planta}.`, 'bad'); return; }
  abrirHabitacion(id);
});

hotel.on('puerta', () => abrirEspacio('entrada', true));

/* ---------------- barra de selección (móvil) ---------------- */
let selMovil = -1;
function pintarSel() {
  const el = $('#sel');
  if (selMovil < 0) {
    el.innerHTML = `<div class="sel-tx"><b>Toca una ventana</b><span>para ver la habitación</span></div>
      <button class="btn btn-ghost btn-sm" id="selPuerta">Entrar al hotel</button>`;
    $('#selPuerta').addEventListener('click', () => abrirEspacio('entrada', true));
    return;
  }
  const h = HABITACIONES[selMovil], t = TIPOS[h.tipo];
  const libre = h.estado !== 'ocupada';
  el.innerHTML = `<div class="sel-tx"><b>${h.id} · ${t.nombre}</b>
      <span><i class="est ${h.estado}"></i>Planta ${h.planta} · ${libre ? eur(h.precio) + ' por noche' : 'Ocupada estas fechas'}${h.estado === 'ultima' ? ' · última libre' : ''}</span></div>
    ${libre ? '<button class="btn btn-pri btn-sm" id="selEntrar">Entrar</button>' : ''}
    <button class="sel-x" id="selQuitar" aria-label="Quitar la selección">×</button>`;
  if (libre) $('#selEntrar').addEventListener('click', () => abrirHabitacion(selMovil));
  $('#selQuitar').addEventListener('click', () => { selMovil = -1; hotel.select(-1); pintarSel(); });
}
pintarSel();
// en pantallas táctiles no hay ratón que pasar por encima
if (matchMedia('(hover: none)').matches) {
  const pista = $('.hero-copy .hint');
  if (pista) pista.lastChild.textContent = ' Toca una ventana para entrar · arrastra para ver las alas';
}

/* ---------------- dentro: habitación y espacios ---------------- */
const rv = $('#roomview');
const velo = $('#velo');
const espera = (ms) => new Promise(r => setTimeout(r, ms));
const clase = (el, nombre, si) => el.classList.toggle(nombre, si);
// tiempos del movimiento; con «reducir movimiento» todo queda en fundidos cortos
const T = CALMA ? { zoom: 0, cruce: 450, llegada: 1 } : { zoom: 1500, cruce: 1000, llegada: 2600 };
document.documentElement.style.setProperty('--cruce', T.cruce + 'ms');

let origen = -1;            // habitación por la que se entró; -1 = la puerta
let enFachada = true;       // ¿se entró desde la fachada o desde una sección de la página?
let ocupado = false;
let modo = 'esp';           // 'hab' = habitación con su panel · 'esp' = espacio común
let tipoAct = null;         // categoría de la habitación abierta
let escenaAct = null;
let visita = 0;             // temporizador de la visita guiada

// Dos capas apiladas. La escena que entra se funde ENCIMA de la que sale, que
// sigue moviéndose debajo: no hay corte, ni destello, ni paso por negro.
const capas = [0, 1].map(() => {
  const el = document.createElement('div');
  el.className = 'capa';
  $('#espVisor').appendChild(el);
  const v = crearVisor(el, { rueda: true, zoomMax: 2.6 });
  v.ui.addEventListener('click', alPunto);
  v.ui.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alPunto(e); }
  });
  v.on('toque', detenerVisita);
  return { el, v };
});
let act = 0;
const viva = () => capas[act].v;
const sinTransicion = (els, fn) => {
  els.forEach(el => el.classList.add('ya'));
  fn();
  void els[0].offsetWidth;
  els.forEach(el => clase(el, 'ya', false));
};

// Trae una escena. Llega con el campo abierto del todo y sigue avanzando,
// frenando, hasta su encuadre; después deriva muy despacio.
async function cruzar(id, { primera = false } = {}) {
  const e = ESCENAS[id];
  const entra = capas[primera ? act : 1 - act];
  const sale = capas[primera ? 1 - act : act];
  if (!primera) sinTransicion([entra.el], () => clase(entra.el, 'viva', false));
  await entra.v.cargar({ ...e, ui: uiPuntos(e.hs) });
  clase(entra.el, 'saliendo', false);
  if (!primera) clase(sale.el, 'saliendo', true);
  entra.v.redimensionar();
  if (CALMA) entra.v.poner(null, null, null); else entra.v.poner(e.mira[0], e.mira[1], 1);
  if (primera) {
    // la vista entera se funde sobre la fachada: aquí no hace falta cruzar capas
    sinTransicion([entra.el, sale.el], () => {
      clase(sale.el, 'viva', false); clase(sale.el, 'encima', false);
      clase(entra.el, 'viva', true); clase(entra.el, 'encima', true);
    });
  } else {
    clase(sale.el, 'encima', false);
    clase(entra.el, 'encima', true);
    clase(entra.el, 'viva', true);
    act = 1 - act;
    setTimeout(() => { if (capas[act] !== sale) clase(sale.el, 'viva', false); }, T.cruce + 80);
  }
  escenaAct = id;
  pintarDentro();
  entra.v.inicio(T.llegada, EASE.outQuart, true).then((entero) => { if (entero) entra.v.deriva(); });
  // lo siguiente que se puede pedir desde aquí, ya en camino
  for (const pto of (e.hs || [])) precargar(pto.ir);
  const lista = modo === 'hab' ? VISTAS[tipoAct] : RECORRIDO;
  const i = lista.indexOf(e.grupo || id);
  if (i >= 0 && lista.length > 1) precargar(lista[(i + 1) % lista.length]);
}

function pintarDentro() {
  const e = ESCENAS[escenaAct];
  const lista = modo === 'hab' ? VISTAS[tipoAct] : RECORRIDO;
  const actual = e.grupo || escenaAct;
  if (modo === 'esp') {
    $('#espPaso').textContent = `Espacio ${lista.indexOf(actual) + 1} de ${lista.length}`;
    $('#espNombre').textContent = e.nombre;
    $('#espLema').textContent = e.lema || '';
    const inf = $('.esp-info');            // el rótulo vuelve a entrar con cada espacio
    clase(inf, 'entra', false); void inf.offsetWidth; clase(inf, 'entra', true);
  }
  const nota = $('#espNota');
  nota.textContent = modo === 'hab' ? (e.nota || '') : '';
  clase(nota, 'on', modo === 'hab' && !!e.nota);
  const nav = $('#espNav');
  clase(nav, 'una', lista.length < 2);
  nav.innerHTML = lista.map(k =>
      `<button data-esc="${k}" class="${k === actual ? 'on' : ''}"${k === actual ? ' aria-current="true"' : ''}>${ESCENAS[k].corto}</button>`).join('')
    + (modo === 'esp' ? `<button class="visita" id="visita" aria-pressed="${!!visita}">${visita ? '❚❚ Detener' : '▶ Visita guiada'}</button>` : '');
  $$('[data-esc]', nav).forEach(b => b.addEventListener('click', () => {
    detenerVisita();
    if (b.dataset.esc !== actual) cambiarEscena(b.dataset.esc);
  }));
  const bv = $('#visita');
  if (bv) bv.addEventListener('click', () => (visita ? detenerVisita() : iniciarVisita()));
  $$('.rv-shots [data-vista]').forEach(b => clase(b, 'on', b.dataset.vista === escenaAct));
}
function cabeceraHab(h) {
  $('#rvNum').textContent = h.id;
  $('#rvFloor').textContent = `Planta ${h.planta} · ${TIPOS[h.tipo].nombre}`;
}

// la visita guiada pasa sola de un espacio al siguiente; cualquier gesto la detiene
function iniciarVisita() {
  if (visita || modo !== 'esp') return;
  visita = setInterval(() => {
    if (ocupado || !rv.classList.contains('on')) return;
    const i = RECORRIDO.indexOf(ESCENAS[escenaAct].grupo || escenaAct);
    cambiarEscena(RECORRIDO[(i + 1) % RECORRIDO.length]);
  }, 8000);
  pintarDentro();
}
function detenerVisita() {
  if (!visita) return;
  clearInterval(visita); visita = 0;
  if (rv.classList.contains('on')) pintarDentro();
}

async function abrirHabitacion(idx) {
  if (ocupado) return; ocupado = true;
  const h = HABITACIONES[idx];
  state.habActual = idx; origen = idx; enFachada = true; modo = 'hab'; tipoAct = h.tipo;
  const primera = VISTAS[h.tipo][0];
  precargar(primera);
  clase(tip, 'on', false);
  hotel.select(idx);
  clase(document.body, 'viajando', true);
  if (!CALMA) hotel.flyToRoom(idx, T.zoom);       // la cámara va hacia la ventana…
  await espera(T.zoom * 0.46);
  clase(rv, 'solo', false);
  pintarPanel(h); cabeceraHab(h);
  await cruzar(primera, { primera: true });
  clase(rv, 'on', true);                          // …y el interior se funde encima, ya en marcha
  document.body.style.overflow = 'hidden';
  await espera(T.cruce);
  ocupado = false;
}
async function abrirEspacio(id, porPuerta) {
  if (ocupado) return; ocupado = true;
  origen = -1; enFachada = !!porPuerta; modo = 'esp'; tipoAct = null;
  precargar(id);
  clase(tip, 'on', false);
  if (porPuerta) {
    clase(document.body, 'viajando', true);
    if (!CALMA) hotel.flyToDoor(T.zoom);
    await espera(T.zoom * 0.46);
  }
  clase(rv, 'solo', true);
  await cruzar(id, { primera: true });
  clase(rv, 'on', true);
  document.body.style.overflow = 'hidden';
  await espera(T.cruce);
  ocupado = false;
}
// pasar por un punto de la imagen: la cámara va hacia él y la siguiente escena
// se funde encima mientras tanto
async function alPunto(e) {
  const g = e.target.closest('.hs');
  if (!g || viva().movido || ocupado) return;
  ocupado = true; detenerVisita();
  clase(capas[act].el, 'saliendo', true);
  if (!CALMA) viva().irA({ x: +g.dataset.x, y: +g.dataset.y, f: 0.3, ms: T.zoom, ease: EASE.inQuad, sinLimite: true });
  await espera(T.zoom * 0.4);
  await cruzar(g.dataset.ir);
  await espera(T.cruce);
  ocupado = false;
}
// cambiar de vista con las pestañas: un empujón suave y fundido
async function cambiarEscena(id) {
  if (ocupado || id === escenaAct) return; ocupado = true;
  if (!CALMA) viva().empujar(0.9, T.cruce + 300);
  await cruzar(id);
  await espera(T.cruce);
  ocupado = false;
}
async function cerrarHabitacion() {
  if (ocupado || !rv.classList.contains('on')) return; ocupado = true;
  detenerVisita();
  document.body.style.overflow = '';
  if (!CALMA) viva().irA({ f: 1, ms: T.cruce + 200, ease: EASE.ioSine });   // se aleja mientras se desvanece
  if (enFachada) { $('#explorar').scrollIntoView(); hotel.salirDe(origen, CALMA ? 1 : 2300); }
  clase(rv, 'on', false);
  await espera(T.cruce * 0.55);
  clase(document.body, 'viajando', false);
  await espera(T.cruce * 0.45);
  hotel.select(-1);
  selMovil = -1; pintarSel();
  ocupado = false;
}
$('#rvBack').addEventListener('click', cerrarHabitacion);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if ($('#lb').classList.contains('on')) clase($('#lb'), 'on', false);
    else if (rv.classList.contains('on')) cerrarHabitacion();
    else cerrarDrawer();
  }
});

function pintarPanel(h) {
  const t = TIPOS[h.tipo];
  const n = noches();
  const vecinas = porPlanta(h.planta).filter(x => x.id !== h.id && x.estado !== 'ocupada').slice(0, 3);
  $('#rvPanel').innerHTML = `
    <p class="eyebrow">Habitación ${h.id} · Planta ${h.planta}</p>
    <h2>${t.nombre}</h2>
    <p class="muted" style="font-size:14px">${t.desc}</p>
    <div class="rv-meta">
      <span class="chip">${t.huespedes} huéspedes</span>
      <span class="chip">${t.camas}</span><span class="chip">${t.vista}</span>
      <span class="chip">${h.orientacion}</span><span class="chip">★ ${h.valoracion}</span>
    </div>
    <div class="rv-price"><b>${eur(h.precio)}</b><span>por noche · ${n} ${n === 1 ? 'noche' : 'noches'} = <b style="font-size:14px;font-family:var(--sans);color:var(--ink)">${eur(h.precio * n)}</b></span></div>
    <p class="eyebrow">Qué incluye</p>
    <div class="amen">${t.servicios.map(s => `<div>${s}</div>`).join('')}</div>
    <p class="eyebrow">${VISTAS[h.tipo].length > 1 ? 'Vistas de esta habitación' : 'La habitación'}</p>
    <div class="rv-shots">${VISTAS[h.tipo].map(k => `<button class="vista" data-vista="${k}">
        <img src="${ESCENAS[k].src}" alt="${ESCENAS[k].corto}" loading="lazy"><span>${ESCENAS[k].corto}</span></button>`).join('')}
    </div>
    ${vecinas.length ? `<p class="eyebrow">Otras en la planta ${h.planta}</p>
    <div class="rv-nav">${vecinas.map(v => `<button class="btn btn-ghost btn-sm" data-go="${v.id}">${v.id} · ${eur(v.precio)}</button>`).join('')}</div>` : ''}
    <div class="rv-cta">
      <button class="btn btn-pri" id="addRoom">Añadir a la reserva · ${eur(h.precio * n)}</button>
      <button class="btn btn-ghost" id="toTop">Fachada</button>
    </div>`;
  $('#addRoom').addEventListener('click', () => { addCart(h); });
  $('#toTop').addEventListener('click', cerrarHabitacion);
  $$('[data-go]', $('#rvPanel')).forEach(b => b.addEventListener('click', () => {
    const i = HABITACIONES.findIndex(x => x.id === b.dataset.go);
    const hh = HABITACIONES[i];
    if (ocupado) return;
    state.habActual = i; origen = i; hotel.select(i);
    tipoAct = hh.tipo;
    pintarPanel(hh); cabeceraHab(hh);
    const primera = VISTAS[hh.tipo][0];
    if (primera !== escenaAct) cambiarEscena(primera);
    else { viva().poner(ESCENAS[primera].mira[0], ESCENAS[primera].mira[1], 1); viva().inicio(T.llegada, EASE.outQuart, true); pintarDentro(); }
  }));
  $$('.rv-shots [data-vista]', $('#rvPanel')).forEach(b => b.addEventListener('click', () => cambiarEscena(b.dataset.vista)));
}

/* ---------------- carrito ---------------- */
function addCart(h) {
  if (state.cart.some(c => c.id === h.id)) { toast('Esa habitación ya está en tu reserva.'); return; }
  state.cart.push({ id: h.id, tipo: h.tipo, planta: h.planta, precio: h.precio });
  save(); pintarCart();
  toast(`Habitación ${h.id} añadida a tu reserva.`, 'ok');
  abrirDrawer();
}
function delCart(id) {
  state.cart = state.cart.filter(c => c.id !== id); save(); pintarCart();
}
function pintarCart() {
  const c = $('#cartCount');
  c.hidden = state.cart.length === 0; c.textContent = state.cart.length;
  const n = noches();
  const body = $('#drBody'), foot = $('#drFoot');
  if (!state.cart.length) {
    body.innerHTML = `<div class="empty">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M3 10h18M5 10V7a2 2 0 012-2h10a2 2 0 012 2v3M4 10v8M20 10v8M4 14h16"/></svg>
      <p>Todavía no has elegido habitación.</p>
      <p style="font-size:12.5px;margin-top:6px">Pasa el ratón por la fachada de 1929 y haz clic en el hueco que te guste.</p></div>`;
    foot.innerHTML = `<button class="btn btn-ghost" style="width:100%" id="drExplore">Ir a la fachada</button>`;
    $('#drExplore').addEventListener('click', () => { cerrarDrawer(); $('#explorar').scrollIntoView(); });
    return;
  }
  const sub = state.cart.reduce((a, b) => a + b.precio * n, 0);
  const tasa = Math.round(sub * 0.10);
  body.innerHTML = `
    <div class="line" style="margin-bottom:10px"><span>${fecha(state.entrada)} → ${fecha(state.salida)}</span><span>${n} ${n === 1 ? 'noche' : 'noches'} · ${state.huespedes}</span></div>
    ${state.cart.map(c => `<div class="citem">
      <img src="${TIPOS[c.tipo].render}" alt="">
      <div class="i"><b>Habitación ${c.id}</b>
        <span>${TIPOS[c.tipo].nombre} · Planta ${c.planta}</span>
        <button class="x" data-del="${c.id}">Quitar</button></div>
      <div class="p">${eur(c.precio * n)}<br><span style="font-weight:400;font-size:11px;color:var(--ink2)">${eur(c.precio)}/noche</span></div>
    </div>`).join('')}
    <form id="guestForm" style="margin-top:20px">
      <p class="eyebrow" style="margin-bottom:10px">Datos del titular</p>
      <div class="row2">
        <div class="field"><label>Nombre</label><input required name="nom" placeholder="Nombre"></div>
        <div class="field"><label>Apellidos</label><input required name="ape" placeholder="Apellidos"></div>
      </div>
      <div class="field"><label>Email</label><input required type="email" name="em" placeholder="tu@email.com"></div>
      <div class="field"><label>Teléfono</label><input name="tel" placeholder="+34 ..."></div>
      <div class="field"><label>Peticiones</label><textarea name="obs" rows="2" placeholder="Cuna, piso alto, llegada tardía..."></textarea></div>
    </form>`;
  foot.innerHTML = `
    <div class="line"><span>${state.cart.length} ${state.cart.length === 1 ? 'habitación' : 'habitaciones'} · ${n} ${n === 1 ? 'noche' : 'noches'}</span><span>${eur(sub)}</span></div>
    <div class="line"><span>Impuestos (demo)</span><span>${eur(tasa)}</span></div>
    <div class="line tot"><span>Total</span><b>${eur(sub + tasa)}</b></div>
    <button class="btn btn-pri" style="width:100%;margin-top:14px" id="confirm">Confirmar reserva</button>
    <p style="font-size:11px;color:var(--ink2);text-align:center;margin-top:10px">Reserva de demostración · no se cobra nada ni se envía a ningún sitio</p>`;
  $$('[data-del]', body).forEach(b => b.addEventListener('click', () => delCart(b.dataset.del)));
  $('#confirm').addEventListener('click', confirmar);
}
function confirmar() {
  const f = $('#guestForm');
  if (!f.reportValidity()) return;
  const d = Object.fromEntries(new FormData(f));
  const ref = 'GH-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  const n = noches();
  const sub = state.cart.reduce((a, b) => a + b.precio * n, 0);
  const total = sub + Math.round(sub * 0.10);
  $('#drBody').innerHTML = `<div class="empty" style="padding:40px 10px">
    <div style="width:62px;height:62px;border-radius:50%;background:var(--teal);display:grid;place-items:center;margin:0 auto 20px">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
    <h3 class="serif" style="font-size:28px;color:var(--ink)">Reserva confirmada</h3>
    <p style="margin-top:10px">Gracias, ${d.nom}. Esto es una demo: no se ha enviado nada a <b>${d.em}</b> ni se ha cobrado nada.</p>
    <div style="margin:22px auto 0;max-width:280px;text-align:left;border:1px solid var(--line);border-radius:12px;padding:16px">
      <div class="line"><span>Localizador</span><b style="color:var(--ink)">${ref}</b></div>
      <div class="line"><span>Entrada</span><span>${fecha(state.entrada)}</span></div>
      <div class="line"><span>Salida</span><span>${fecha(state.salida)}</span></div>
      <div class="line"><span>Habitaciones</span><span>${state.cart.map(c => c.id).join(', ')}</span></div>
      <div class="line tot" style="font-size:14px"><span>Total</span><b style="font-size:21px">${eur(total)}</b></div>
    </div></div>`;
  $('#drFoot').innerHTML = `<button class="btn btn-pri" style="width:100%" id="done">Hecho</button>`;
  $('#done').addEventListener('click', () => { state.cart = []; save(); pintarCart(); cerrarDrawer(); });
  state.cart = []; save();
  $('#cartCount').hidden = true;
  toast('Reserva confirmada · ' + ref, 'ok');
}
const abrirDrawer = () => { $('#drawer').classList.add('on'); $('#scrim').classList.add('on'); };
const cerrarDrawer = () => { $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); };
$('#cartBtn').addEventListener('click', () => { pintarCart(); abrirDrawer(); });
$('#bookBtn').addEventListener('click', () => { pintarCart(); abrirDrawer(); });
$('#drClose').addEventListener('click', cerrarDrawer);
$('#scrim').addEventListener('click', cerrarDrawer);
pintarCart();

/* ---------------- buscador ---------------- */
$('#searchbar').addEventListener('submit', e => {
  e.preventDefault();
  state.entrada = new Date($('#fIn').value);
  state.salida = new Date($('#fOut').value);
  state.huespedes = $('#fGuests').value;
  state.tipo = $('#fType').value;
  if (!(state.salida > state.entrada)) { toast('La salida tiene que ser posterior a la entrada.', 'bad'); return; }
  const libres = HABITACIONES.filter(h => h.estado !== 'ocupada' && (!state.tipo || h.tipo === state.tipo));
  pintarCards();
  pintarCart();
  toast(`${libres.length} habitaciones disponibles · ${noches()} noches`, 'ok');
  if (state.tipo) {
    const plantas = [...new Set(libres.map(h => h.planta))];
    let i = 0;
    const ciclo = setInterval(() => {
      hotel.highlightFloor(plantas[i % plantas.length]); i++;
      if (i > plantas.length * 2) { clearInterval(ciclo); hotel.highlightFloor(0); }
    }, 420);
  }
});

/* ---------------- tarjetas de tipos ---------------- */
let io = null;
function observarReveal() {
  io = io || new IntersectionObserver(
    es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { threshold: 0.12 });
  $$('.reveal:not(.in)').forEach(e => io.observe(e));
}

function pintarCards() {
  const n = noches();
  $('#roomCards').innerHTML = Object.values(TIPOS).map(t => {
    const hs = HABITACIONES.filter(h => h.tipo === t.id);
    const libres = hs.filter(h => h.estado !== 'ocupada');
    const desde = Math.min(...hs.map(h => h.precio));
    const nv = VISTAS[t.id].length;
    return `<article class="rcard reveal">
      <div class="ph"><img src="${t.render}" alt="${t.nombre}" loading="lazy" width="1672" height="941"><b>${t.cat}</b></div>
      <div class="bd">
        <h3>${t.nombre}</h3>
        <p class="d">${t.desc}</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">
          <span class="chip">${nv} ${nv === 1 ? 'vista' : 'vistas'}</span><span class="chip">${t.huespedes} pers.</span>
          <span class="chip">${libres.length} libres</span>
        </div>
        <div class="ft">
          <div><small>Desde · ${n} ${n === 1 ? 'noche' : 'noches'}</small><b>${eur(desde)}</b><small>por noche</small></div>
          <button class="btn btn-pri btn-sm" data-tipo="${t.id}">Entrar</button>
        </div>
      </div></article>`;
  }).join('');
  $$('[data-tipo]').forEach(b => b.addEventListener('click', () => {
    const h = HABITACIONES.find(x => x.tipo === b.dataset.tipo && x.estado !== 'ocupada');
    $('#explorar').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => abrirHabitacion(HABITACIONES.indexOf(h)), 620);
  }));
  observarReveal();
}
pintarCards();

/* ---------------- servicios y galería ---------------- */
const ICONS = {
  dome: '<path d="M4 20h16M5 20v-6a7 7 0 0114 0v6M12 7V4M9 14h6M7.5 10.5h9"/>',
  rest: '<path d="M4 3v8a3 3 0 003 3v7M7 3v6M10 3v6M17 3c-1.5 2-2 4-2 7h4c0-3-.5-5-2-7zM17 10v11"/>',
  lamp: '<path d="M12 3v2M7 10l5-5 5 5zM4.5 10h15l-2.5 4h-10zM12 14v5M9 21h6"/>',
  spa:  '<path d="M12 21c0-5 3-9 8-10-5-1-8-5-8-10 0 5-3 9-8 10 5 1 8 5 8 10z"/>',
  gym:  '<path d="M4 9v6M8 7v10M16 7v10M20 9v6M8 12h8"/>',
  key:  '<circle cx="8" cy="8" r="4"/><path d="M11 11l9 9M17 17l2-2M15 15l2-2"/>',
};
$('#feats').innerHTML = SERVICIOS_HOTEL.map(s => `<div class="feat">
  <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${ICONS[s.ico]}</svg>
  <h3>${s.t}</h3><p>${s.d}</p></div>`).join('');

$('#espacios').innerHTML = ESPACIOS.map(e => `<button class="esp" data-esp="${e.id}">
  <img src="${e.src}" alt="${e.t}" loading="lazy">
  <div class="tx"><h3>${e.t}</h3><p>${e.d}</p><span class="ir">Entrar</span></div></button>`).join('');
$$('[data-esp]').forEach(b => b.addEventListener('click', () => abrirEspacio(b.dataset.esp, false)));

$('#ficha').innerHTML = FICHA.map(f => `<div><span>${f.k}</span><b>${f.v}</b></div>`).join('');

$('#gal').innerHTML = GALERIA.map(g => `<figure><img src="${g.src}" alt="${g.t}" loading="lazy"><figcaption>${g.t}</figcaption></figure>`).join('');
$$('#gal figure').forEach(f => f.addEventListener('click', () => abrirLb($('img', f).src, $('figcaption', f).textContent)));
$('#bandImg').style.backgroundImage = 'url(foto/entrada.webp)';
$('#bandImg2').style.backgroundImage = 'url(foto/vestibulo.webp)';

/* ---------------- lightbox ---------------- */
const lb = $('#lb');
function abrirLb(src, cap) {
  $('img', lb).src = src; $('.cap', lb).textContent = cap || '';
  lb.classList.add('on');
}
lb.addEventListener('click', () => lb.classList.remove('on'));

/* ---------------- recorrido automático ---------------- */
$('#autoTour').addEventListener('click', function () {
  if (state.tour) {
    clearInterval(state.tour); state.tour = null;
    hotel.highlightFloor(0); this.textContent = 'Recorrido';
    return;
  }
  this.textContent = 'Detener';
  let p = HOTEL.plantas;
  hotel.highlightFloor(p); marcarPlanta(p);
  state.tour = setInterval(() => {
    p--; if (p < 1) p = HOTEL.plantas;
    hotel.highlightFloor(p); marcarPlanta(p);
  }, 1250);
});
$('#resetView').addEventListener('click', () => hotel.resetView(1200));

/* ---------------- nav + reveal ---------------- */
addEventListener('scroll', () => $('#nav').classList.toggle('solid', scrollY > 60), { passive: true });
observarReveal();

$('#contactForm').addEventListener('submit', e => {
  e.preventDefault();
  toast('Formulario de demostración: no se ha enviado nada.', 'ok');
  e.target.reset();
});

/* ---------------- modo demo: la página se recorre sola, para grabarla ---------------- */
const demo = crearDemo({
  viva, MOVIL, cerrarDrawer, hotel,
  libre: () => !ocupado,
  dentro: () => rv.classList.contains('on'),
  carrito: {
    leer: () => state.cart.map(c => ({ ...c })),
    poner: (c) => { state.cart = c; save(); pintarCart(); },
  },
});
window.__demo = demo;
$('#demoBtn').addEventListener('click', (e) => { e.preventDefault(); demo.iniciar(); });
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'd' || e.metaKey || e.ctrlKey || e.altKey || demo.enMarcha) return;
  if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
  setTimeout(() => demo.iniciar(), 0);          // después de que esta misma tecla deje de contar como gesto
});
if (/[?#&]demo\b/.test(location.search + location.hash)) hotel.lista.then(() => setTimeout(() => demo.iniciar(), 1500));

/* pausa el render del hotel cuando no se ve */
new IntersectionObserver(es => {
  es.forEach(e => e.isIntersecting ? hotel.start() : hotel.stop());
}, { threshold: 0.01 }).observe($('#explorar'));
