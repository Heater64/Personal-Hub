import '../styles/ositos.css';
import { icon, toast } from '../components/ui.js';
import { buildVideoPlayer } from '../components/MediaLightbox.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { escapeHtml as e, safeUrl } from '../utils/escape.js';
import { userPrefKey } from '../utils/userStorage.js';
import { userStore } from '../stores/user.store.js';
import { db } from '../services/db.service.js';
import { emptyOsitosWorld, normalizeOsitosWorld, restoreConfirmedOsitosCharacters, makeOsitosId } from '../data/ositos-world.model.js';
import { createOsitosViewState } from './ositos/navigation.js';

const TABS = [{ id:'mundo', label:'Mundo', icon:'home' }, { id:'historias', label:'Historias', icon:'book' }, { id:'personajes', label:'Personajes', icon:'user' }];
const TYPES = { character:['characters','Personaje'], story:['stories','Historia'], saga:['sagas','Saga'], place:['places','Lugar'] };
const favKey = () => userPrefKey('ositosWorld.favorites');
const safe = value => safeUrl(value) || '';
const published = records => records.filter(item => item.status === 'published');
const art = (url, alt='') => safe(url) ? `<img src="${safe(url)}" alt="${e(alt)}" loading="lazy">` : '<span class="ow-art-placeholder" aria-hidden="true"><i></i></span>';
const empty = (title, copy) => `<div class="ow-empty"><span class="ow-empty__mark"></span><h3>${e(title)}</h3><p>${e(copy)}</p></div>`;

export function OsitosWorldPage(router) {
  const page = document.createElement('main'); page.className='ositos-world';
  let world=emptyOsitosWorld(), progress={}, favorites=new Set(), tab='mundo', screen='explore', query='', onlyFav=false;
  let selected='', storyId='', chapterIndex=0, snapshot=null, type='character', editId='', archive=null, error='', alive=true;
  try { const value=JSON.parse(localStorage.getItem(favKey())||'[]'); favorites=new Set(Array.isArray(value)?value:[]); } catch {}
  const records = key => world[TYPES[key][0]];
  const character = id => world.characters.find(item=>item.id===id);
  const story = id => world.stories.find(item=>item.id===id);
  const currentStory = () => story(storyId);
  const currentChapter = () => currentStory()?.chapters?.[chapterIndex];
  const header = (title, subtitle='', back=false, actions='') => renderPageHeader({ title, subtitle, back, backLabel:'Volver', actions:`${actions}${userStore.isAdmin&&screen!=='reader'?`<button type="button" class="icon-btn" data-studio aria-label="Abrir Estudio creativo" title="Estudio creativo">${icon('gear',19)}</button>`:''}`, className:'ow-header' });

  async function load() {
    try { const [data, reading]=await Promise.all([db.getOsitosWorld(),db.getOsitosWorldProgress()]); if(!alive)return; world=restoreConfirmedOsitosCharacters(data); progress=reading||{}; error=''; }
    catch(err) { error=err?.message||'No se pudo cargar el contenido.'; }
    if(alive) render();
  }
  function go(next) {
    const nextView=createOsitosViewState({screen,tab,selected,storyId,chapterIndex,type,editId},next);
    history.pushState({...(history.state||{}),__phInPage:true,__ositosView:nextView},'');
    ({screen,tab,selected,storyId,chapterIndex,type,editId}=nextView); render();
  }
  function setTab(value) { if(TABS.some(item=>item.id===value)&&(screen!=='explore'||tab!==value))go({screen:'explore',tab:value}); }
  function saveProgress() {
    const current=currentStory(), chapter=currentChapter(); if(!current||!chapter)return;
    progress={...progress,[current.id]:{chapterId:chapter.id,chapterIndex,updatedAt:Date.now()}};
    db.saveOsitosWorldProgress(progress).catch(()=>{});
  }
  function tabs() { return `<nav class="ow-tabs" role="tablist" aria-label="Secciones de OsitosWorld">${TABS.map(item=>`<button type="button" class="ow-tab${screen==='explore'&&tab===item.id?' is-active':''}" role="tab" aria-selected="${screen==='explore'&&tab===item.id}" data-tab="${item.id}">${icon(item.icon,18)}<span>${item.label}</span></button>`).join('')}</nav>`; }
  function hero() {
    const cover=safe(world.world.coverUrl);
    return `<section class="ow-hero">${cover?`<img class="ow-hero__art" src="${cover}" alt="Ilustración de OsitosWorld" fetchpriority="high">`:'<div class="ow-hero__art ow-hero__art--empty" aria-hidden="true"><i></i><b></b></div>'}<div class="ow-hero__copy"><p class="ow-eyebrow">UN UNIVERSO POR CONSTRUIR</p><h2>${e(world.world.name||'OsitosWorld')}</h2><p>${world.world.description?e(world.world.description):'Este espacio está listo para crecer cuando quieras.'}</p><div class="ow-hero__actions">${published(world.stories).length?'<button class="ow-button ow-button--primary" data-jump="historias">Explorar historias →</button>':''}${safe(world.world.introVideoUrl)?'<button class="ow-button ow-button--quiet" data-video>Ver introducción</button>':''}${!cover&&userStore.isAdmin?'<button class="ow-button ow-button--quiet" data-world>Configurar portada</button>':''}</div></div></section>`;
  }
  function characterCard(item) {
    const active=favorites.has(item.id);
    return `<article class="ow-character"><button type="button" class="ow-character__open" data-character="${e(item.id)}" aria-label="Abrir ${e(item.name)}"><span class="ow-character__art">${art(item.imageUrl,item.name)}</span><span class="ow-character__name">${e(item.name)}</span></button><button type="button" class="ow-favorite${active?' is-active':''}" data-favorite="${e(item.id)}" aria-label="${active?'Quitar de favoritos':'Añadir a favoritos'}" aria-pressed="${active}">${icon('heart',18)}</button></article>`;
  }
  function bookCard(item) { return `<button type="button" class="ow-book" data-story="${e(item.id)}" aria-label="Abrir ${e(item.title)}"><span class="ow-book__cover">${art(item.coverUrl)}</span><span class="ow-book__title">${e(item.title)}</span>${item.chapters.length?`<span class="ow-book__meta">${item.chapters.length} ${item.chapters.length===1?'capítulo':'capítulos'}</span>`:''}</button>`; }
  function worldView() {
    const chars=published(world.characters), stories=published(world.stories), places=published(world.places);
    return `${header('OsitosWorld','',true)}${hero()}<section class="ow-section"><div class="ow-section__heading"><h2>Personajes</h2>${chars.length?'<button class="ow-text-button" data-jump="personajes">Ver todos</button>':''}</div>${chars.length?`<div class="ow-featured">${chars.slice(0,4).map(characterCard).join('')}</div>`:empty('Aún no hay personajes publicados',userStore.isAdmin?'Puedes añadirlos desde el Estudio creativo.':'Este universo está creciendo.')}</section>
      <section class="ow-section"><div class="ow-section__heading"><h2>Historias</h2>${stories.length?'<button class="ow-text-button" data-jump="historias">Abrir biblioteca</button>':''}</div>${stories.length?`<div class="ow-books">${stories.slice(0,4).map(bookCard).join('')}</div>`:empty('La biblioteca está vacía',userStore.isAdmin?'Puedes crear una historia desde el Estudio.':'Aquí aparecerán los cuentos cuando estén listos.')}</section>
      ${places.length?`<section class="ow-section"><div class="ow-section__heading"><h2>Lugares</h2></div><div class="ow-places">${places.map(item=>`<article class="ow-place">${art(item.imageUrl,item.name)}<div><h3>${e(item.name)}</h3>${item.description?`<p>${e(item.description)}</p>`:''}</div></article>`).join('')}</div></section>`:''}`;
  }
  function charactersView() {
    const list=published(world.characters).filter(item=>(!onlyFav||favorites.has(item.id))&&(!query||`${item.name} ${item.role||''} ${item.description} ${item.personality||''}`.toLowerCase().includes(query.toLowerCase())));
    return `${header('Personajes','Una colección de personajes')}<div class="ow-controls"><label class="ow-search">${icon('search',17)}<input id="owSearch" type="search" value="${e(query)}" placeholder="Buscar personajes" aria-label="Buscar personajes"></label><div class="ow-filter" role="group" aria-label="Filtrar personajes"><button data-filter="all" class="${onlyFav?'':'is-active'}">Todos</button><button data-filter="favorites" class="${onlyFav?'is-active':''}">Favoritos</button></div></div>${list.length?`<div class="ow-character-grid">${list.map(characterCard).join('')}</div>`:empty(query?'Sin resultados':onlyFav?'Aún no hay favoritos':'Aún no hay personajes publicados',query?'Prueba con otro nombre.':userStore.isAdmin?'Añade contenido desde el Estudio creativo.':'Este universo está creciendo.')}${userStore.isAdmin?'<button class="ow-button ow-button--primary" data-new="character">Crear personaje</button>':''}`;
  }
  function storiesView() {
    const list=published(world.stories), resume=Object.entries(progress).map(([id,data])=>({item:story(id),data})).find(row=>row.item?.status==='published');
    const sagas=published(world.sagas).map(saga=>({saga,stories:list.filter(item=>item.sagaId===saga.id||saga.storyIds.includes(item.id))})).filter(group=>group.stories.length);
    const grouped=new Set(sagas.flatMap(group=>group.stories.map(item=>item.id))), independent=list.filter(item=>!grouped.has(item.id));
    return `${header('Historias','La biblioteca de OsitosWorld')}${resume?`<button class="ow-resume" data-resume="${e(resume.item.id)}"><span>${art(resume.item.coverUrl)}</span><span><small>CONTINUAR LEYENDO</small><strong>${e(resume.item.title)}</strong><span>Capítulo ${(Number(resume.data.chapterIndex)||0)+1}</span></span>→</button>`:''}${sagas.map(group=>`<section class="ow-section"><div class="ow-section__heading"><h2>${e(group.saga.title)}</h2></div>${group.saga.description?`<p class="ow-saga-description">${e(group.saga.description)}</p>`:''}<div class="ow-books">${group.stories.map(bookCard).join('')}</div></section>`).join('')}${independent.length?`<section class="ow-section">${sagas.length?'<div class="ow-section__heading"><h2>Historias independientes</h2></div>':''}<div class="ow-books">${independent.map(bookCard).join('')}</div></section>`:''}${list.length? '':empty('La biblioteca está vacía',userStore.isAdmin?'Puedes empezar una historia desde el Estudio creativo.':'Los cuentos aparecerán aquí cuando estén listos.')}${userStore.isAdmin?'<button class="ow-button ow-button--primary" data-new="story">Crear historia</button>':''}`;
  }
  function characterDetail() {
    const item=character(selected); if(!item||item.status!=='published')return `${header('Personaje','',true)}${empty('Personaje no disponible','Puede que se haya archivado.')}`;
    const related=item.relationships.map(rel=>({rel,person:character(rel.characterId)})).filter(row=>row.person?.status==='published'), linked=item.storyIds.map(story).filter(row=>row?.status==='published');
    const roleLabel={heroe:'Héroe',villano:'Villano',aliado:'Aliado'}[item.role]||'';
    const friends=(item.friends||[]).map(name=>world.characters.find(candidate=>candidate.name===name&&candidate.status==='published')).filter(Boolean);
    return `${header(item.name,'',true)}<article class="ow-detail"><div class="ow-detail__portrait">${art(item.imageUrl,item.name)}</div><div class="ow-detail__copy"><h2>${e(item.name)}</h2>${roleLabel?`<p class="ow-eyebrow">${e(item.emoji||'')} ${roleLabel}</p>`:''}${item.description?`<section><h3>Descripción</h3><p>${e(item.description)}</p></section>`:''}${item.story?`<section><h3>Historia</h3><p>${e(item.story)}</p></section>`:''}${item.personality?`<section><h3>Personalidad</h3><p>${e(item.personality)}</p></section>`:''}${item.curiosities?`<section><h3>Un detalle suyo</h3><p>${e(item.curiosities)}</p></section>`:''}${item.home?`<section><h3>Vive en</h3><p>${e(item.home)}</p></section>`:''}${friends.length?`<section><h3>Amistades</h3>${friends.map(person=>`<button class="ow-related" data-character="${e(person.id)}">${art(person.imageUrl)}${e(person.name)}</button>`).join('')}</section>`:''}${related.length?`<section><h3>Relaciones</h3>${related.map(row=>`<button class="ow-related" data-character="${e(row.person.id)}">${art(row.person.imageUrl)}${e(row.person.name)}${row.rel.label?` · ${e(row.rel.label)}`:''}</button>`).join('')}</section>`:''}${linked.length?`<section><h3>Aparece en</h3><div class="ow-books">${linked.map(bookCard).join('')}</div></section>`:''}${item.illustrations.some(safe)?`<section><h3>Ilustraciones</h3><div class="ow-gallery">${item.illustrations.filter(safe).map(src=>`<img src="${safe(src)}" alt="Ilustración de ${e(item.name)}" loading="lazy">`).join('')}</div></section>`:''}<button class="ow-fav-detail" data-favorite="${e(item.id)}">${icon('heart',18)} ${favorites.has(item.id)?'Quitar de favoritos':'Añadir a favoritos'}</button></div></article>`;
  }
  function storyDetail() {
    const item=currentStory(); if(!item||item.status!=='published')return `${header('Historia','',true)}${empty('Historia no disponible','Puede que se haya archivado.')}`;
    const chars=item.characterIds.map(character).filter(row=>row?.status==='published'), index=Number(progress[item.id]?.chapterIndex)||0;
    return `${header(item.title,'',true)}<article class="ow-story-detail"><div class="ow-story-detail__cover">${art(item.coverUrl)}</div><div class="ow-story-detail__copy"><h2>${e(item.title)}</h2>${item.synopsis?`<p>${e(item.synopsis)}</p>`:''}${item.chapters.length?`<button class="ow-button ow-button--primary" data-read="${e(item.id)}">${index?'Continuar leyendo':'Leer historia'}</button><section class="ow-chapter-index"><h3>Capítulos</h3><ol>${item.chapters.map((ch,i)=>`<li><button data-read="${e(item.id)}" data-chapter="${i}"><span>${String(i+1).padStart(2,'0')}</span>${e(ch.title)}</button></li>`).join('')}</ol></section>`:empty('Esta historia aún no tiene capítulos','El contenido se está preparando.')}${chars.length?`<section><h3>Personajes</h3>${chars.map(row=>`<button class="ow-related" data-character="${e(row.id)}">${art(row.imageUrl)}${e(row.name)}</button>`).join('')}</section>`:''}</div></article>`;
  }
  function readerView() {
    const item=currentStory(), ch=currentChapter(); if(!item||!ch||item.status!=='published')return `${header('Lector','',true)}${empty('Capítulo no disponible','Puede que se haya archivado.')}`;
    const percent=Math.round((chapterIndex+1)/item.chapters.length*100);
    return `<div class="ow-reader-top"><button data-back-screen>${icon('arrow-left',19)} ${e(item.title)}</button><span>Capítulo ${chapterIndex+1} de ${item.chapters.length}</span></div><div class="ow-reader-progress" role="progressbar" aria-label="Progreso de lectura" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div><article class="ow-reader"><p class="ow-eyebrow">${e(item.title)} · CAPÍTULO ${chapterIndex+1}</p><h1>${e(ch.title)}</h1>${safe(ch.illustrationUrl)?`<img class="ow-reader__illustration" src="${safe(ch.illustrationUrl)}" alt="" loading="lazy">`:''}<div class="ow-reader__body">${ch.content.split(/\n\s*\n/).map(text=>`<p>${e(text).replace(/\n/g,'<br>')}</p>`).join('')}</div><nav class="ow-reader-nav">${chapterIndex?'<button class="ow-button ow-button--quiet" data-step="-1">Capítulo anterior</button>':'<span></span>'}${chapterIndex+1<item.chapters.length?'<button class="ow-button ow-button--primary" data-step="1">Siguiente capítulo</button>':'<button class="ow-button ow-button--primary" data-back-screen>Terminar lectura</button>'}</nav></article>`;
  }

  function studioView() {
    if(!userStore.isAdmin)return `${header('Estudio','',true)}${empty('Acceso restringido','Solo la cuenta administradora puede gestionar este contenido.')}`;
    return `${header('Estudio creativo','Gestiona el contenido de OsitosWorld',true)}<p class="ow-studio-note">Los registros nuevos empiezan como borrador. Solo el contenido publicado aparece en las pantallas públicas.</p><section class="ow-studio-group"><h2>Contenido</h2>${Object.entries(TYPES).map(([key,[collection,label]])=>`<div class="ow-studio-row"><span><strong>${label}</strong><small>${world[collection].length} registros</small></span><button class="ow-button ow-button--quiet" data-manage="${key}">Gestionar</button><button class="ow-button ow-button--small" data-new="${key}" aria-label="Crear ${label.toLowerCase()}">${icon('plus',17)}</button></div>`).join('')}<div class="ow-studio-row"><span><strong>Portada y vídeo</strong><small>Configuración del mundo</small></span><button class="ow-button ow-button--quiet" data-world>Editar</button></div><div class="ow-studio-row"><span><strong>Archivo heredado</strong><small>Origen pendiente de revisión</small></span><button class="ow-button ow-button--quiet" data-archive>Revisar</button></div></section>`;
  }
  const field=(name,label,value='',long=false,required=false)=>`<label class="ow-field${long?' ow-field--wide':''}"><span>${label}</span>${long?`<textarea name="${name}" rows="${name==='chapters'?9:4}" ${required?'required':''}>${e(value||'')}</textarea>`:`<input name="${name}" value="${e(value||'')}" ${required?'required':''}>`}</label>`;
  const uploadField=()=>`<label class="ow-field ow-field--wide"><span>Subir ilustración opcional</span><input type="file" name="upload" accept="image/*"><small>Almacenamiento compartido de la galería · máximo 5 MB</small></label>`;
  function editorView() {
    if(!userStore.isAdmin||!snapshot)return studioView();
    const isWorld=type==='world', existing=isWorld?world.world:records(type).find(row=>row.id===editId), data=existing||{}, isEdit=!isWorld&&!!existing;
    let fields='';
    if(isWorld)fields=`${field('name','Nombre',data.name||'OsitosWorld',false,true)}${field('coverUrl','URL de portada',data.coverUrl)}${field('description','Descripción',data.description,true)}${field('introVideoUrl','URL del vídeo de introducción',data.introVideoUrl)}`;
    if(type==='character')fields=`${field('name','Nombre',data.name,false,true)}${field('imageUrl','URL de ilustración principal',data.imageUrl)}${field('description','Descripción',data.description,true)}${field('story','Historia',data.story,true)}${field('personality','Personalidad',data.personality,true)}${field('illustrations','URLs de ilustraciones (una por línea)',(data.illustrations||[]).join('\n'),true)}${field('relationships','Relaciones JSON [{"characterId":"...","label":"..."}]',JSON.stringify(data.relationships||[],null,2),true)}${field('storyIds','IDs de historias separados por comas',(data.storyIds||[]).join(', '))}${uploadField()}`;
    if(type==='story')fields=`${field('title','Título',data.title,false,true)}${field('coverUrl','URL de portada',data.coverUrl)}${field('synopsis','Sinopsis',data.synopsis,true)}${field('sagaId','ID de saga (opcional)',data.sagaId)}${field('characterIds','IDs de personajes separados por comas',(data.characterIds||[]).join(', '))}${field('chapters','Capítulos JSON: [{"id":"...","title":"...","content":"...","illustrationUrl":"..."}]',JSON.stringify(data.chapters||[],null,2),true,true)}${uploadField()}`;
    if(type==='saga')fields=`${field('title','Nombre',data.title,false,true)}${field('coverUrl','URL de portada',data.coverUrl)}${field('description','Descripción',data.description,true)}${field('storyIds','IDs de historias separados por comas',(data.storyIds||[]).join(', '))}${uploadField()}`;
    if(type==='place')fields=`${field('name','Nombre',data.name,false,true)}${field('imageUrl','URL de ilustración',data.imageUrl)}${field('description','Descripción',data.description,true)}${uploadField()}`;
    return `${header(isWorld?'Portada y vídeo':`${isEdit?'Editar':'Crear'} ${TYPES[type][1]}`,'',true)}<form id="owEditor" class="ow-editor" data-type="${type}" data-id="${e(editId)}"><div class="ow-form-grid">${fields}</div><p class="ow-editor__status">${isWorld?'Configuración del mundo':`Estado actual: ${e(data.status||'borrador')}${isEdit?'':' · se guardará como borrador'}`}</p><div class="ow-editor__actions"><button class="ow-button ow-button--primary" type="submit" data-status="draft">Guardar borrador</button>${isWorld?'':`<button class="ow-button ow-button--quiet" type="submit" data-status="published">${data.status==='published'?'Guardar cambios publicados':'Publicar'}</button>${isEdit?'<button class="ow-button ow-button--danger" type="button" data-archive-record>Archivar</button>':''}`}</div><p class="ow-save-message" aria-live="polite"></p></form>`;
  }
  function listView() {
    const [key,label]=TYPES[type], items=world[key];
    return `${header(`${label}s`,'Incluye borradores, publicados y archivados',true)}<div class="ow-studio-list">${items.length?items.map(item=>`<article class="ow-studio-item"><span class="ow-studio-item__thumb">${art(item.imageUrl||item.coverUrl)}</span><span><strong>${e(item.name||item.title)}</strong><small>${e(item.status)} · ID ${e(item.id)}${type==='story'?` · ${item.chapters.length} capítulos`:''}</small></span><button class="ow-button ow-button--quiet" data-edit="${e(item.id)}">Editar</button></article>`).join(''):empty('Aún no hay registros','Crea el primero cuando quieras.')}</div><button class="ow-button ow-button--primary" data-new="${type}">Crear ${label.toLowerCase()}</button>`;
  }
  function archiveView() {
    if(!archive)return `${header('Archivo heredado','',true)}${empty('Cargando archivo','El catálogo se carga únicamente al abrir esta revisión.')}`;
    return `${header('Archivo heredado','Origen sin verificar; oculto en las pantallas públicas',true)}<p class="ow-studio-note">Se conservan datos y referencias multimedia para revisión. No se han borrado.</p><div class="ow-archive-counts"><span>${archive.CHARACTERS.length} personajes</span><span>${archive.WORLD_PLACES.length} lugares</span><span>${archive.SAGAS.length} sagas</span><span>1 vídeo</span></div><section class="ow-archive-section"><h2>Vídeo de introducción</h2><p><a href="${safe(archive.LEGACY_INTRO_VIDEO_URL)}" target="_blank" rel="noopener noreferrer">Abrir el vídeo archivado</a></p></section>${['CHARACTERS','WORLD_PLACES','SAGAS'].map(key=>`<section class="ow-archive-section"><h2>${key==='CHARACTERS'?'Personajes':key==='WORLD_PLACES'?'Lugares':'Sagas'}</h2>${archive[key].map(item=>`<details><summary>${e(item.name||item.title)}</summary><pre>${e(JSON.stringify(item,null,2))}</pre></details>`).join('')}</section>`)}`;
  }
  function render() {
    if(!alive)return;
    let view=error?`${header('OsitosWorld')}<div class="ow-error" role="alert">${e(error)} <button class="ow-text-button" data-retry>Reintentar</button></div>`:
      screen==='explore'?(tab==='mundo'?worldView():tab==='historias'?storiesView():charactersView()):
      screen==='character'?characterDetail():screen==='story'?storyDetail():screen==='reader'?readerView():
      screen==='studio'?studioView():screen==='studio-edit'?editorView():screen==='studio-list'?listView():screen==='archive'?archiveView():'';
    page.innerHTML=`${tabs()}<div class="ow-content">${view}</div>`;
    bind();
  }
  async function enterStudio() { if(!userStore.isAdmin)return; try { snapshot=await db.getOsitosWorldSnapshot(); go({screen:'studio'}); } catch(err) { toast(err?.message||'No se pudo abrir el estudio.'); } }
  async function openArchive() { archive=null; go({screen:'archive'}); try { archive=await import('../data/ositos-data.archive.js'); if(alive&&screen==='archive')render(); } catch { toast('No se pudo abrir el archivo.'); } }
  function startReader(id,index) { const item=story(id); if(!item||item.status!=='published'||!item.chapters.length)return; storyId=id; chapterIndex=Number.isInteger(index)?Math.max(0,Math.min(index,item.chapters.length-1)):Math.min(progress[id]?.chapterIndex||0,item.chapters.length-1); saveProgress(); go({screen:'reader',storyId:id,chapterIndex}); }
  async function saveEditor(form,status) {
    if(!userStore.isAdmin||!snapshot)return;
    const feedback=form.querySelector('.ow-save-message'), submit=form.querySelector('[type=submit]'), values=new FormData(form), targetType=form.dataset.type;
    try {
      let record;
      if(targetType==='world')record={name:String(values.get('name')||'').trim(),description:String(values.get('description')||'').trim(),coverUrl:String(values.get('coverUrl')||'').trim(),introVideoUrl:String(values.get('introVideoUrl')||'').trim()};
      else {
        const previous=records(targetType).find(row=>row.id===form.dataset.id);
        record={...(previous||{}),id:previous?.id||makeOsitosId(targetType),status:previous?.status||'draft'};
        if(targetType==='character')Object.assign(record,{name:String(values.get('name')||'').trim(),imageUrl:String(values.get('imageUrl')||'').trim(),description:String(values.get('description')||'').trim(),story:String(values.get('story')||'').trim(),personality:String(values.get('personality')||'').trim(),illustrations:String(values.get('illustrations')||'').split('\n').map(x=>x.trim()).filter(Boolean),relationships:JSON.parse(String(values.get('relationships')||'[]')),storyIds:String(values.get('storyIds')||'').split(',').map(x=>x.trim()).filter(Boolean)});
        if(targetType==='story')Object.assign(record,{title:String(values.get('title')||'').trim(),coverUrl:String(values.get('coverUrl')||'').trim(),synopsis:String(values.get('synopsis')||'').trim(),sagaId:String(values.get('sagaId')||'').trim(),characterIds:String(values.get('characterIds')||'').split(',').map(x=>x.trim()).filter(Boolean),chapters:JSON.parse(String(values.get('chapters')||'[]'))});
        if(targetType==='saga')Object.assign(record,{title:String(values.get('title')||'').trim(),coverUrl:String(values.get('coverUrl')||'').trim(),description:String(values.get('description')||'').trim(),storyIds:String(values.get('storyIds')||'').split(',').map(x=>x.trim()).filter(Boolean)});
        if(targetType==='place')Object.assign(record,{name:String(values.get('name')||'').trim(),imageUrl:String(values.get('imageUrl')||'').trim(),description:String(values.get('description')||'').trim()});
        if(!record.name&&!record.title)throw new Error('Escribe un nombre o título.');
        if(targetType==='story'&&(!Array.isArray(record.chapters)||record.chapters.some(ch=>!ch.id||!ch.title||!ch.content)))throw new Error('Cada capítulo requiere id, título y contenido.');
        if(targetType==='character'&&!Array.isArray(record.relationships))throw new Error('Las relaciones deben ser una lista JSON.');
        record.status=status;
      }
      const file=values.get('upload'); if(file instanceof File&&file.size){const [uploaded]=await db.uploadGalleryPhotos([file]);if(targetType==='world')record.coverUrl=uploaded;else if(['character','place'].includes(targetType))record.imageUrl=uploaded;else record.coverUrl=uploaded;}
      const next=normalizeOsitosWorld(world);
      if(targetType==='world')next.world=record;else {const key=TYPES[targetType][0],at=next[key].findIndex(row=>row.id===record.id);if(at<0)next[key].push(record);else next[key][at]=record;}
      submit.disabled=true; feedback.textContent='Guardando…'; await db.saveOsitosWorld(next,snapshot); world=next; snapshot=await db.getOsitosWorldSnapshot(); toast('Cambios guardados'); go({screen:targetType==='world'?'studio':'studio-edit',editId:record.id||''});
    } catch(err) { feedback.textContent=err?.message||'No se pudieron guardar los cambios.'; submit.disabled=false; }
  }

  function bind() {
    page.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',()=>setTab(button.dataset.tab)));
    page.querySelector('[data-studio]')?.addEventListener('click',enterStudio);
    page.querySelectorAll('[data-jump]').forEach(button=>button.addEventListener('click',()=>setTab(button.dataset.jump)));
    page.querySelectorAll('[data-character]').forEach(button=>button.addEventListener('click',()=>go({screen:'character',selected:button.dataset.character})));
    page.querySelectorAll('[data-story]').forEach(button=>button.addEventListener('click',()=>go({screen:'story',storyId:button.dataset.story})));
    page.querySelectorAll('[data-favorite]').forEach(button=>button.addEventListener('click',event=>{event.stopPropagation();const id=button.dataset.favorite;favorites.has(id)?favorites.delete(id):favorites.add(id);try{localStorage.setItem(favKey(),JSON.stringify([...favorites]));}catch{}render();}));
    page.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{onlyFav=button.dataset.filter==='favorites';render();}));
    page.querySelector('#owSearch')?.addEventListener('input',event=>{query=event.target.value;const at=event.target.selectionStart;render();const input=page.querySelector('#owSearch');input?.focus();input?.setSelectionRange(at,at);});
    page.querySelectorAll('[data-read]').forEach(button=>button.addEventListener('click',()=>startReader(button.dataset.read,button.dataset.chapter===undefined?undefined:Number(button.dataset.chapter))));
    page.querySelector('[data-resume]')?.addEventListener('click',event=>startReader(event.currentTarget.dataset.resume));
    page.querySelectorAll('[data-step]').forEach(button=>button.addEventListener('click',()=>{const next=Math.max(0,Math.min(currentStory().chapters.length-1,chapterIndex+Number(button.dataset.step)));const current=currentStory(),chapter=current.chapters[next];progress={...progress,[current.id]:{chapterId:chapter.id,chapterIndex:next,updatedAt:Date.now()}};db.saveOsitosWorldProgress(progress).catch(()=>{});go({screen:'reader',storyId,chapterIndex:next});}));
    page.querySelectorAll('[data-back-screen]').forEach(button=>button.addEventListener('click',()=>router.back('/ositos')));
    page.querySelectorAll('[data-back]').forEach(button=>button.addEventListener('click',()=>router.back('/rincon')));
    page.querySelector('[data-video]')?.addEventListener('click',()=>{const dialog=document.createElement('dialog');dialog.className='ow-video-dialog';dialog.innerHTML=`<button aria-label="Cerrar">${icon('x',19)}</button>`;dialog.append(buildVideoPlayer({src:safe(world.world.introVideoUrl),autoplay:true,loop:false}).wrap);page.append(dialog);dialog.querySelector('button').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();});
    page.querySelectorAll('[data-new]').forEach(button=>button.addEventListener('click',async()=>{if(!userStore.isAdmin)return;if(!snapshot)snapshot=await db.getOsitosWorldSnapshot();go({screen:'studio-edit',type:button.dataset.new,editId:''});}));
    page.querySelectorAll('[data-manage]').forEach(button=>button.addEventListener('click',()=>go({screen:'studio-list',type:button.dataset.manage})));
    page.querySelector('[data-world]')?.addEventListener('click',async()=>{if(!snapshot)snapshot=await db.getOsitosWorldSnapshot();go({screen:'studio-edit',type:'world',editId:''});});
    page.querySelector('[data-archive]')?.addEventListener('click',openArchive);
    page.querySelectorAll('[data-edit]').forEach(button=>button.addEventListener('click',()=>go({screen:'studio-edit',editId:button.dataset.edit})));
    page.querySelector('[data-retry]')?.addEventListener('click',load);
    page.querySelector('#owEditor')?.addEventListener('input',event=>{event.currentTarget.dataset.dirty='true';});
    page.querySelector('#owEditor')?.addEventListener('submit',event=>{event.preventDefault();saveEditor(event.currentTarget,event.submitter?.dataset.status||'draft');});
    page.querySelector('[data-archive-record]')?.addEventListener('click',async event=>{if(!userStore.isAdmin||!snapshot)return;const next=normalizeOsitosWorld(world),key=TYPES[type][0],record=next[key].find(row=>row.id===editId);if(!record)return;record.status='archived';event.currentTarget.disabled=true;try{await db.saveOsitosWorld(next,snapshot);world=next;snapshot=await db.getOsitosWorldSnapshot();toast('Contenido archivado');render();}catch(err){event.currentTarget.disabled=false;toast(err?.message||'No se pudo archivar.');}});
  }

  const onPopState=event=>{const form=page.querySelector('#owEditor');if(form?.dataset.dirty==='true'){if(!window.confirm('Hay cambios sin guardar. ¿Quieres salir sin guardarlos?')){history.forward();return;}form.dataset.dirty='false';}const previous=event.state?.__ositosView;if(previous){({screen,tab,selected,storyId,chapterIndex,type,editId}=previous);render();}};
  const guardUnsaved=event=>{
    const form=page.querySelector('#owEditor'); if(form?.dataset.dirty!=='true')return;
    const target=event.target.closest?.('button,a'); if(!target||target.closest('#owEditor'))return;
    if(window.confirm('Hay cambios sin guardar. ¿Quieres salir sin guardarlos?'))form.dataset.dirty='false';
    else { event.preventDefault(); event.stopImmediatePropagation(); }
  };
  const beforeUnload=event=>{if(page.querySelector('#owEditor')?.dataset.dirty==='true'){event.preventDefault();event.returnValue='';}};
  document.addEventListener('click',guardUnsaved,true);
  window.addEventListener('beforeunload',beforeUnload);
  window.addEventListener('popstate',onPopState);
  page.cleanup=()=>{alive=false;document.removeEventListener('click',guardUnsaved,true);window.removeEventListener('beforeunload',beforeUnload);window.removeEventListener('popstate',onPopState);};
  history.replaceState({...history.state,__ositosView:{screen,tab,selected,storyId,chapterIndex,type,editId}},'');
  page.innerHTML=`${tabs()}<div class="ow-content"><div class="ow-loading" role="status">Cargando OsitosWorld…</div></div>`;
  load();
  return page;
}
