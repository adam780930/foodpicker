import { DAYS, MEALS } from './constants';

export const EMPTY_FORM = {
  name: '',
  cuisine: '',
  meals: [],
  days: DAYS,
  price: '',
  fastFood: false,
  tags: '',
  open: '',
  close: '',
};

/** @returns {string | null} why the form can't be saved yet */
export function formError({ name, meals, days, open, close }) {
  if (!name.trim()) return 'Enter a name';
  if (meals.length === 0) return 'Choose at least one meal';
  if (days.length === 0) return 'Choose at least one day';
  if (!open !== !close) return 'Enter both opening and closing times, or neither';
  return null;
}

function uniqueId(name, taken) {
  const base = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'place';
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/**
 * Turn valid form values into a list item, leaving out empty optional fields.
 * @param {typeof EMPTY_FORM} form
 * @param {string[]} takenIds
 * @param {string} [id] keep this id when editing
 * @returns {import('./constants').FoodOption}
 */
export function formToItem(form, takenIds, id) {
  const days = DAYS.filter((d) => form.days.includes(d));
  const tags = form.tags.split(',').map((t) => t.trim()).filter(Boolean);
  const item = {
    id: id ?? uniqueId(form.name.trim(), takenIds),
    name: form.name.trim(),
    meals: MEALS.filter((m) => form.meals.includes(m)),
    fastFood: form.fastFood,
  };
  if (form.cuisine.trim()) item.cuisine = form.cuisine.trim();
  if (days.length < DAYS.length) item.days = days;
  if (form.price) item.price = Number(form.price);
  if (tags.length) item.tags = tags;
  if (form.open && form.close) item.hours = days.map((day) => ({ day, open: form.open, close: form.close }));
  return item;
}

/** The reverse of formToItem. The form holds one set of times, which is all it ever writes. */
export function itemToForm(item) {
  return {
    name: item.name,
    cuisine: item.cuisine ?? '',
    meals: item.meals,
    days: item.days ?? DAYS,
    price: item.price ? String(item.price) : '',
    fastFood: Boolean(item.fastFood),
    tags: (item.tags ?? []).join(', '),
    open: item.hours?.[0]?.open ?? '',
    close: item.hours?.[0]?.close ?? '',
  };
}
