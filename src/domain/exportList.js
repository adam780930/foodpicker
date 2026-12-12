/** @param {import('./constants').FoodList} list */
export function listToJson(list) {
  return JSON.stringify(list, null, 2) + '\n';
}

/** Trigger a browser download of the list as a .json file. */
export function downloadList(list) {
  const slug = (list.name ?? 'food-list').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'food-list';
  const url = URL.createObjectURL(new Blob([listToJson(list)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
