// Modo demo: un puntero recorre la página solo y usa sus controles de verdad
// (los mismos clics y los mismos eventos que haría una persona), para poder
// grabar la pantalla sin tocar nada. Cualquier clic, tecla o rueda lo detiene.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const visible = (el) => !!el && el.getClientRects().length > 0;

class Alto extends Error {}

export function crearDemo({ viva, libre, dentro, MOVIL, carrito, cerrarDrawer, hotel }) {
  let enMarcha = false, cancelar = false;
  let punta = null, x = 0, y = 0, ultimo = null;

  // ── tiempo ──
  async function espera(ms) {
    const fin = performance.now() + ms;
    while (performance.now() < fin) {
      if (cancelar) throw new Alto();
      await new Promise(r => setTimeout(r, Math.min(80, fin - performance.now())));
    }
    if (cancelar) throw new Alto();
  }
  async function hastaLibre(tope = 9000) {
    const fin = performance.now() + tope;
    while (!libre() && performance.now() < fin) await espera(80);
  }
  // espera a que termine la transición y deja un momento para mirar
  async function llegar(pausa = 1700) { await espera(350); await hastaLibre(); await espera(pausa); }

  // ── el puntero ──
  function crearPunta() {
    punta = document.createElement('div');
    punta.className = 'demo-punta' + (MOVIL.matches ? ' dedo' : '');
    punta.innerHTML = MOVIL.matches ? '<i></i>'
      : '<i><svg viewBox="0 0 24 24" width="27" height="27"><path d="M5 3l14 8.6-6.3 1.3 3.6 6.6-2.7 1.4-3.5-6.7L5 19z" fill="#fff" stroke="#1c1b19" stroke-width="1.4" stroke-linejoin="round"/></svg></i>';
    document.body.appendChild(punta);
    x = innerWidth * 0.5; y = innerHeight * 0.6; colocar(0);
    void punta.offsetWidth;
    punta.classList.add('on');
  }
  function colocar(ms) {
    punta.style.transitionDuration = ms + 'ms';
    punta.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  async function mover(nx, ny, ms) {
    const d = Math.hypot(nx - x, ny - y);
    if (ms == null) ms = clamp(d * 1.15, 260, 950);
    x = nx; y = ny; colocar(ms);
    await espera(ms + 30);
  }
  const mostrar = (si) => punta && punta.classList.toggle('on', si);
  function pulso() {
    punta.classList.remove('pulso'); void punta.offsetWidth; punta.classList.add('pulso');
  }

  // lleva el puntero al centro de un elemento; si es de la página y no se ve, lo trae
  async function a(el, { ms, dx = 0, dy = 0 } = {}) {
    if (!visible(el)) throw new Alto();
    if (el instanceof HTMLElement) {
      const r0 = el.getBoundingClientRect();
      if (r0.top < 66 || r0.bottom > innerHeight - 12 || r0.left < 6 || r0.right > innerWidth - 6) {
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
        await espera(650);
      }
    }
    const r = el.getBoundingClientRect();
    await mover(r.left + r.width / 2 + dx, r.top + r.height / 2 + dy, ms);
    return el;
  }
  async function clic(el, opt) {
    await hastaLibre();
    await a(el, opt);
    pulso(); await espera(150);
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y }));
  }

  // ── la fachada ──
  const ventanas = () => $$('#hotelVisor .hit');
  async function sobre(i, ms, pausa = 300) {
    const el = ventanas()[i];
    await a(el, { ms });
    el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, clientX: x, clientY: y }));
    ultimo = el;
    await espera(pausa);
  }
  function soltar() {
    if (ultimo) ultimo.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    ultimo = null;
  }

  // ── dentro ──
  // gira la cámara como si se arrastrara la imagen
  async function mirar(dx, ms = 1700) {
    await hastaLibre();
    const v = viva();
    const m = (v.escena && v.escena.mira) || [836, 470];
    punta.classList.add('aprieta');
    v.irA({ x: m[0] + dx, y: m[1], f: 0.72, ms, suave: true });
    await mover(clamp(x - dx * 0.4, 30, innerWidth - 30), y, ms);
    punta.classList.remove('aprieta');
  }
  async function mirarAlrededor() {
    await a($('#espVisor'), { ms: 600 });
    await mirar(-330); await mirar(330);
  }
  // punto dentro de la imagen que lleva a otro espacio
  async function punto(ir) {
    await hastaLibre();
    const g = $(`#espVisor .capa.encima .hs[data-ir="${ir}"]`);
    if (!g) return false;
    const marco = $('#espVisor').getBoundingClientRect();
    const dentroDe = () => {
      const r = $('.hs-punto', g).getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return cx > marco.left + 40 && cx < marco.right - 40 && cy > marco.top + 40 && cy < marco.bottom - 40;
    };
    if (!dentroDe()) {                      // queda fuera del encuadre: se gira hacia él
      viva().irA({ x: +g.dataset.x, y: +g.dataset.y, ms: 1000, suave: true });
      await espera(1100);
    }
    await clic($('.hs-punto', g));
    return true;
  }
  // pestaña de una vista; en pantallas donde no hay pestañas, su miniatura
  const pestana = (k) => [$(`#espNav [data-esc="${k}"]`), $(`.rv-shots [data-vista="${k}"]`)].find(visible);
  async function vista(k, pausa) {
    const b = pestana(k);
    if (!b) return;
    await clic(b); await llegar(pausa);
  }
  async function reservar() {
    const b = $('#addRoom');
    if (!visible(b)) return;
    await clic(b); await espera(2300);
    if (visible($('#drClose'))) { await clic($('#drClose')); await espera(700); }
  }
  async function volver() {
    await clic($('#rvBack'));
    mostrar(false);
    await espera(400); await hastaLibre(); await espera(1500);
    mostrar(true);
  }
  async function porDentro() {
    await llegar(1500);
    if (await punto('vestibulo')) await llegar(1500);
    if (await punto('rotonda')) { await llegar(900); await mirarAlrededor(); }
    if (await punto('restaurante')) await llegar(1500);
    for (const k of ['desayuno', 'reuniones', 'banquete', 'gim_maquinas']) await vista(k, 1400);
  }

  // ── guion en ordenador ──
  async function guionEscritorio() {
    // las plantas se encienden una a una
    const plantas = $$('#floors .fl').filter(visible);
    for (const [n, b] of plantas.entries()) {
      await a(b, { ms: n ? 280 : 900 });
      b.dispatchEvent(new MouseEvent('mouseenter'));
      await espera(520);
      b.dispatchEvent(new MouseEvent('mouseleave'));
    }
    if (!plantas.length) {                   // sin botones a la vista: las plantas se encienden solas
      for (let p = 5; p >= 1; p--) { hotel.highlightFloor(p); await espera(480); }
      hotel.highlightFloor(0); await espera(350);
    }
    // el ratón pasa por las ventanas: cada una se ilumina y cuenta qué es.
    // Libres en ámbar, la última libre en naranja y las ocupadas en rojo.
    const aLaVista = (i) => {
      const r = ventanas()[i].getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return cx > 60 && cx < innerWidth - 60 && cy > 90 && cy < innerHeight - 60;
    };
    let primera = true;
    for (const [i, pausa] of [[27, 380], [28, 380], [29, 380], [30, 520], [42, 1000], [43, 1100], [44, 520], [32, 520], [31, 900]]) {
      if (!aLaVista(i)) continue;
      await sobre(i, primera ? 950 : 400, pausa); primera = false;
    }
    await sobre(19, 520, 1300);              // la que se va a abrir
    await clic(ventanas()[19], { ms: 0 });
    ultimo = null; mostrar(false);
    await llegar(1500);
    mostrar(true);
    await mirarAlrededor();
    await vista('pre_detalle'); await vista('pre_bano');
    await reservar();
    await volver();
    await clic($('#hotelVisor .hs-puerta .hs-punto'));
    mostrar(false); await espera(1800); mostrar(true);
    await porDentro();
    await volver();
  }

  // ── guion en móvil ──
  async function guionMovil() {
    const plantas = $$('#floors .fl');
    for (const b of plantas) { await clic(b, { ms: 340 }); await espera(430); }
    if (plantas.length) { await clic(plantas[plantas.length - 1], { ms: 200 }); await espera(300); }
    await clic(ventanas()[19]);              // primer toque: selecciona y lo cuenta en la barra
    await espera(1700);
    await clic($('#selEntrar'));
    mostrar(false);
    await llegar(1500);
    mostrar(true);
    await mirarAlrededor();
    await vista('pre_detalle'); await vista('pre_bano');
    await reservar();
    await volver();
    await clic($('#selPuerta'));
    mostrar(false); await espera(1800); mostrar(true);
    await porDentro();
    await volver();
  }

  async function iniciar({ margen = 2600 } = {}) {
    if (enMarcha) return;
    enMarcha = true; cancelar = false;
    const antes = carrito.leer();
    document.body.classList.add('demo');
    try {
      cerrarDrawer();
      if (dentro()) { $('#rvBack').click(); await espera(600); await hastaLibre(); }
      scrollTo({ top: 0, behavior: 'smooth' });
      await espera(margen);                  // margen para empezar a grabar con la portada quieta
      crearPunta();
      await espera(500);
      await (MOVIL.matches ? guionMovil() : guionEscritorio());
      await espera(600);
    } catch (e) {
      if (!(e instanceof Alto)) console.error(e);
    } finally {
      soltar();
      carrito.poner(antes);                  // la reserva queda como estaba
      if (punta) { const p = punta; punta = null; p.classList.remove('on'); setTimeout(() => p.remove(), 400); }
      document.body.classList.remove('demo');
      enMarcha = false;
    }
  }
  const detener = () => { if (enMarcha) cancelar = true; };

  // un gesto real de quien mira lo detiene (los del puntero de la demo no son de confianza)
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    addEventListener(ev, (e) => { if (e.isTrusted) detener(); }, { capture: true, passive: true });
  }

  return { iniciar, detener, get enMarcha() { return enMarcha; } };
}
