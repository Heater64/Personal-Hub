export function createOsitosViewState(current = {}, next = {}) {
  return {
    screen: next.screen ?? current.screen ?? 'explore',
    tab: next.tab ?? current.tab ?? 'mundo',
    selected: next.selected ?? '',
    storyId: next.storyId ?? '',
    chapterIndex: next.chapterIndex ?? 0,
    type: next.type ?? current.type ?? 'character',
    editId: next.editId ?? '',
  };
}
