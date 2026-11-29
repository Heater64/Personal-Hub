import { ICON_SVGS } from './icons.js';

const MEMORY_TABS = [
  { id: 'galeria', label: 'Galería', icon: 'image', path: '/galeria' },
  { id: 'memes', label: 'Memes', icon: 'smile', path: '/memes' },
  { id: 'audios', label: 'Audios', icon: 'mic', path: '/audios' },
  { id: 'minecraft', label: 'Minecraft', icon: 'pickaxe', path: '/minecraft' },
];

export function memoriesShell(active, content) {
  const activeTab = MEMORY_TABS.find(tab => tab.id === active) || MEMORY_TABS[0];
  return `
    <div class="memories-shell" data-memories-active="${activeTab.id}">
      <header class="memories-header">
        <button type="button" class="memories-back" data-memories-back aria-label="Volver a El Rincón" title="Volver a El Rincón">${ICON_SVGS['chevron-left']}</button>
        <div class="memories-header__copy">
          <h1>Recuerdos</h1>
          <p>Todo lo que hemos vivido.</p>
        </div>
      </header>
      <nav class="memories-tabs" role="tablist" aria-label="Pestañas de Recuerdos">
        ${MEMORY_TABS.map(tab => `
          <button type="button" class="memories-tab${tab.id === activeTab.id ? ' is-active' : ''}" role="tab" id="memories-tab-${tab.id}" data-memories-tab="${tab.id}" aria-selected="${tab.id === activeTab.id}" aria-controls="memories-panel" tabindex="${tab.id === activeTab.id ? '0' : '-1'}">
            <span class="memories-tab__icon" aria-hidden="true">${ICON_SVGS[tab.icon]}</span><span>${tab.label}</span>
          </button>`).join('')}
      </nav>
      <div class="memories-panel" id="memories-panel" role="tabpanel" aria-labelledby="memories-tab-${activeTab.id}" tabindex="0">${content}</div>
    </div>`;
}

export function bindMemoriesShell(root, router) {
  if (!root) return;
  root.querySelector('[data-memories-back]')?.addEventListener('click', () => router.navigate('/rincon'));
  root.querySelectorAll('[data-memories-tab]').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = MEMORY_TABS.find(item => item.id === tab.dataset.memoriesTab);
      if (target) router.navigate(target.path);
    });
    tab.addEventListener('keydown', event => {
      const tabs = [...root.querySelectorAll('[data-memories-tab]')];
      const index = tabs.indexOf(tab);
      const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length
        : event.key === 'Home' ? 0
        : event.key === 'End' ? tabs.length - 1
        : -1;
      if (next < 0) return;
      event.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    });
  });
}
