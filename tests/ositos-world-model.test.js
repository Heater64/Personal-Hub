import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { emptyOsitosWorld, normalizeOsitosWorld, restoreConfirmedOsitosCharacters } from '../tamp/src/data/ositos-world.model.js';
import { restoredOsitosCharacters } from '../tamp/src/data/ositos-world-characters.data.js';

test('OsitosWorld empieza vacío y sin contenido publicado', () => {
  assert.deepEqual(emptyOsitosWorld(), {
    version: 1,
    world: { name: 'OsitosWorld', description: '', coverUrl: '', introVideoUrl: '' },
    characters: [], stories: [], sagas: [], places: [],
  });
});

test('normalizar conserva contenido, sanea campos y nunca publica implícitamente', () => {
  const result = normalizeOsitosWorld({
    characters: [{ id: 'c1', name: 'Ejemplo', relationships: [{ characterId: 'c2', label: 'Amistad' }] }],
    stories: [{ id: 's1', chapters: [{ title: 'Capítulo' }] }],
    unknownCollection: [{ unsafe: true }],
  });
  assert.equal(result.characters[0].name, 'Ejemplo');
  assert.deepEqual(result.characters[0].relationships, [{ characterId: 'c2', label: 'Amistad' }]);
  assert.equal(result.characters[0].status, 'draft');
  assert.equal(result.stories[0].chapters[0].status, undefined);
  assert.equal(result.stories[0].status, 'draft');
  assert.deepEqual(result.unknownCollection, [{ unsafe: true }]);
});

test('registros incompletos usan campos neutros y estados permitidos', () => {
  const result = normalizeOsitosWorld({ places: [null, { id: 'p1', status: 'published' }, { id: 'p2', status: 'invalid' }] });
  assert.equal(result.places.length, 2);
  assert.equal(result.places[0].status, 'published');
  assert.equal(result.places[1].status, 'draft');
  assert.equal(result.places[1].imageUrl, '');
});

test('normalizar conserva campos y colecciones heredadas para que un guardado no los descarte', () => {
  const unknownCollection = [{ id: 'legacy-1', archived: true }];
  const result = normalizeOsitosWorld({
    world: { name: 'OsitosWorld', legacyTheme: 'lavanda' },
    characters: [{ id: 'c1', name: 'Personaje', legacyVoice: 'original' }],
    stories: [{ id: 's1', title: 'Cuento', legacyRating: 4, chapters: [{ id: 'ch1', title: 'Capítulo', legacyVerse: 'texto' }] }],
    sagas: [{ id: 'sa1', title: 'Saga', legacyOrder: 9 }],
    places: [{ id: 'p1', name: 'Lugar', legacyMapRef: 'mapa-original' }],
    unknownCollection,
    legacyWorldField: { preserved: true },
  });

  assert.equal(result.world.legacyTheme, 'lavanda');
  assert.equal(result.characters[0].legacyVoice, 'original');
  assert.equal(result.stories[0].legacyRating, 4);
  assert.equal(result.stories[0].chapters[0].legacyVerse, 'texto');
  assert.equal(result.sagas[0].legacyOrder, 9);
  assert.equal(result.places[0].legacyMapRef, 'mapa-original');
  assert.deepEqual(result.unknownCollection, unknownCollection);
  assert.deepEqual(result.legacyWorldField, { preserved: true });
});

test('restaura los ocho personajes originales con su contenido narrativo', () => {
  assert.equal(restoredOsitosCharacters.length, 8);
  assert.ok(restoredOsitosCharacters.every(item => item.status === 'published'));
  assert.ok(restoredOsitosCharacters.every(item => item.description && item.personality && item.role && item.home));
  assert.equal(restoredOsitosCharacters.filter(item => item.imageUrl).length, 4);
  const world=restoreConfirmedOsitosCharacters({characters:[{id:'baton-gordito',name:'Batón Gordito',imageUrl:'',description:'Texto heredado',status:'archived'}]});
  const visible = world.characters.filter(item => item.status === 'published');
  assert.equal(visible.length, 8);
  assert.equal(world.characters.find(item=>item.id==='baton-gordito').status,'archived');
  assert.equal(world.characters.find(item=>item.id==='baton-gordito').description,'Texto heredado');
  assert.equal(visible.find(item=>item.name==='Batón Gordito').id,'baton-gordito-restored-identity');
  assert.equal(visible.find(item=>item.name==='Batón Gordito').description,restoredOsitosCharacters[0].description);
  assert.equal(visible.find(item=>item.name==='Lili y Lolo').description,restoredOsitosCharacters[1].description);
  const existingRestored=restoreConfirmedOsitosCharacters({characters:[
    {id:'baton-gordito',name:'Batón Gordito',status:'archived'},
    {id:'baton-gordito-restored-identity',name:'Batón Gordito',status:'published'},
  ]});
  assert.equal(existingRestored.characters.find(item=>item.id==='baton-gordito').status,'archived');
  assert.equal(existingRestored.characters.find(item=>item.id==='baton-gordito-restored-identity').description,restoredOsitosCharacters[0].description);
  const published=restoreConfirmedOsitosCharacters({characters:[{id:'baton-gordito',name:'Batón',imageUrl:'',description:'Dato actualizado',status:'published'}]});
  assert.equal(published.characters.find(item=>item.id==='baton-gordito').description,'Dato actualizado');
  assert.equal(published.characters.find(item=>item.id==='baton-gordito').personality,restoredOsitosCharacters[0].personality);
});

test('el contenido heredado solo se carga al abrir el archivo desde administración', async () => {
  const source = await readFile(new URL('../tamp/src/pages/OsitosWorld.js', import.meta.url), 'utf8');
  assert.match(source, /const TABS = \[\{ id:'mundo'.*\{ id:'historias'.*\{ id:'personajes'/);
  assert.match(source, /published\(world\.characters\)/);
  assert.match(source, /published\(world\.stories\)/);
  assert.match(source, /import\('\.\.\/data\/ositos-data\.archive\.js'\)/);
  assert.doesNotMatch(source, /from ['"]\.\.\/data\/ositos-data\.archive\.js['"]/);
});

test('la escritura y captura del catálogo activo siguen protegidas por admin', async () => {
  const source = await readFile(new URL('../tamp/src/services/db.service.js', import.meta.url), 'utf8');
  assert.match(source, /async function getOsitosWorldSnapshot\(\)\s*\{\s*await requireAdmin\(\)/);
  assert.match(source, /async function saveOsitosWorld\(data, snapshot\)\s*\{\s*await requireAdmin\(\)/);
  assert.match(source, /const OSITOS_WORLD_ID = 'ositos_world'/);
  assert.match(source, /const OSITOS_PROGRESS_TYPE = 'ositos_world_progress'/);
});
