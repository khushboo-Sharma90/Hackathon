import { useState, type FormEvent } from 'react';
import type { Point } from '../shared/types.ts';

interface ChecklistProps {
  points: Point[];
  disabled?: boolean;
  onEditDeliverable: (index: number, value: string) => void;
  onRemoveDeliverable: (index: number) => void;
  onAddDeliverable: (value: string) => void;
}

export function Checklist({
  points,
  disabled = false,
  onEditDeliverable,
  onRemoveDeliverable,
  onAddDeliverable,
}: ChecklistProps) {
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());
  const [newItem, setNewItem] = useState('');

  const confirmedDeliverables = points
    .map((point, index) => ({ point, index }))
    .filter(
      ({ point }) =>
        point.field === 'deliverables' &&
        point.status === 'confirmed' &&
        (point.value?.trim().length ?? 0) > 0,
    );

  function toggleChecked(index: number) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  function handleRemove(index: number) {
    setCheckedIds((prev) => {
      const next = new Set<number>();
      for (const id of prev) {
        if (id < index) next.add(id);
        else if (id > index) next.add(id - 1);
      }
      return next;
    });
    onRemoveDeliverable(index);
  }

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newItem.trim();
    if (!trimmed) return;
    onAddDeliverable(trimmed);
    setNewItem('');
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Deliverables checklist
        </h3>
        <span className="text-[11px] text-slate-500">Confirmed only</span>
      </div>

      {confirmedDeliverables.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
          No confirmed deliverables yet. Confirm a deliverable or add one below.
        </p>
      ) : (
        <ul className="space-y-2">
          {confirmedDeliverables.map(({ point, index }) => {
            const checked = checkedIds.has(index);
            return (
              <li
                key={`checklist-${index}`}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleChecked(index)}
                  aria-label={`Mark ${point.value ?? 'deliverable'} done`}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <input
                  type="text"
                  disabled={disabled}
                  value={point.value ?? ''}
                  onChange={(e) => onEditDeliverable(index, e.target.value)}
                  aria-label="Edit deliverable item"
                  className={`flex-1 bg-transparent text-sm disabled:cursor-not-allowed focus:outline-none focus:underline ${
                    checked ? 'line-through text-slate-400' : 'text-slate-800'
                  }`}
                />
                {point.editedByUser && (
                  <span className="hidden sm:inline text-[10px] font-medium text-indigo-600">
                    Edited
                  </span>
                )}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    aria-label={`Remove ${point.value ?? 'deliverable'}`}
                    className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!disabled && (
      <form onSubmit={handleAdd} className="flex gap-2 pt-1">
        <label htmlFor="add-deliverable" className="sr-only">
          Add confirmed deliverable
        </label>
        <input
          id="add-deliverable"
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Add confirmed deliverable..."
          className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
        />
        <button
          type="submit"
          disabled={!newItem.trim()}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          Add
        </button>
      </form>
      )}
    </div>
  );
}
