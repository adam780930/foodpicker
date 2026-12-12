import sample from '../../data/restaurants.sample.json';

/** @type {import('../domain/constants').FoodList} */
export const sampleList = sample;

/** @type {import('../domain/constants').FoodSource} */
export const sampleSource = { id: 'sample', label: 'Sample list', load: async () => sampleList };
