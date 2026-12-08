// ─────────────────────────────────────────────────────────────────────────────
// visor.js — una cámara que gira y hace zoom DENTRO de una imagen.
//
// La imagen se coloca como un plano a la distancia a la que subtiende su campo
// de visión original y lo que gira es la cámara, no la imagen. Para una imagen
// rectilínea esa reproyección es exacta: mirar a un lado dentro de ella se ve
// igual que girar la cabeza en el sitio. Los límites se calculan con los cuatro
// rayos de las esquinas de la pantalla, así que el borde no asoma nunca.
// Todo va con transformaciones CSS 3D: sin WebGL y sin texturas.
// ─────────────────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const CALMA = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const EASE = {
  io:        t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  in:        t => t * t * t,
  inQuad:    t => t * t,
  out:       t => 1 - Math.pow(1 - t, 3),
  outQuart:  t => 1 - Math.pow(1 - t, 4),
  ioSine:    t => 0.5 - 0.5 * Math.cos(Math.PI * t),
};

export function crearVisor(el, opt = {}) {
  el.classList.add('visor');
  el.innerHTML = `<div class="visor-cam"><div class="visor-plano">
      <img alt="" draggable="false" decoding="async">
      <svg class="visor-luz" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" aria-hidden="true"></svg>
      <svg class="visor-ui" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"></svg>
    </div></div>`;
  const cam = el.firstElementChild;
  const plano = cam.firstElementChild;
  const img = plano.querySelector('img');
  const luz = plano.querySelector('.visor-luz');
  const ui = plano.querySelector('.visor-ui');

  let W = 1, H = 1;                      // tamaño del contenedor
  let w = 1672, h = 941;                 // tamaño de la imagen
  let A = 0.6, B = 0.34;                 // semiancho y semialto de la imagen, en tangentes
  let esc = null;
  let yaw = 0, pitch = 0, fv = 1;        // estado actual (fv = campo horizontal de la vista)
  let tYaw = 0, tPitch = 0, tFv = 1;     // destino
  let libre = false;                     // durante un vuelo no se aplican límites
  let tween = null, raf = 0, prev = 0;
  let arrastrando = false, movido = false;
  let marcas = [], sMarca = 0;           // grupos .hs-esc y su escala actual
  const oyentes = { cambio: [], toque: [] };

  /* ── geometría ── */
  const fvMax = () => 2 * Math.atan(0.985 * Math.min(A, B * W / H));
  const fvMin = () => fvMax() / (opt.zoomMax || 2.4);
  const fvInicio = () => fvMax() * (esc && esc.zoom0 != null ? esc.zoom0 : 0.86);

  // ¿ve la cámara algo fuera de la imagen con esta orientación?
  function dentro(y, p, f) {
    const tu = Math.tan(f / 2), tv = tu * H / W;
    const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
    for (const [u, v] of [[-tu, -tv], [tu, -tv], [tu, tv], [-tu, tv]]) {
      const q = v * sp + cp;
      const z = q * cy - u * sy;                 // profundidad
      if (z <= 1e-4) return false;
      const X = (u * cy + q * sy) / z;
      const Y = (v * cp - sp) / z;
      if (Math.abs(X) > A || Math.abs(Y) > B) return false;
    }
    return true;
  }
  function limitar(y, p, f) {
    f = clamp(f, fvMin(), fvMax());
    let n = 0;
    while (!dentro(y, p, f) && n++ < 60) { y *= 0.94; p *= 0.94; }
    if (n >= 60) { y = 0; p = 0; }
    return [y, p, f];
  }
  // orientación que deja el punto (x, y) de la imagen en el centro de la pantalla
  function hacia(x, y) {
    const X = (x / w - 0.5) * 2 * A, Y = (y / h - 0.5) * 2 * B;
    const th = Math.atan(X);
    return [th, -Math.atan(Y * Math.cos(th))];
  }
  const miraBase = () => hacia(...((esc && esc.mira) || [w / 2, h / 2]));

  function aplicar() {
    const P = (W / 2) / Math.tan(fv / 2);
    const k = 2 * P * A / w;
    cam.style.perspective = P.toFixed(2) + 'px';
    plano.style.transform =
      `translateZ(${P.toFixed(2)}px) rotateX(${pitch.toFixed(5)}rad) rotateY(${yaw.toFixed(5)}rad) ` +
      `translateZ(${(-P).toFixed(2)}px) scale(${k.toFixed(5)})`;
    // Los marcadores viven dentro de la imagen y encogen con ella. Cuando la
    // imagen se ve pequeña (móvil) se agrandan lo justo para seguir legibles.
    const s = clamp(0.82 / k, 1, 3.2);
    if (Math.abs(s - sMarca) > 0.01) {
      sMarca = s;
      for (const g of marcas) g.setAttribute('transform', `scale(${s.toFixed(2)})`);
    }
    for (const f of oyentes.cambio) f({ yaw, pitch, fv });
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now;
    if (tween) {
      const t = clamp((now - tween.t0) / tween.ms, 0, 1), e = tween.ease(t);
      yaw = tween.y0 + (tween.y1 - tween.y0) * e;
      pitch = tween.p0 + (tween.p1 - tween.p0) * e;
      fv = Math.exp(Math.log(tween.f0) + (Math.log(tween.f1) - Math.log(tween.f0)) * e);
      tYaw = yaw; tPitch = pitch; tFv = fv;
      aplicar();
      if (t >= 1) { const fin = tween.fin; tween = null; fin && fin(true); }
      pedir(); return;
    }
    const k = 1 - Math.exp(-dt * (arrastrando ? 22 : 7));
    const dy = tYaw - yaw, dp = tPitch - pitch, df = tFv - fv;
    if (Math.abs(dy) + Math.abs(dp) + Math.abs(df) < 2e-5) { yaw = tYaw; pitch = tPitch; fv = tFv; aplicar(); return; }
    yaw += dy * k; pitch += dp * k; fv += df * k;
    aplicar(); pedir();
  }
  const pedir = () => { if (!raf) { prev = prev || performance.now(); raf = requestAnimationFrame(frame); } };

  function animar(y1, p1, f1, { ms, ease, suave, sinLimite }) {
    cortar();
    libre = !!sinLimite;
    return new Promise((ok) => {
      tween = { t0: performance.now(), ms: Math.max(1, ms), ease, suave: !!suave,
                y0: yaw, p0: pitch, f0: fv, y1, p1, f1, fin: ok };
      pedir();
    });
  }
  // corta el movimiento en curso dejando la cámara donde está
  function cortar() {
    if (!tween) return;
    const fin = tween.fin; tween = null;
    tYaw = yaw; tPitch = pitch; tFv = fv;
    fin && fin(false);
  }

  function redimensionar() {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width; H = r.height;
    if (!esc) return;
    if (!libre && !tween) {
      [tYaw, tPitch, tFv] = limitar(tYaw, tPitch, Math.min(tFv, fvMax()));
      yaw = tYaw; pitch = tPitch; fv = tFv;
    }
    aplicar();
  }
  new ResizeObserver(redimensionar).observe(el);

  /* ── API ── */
  function cargar(escena) {
    cortar();
    esc = escena; w = escena.w || 1672; h = escena.h || 941;
    A = Math.tan((escena.hfov || 70) * RAD / 2); B = A * h / w;
    plano.style.width = w + 'px'; plano.style.height = h + 'px';
    plano.style.marginLeft = -w / 2 + 'px'; plano.style.marginTop = -h / 2 + 'px';
    for (const s of [luz, ui]) s.setAttribute('viewBox', `0 0 ${w} ${h}`);
    luz.innerHTML = escena.luz || ''; ui.innerHTML = escena.ui || '';
    marcas = [...ui.querySelectorAll('.hs-esc')]; sMarca = 0;
    libre = false;
    const r = el.getBoundingClientRect(); if (r.width) { W = r.width; H = r.height; }
    img.src = escena.src;
    // decodificada antes de enseñarla: así el fundido no arranca con un fotograma en blanco
    const lista = img.decode ? img.decode().catch(() => {}) : new Promise((ok) => { img.onload = img.onerror = ok; });
    return lista.then(() => { poner(null, null, null); return api; });
  }
  // coloca la cámara sin animar. x,y = punto de la imagen; f = fracción del campo máximo
  function poner(x, y, f, sinLimite) {
    cortar();
    let [a, b] = x == null ? miraBase() : hacia(x, y);
    let c = f == null ? fvInicio() : fvMax() * f;
    libre = !!sinLimite;
    if (!libre) [a, b, c] = limitar(a, b, c);
    yaw = tYaw = a; pitch = tPitch = b; fv = tFv = c;
    aplicar();
  }
  // vuela hasta un punto. f = fracción del campo máximo (menor = más zoom)
  function irA({ x, y, f, ms = 1200, ease = EASE.io, sinLimite = false, suave = false } = {}) {
    let [a, b] = x == null ? miraBase() : hacia(x, y);
    let c = f == null ? fvInicio() : fvMax() * f;
    if (!sinLimite) [a, b, c] = limitar(a, b, c);
    return animar(a, b, c, { ms, ease, suave, sinLimite });
  }
  const inicio = (ms = 1200, ease = EASE.io, suave = false) => irA({ ms, ease, suave });
  // acerca o aleja sin cambiar hacia dónde se mira (k < 1 acerca)
  function empujar(k, ms = 900, ease = EASE.ioSine) {
    const [a, b, c] = limitar(yaw, pitch, fv * k);
    return animar(a, b, c, { ms, ease, suave: true });
  }
  // deriva lenta tras llegar: la imagen nunca se queda del todo quieta
  function deriva(ms = 16000) {
    if (CALMA || !esc || tween || arrastrando) return;
    const [a0] = miraBase();
    const lado = (esc.deriva != null ? esc.deriva : 1) * 0.02;
    const [a, b, c] = limitar(a0 + lado, pitch, fv * 0.93);
    animar(a, b, c, { ms, ease: EASE.ioSine, suave: true });
  }

  /* ── interacción ── */
  let px = 0, py = 0, pid = null;
  const tocado = () => { for (const f of oyentes.toque) f(); };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (tween) { if (!tween.suave) return; cortar(); }
    tocado();
    arrastrando = true; movido = false; px = e.clientX; py = e.clientY; pid = e.pointerId;
  });
  el.addEventListener('pointermove', (e) => {
    if (!arrastrando || e.pointerId !== pid) {
      if (opt.paralaje && !tween && !libre && e.pointerType === 'mouse' && esc) {
        const r = el.getBoundingClientRect();
        const mx = (e.clientX - r.left) / r.width - 0.5, my = (e.clientY - r.top) / r.height - 0.5;
        const [a0, b0] = miraBase();
        [tYaw, tPitch, tFv] = limitar(a0 + mx * opt.paralaje, b0 - my * opt.paralaje * 0.6, tFv);
        pedir();
      }
      return;
    }
    const dx = e.clientX - px, dy = e.clientY - py;
    if (!movido && Math.hypot(dx, dy) < 6) return;
    if (!movido) { movido = true; el.classList.add('arrastra'); try { el.setPointerCapture(pid); } catch (_) {} }
    px = e.clientX; py = e.clientY;
    const g = fv / W;                              // radianes por píxel
    [tYaw, tPitch, tFv] = limitar(tYaw - dx * g, tPitch + dy * g, tFv);
    pedir();
  });
  const soltar = (e) => {
    if (e.pointerId !== pid) return;
    arrastrando = false; el.classList.remove('arrastra');
    try { el.releasePointerCapture(pid); } catch (_) {}
    setTimeout(() => { movido = false; }, 0);      // el clic que sigue al arrastre se ignora
  };
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', soltar);
  if (opt.rueda) {
    el.addEventListener('wheel', (e) => {
      if (tween) { if (!tween.suave) return; cortar(); }
      if (libre) return;
      e.preventDefault(); tocado();
      [tYaw, tPitch, tFv] = limitar(tYaw, tPitch, tFv * Math.exp(e.deltaY * 0.0012));
      pedir();
    }, { passive: false });
  }

  const api = {
    el, luz, ui, cargar, poner, irA, inicio, empujar, deriva, cortar, redimensionar,
    get movido() { return movido; },
    get ocupado() { return !!tween && !tween.suave; },
    get escena() { return esc; },
    on: (ev, f) => { (oyentes[ev] = oyentes[ev] || []).push(f); },
  };
  return api;
}
