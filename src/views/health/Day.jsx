import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Trash2 } from 'lucide-react';
import { api } from '../../api.js';
import { useStore } from '../../store.jsx';
import { shortDate, todayStr } from '../../lib.js';

const SLOTS = [{ id: 'breakfast', label: 'Breakfast' }, { id: 'lunch', label: 'Lunch' }, { id: 'dinner', label: 'Dinner' }, { id: 'snack', label: 'Snacks' }];
const pad = (n) => String(n).padStart(2, '0');
const shift = (date, days) => {
  const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const kcal = (e) => Math.round((e.kcal100 * e.grams) / 100);

function EntryRow({ entry, locked, future, act }) {
  const [grams, setGrams] = useState(String(entry.grams));
  useEffect(() => setGrams(String(entry.grams)), [entry.grams]);
  const commit = () => {
    if (Number(grams) !== entry.grams) act(() => api.meals.update({ id: entry._id, grams })).then((ok) => { if (!ok) setGrams(String(entry.grams)); });
  };
  return (
    <div className={`meal-row ${entry.eaten ? 'eaten' : ''}`}>
      <input type="checkbox" aria-label={`Eaten: ${entry.name}`} checked={entry.eaten} disabled={locked || future}
        onChange={(e) => act(() => api.meals.update({ id: entry._id, eaten: e.target.checked }))} />
      <span className="meal-name">{entry.name}</span>
      <input className="field mono food-grams" type="number" min="1" aria-label={`Grams of ${entry.name}`} disabled={locked} value={grams}
        onChange={(e) => setGrams(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <span>g</span>
      <span className="mono meal-kcal">{kcal(entry)} kcal</span>
      <button className="icon-btn" title="Remove" disabled={locked} onClick={() => act(() => api.meals.delete(entry._id))}><Trash2 size={13} /></button>
    </div>
  );
}

function AddFood({ foods, date, slot, eatenDefault, act }) {
  const [foodId, setFoodId] = useState('');
  const [grams, setGrams] = useState('');
  const pick = (e) => {
    const food = foods.find((f) => f._id === e.target.value);
    setFoodId(e.target.value);
    setGrams(food ? String(food.portionGrams) : '');
  };
  const add = (e) => {
    e.preventDefault();
    act(() => api.meals.add({ date, slot, foodId, grams, eaten: eatenDefault })).then((ok) => { if (ok) { setFoodId(''); setGrams(''); } });
  };
  return (
    <form className="meal-add" onSubmit={add}>
      <select className="field" aria-label={`Add food to ${slot}`} value={foodId} onChange={pick}>
        <option value="">Add a saved food…</option>
        {foods.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
      </select>
      <input className="field mono food-grams" type="number" min="1" placeholder="g" aria-label="Grams" value={grams} onChange={(e) => setGrams(e.target.value)} />
      <button className="btn" type="submit" disabled={!foodId || !grams}>Add</button>
    </form>
  );
}

function EatingWindow({ start, end, onSaved }) {
  const { notify } = useStore();
  const [w, setW] = useState({ start, end });
  const save = async (next) => {
    try { await api.meals.window(next); setW(next); onSaved(); notify('Eating window saved'); } catch (e) { notify(e.message); }
  };
  return (
    <details className="card-s">
      <summary>Eating window (optional){start && ` · ${start}–${end}`}</summary>
      <div className="meal-add" style={{ marginTop: 12 }}>
        <input className="field" type="time" aria-label="Window start" value={w.start} onChange={(e) => setW({ ...w, start: e.target.value })} />
        <input className="field" type="time" aria-label="Window end" value={w.end} onChange={(e) => setW({ ...w, end: e.target.value })} />
        <button className="btn" onClick={() => save(w)}>Save</button>
        {start && <button className="btn" onClick={() => save({ start: '', end: '' })}>Remove</button>}
      </div>
    </details>
  );
}

// mode "today": tick what you ate (extra food counts as eaten). mode "plan": plan any day.
export default function Day({ mode }) {
  const { notify } = useStore();
  const plan = mode === 'plan';
  const [date, setDate] = useState(() => (plan ? shift(todayStr(), 1) : todayStr()));
  const [view, setView] = useState(null);
  const [foods, setFoods] = useState([]);
  const [copyFrom, setCopyFrom] = useState('');

  const load = useCallback(() => api.meals.day(date).then(setView).catch((e) => notify(e.message)), [date, notify]);
  useEffect(() => { setView(null); load(); }, [load]);
  useEffect(() => { api.foods.list().then(setFoods).catch((e) => notify(e.message)); }, [notify]);

  const act = async (fn) => {
    try { const v = await fn(); if (v?.date) setView(v); return true; } catch (e) { notify(e.message); return false; }
  };

  if (!view || view.date !== date) return null;
  const { entries, totals, complete, target } = view;
  const future = date > todayStr();

  const finish = () => {
    // a half-logged day would look like a large deficit
    if (target && totals.eatenKcal < target * 0.6
      && !window.confirm(`Only ${totals.eatenKcal} kcal is ticked, far below your ${target} kcal target. Is everything you ate logged?`)) return;
    act(() => api.meals.complete(date, true));
  };

  return (
    <div className="page">
      <div className="meal-add">
        <button className="icon-btn" title="Previous day" onClick={() => setDate(shift(date, -1))}><ChevronLeft size={14} /></button>
        <input className="field" style={{ width: 160 }} type="date" aria-label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className="icon-btn" title="Next day" onClick={() => setDate(shift(date, 1))}><ChevronRight size={14} /></button>
        <span className="meta">{date === todayStr() ? 'Today' : shortDate(date)}{complete && ' · Day complete'}</span>
        {!plan && (complete
          ? <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => act(() => api.meals.complete(date, false))}>Reopen day</button>
          : <button className="btn primary" style={{ marginLeft: 'auto' }} disabled={future} onClick={finish}>Day complete</button>)}
      </div>

      <div className="stats">
        <div className="stat"><div className="k">PLANNED</div><div className="v">{totals.plannedKcal}</div><div className="meta">kcal</div></div>
        <div className="stat"><div className="k">EATEN</div><div className="v">{totals.eatenKcal}</div><div className="meta">kcal ticked</div></div>
        <div className="stat"><div className="k">TARGET</div><div className="v">{target ?? '—'}</div>
          <div className="meta">{target == null ? 'set up Goals & profile' : `${Math.abs(target - (plan ? totals.plannedKcal : totals.eatenKcal))} ${target >= (plan ? totals.plannedKcal : totals.eatenKcal) ? 'left' : 'over'}`}</div></div>
        <div className="stat"><div className="k">SODIUM</div><div className="v">{totals.eatenSodium}</div><div className="meta">mg eaten · WHO limit 2000</div></div>
      </div>

      {!foods.length && <div className="meta">Add foods in the Foods tab first.</div>}
      {plan && !entries.length && !complete && (
        <div className="meal-add">
          <span className="meta">Copy the meals from</span>
          <input className="field" style={{ width: 160 }} type="date" aria-label="Copy from date" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} />
          <button className="btn" disabled={!copyFrom} onClick={() => act(() => api.meals.copy(copyFrom, date))}><Copy size={13} /> Copy</button>
        </div>
      )}

      {SLOTS.map((s) => (
        <div key={s.id} className="card-s">
          <h3>{s.label}</h3>
          {entries.filter((e) => e.slot === s.id).map((e) => <EntryRow key={e._id} entry={e} locked={complete} future={future} act={act} />)}
          {!complete && <AddFood foods={foods} date={date} slot={s.id} eatenDefault={!plan && !future} act={act} />}
        </div>
      ))}

      {plan && view.hasProfile && <EatingWindow start={view.eatStart} end={view.eatEnd} onSaved={load} />}
      {!plan && view.eatStart && <div className="meta">Eating window: {view.eatStart}–{view.eatEnd}</div>}
    </div>
  );
}
