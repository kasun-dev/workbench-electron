import { useEffect, useState } from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../../api.js';
import { useStore } from '../../store.jsx';
import { Modal } from '../../components/ui.jsx';

const FIELDS = [
  ['kcal', 'Calories (kcal)'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)'], ['sodium', 'Sodium (mg)'],
];
const BADGE = { ai: 'AI', edited: 'Edited', manual: 'Manual' };
const blank = () => Object.fromEntries(FIELDS.map(([k]) => [k, '']));
const forPortion = (per100, key, grams) => Math.round((per100[key] * grams) / 100);

function FoodForm({ food, onClose, onSaved }) {
  const [name, setName] = useState(food?.name || '');
  const [preparation, setPreparation] = useState(food?.preparation || '');
  const [portion, setPortion] = useState(String(food?.portionGrams || 100));
  const [per100, setPer100] = useState(food ? { ...food.per100 } : blank());
  // what the AI last suggested, to tell "AI" apart from "Edited"
  const [ai, setAi] = useState(food?.source === 'ai' ? { ...food.per100 } : null);
  const [usedAi, setUsedAi] = useState(food ? food.source !== 'manual' : false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  const estimate = async () => {
    setBusy('ai'); setErr('');
    try {
      const r = await api.foods.estimate(name);
      setPer100(r.per100); setAi(r.per100); setUsedAi(true); setPreparation(r.preparation);
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };

  const submit = async (e) => {
    e.preventDefault(); setBusy('save'); setErr('');
    const unchanged = ai && FIELDS.every(([k]) => Number(per100[k]) === ai[k]);
    const source = !usedAi ? 'manual' : unchanged ? 'ai' : 'edited';
    try {
      await api.foods.save({ id: food?._id, name, preparation, portionGrams: portion, per100, source });
      onSaved();
    } catch (ex) { setErr(ex.message); setBusy(''); }
  };

  const grams = Number(portion) || 0;
  return (
    <Modal small onClose={onClose}>
      <form onSubmit={submit} style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ fontSize: 16 }}>{food ? 'Edit food' : 'Add food'}</h3>
        <label className="fl"><span>Food name</span>
          <input className="field" autoFocus maxLength={80} placeholder="e.g. Red rice, cooked" value={name}
            onChange={(e) => setName(e.target.value)} /></label>
        <button type="button" className="btn outline" disabled={!name.trim() || !!busy} onClick={estimate}>
          <Sparkles size={14} /> {busy === 'ai' ? 'Estimating…' : 'Estimate with AI'}
        </button>
        <label className="fl"><span>Preparation (check this matches how you eat it)</span>
          <input className="field" maxLength={80} value={preparation} onChange={(e) => setPreparation(e.target.value)} /></label>
        <span className="meta">Values per 100 g. Change any that look wrong; a packet label is better than an estimate.</span>
        <div className="grid2">
          {FIELDS.map(([k, label]) => (
            <label key={k} className="fl"><span>{label}</span>
              <input className="field mono" type="number" min="0" step="any" value={per100[k]}
                onChange={(e) => setPer100({ ...per100, [k]: e.target.value })} /></label>
          ))}
          <label className="fl"><span>Your usual portion (g)</span>
            <input className="field mono" type="number" min="1" step="any" value={portion} onChange={(e) => setPortion(e.target.value)} /></label>
        </div>
        {per100.kcal !== '' && grams > 0 && (
          <div>{grams} g = <b className="mono">{forPortion(per100, 'kcal', grams)} kcal</b></div>
        )}
        {err && <div className="err">{err}</div>}
        <button className="btn primary block" disabled={!!busy} type="submit">Save food</button>
      </form>
    </Modal>
  );
}

function FoodRow({ food, onEdit, onDelete }) {
  const [grams, setGrams] = useState(String(food.portionGrams));
  useEffect(() => setGrams(String(food.portionGrams)), [food.portionGrams]);
  const g = Number(grams) || 0;
  return (
    <tr>
      <td><b>{food.name}</b><div className="meta">{food.preparation}</div></td>
      <td><span className="food-badge">{BADGE[food.source]}</span></td>
      <td className="mono">{food.per100.kcal}</td>
      <td><input className="field mono food-grams" type="number" min="0" aria-label={`Grams of ${food.name}`} value={grams}
        onChange={(e) => setGrams(e.target.value)} /> g</td>
      <td className="mono"><b>{forPortion(food.per100, 'kcal', g)}</b></td>
      <td className="mono">{forPortion(food.per100, 'sodium', g)}</td>
      <td className="food-actions">
        <button className="icon-btn" title="Edit" onClick={onEdit}><Pencil size={13} /></button>
        <button className="icon-btn" title="Delete" onClick={onDelete}><Trash2 size={13} /></button>
      </td>
    </tr>
  );
}

export default function Foods() {
  const { run } = useFoodsRun();
  const [foods, setFoods] = useState(null);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new

  const load = () => run(async () => setFoods(await api.foods.list()));
  useEffect(() => { load(); }, []); // eslint-disable-line

  const remove = (food) => {
    if (!window.confirm(`Delete "${food.name}"?`)) return;
    run(async () => { await api.foods.delete(food._id); setFoods((f) => f.filter((x) => x._id !== food._id)); });
  };

  const shown = (foods || []).filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="page">
      <div style={{ display: 'flex', gap: 12 }}>
        <input className="field" style={{ maxWidth: 320 }} placeholder="Search foods" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary" style={{ marginLeft: 'auto' }} onClick={() => setEditing(null)}><Plus size={14} /> Add food</button>
      </div>
      <div className="card-s">
        {foods && !foods.length && <p>No foods yet. Add the things you eat most often.</p>}
        {!!foods?.length && (
          <table className="food-table">
            <thead><tr><th>Food</th><th>Source</th><th>kcal / 100 g</th><th>Portion</th><th>kcal</th><th>Sodium mg</th><th /></tr></thead>
            <tbody>{shown.map((f) => <FoodRow key={f._id} food={f} onEdit={() => setEditing(f)} onDelete={() => remove(f)} />)}</tbody>
          </table>
        )}
      </div>
      {editing !== undefined && (
        <FoodForm food={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); load(); }} />
      )}
    </div>
  );
}

function useFoodsRun() {
  const { notify } = useStore();
  return { run: async (fn) => { try { await fn(); } catch (e) { notify(e.message); } } };
}
