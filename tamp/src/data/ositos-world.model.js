import { restoredOsitosCharacters } from './ositos-world-characters.data.js';

const STATUS = new Set(['draft', 'published', 'archived']);

export const emptyOsitosWorld = () => ({
  version: 1,
  world: { name: 'OsitosWorld', description: '', coverUrl: '', introVideoUrl: '' },
  characters: [],
  stories: [],
  sagas: [],
  places: [],
});

const cleanText = value => typeof value === 'string' ? value : '';
const cleanList = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
const cleanStatus = value => STATUS.has(value) ? value : 'draft';
const asRecord = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};

function normalizeChapter(chapter = {}) {
  return {
    ...asRecord(chapter),
    id: cleanText(chapter.id),
    title: cleanText(chapter.title),
    content: cleanText(chapter.content),
    illustrationUrl: cleanText(chapter.illustrationUrl),
  };
}

function normalizeCharacter(character = {}) {
  return {
    ...asRecord(character),
    id: cleanText(character.id),
    name: cleanText(character.name),
    imageUrl: cleanText(character.imageUrl),
    description: cleanText(character.description),
    story: cleanText(character.story),
    personality: cleanText(character.personality),
    illustrations: Array.isArray(character.illustrations) ? character.illustrations.map(cleanText).filter(Boolean) : [],
    relationships: cleanList(character.relationships).map(item => ({
      characterId: cleanText(item.characterId),
      label: cleanText(item.label),
    })),
    storyIds: Array.isArray(character.storyIds) ? character.storyIds.map(cleanText).filter(Boolean) : [],
    status: cleanStatus(character.status),
  };
}

function normalizeStory(story = {}) {
  return {
    ...asRecord(story),
    id: cleanText(story.id),
    title: cleanText(story.title),
    coverUrl: cleanText(story.coverUrl),
    synopsis: cleanText(story.synopsis),
    sagaId: cleanText(story.sagaId),
    characterIds: Array.isArray(story.characterIds) ? story.characterIds.map(cleanText).filter(Boolean) : [],
    chapters: cleanList(story.chapters).map(normalizeChapter),
    status: cleanStatus(story.status),
  };
}

function normalizeSaga(saga = {}) {
  return {
    ...asRecord(saga),
    id: cleanText(saga.id),
    title: cleanText(saga.title),
    description: cleanText(saga.description),
    coverUrl: cleanText(saga.coverUrl),
    storyIds: Array.isArray(saga.storyIds) ? saga.storyIds.map(cleanText).filter(Boolean) : [],
    status: cleanStatus(saga.status),
  };
}

function normalizePlace(place = {}) {
  return {
    ...asRecord(place),
    id: cleanText(place.id),
    name: cleanText(place.name),
    imageUrl: cleanText(place.imageUrl),
    description: cleanText(place.description),
    status: cleanStatus(place.status),
  };
}

export function normalizeOsitosWorld(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const defaults = emptyOsitosWorld();
  return {
    ...source,
    version: 1,
    world: { ...defaults.world, ...asRecord(source.world) },
    characters: cleanList(source.characters).map(normalizeCharacter),
    stories: cleanList(source.stories).map(normalizeStory),
    sagas: cleanList(source.sagas).map(normalizeSaga),
    places: cleanList(source.places).map(normalizePlace),
  };
}

export function restoreConfirmedOsitosCharacters(value) {
  const world = normalizeOsitosWorld(value || emptyOsitosWorld());
  const existing = new Map(world.characters.map(item => [item.id, item]));
  for (const identity of restoredOsitosCharacters) {
    const record = existing.get(identity.id);
    if (!record) {
      world.characters.push({ ...identity });
      continue;
    }
    if (record.status === 'published') {
      // El documento publicado conserva cualquier dato existente; el catálogo
      // restaurado solo completa campos ausentes o vacíos.
      for (const [key, value] of Object.entries(identity)) {
        const current = record[key];
        if (current === undefined || current === null || current === '' || (Array.isArray(current) && !current.length)) {
          record[key] = value;
        }
      }
      continue;
    }

    // Mantiene intacto el documento archivado/borrador y publica su ficha
    // restaurada bajo un id independiente.
    const restoredId = `${identity.id}-restored-identity`;
    const restoredRecord = existing.get(restoredId);
    if (restoredRecord) {
      for (const [key, value] of Object.entries(identity)) {
        const current = restoredRecord[key];
        if (current === undefined || current === null || current === '' || (Array.isArray(current) && !current.length)) {
          restoredRecord[key] = value;
        }
      }
    } else {
      const restored = { ...identity, id: restoredId };
      world.characters.push(restored);
      existing.set(restoredId, restored);
    }
  }
  return world;
}

export function makeOsitosId(prefix) {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `${prefix}-${uuid || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`}`;
}
