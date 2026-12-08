// Las imágenes del recorrido y los puntos por los que se pasa de una a otra.
// x, y = coordenadas en píxeles de la imagen (1672 × 941). hfov = campo
// horizontal aproximado; de él sale cuánto se puede girar la cámara.
// Son visualizaciones conceptuales, no un plano: solo se enlazan con un punto
// las vistas que la propia imagen deja ver; el resto se cambia con las pestañas.

const F = (n) => `foto/${n}`;

export const ESCENAS = {
  fachada: { id: 'fachada', nombre: 'La fachada', src: F('fachada.webp'), hfov: 62, zoom0: 0.95, mira: [836, 470] },

  /* ── espacios comunes ── */
  entrada: {
    id: 'entrada', nombre: 'La entrada', corto: 'Entrada', src: F('entrada.webp'), hfov: 60, zoom0: 0.86, mira: [836, 480],
    lema: 'Puerta de medio punto, marquesina de hierro y vidrio y dos faroles de bronce.',
    hs: [{ x: 836, y: 655, ir: 'vestibulo', t: 'Entrar al vestíbulo' }],
  },
  vestibulo: {
    id: 'vestibulo', nombre: 'El vestíbulo', corto: 'Vestíbulo', src: F('vestibulo.webp'), hfov: 86, zoom0: 0.86, mira: [836, 470],
    lema: 'Mármol blanco, molduras, la escalinata de alfombra roja y la recepción a la izquierda.',
    hs: [
      { x: 876, y: 430, ir: 'rotonda', t: 'Salón principal · La Rotonda' },
      { x: 1592, y: 520, ir: 'restaurante', t: 'Restaurante' },
    ],
  },
  rotonda: {
    id: 'rotonda', nombre: 'La Rotonda', corto: 'Rotonda', src: F('rotonda.webp'), hfov: 98, zoom0: 0.86, mira: [836, 440],
    lema: 'El salón circular: columnas dóricas, cúpula calada y la gran lámpara de cristal en el centro.',
    hs: [
      { x: 1046, y: 548, ir: 'vestibulo', t: 'Volver al vestíbulo' },
      { x: 836, y: 522, ir: 'restaurante', t: 'Restaurante', abajo: true },
    ],
  },
  restaurante: {
    id: 'restaurante', nombre: 'El restaurante', corto: 'Restaurante', src: F('restaurante.webp'), hfov: 84, zoom0: 0.86, mira: [836, 470],
    lema: 'Roble claro, cuero y copas azules.',
    hs: [{ x: 1372, y: 330, ir: 'vestibulo', t: 'Volver al vestíbulo' }],
  },
  desayuno: {
    id: 'desayuno', nombre: 'El desayuno', corto: 'Desayuno', src: F('desayuno.jpg'), hfov: 62, zoom0: 0.88, mira: [836, 480], deriva: -1,
    lema: 'Buffet bajo las lámparas de cristal, entre espejos y palmeras.',
  },
  reuniones: {
    id: 'reuniones', nombre: 'Salón de reuniones', corto: 'Reuniones', src: F('reuniones.jpg'), hfov: 92, zoom0: 0.86, mira: [836, 470],
    lema: 'Techo de vigas, arañas de madera tallada y ventanales con cortinas rosa.',
  },
  banquete: {
    id: 'banquete', nombre: 'Salón de banquetes', corto: 'Banquetes', src: F('banquete.jpg'), hfov: 96, zoom0: 0.86, mira: [836, 440], deriva: -1,
    lema: 'Mesas redondas bajo la lámpara de cristal y una fila de ventanales.',
  },
  gim_maquinas: {
    id: 'gim_maquinas', nombre: 'El gimnasio', corto: 'Gimnasio', src: F('gim_maquinas.jpg'), hfov: 82, zoom0: 0.86, mira: [836, 470],
    lema: 'Máquinas de cardio y de fuerza con luz natural.',
    hs: [{ x: 948, y: 452, ir: 'gim_cinta', t: 'Zona de cintas' }],
  },
  gim_cinta: {
    id: 'gim_cinta', nombre: 'El gimnasio', corto: 'Gimnasio', grupo: 'gim_maquinas', src: F('gim_cinta.jpg'), hfov: 82, zoom0: 0.86, mira: [836, 470], deriva: -1,
    lema: 'Cintas frente a los ventanales, con agua y toallas a mano.',
    hs: [{ x: 742, y: 486, ir: 'gim_maquinas', t: 'Zona de máquinas' }],
  },

  /* ── habitaciones ── */
  sup_dormitorio: {
    id: 'sup_dormitorio', corto: 'Dormitorio', src: F('sup_dormitorio.jpg'), hfov: 74, zoom0: 0.86, mira: [860, 470],
    hs: [{ x: 300, y: 610, ir: 'sup_cama', t: 'Ver la cama' }],
  },
  sup_cama: {
    id: 'sup_cama', corto: 'La cama', src: F('sup_cama.jpg'), hfov: 70, zoom0: 0.86, mira: [800, 470], deriva: -1,
    hs: [{ x: 1500, y: 560, ir: 'sup_dormitorio', t: 'Ver el escritorio' }],
  },
  sup_bano: { id: 'sup_bano', corto: 'Baño', src: F('sup_bano.jpg'), hfov: 72, zoom0: 0.88, mira: [800, 480] },

  pre_dormitorio: {
    id: 'pre_dormitorio', corto: 'Dormitorio', src: F('pre_dormitorio.jpg'), hfov: 82, zoom0: 0.86, mira: [770, 460],
    hs: [{ x: 372, y: 505, ir: 'pre_detalle', t: 'Detalle de la mesilla' }],
  },
  pre_detalle: {
    id: 'pre_detalle', corto: 'Detalle', src: F('pre_detalle.jpg'), hfov: 44, zoom0: 0.9, mira: [836, 470], deriva: -1,
    hs: [{ x: 1500, y: 700, ir: 'pre_dormitorio', t: 'Volver al dormitorio' }],
  },
  pre_bano: { id: 'pre_bano', corto: 'Baño', src: F('pre_bano.jpg'), hfov: 72, zoom0: 0.88, mira: [860, 480] },

  jun_dormitorio: { id: 'jun_dormitorio', corto: 'Dormitorio', src: F('habitacion.webp'), hfov: 90, zoom0: 0.86, mira: [836, 470] },
  jun_salon: {
    id: 'jun_salon', corto: 'Salón · A', src: F('jun_salon.jpg'), hfov: 92, zoom0: 0.86, mira: [860, 480],
    nota: 'El salón de la Junior Suite existe en dos distribuciones. Esta es la A.',
  },
  jun_salon2: {
    id: 'jun_salon2', corto: 'Salón · B', src: F('jun_salon2.jpg'), hfov: 86, zoom0: 0.86, mira: [836, 470], deriva: -1,
    nota: 'El salón de la Junior Suite existe en dos distribuciones. Esta es la B.',
  },
  jun_bano_claro: {
    id: 'jun_bano_claro', corto: 'Baño · claro', src: F('jun_bano_claro.jpg'), hfov: 78, zoom0: 0.88, mira: [860, 480],
    nota: 'El baño tiene dos acabados según la habitación. Este es el claro.',
  },
  jun_bano_oscuro: {
    id: 'jun_bano_oscuro', corto: 'Baño · oscuro', src: F('jun_bano_oscuro.jpg'), hfov: 76, zoom0: 0.88, mira: [800, 480], deriva: -1,
    nota: 'El baño tiene dos acabados según la habitación. Este es el oscuro.',
  },

  familiar: {
    id: 'familiar', corto: 'Las dos estancias', src: F('familiar.jpg'), hfov: 74, zoom0: 0.86, mira: [836, 470],
    nota: 'Dos estancias unidas por una puerta interior: salón a la izquierda, dormitorio al fondo.',
  },
};

// Orden de las pestañas de los espacios comunes
export const RECORRIDO = ['entrada', 'vestibulo', 'rotonda', 'restaurante', 'desayuno', 'reuniones', 'banquete', 'gim_maquinas'];

// Vistas de cada categoría de habitación, en el orden de sus pestañas
export const VISTAS = {
  superior: ['sup_dormitorio', 'sup_cama', 'sup_bano'],
  premium:  ['pre_dormitorio', 'pre_detalle', 'pre_bano'],
  junior:   ['jun_dormitorio', 'jun_salon', 'jun_salon2', 'jun_bano_claro', 'jun_bano_oscuro'],
  familiar: ['familiar'],
};

const cargadas = new Set();
export function precargar(id) {
  const e = ESCENAS[id];
  if (!e || cargadas.has(id)) return;
  cargadas.add(id);
  const im = new Image(); im.decoding = 'async'; im.src = e.src;
}

// Marcadores dentro de la imagen: un punto que late y su etiqueta. Son botones:
// se llega a ellos con el tabulador y se activan con Intro.
export function uiPuntos(hs = []) {
  return hs.map((p) => {
    const ancho = Math.round(p.t.length * 9.4 + 34);
    return `<g class="hs" role="button" tabindex="0" aria-label="${p.t}" data-ir="${p.ir}" data-x="${p.x}" data-y="${p.y}" transform="translate(${p.x} ${p.y})">
      <g class="hs-esc">
        <circle class="hs-onda" r="13"/>
        <circle class="hs-area" r="34"/>
        <circle class="hs-punto" r="10"/>
        <g class="hs-rot" transform="translate(${-ancho / 2} ${p.abajo ? 26 : -62})">
          <rect width="${ancho}" height="34" rx="17"/>
          <text x="${ancho / 2}" y="22.5" text-anchor="middle">${p.t}</text>
        </g>
      </g>
    </g>`;
  }).join('');
}
