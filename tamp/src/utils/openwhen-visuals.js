const THEME_RULES = [
  { theme: 'moon', pattern: /extrañ|echar de menos/ },
  { theme: 'night', pattern: /dormir|pesadilla|buenas noches|antes de dormir/ },
  { theme: 'cloud', pattern: /mal día|preocupad|trist|llorar|cansad|dudas/ },
  { theme: 'sun', pattern: /feliz|alegr|orgullos|increíble|pequeño/ },
  { theme: 'heart', pattern: /cariñ|abrazo|querid|escuche|palabras bonitas|amor/ },
  { theme: 'nature', pattern: /motivación|motivacion|exámenes|examen|todo irá bien|todo ira bien|descansar/ },
];

const CATEGORY_THEMES = {
  amor: 'heart',
  tristeza: 'cloud',
  alegria: 'sun',
  cuidarte: 'nature',
  noche: 'night',
  silencio: 'moon',
};

/**
 * Resuelve la identidad visual sin cambiar ni enriquecer los datos de la carta.
 * Los títulos específicos ganan a la categoría para que «extrañes» o «dormir»
 * tengan una atmósfera propia dentro de Amor y conexión o Noche.
 */
export function visualThemeFor(letter = {}) {
  const title = String(letter.title || '').toLocaleLowerCase('es-ES');
  const match = THEME_RULES.find(rule => rule.pattern.test(title));
  return match?.theme || CATEGORY_THEMES[letter.category] || 'default';
}
