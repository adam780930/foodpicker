import { z } from 'zod';
import { DAYS, MEALS } from './constants';

export const MAX_ITEMS = 1000;
export const MAX_BYTES = 1_000_000;
const MAX_SHOWN_ERRORS = 5;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'expected a time like 09:30');
const hoursSchema = z.object({ day: z.enum(DAYS), open: time, close: time });

const optionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  cuisine: z.string().optional(),
  meals: z.array(z.enum(MEALS)).min(1),
  days: z.array(z.enum(DAYS)).optional(),
  fastFood: z.boolean().optional(),
  price: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  tags: z.array(z.string()).optional(),
  hours: z.array(hoursSchema).optional(),
  placeId: z.string().min(1).optional(), // Google place id, for exact map links
});

// Where a typed-area search was centred, so map links can start there.
const originSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  label: z.string().optional(), // the matched address, shown as the start point in Google Maps
  placeId: z.string().optional(),
});

// Unknown fields are stripped, so older app versions can read newer files.
export const foodListSchema = z
  .object({
    version: z.literal(1),
    name: z.string().optional(),
    origin: originSchema.optional(),
    items: z.array(optionSchema).min(1).max(MAX_ITEMS),
  })
  .superRefine((list, ctx) => {
    const seen = new Set();
    list.items.forEach((item, i) => {
      if (seen.has(item.id)) {
        ctx.addIssue({ code: 'custom', path: ['items', i, 'id'], message: `duplicate id "${item.id}"` });
      }
      seen.add(item.id);
    });
  });

function formatPath(path) {
  return path.reduce((acc, p) => (typeof p === 'number' ? `${acc}[${p}]` : acc ? `${acc}.${p}` : String(p)), '');
}

function capErrors(errors) {
  if (errors.length <= MAX_SHOWN_ERRORS) return errors;
  return [...errors.slice(0, MAX_SHOWN_ERRORS), `...and ${errors.length - MAX_SHOWN_ERRORS} more`];
}

/**
 * Validate a food list from JSON text or an already-parsed value.
 * @param {string | unknown} input
 * @returns {{ ok: true, data: import('./constants').FoodList } | { ok: false, errors: string[] }}
 */
export function parseFoodList(input) {
  let value = input;
  if (typeof input === 'string') {
    if (input.length > MAX_BYTES) return { ok: false, errors: ['File is too large (max 1 MB)'] };
    try {
      value = JSON.parse(input);
    } catch (e) {
      return { ok: false, errors: [`Not valid JSON: ${e.message}`] };
    }
  }
  const result = foodListSchema.safeParse(value);
  if (result.success) return { ok: true, data: result.data };
  const errors = result.error.issues.map((issue) => {
    const where = formatPath(issue.path);
    return where ? `${where}: ${issue.message}` : issue.message;
  });
  return { ok: false, errors: capErrors(errors) };
}
