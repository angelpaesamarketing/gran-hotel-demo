// ─────────────────────────────────────────────────────────────────────────────
// Gran Hotel de Zaragoza — modelo de datos de la demo
// Demo no oficial sobre el edificio de Calle Joaquín Costa 5 (Zaragoza),
// obra del arquitecto Antonio Rubio, 1927-1929. Los ejes de fachada son los
// que se ven en la imagen: 7 en el ala izquierda, el chaflán y 4 a la derecha.
//
// Las categorías son las cuatro para las que hay imagen: Superior, Premium,
// Junior Suite y Familiar comunicada. Lo que se dice de cada una es lo que se
// ve en sus imágenes. Precios y disponibilidad son inventados: existen solo
// para que la reserva de la demo funcione.
// ─────────────────────────────────────────────────────────────────────────────

export const HOTEL = {
  nombre: 'Gran Hotel',
  ciudad: 'Zaragoza',
  claim: 'Calle Joaquín Costa 5 · desde 1929',
  arquitecto: 'Antonio Rubio',
  anio: 1929,
  BAHIAS_A: 7,       // ejes a la izquierda del chaflán
  BAHIAS_B: 4,       // ejes a la derecha
  plantas: 5,        // plantas de habitaciones (1 a 5)
};
HOTEL.bahias = HOTEL.BAHIAS_A + 1 + HOTEL.BAHIAS_B;   // 12 ejes

export const TIPOS = {
  superior: {
    id: 'superior', nombre: 'Habitación Superior', cat: 'Superior',
    huespedes: 2, camas: 'Cama doble', base: 165, vista: 'Ventanal a la calle arbolada',
    render: 'foto/sup_cama.jpg',
    desc: 'Cabecero capitoné retroiluminado, escritorio y un ventanal con visillos sobre los plátanos de la calle. El baño, en piedra oscura, con doble lavabo y ducha.',
    servicios: ['Cabecero capitoné retroiluminado', 'Escritorio de trabajo', 'Suelo de madera', 'Televisor de pared', 'Banqueta a los pies de la cama', 'Molduras de escayola', 'Doble lavabo', 'Ducha con mampara'],
  },
  premium: {
    id: 'premium', nombre: 'Habitación Premium', cat: 'Premium',
    huespedes: 2, camas: 'Cama doble', base: 215, vista: 'Balcón sobre los tejados',
    render: 'foto/pre_dormitorio.jpg',
    desc: 'Dos ventanas de medio punto con balcón de forja sobre los tejados del centro, una butaca con reposapiés junto al vidrio y el baño en mármol crema.',
    servicios: ['Dos ventanas de medio punto', 'Balcón de forja', 'Butaca con reposapiés', 'Escritorio', 'Mesilla con lámpara de vidrio', 'Molduras de escayola', 'Baño en mármol crema', 'Doble lavabo'],
  },
  junior: {
    id: 'junior', nombre: 'Junior Suite', cat: 'Junior Suite',
    huespedes: 3, camas: 'Cama doble + sofá', base: 310, vista: 'Ventanales de arco a la calle',
    render: 'foto/jun_salon.jpg',
    desc: 'Dormitorio y salón independiente, con sofá, butaca, alfombra circular y ventanales de arco. El salón y el baño existen en dos versiones; aquí se enseñan las dos.',
    servicios: ['Salón independiente', 'Sofá y butaca', 'Cafetera de cápsulas', 'Escritorio', 'Ventanales de arco', 'Espejo redondo', 'Doble lavabo', 'Ducha con mampara'],
  },
  familiar: {
    id: 'familiar', nombre: 'Familiar comunicada', cat: 'Familiar',
    huespedes: 4, camas: 'Dos estancias', base: 290, vista: 'Dos estancias unidas',
    render: 'foto/familiar.jpg',
    desc: 'Dos estancias unidas por una puerta interior: el salón con sofá a un lado y el dormitorio al otro. Es una distribución pensada para familias, no un escalón por encima de la Junior Suite.',
    servicios: ['Puerta interior de comunicación', 'Salón con sofá', 'Dormitorio separado', 'Escritorio', 'Ventanal a la calle', 'Espejo ovalado', 'Suelo de madera', 'Alfombra circular'],
  },
};

// Qué categoría toca en cada planta. El eje del chaflán sube un escalón y los
// extremos de las alas, en las plantas bajas, son las familiares.
export const TIPO_POR_PLANTA = { 1: 'superior', 2: 'superior', 3: 'premium', 4: 'premium', 5: 'junior' };
const SUBE = { superior: 'premium', premium: 'junior', junior: 'junior' };

// PRNG determinista: la disponibilidad no cambia entre recargas
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Reparto de ejes de izquierda a derecha: ala de Joaquín Costa, chaflán, ala lateral
export const EJES = (() => {
  const out = [];
  for (let i = 0; i < HOTEL.BAHIAS_A; i++) out.push({ i, cara: 'A', k: i });
  out.push({ i: HOTEL.BAHIAS_A, cara: 'C', k: 0 });
  for (let i = 0; i < HOTEL.BAHIAS_B; i++) out.push({ i: HOTEL.BAHIAS_A + 1 + i, cara: 'B', k: i });
  return out;
})();

export const HABITACIONES = (() => {
  const out = [];
  const r = rng(19291012);   // apertura del hotel: octubre de 1929
  for (let p = 1; p <= HOTEL.plantas; p++) {
    for (const eje of EJES) {
      const chaflan = eje.cara === 'C';
      const extremo = eje.i === 0 || eje.i === HOTEL.bahias - 1;
      let tipoId = TIPO_POR_PLANTA[p];
      if (chaflan) tipoId = SUBE[tipoId];
      else if (extremo && p <= 3) tipoId = 'familiar';
      const tipo = TIPOS[tipoId];

      let precio = tipo.base + (p - 1) * 9;
      if (chaflan) precio += 35;
      precio = Math.round(precio / 5) * 5;

      const dado = r();
      const estado = dado < 0.24 ? 'ocupada' : (dado < 0.33 ? 'ultima' : 'libre');

      out.push({
        id: `${p}${String(eje.i + 1).padStart(2, '0')}`,
        planta: p, bahia: eje.i, cara: eje.cara, tipo: tipoId,
        chaflan, precio, estado,
        orientacion: chaflan
          ? 'Chaflán, sobre la puerta principal'
          : (eje.cara === 'A' ? 'Calle Joaquín Costa' : 'Calle lateral'),
        valoracion: (8.7 + r() * 1.2).toFixed(1),
      });
    }
  }
  return out;
})();

export const porPlanta = (p) => HABITACIONES.filter(h => h.planta === p);
export const getHab = (id) => HABITACIONES.find(h => h.id === id);

export const PLANTA_INFO = {
  5: { nombre: 'Ático de arquillos', nota: 'Junior Suites bajo el alero de madera' },
  4: { nombre: 'Planta de los balcones', nota: 'Premium con balcón de forja' },
  3: { nombre: 'Planta de los miradores', nota: 'Premium y familiares en los extremos' },
  2: { nombre: 'Segunda planta', nota: 'Superiores a la calle arbolada' },
  1: { nombre: 'Planta principal', nota: 'Sobre la cornisa del basamento de piedra' },
};

export const SERVICIOS_HOTEL = [
  { ico: 'dome', t: 'La Rotonda', d: 'El salón circular bajo la cúpula, entre columnas dóricas, con la gran lámpara de cristal.' },
  { ico: 'rest', t: 'Restaurante', d: 'Roble claro, cuero y copas azules, con mesa larga para grupos.' },
  { ico: 'lamp', t: 'Desayuno buffet', d: 'Servido entre espejos y palmeras, bajo lámparas de cristal.' },
  { ico: 'key',  t: 'Salones de eventos', d: 'Uno de vigas y arañas talladas para reuniones; otro de ventanales para banquetes.' },
  { ico: 'gym',  t: 'Gimnasio', d: 'Cardio, fuerza y cintas frente a los ventanales.' },
  { ico: 'spa',  t: 'Vestíbulo', d: 'Mármol, molduras, la escalinata de alfombra roja y la recepción.' },
];

// Los espacios comunes que se pueden recorrer por dentro
export const ESPACIOS = [
  { id: 'vestibulo',    t: 'El vestíbulo',       d: 'Mármol, molduras y la escalinata roja.',        src: 'foto/vestibulo.webp' },
  { id: 'rotonda',      t: 'La Rotonda',         d: 'El salón circular y su lámpara de cristal.',    src: 'foto/rotonda.webp' },
  { id: 'restaurante',  t: 'El restaurante',     d: 'Roble, cuero y copas azules.',                  src: 'foto/restaurante.webp' },
  { id: 'desayuno',     t: 'El desayuno',        d: 'Buffet entre espejos y palmeras.',              src: 'foto/desayuno.jpg' },
  { id: 'banquete',     t: 'Salón de banquetes', d: 'Mesas redondas bajo la gran lámpara.',          src: 'foto/banquete.jpg' },
  { id: 'reuniones',    t: 'Salón de reuniones', d: 'Vigas, arañas talladas y ventanales.',          src: 'foto/reuniones.jpg' },
  { id: 'gim_maquinas', t: 'El gimnasio',        d: 'Cardio, fuerza y cintas con luz natural.',      src: 'foto/gim_cinta.jpg' },
  { id: 'entrada',      t: 'La entrada',         d: 'Medio punto, marquesina y faroles de bronce.',  src: 'foto/entrada.webp' },
];

export const GALERIA = [
  { src: 'foto/fachada.webp',        t: 'El chaflán al anochecer' },
  { src: 'foto/rotonda.webp',        t: 'La Rotonda y su lámpara de cristal' },
  { src: 'foto/pre_dormitorio.jpg',  t: 'Premium: balcón sobre los tejados' },
  { src: 'foto/entrada.webp',        t: 'La puerta de medio punto y la marquesina' },
  { src: 'foto/jun_salon.jpg',       t: 'Junior Suite: el salón' },
  { src: 'foto/banquete.jpg',        t: 'El salón de banquetes' },
  { src: 'foto/vestibulo.webp',      t: 'El vestíbulo' },
  { src: 'foto/desayuno.jpg',        t: 'El desayuno' },
  { src: 'foto/sup_cama.jpg',        t: 'Superior' },
  { src: 'foto/reuniones.jpg',       t: 'El salón de reuniones' },
  { src: 'foto/jun_bano_oscuro.jpg', t: 'Junior Suite: el baño oscuro' },
  { src: 'foto/gim_cinta.jpg',       t: 'El gimnasio' },
];

export const FICHA = [
  { k: 'Arquitecto', v: 'Antonio Rubio (Madrid), 1927' },
  { k: 'Apertura', v: 'Octubre de 1929' },
  { k: 'Estructura', v: 'Hormigón armado' },
  { k: 'Solar', v: '≈ 1.600 m², planta en U' },
  { k: 'Alturas', v: 'Sótano + baja + 5 + ático' },
  { k: 'Interior', v: 'Rotonda con cúpula y lámpara' },
];
