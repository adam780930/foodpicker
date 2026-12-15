import { useEffect, useState } from 'react';
import { EMPTY_FORM, formError, formToItem, itemToForm } from '../domain/builder';
import { DAYS, MEALS } from '../domain/constants';
import { downloadList, listToJson } from '../domain/exportList';
import { mapsUrl } from '../domain/maps';
import { MAX_ITEMS, parseFoodList } from '../domain/schema';
import { loadDraft, saveDraft } from '../domain/storage';
import PlaceLink from './PlaceLink';

const btn =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-200';
const field =
  'w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal dark:border-stone-600 dark:bg-stone-900';
const panel = 'flex flex-col gap-3 rounded-xl border border-slate-200 bg-white/60 p-3 dark:border-stone-700 dark:bg-stone-900/60';

const capitalize = (s) => s[0].toUpperCase() + s.slice(1);

function Checks({ legend, values, selected, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {values.map((v) => (
          <label key={v} className="flex items-center gap-1 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-orange-500"
              checked={selected.includes(v)}
              onChange={(e) => onChange(e.target.checked ? [...selected, v] : selected.filter((x) => x !== v))}
            />
            {capitalize(v)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Build a list of restaurants by hand and export it as JSON. Independent of the picker's active list. */
export default function ListBuilder() {
  const [draft, setDraft] = useState(loadDraft);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const onInput = (key) => (e) => set(key)(e.target.value);
  const full = draft.items.length >= MAX_ITEMS;

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setError(null);
  }

  function submit(e) {
    e.preventDefault();
    const problem = formError(form);
    if (problem) return setError(problem);
    const item = formToItem(form, draft.items.map((i) => i.id), editingId ?? undefined);
    setDraft((d) => ({
      ...d,
      items: editingId ? d.items.map((i) => (i.id === editingId ? item : i)) : [...d.items, item],
    }));
    resetForm();
  }

  function exportDraft() {
    const list = { version: 1, name: draft.name.trim() || 'My list', items: draft.items };
    const checked = parseFoodList(listToJson(list)); // never export a file that import would reject
    if (!checked.ok) return setError(checked.errors.join('; '));
    setError(null);
    downloadList(list);
  }

  return (
    <div className="flex flex-col gap-6">
      <form aria-label={editingId ? 'Edit restaurant' : 'Add restaurant'} onSubmit={submit} noValidate className={panel}>
        <h2 className="font-semibold">{editingId ? 'Edit restaurant' : 'Add a restaurant'}</h2>
        <label className="text-sm font-semibold">
          Name
          <input className={field} value={form.name} onChange={onInput('name')} />
        </label>
        <Checks legend="Meals" values={MEALS} selected={form.meals} onChange={set('meals')} />
        <Checks legend="Days" values={DAYS} selected={form.days} onChange={set('days')} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm font-semibold">
            Cuisine
            <input className={field} value={form.cuisine} onChange={onInput('cuisine')} />
          </label>
          <label className="text-sm font-semibold">
            Price
            <select className={field} value={form.price} onChange={onInput('price')}>
              <option value="">Unknown</option>
              <option value="1">$</option>
              <option value="2">$$</option>
              <option value="3">$$$</option>
            </select>
          </label>
          <label className="text-sm font-semibold">
            Opens
            <input type="time" className={field} value={form.open} onChange={onInput('open')} />
          </label>
          <label className="text-sm font-semibold">
            Closes
            <input type="time" className={field} value={form.close} onChange={onInput('close')} />
          </label>
        </div>
        <p className="text-xs text-slate-500 dark:text-stone-400">
          Hours are optional and apply to every day ticked above.
        </p>
        <label className="text-sm font-semibold">
          Tags (comma separated)
          <input className={field} value={form.tags} onChange={onInput('tags')} />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="h-4 w-4 accent-orange-500"
            checked={form.fastFood}
            onChange={(e) => set('fastFood')(e.target.checked)}
          />
          Fast food
        </label>
        {error && (
          <p role="alert" className="rounded-lg bg-red-100 p-2 text-sm text-red-900 dark:bg-red-900/30 dark:text-red-200">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" className={btn} disabled={full && !editingId}>
            {editingId ? 'Save changes' : 'Add to list'}
          </button>
          {editingId && (
            <button type="button" className={btn} onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <section aria-label="Your list" className={panel}>
        <label className="text-sm font-semibold">
          List name
          <input
            className={field}
            placeholder="My list"
            value={draft.name}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          />
        </label>
        {draft.items.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-stone-400">No restaurants yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 text-sm dark:divide-stone-700">
            {draft.items.map((item) => (
              <li key={item.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1 break-words">
                  <span className="font-medium">
                    <PlaceLink href={mapsUrl(item)}>{item.name}</PlaceLink>
                  </span>
                  <span className="block text-slate-500 dark:text-stone-400">{item.meals.join(', ')}</span>
                </span>
                <button
                  type="button"
                  className={btn}
                  aria-label={`Edit ${item.name}`}
                  onClick={() => {
                    setForm(itemToForm(item));
                    setEditingId(item.id);
                    setError(null);
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={btn}
                  aria-label={`Remove ${item.name}`}
                  onClick={() => {
                    setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }));
                    if (item.id === editingId) resetForm();
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className={btn} disabled={draft.items.length === 0} onClick={exportDraft}>
          Export my list
        </button>
      </section>
    </div>
  );
}
