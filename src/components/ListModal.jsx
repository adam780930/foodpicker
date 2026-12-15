import { useEffect, useRef } from 'react';
import { LuDownload, LuX } from 'react-icons/lu';
import { DAYS } from '../domain/constants';
import { downloadList } from '../domain/exportList';
import { mapsUrl } from '../domain/maps';
import PlaceLink from './PlaceLink';

const capitalize = (s) => s[0].toUpperCase() + s.slice(1);
const dayText = (days) =>
  !days || days.length === DAYS.length ? 'Every day' : days.map(capitalize).join(', ');

/**
 * Everything in a food list, in a modal. A native <dialog> handles Escape and keeps focus inside.
 * @param {{ list: import('../domain/constants').FoodList, onClose: () => void }} props
 */
export default function ListModal({ list, onClose }) {
  const ref = useRef(null);
  const title = list.name ?? 'Untitled list';

  useEffect(() => {
    const dialog = ref.current;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', ''); // jsdom has no showModal
    document.body.style.overflow = 'hidden'; // keep the page behind from scrolling
    return () => {
      document.body.style.overflow = '';
      dialog.close?.();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()} // a click on the backdrop
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
    >
      <div className="flex max-h-[80vh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-stone-700">
          <h2 className="min-w-0 break-words font-semibold">
            {title} <span className="font-normal text-slate-500 dark:text-stone-400">· {list.items.length}</span>
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="shrink-0 rounded-full p-1.5 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-600"
          >
            <LuX aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        <ul className="divide-y divide-slate-200 overflow-y-auto overscroll-contain px-4 text-sm dark:divide-stone-700">
          {list.items.map((item) => (
            <li key={item.id} className="py-3">
              <p className="font-medium">
                <PlaceLink href={mapsUrl(item, list.origin)}>{item.name}</PlaceLink>
              </p>
              <p className="text-slate-600 dark:text-stone-300">
                {[item.cuisine, item.price && '$'.repeat(item.price), item.fastFood && 'Fast food']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="text-slate-500 dark:text-stone-400">
                {item.meals.map(capitalize).join(', ')} · {dayText(item.days)}
              </p>
            </li>
          ))}
        </ul>
        <footer className="border-t border-slate-200 p-4 dark:border-stone-700">
          <button
            type="button"
            onClick={() => downloadList(list)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <LuDownload aria-hidden="true" className="h-4 w-4" />
            Download JSON
          </button>
        </footer>
      </div>
    </dialog>
  );
}
