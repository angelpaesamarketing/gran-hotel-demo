// ─────────────────────────────────────────────────────────────────────────────
// fachada.js — la foto de la fachada con sus habitaciones encima.
//
// Cada habitación es un cuadrilátero calculado con la perspectiva real de la
// foto: las verticales del edificio son verticales en la imagen y las líneas de
// forjado de cada ala fugan a su punto de fuga sobre el horizonte. Basta medir
// las alturas de planta en una vertical de referencia y dónde corta cada eje.
// ─────────────────────────────────────────────────────────────────────────────
import { crearVisor, EASE } from './visor.js';
import { ESCENAS } from './escenas.js';
import { HOTEL, HABITACIONES, TIPOS } from './data.js';

const HORIZ = 840;                                    // altura del horizonte en la foto
const REF = [182, 288, 385, 482, 578, 668];           // techo de la 5ª … suelo de la 1ª
const ALA_A = { xr: 625,  vp: -335, cortes: [248, 285, 345, 387, 447, 489, 588, 668] };
const ALA_B = { xr: 1048, vp: 1900, cortes: [1004, 1088, 1188, 1222, 1296] };
const CHAF  = { x0: 694, x1: 980, y: [164, 262, 360, 458, 556, 654] };
const PUERTA = { x: 836, y: 806 };              // centro de la puerta
const MARCA = { x: 836, y: 768 };               // donde va el marcador: por encima del buscador

const yEn = (ala, x, yref) => HORIZ - (HORIZ - yref) * (x - ala.vp) / (ala.xr - ala.vp);

// polígono de la habitación del eje i (0…n-1, de izquierda a derecha) en la planta p (1…5)
function celda(i, p) {
  const t = HOTEL.plantas - p;
  const nA = ALA_A.cortes.length - 1;
  if (i < nA) return quad(ALA_A, ALA_A.cortes[i], ALA_A.cortes[i + 1], t);
  if (i === nA) return [[CHAF.x0, CHAF.y[t]], [CHAF.x1, CHAF.y[t]], [CHAF.x1, CHAF.y[t + 1]], [CHAF.x0, CHAF.y[t + 1]]];
  const k = i - nA - 1;
  return quad(ALA_B, ALA_B.cortes[k], ALA_B.cortes[k + 1], t);
}
function quad(ala, xa, xb, t) {
  return [[xa, yEn(ala, xa, REF[t])], [xb, yEn(ala, xb, REF[t])],
          [xb, yEn(ala, xb, REF[t + 1])], [xa, yEn(ala, xa, REF[t + 1])]];
}
const centro = (q) => [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length];
const encoger = (q, f, c = centro(q)) => q.map(([x, y]) => [c[0] + (x - c[0]) * f, c[1] + (y - c[1]) * f]);
const pts = (q) => q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

export function createHotel(el) {
  const visor = crearVisor(el, { paralaje: 0.05, zoomMax: 1.0 });
  const oyentes = { hover: [], pick: [], puerta: [] };
  const emitir = (ev, ...a) => oyentes[ev].forEach(f => f(...a));

  const celdas = HABITACIONES.map(h => celda(h.bahia, h.planta));
  const centros = celdas.map(centro);

  const luz = `<defs>
      <filter id="fSuave" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>
      <filter id="fNucleo" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>
    </defs>` + HABITACIONES.map((h, i) => `<g class="hab e-${h.estado}" data-i="${i}">
      <polygon class="halo" filter="url(#fSuave)" points="${pts(encoger(celdas[i], 0.96))}"/>
      <polygon class="nucleo" filter="url(#fNucleo)" points="${pts(encoger(celdas[i], 0.56))}"/>
    </g>`).join('') +
    `<circle class="puerta-luz" filter="url(#fSuave)" cx="${PUERTA.x}" cy="${PUERTA.y}" r="78"/>`;

  const ui = HABITACIONES.map((h, i) =>
      `<polygon class="hit" data-i="${i}" role="button" tabindex="0" aria-label="Habitación ${h.id}, ${TIPOS[h.tipo].nombre}, planta ${h.planta}" points="${pts(encoger(celdas[i], 0.97))}"/>`).join('') +
    `<g class="hs hs-puerta" role="button" tabindex="0" aria-label="Entrar al hotel" data-ir="entrada" transform="translate(${MARCA.x} ${MARCA.y})">
      <g class="hs-esc"><circle class="hs-onda" r="13"/><circle class="hs-area" r="60"/><circle class="hs-punto" r="10"/>
      <g class="hs-rot" transform="translate(-76 -64)"><rect width="152" height="34" rx="17"/>
        <text x="76" y="22.5" text-anchor="middle">Entrar al hotel</text></g></g>
    </g>`;

  // En pantallas estrechas el recuadro de la fachada tiene la proporción del
  // edificio: se mira a su centro y con el campo abierto del todo, para que
  // se vea entero, de la acera al escudo y de un extremo al otro.
  const MOVIL = matchMedia('(max-width: 900px)');
  const encuadre = () => (MOVIL.matches
    ? { mira: [758, 470], zoom0: 1 }
    : { mira: ESCENAS.fachada.mira, zoom0: document.body.classList.contains('cine') ? 1 : ESCENAS.fachada.zoom0 });
  const escena = { ...ESCENAS.fachada, ...encuadre(), luz, ui };
  const lista = visor.cargar(escena).then(() => {
    el.classList.add('lista');
  });
  MOVIL.addEventListener('change', () => {
    Object.assign(escena, encuadre());
    requestAnimationFrame(() => { visor.redimensionar(); visor.poner(null, null, null); });
  });
  const gLuz = () => [...visor.luz.querySelectorAll('.hab')];
  const gHit = () => [...visor.ui.querySelectorAll('.hit')];

  let sobre = -1, sel = -1, piso = 0;
  function pintar() {
    gLuz().forEach((g, i) => {
      const p = HABITACIONES[i].planta;
      g.classList.toggle('piso', piso === p);
      g.classList.toggle('on', i === sobre || i === sel);
    });
    gHit().forEach((g, i) => g.classList.toggle('on', i === sobre || i === sel));
  }

  visor.ui.addEventListener('pointerover', (e) => {
    const t = e.target.closest('.hit'); if (!t || visor.ocupado) return;
    sobre = +t.dataset.i; pintar();
    emitir('hover', sobre, { x: e.clientX, y: e.clientY });
  });
  visor.ui.addEventListener('pointermove', (e) => {
    const t = e.target.closest('.hit'); if (!t || visor.ocupado || sobre < 0) return;
    emitir('hover', sobre, { x: e.clientX, y: e.clientY });
  });
  visor.ui.addEventListener('pointerout', (e) => {
    if (!e.target.closest('.hit')) return;
    sobre = -1; pintar(); emitir('hover', -1);
  });
  const activar = (e) => {
    if (visor.movido || visor.ocupado) return;
    if (e.target.closest('.hs-puerta')) { emitir('puerta'); return; }
    const t = e.target.closest('.hit'); if (t) emitir('pick', +t.dataset.i);
  };
  visor.ui.addEventListener('click', activar);
  // con teclado: el foco ilumina la habitación e Intro entra en ella
  visor.ui.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activar(e); }
  });
  visor.ui.addEventListener('focusin', (e) => {
    const t = e.target.closest('.hit'); if (!t) return;
    sobre = +t.dataset.i; pintar();
    const r = t.getBoundingClientRect();
    emitir('hover', sobre, { x: r.left + r.width / 2, y: r.top });
  });
  visor.ui.addEventListener('focusout', (e) => {
    if (!e.target.closest('.hit')) return;
    sobre = -1; pintar(); emitir('hover', -1);
  });

  return {
    visor, lista,
    on: (ev, f) => oyentes[ev].push(f),
    highlightFloor: (p) => { piso = p || 0; pintar(); },
    select: (i) => { sel = i; if (i < 0) sobre = -1; pintar(); },
    // zoom hasta la ventana: la cámara se mete por el hueco
    flyToRoom: (i, ms = 1500) => visor.irA({ x: centros[i][0], y: centros[i][1], f: 0.07, ms, ease: EASE.inQuad, sinLimite: true }),
    flyToDoor: (ms = 1500) => visor.irA({ x: PUERTA.x, y: PUERTA.y - 10, f: 0.1, ms, ease: EASE.inQuad, sinLimite: true }),
    // vuelve desde dentro: aparece ya cerca del hueco y se aleja
    salirDe: (i, ms = 1500) => {
      const c = i >= 0 ? centros[i] : [PUERTA.x, PUERTA.y];
      visor.poner(c[0], c[1], 0.2, true);
      return visor.inicio(ms, EASE.outQuart, true);
    },
    resetView: (ms = 1200) => visor.inicio(ms),
    start() {}, stop() {},
  };
}
