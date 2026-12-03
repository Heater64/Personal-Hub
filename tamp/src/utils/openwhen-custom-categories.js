const FALLBACK_EMOJI = '✦';

function text(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength);
}

export function normalizeCustomCategory(value) {
  if (!value || typeof value !== 'object') return null;
  const title = text(value.title, 80);
  const id = text(value.id, 80).toLowerCase();
  if (!title || !/^custom-[a-z0-9-]+$/.test(id)) return null;
  return {
    id,
    title,
    emoji: text(value.emoji, 4) || FALLBACK_EMOJI,
    tagline: text(value.tagline, 140),
  };
}

export function normalizeCustomCategories(values) {
  const result = [];
  const ids = new Set();
  (Array.isArray(values) ? values : []).forEach(value => {
    const category = normalizeCustomCategory(value);
    if (!category || ids.has(category.id)) return;
    ids.add(category.id);
    result.push(category);
  });
  return result;
}

export function customCategoryIdFor(title, existingIds = []) {
  const slug = text(title, 60)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'categoria';
  const ids = new Set(existingIds);
  let id = `custom-${slug}`;
  let suffix = 2;
  while (ids.has(id)) id = `custom-${slug}-${suffix++}`;
  return id;
}

export function mergeOpenWhenCategories(base, custom) {
  const result = Array.isArray(base) ? [...base] : [];
  const ids = new Set(result.map(category => category.id));
  normalizeCustomCategories(custom).forEach(category => {
    if (!ids.has(category.id)) {
      ids.add(category.id);
      result.push(category);
    }
  });
  return result;
}

