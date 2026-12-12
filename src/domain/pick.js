/**
 * Pick one option uniformly at random, skipping ids in `exclude`.
 * If everything is excluded, falls back to the full list.
 * `rng` must return a number in [0, 1) and defaults to Math.random.
 * @param {import('./constants').FoodOption[]} candidates
 * @param {() => number} [rng]
 * @param {string[]} [exclude]
 * @returns {import('./constants').FoodOption | null}
 */
export function pickRandom(candidates, rng = Math.random, exclude = []) {
  if (candidates.length === 0) return null;
  const filtered = candidates.filter((c) => !exclude.includes(c.id));
  const pool = filtered.length > 0 ? filtered : candidates;
  const index = Math.min(Math.floor(rng() * pool.length), pool.length - 1);
  return pool[index];
}

/**
 * Pick while preferring variety. Tries to avoid the current result AND recent picks;
 * if that leaves nothing, avoids only the current result; if that leaves nothing, picks anything.
 * @param {import('./constants').FoodOption[]} candidates
 * @param {() => number} rng
 * @param {{ currentId?: string, recentIds?: string[] }} [prefs]
 */
export function pickPreferred(candidates, rng = Math.random, { currentId, recentIds = [] } = {}) {
  const tiers = [[currentId, ...recentIds], [currentId]];
  for (const avoid of tiers) {
    const pool = candidates.filter((c) => !avoid.includes(c.id));
    if (pool.length > 0) return pickRandom(pool, rng);
  }
  return pickRandom(candidates, rng);
}
