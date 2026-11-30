/* ==========================================
   Personal Hub — Datos del módulo Menstruación
   Catálogos puros: sin DOM, sin Supabase. Los ids son estables y se
   guardan tal cual en la base de datos, así que no se renombran.
   ========================================== */

export const SYMPTOMS = [
  { id: 'colicos', label: 'Cólicos', emoji: '🌀' },
  { id: 'dolor-abdominal', label: 'Dolor abdominal', emoji: '😖' },
  { id: 'dolor-cabeza', label: 'Dolor de cabeza', emoji: '🤕' },
  { id: 'dolor-lumbar', label: 'Dolor lumbar', emoji: '🪑' },
  { id: 'cansancio', label: 'Cansancio', emoji: '😴' },
  { id: 'sensibilidad-mamaria', label: 'Sensibilidad mamaria', emoji: '💗' },
  { id: 'hinchazon', label: 'Hinchazón', emoji: '🎈' },
  { id: 'nauseas', label: 'Náuseas', emoji: '🤢' },
  { id: 'acne', label: 'Acné', emoji: '🫧' },
  { id: 'apetito', label: 'Cambios en el apetito', emoji: '🍫' },
  { id: 'otros', label: 'Otros síntomas', emoji: '✳️' },
];

export const MOODS = [
  { id: 'feliz', label: 'Feliz', emoji: '😊' },
  { id: 'tranquila', label: 'Tranquila', emoji: '🌿' },
  { id: 'normal', label: 'Normal', emoji: '🙂' },
  { id: 'triste', label: 'Triste', emoji: '😢' },
  { id: 'irritable', label: 'Irritable', emoji: '😤' },
  { id: 'estresada', label: 'Estresada', emoji: '😵' },
  { id: 'sensible', label: 'Sensible', emoji: '🥺' },
  { id: 'ansiosa', label: 'Ansiosa', emoji: '😰' },
];

export const FLOW_LEVELS = [
  { id: 'light', label: 'Ligero', level: 1 },
  { id: 'medium', label: 'Medio', level: 2 },
  { id: 'heavy', label: 'Abundante', level: 3 },
];

export const ENERGY_LEVELS = [
  { id: 'low', label: 'Baja', level: 1 },
  { id: 'normal', label: 'Normal', level: 2 },
  { id: 'high', label: 'Alta', level: 3 },
];

export const SLEEP_LABELS = {
  1: 'Muy mal',
  2: 'Mal',
  3: 'Normal',
  4: 'Bien',
  5: 'Muy bien',
};

// Atajos visuales del registro diario. Conservan los valores numéricos que
// ya usa la tabla de registros, para no crear otro dato paralelo.
export const SLEEP_CHECKINS = [
  { id: '5', label: 'Dormí genial', emoji: '😌' },
  { id: '4', label: 'Dormí bien', emoji: '😊' },
  { id: '3', label: 'Normal', emoji: '😐' },
  { id: '2', label: 'Dormí mal', emoji: '😣' },
  { id: '1', label: 'Pesadilla', emoji: '😵‍💫' },
];

// Catálogo de apetito proporcionado por la usuaria.
// El id se guarda dentro de `symptoms`, el campo existente del registro diario.
export const APPETITE_CATEGORIES = [
  { id: 'fast-food', label: 'Comida rápida', emoji: '🍔' },
  { id: 'platos', label: 'Platos', emoji: '🍽️' },
  { id: 'desayuno-bebidas', label: 'Desayuno y bebidas', emoji: '☕' },
  { id: 'fresco', label: 'Fresco', emoji: '🍓' },
  { id: 'antojos', label: 'Antojos', emoji: '🍬' },
  { id: 'otros', label: 'Otros', emoji: '✨' },
];

export const APPETITE_OPTIONS = [
  { id: 'apetito-hamburguesa-mercadona', label: 'Hamburguesa del Mercadona', emoji: '🍔', category: 'fast-food' },
  { id: 'apetito-kebab', label: 'kebab', emoji: '🥙', category: 'fast-food' },
  { id: 'apetito-patatas-fritas', label: 'patatas fritas', emoji: '🍟', category: 'fast-food' },
  { id: 'apetito-bocadillo-chorizo', label: 'bocadillo con chorizo', emoji: '🥖', category: 'fast-food' },
  { id: 'apetito-salsa-macarrones', label: 'salsa con macarrones', emoji: '🍝', category: 'platos' },
  { id: 'apetito-yatecomo', label: 'yatecomo', emoji: '🍜', category: 'platos' },
  { id: 'apetito-buldak', label: 'Buldak', emoji: '🍜', category: 'platos' },
  { id: 'apetito-carne', label: 'carne', emoji: '🥩', category: 'platos' },
  { id: 'apetito-pelmeni', label: 'pelmeni', emoji: '🥟', category: 'platos' },
  { id: 'apetito-la-fideua', label: 'La fideua', emoji: '🍲', category: 'platos' },
  { id: 'apetito-zumo-naranja', label: 'zumo de naranja', emoji: '🍊', category: 'desayuno-bebidas' },
  { id: 'apetito-kefir', label: 'kéfir', emoji: '🥛', category: 'desayuno-bebidas' },
  { id: 'apetito-cruasan', label: 'cruasán', emoji: '🥐', category: 'desayuno-bebidas' },
  { id: 'apetito-cafe-mercadona', label: 'un café del mercadona', emoji: '☕', category: 'desayuno-bebidas' },
  { id: 'apetito-frutas', label: 'frutas', emoji: '🍓', category: 'fresco' },
  { id: 'apetito-verduras', label: 'verduras', emoji: '🥦', category: 'fresco' },
  { id: 'apetito-bayas', label: 'bayas', emoji: '🫐', category: 'fresco' },
  { id: 'apetito-chocolate-azul', label: 'El chocolate que sabe a azul', emoji: '🍫', category: 'antojos' },
  { id: 'apetito-papitas', label: 'papitas', emoji: '🥔', category: 'antojos' },
  { id: 'apetito-chuches', label: 'chuches', emoji: '🍬', category: 'antojos' },
  { id: 'apetito-algo-dulce', label: 'algo dulce', emoji: '🍭', category: 'antojos' },
  { id: 'apetito-algo-salado', label: 'algo salado', emoji: '🥨', category: 'antojos' },
  { id: 'apetito-algo-picante', label: 'algo picante', emoji: '🌶️', category: 'antojos' },
  { id: 'apetito-algo-acido', label: 'algo ácido', emoji: '🍋', category: 'antojos' },
  { id: 'apetito-algo-rico', label: 'algo rico', emoji: '😋', category: 'antojos' },
  { id: 'apetito-mi-amigo', label: 'mi amigo', emoji: '🧸', category: 'otros' },
];

/** Campos que se pueden compartir con la pareja. `id` = clave del snapshot. */
export const SHARE_FIELDS = [
  {
    id: 'next_period',
    label: 'Próxima menstruación estimada',
    hint: 'Fecha estimada y días restantes.',
  },
  { id: 'cycle_status', label: 'Estado actual del ciclo', hint: 'Menstruación, fértil, lútea…' },
  { id: 'cycle_day', label: 'Día del ciclo', hint: 'El número de día, sin fechas.' },
  {
    id: 'period',
    label: 'Menstruación registrada',
    hint: 'Los días de sangrado registrados y el flujo.',
  },
  { id: 'symptoms', label: 'Síntomas', hint: 'Lo que has marcado cada día.' },
  { id: 'sleep_quality', label: 'Calidad del sueño', hint: 'La valoración que has registrado en cada día.' },
  { id: 'notes', label: 'Notas personales', hint: 'Tus notas del registro diario.' },
  { id: 'stats', label: 'Estadísticas', hint: 'Duraciones medias y número de ciclos.' },
];

export const SHARE_FIELD_IDS = SHARE_FIELDS.map(field => field.id);

/** Mensajes de apoyo por defecto (la pareja los ve si ella los activa). */
export const SUPPORT_MESSAGES = [
  'Aquí estoy, sin prisa. Dime qué necesitas.',
  'Manta, agua caliente y una peli. ¿Te apetece?',
  'No tienes que poder con todo hoy.',
  'Te llevo algo rico. Solo dilo.',
  'Te quiero también los días de cólicos.',
];

export const EDUCATION = [
  {
    id: 'ciclo',
    title: 'Cómo funciona el ciclo menstrual',
    body: 'El ciclo va del primer día de una menstruación al primer día de la siguiente. Lo habitual está entre 21 y 35 días, pero cada cuerpo tiene su ritmo. Aquí se calcula con tus propios registros, no con una media general.',
  },
  {
    id: 'menstrual',
    title: 'Fase menstrual',
    body: 'Es el sangrado. Suele durar entre 3 y 7 días y puede acompañarse de cólicos, cansancio o dolor lumbar. No hace falta que todo sea igual cada mes.',
  },
  {
    id: 'folicular',
    title: 'Fase folicular',
    body: 'Va desde el final del sangrado hasta la ovulación. Los estrógenos suben y muchas personas notan más energía. Su duración es la que más varía de un ciclo a otro.',
  },
  {
    id: 'ovulacion',
    title: 'Qué significa la ovulación',
    body: 'Es la liberación de un óvulo, aproximadamente a mitad del ciclo. En estas estimaciones se calcula restando la fase lútea a la fecha prevista del siguiente periodo. No se puede confirmar con un calendario.',
  },
  {
    id: 'lutea',
    title: 'Fase lútea',
    body: 'Va de la ovulación al siguiente sangrado. Suele ser bastante estable (12-14 días), por eso se usa como referencia para estimar la ovulación. Es la fase en la que aparecen más síntomas premenstruales.',
  },
  {
    id: 'variaciones',
    title: 'Por qué pueden variar los ciclos',
    body: 'Estrés, cambios de sueño, viajes, enfermedad, peso o simplemente la edad. Variaciones de pocos días son normales. Si notas cambios bruscos y sostenidos, lo razonable es hablarlo con un profesional sanitario.',
  },
  {
    id: 'predicciones',
    title: 'Qué significan las predicciones',
    body: 'Son estimaciones calculadas con tus ciclos anteriores. Cuantos más registros, más se ajustan. Nunca son una certeza, no confirman la ovulación y no sirven como método anticonceptivo.',
  },
];

export function symptomById(id) {
  const key = String(id || '');
  if (key.startsWith('apetito-custom:')) return { id: key, label: key.slice(15), emoji: '🍽️' };
  return APPETITE_OPTIONS.find(item => item.id === key)
    || SYMPTOMS.find(item => item.id === key)
    || { id, label: id, emoji: '✳️' };
}

/**
 * Nombre visible de un síntoma.
 * Los que escribe ella se guardan en el propio registro como `custom:<texto>`,
 * así que aquí se devuelve el texto tal cual, sin el prefijo.
 */
export function symptomLabel(id) {
  const key = String(id || '');
  if (key.startsWith('custom:')) return key.slice(7);
  if (key.startsWith('apetito-custom:')) return key.slice(15);
  return symptomById(key).label;
}

export function moodById(id) {
  return MOODS.find(item => item.id === id) || { id, label: id, emoji: '🙂' };
}

export function flowLabel(id) {
  return FLOW_LEVELS.find(item => item.id === id)?.label || '';
}

export function energyLabel(id) {
  return ENERGY_LEVELS.find(item => item.id === id)?.label || '';
}

export function sleepLabel(value) {
  return SLEEP_LABELS[Number(value)] || '';
}

/** Sanea una lista de ids contra un catálogo (descarta lo desconocido). */
export function sanitizeIds(values, catalog) {
  const allowed = new Set(catalog.map(item => item.id));
  return [...new Set((Array.isArray(values) ? values : []).filter(id => allowed.has(id)))];
}
