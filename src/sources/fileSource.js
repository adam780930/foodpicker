import { MAX_BYTES, parseFoodList } from '../domain/schema';
import { SourceError } from './errors';

function readText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new SourceError('Could not read that file'));
    reader.readAsText(file);
  });
}

/**
 * @param {File} file
 * @returns {import('../domain/constants').FoodSource}
 */
export function createFileSource(file) {
  return {
    id: 'file',
    label: file.name,
    async load() {
      if (file.size > MAX_BYTES) throw new SourceError('File is too large (max 1 MB)');
      const parsed = parseFoodList(await readText(file));
      if (!parsed.ok) throw new SourceError(parsed.errors);
      return parsed.data;
    },
  };
}
