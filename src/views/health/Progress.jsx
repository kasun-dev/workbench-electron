import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../../api.js';
import { useStore } from '../../store.jsx';
import { shortDate, todayStr } from '../../lib.js';
import { kgToLb, lbToKg } from './units.js';

const ACTIVITIES = {
  walk_easy: 'Walking, easy', walk_brisk: 'Walking, brisk (about 5 km/h)', walk_fast: 'Walking, fast (about 6 km/h)',
  cycle: 'Cycling', run: 'Running', strength: 'Strength training', other: 'Other',
};
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const signed = (n) => `${n > 0 ? '+' : ''}${n}`;

export default function Progress() {
  const { notify } = useStore();
  const [data, setData] = useState(null);
  const [w, setW] = useState({ date: todayStr(), value: '' });
  const [x, setX] = useState({ date: todayStr(), activity: 'walk_brisk', minutes: '', kcal: '' });

  const act = async (fn) => {
    try { setData(await fn()); return true; } catch (e) { notify(e.message); return false; }
  };
  useEffect(() => { act(() => api.progress.get()); }, []); // eslint-disable-line

  if (!data) return null;
  const imperial = data.units === 'imperial';
  const unit = imperial ? 'lb' : 'kg';
  const show = (kg) => (kg == null ? '—' : round(imperial ? kgToLb(kg) : kg));
  const change = (kg) => (kg == null ? 'Need more weigh-ins' : `${signed(round(imperial ? kgToLb(kg) : kg, 2))} ${unit}`);

  const saveWeight = async (e) => {
    e.preventDefault();
    const weightKg = imperial ? lbToKg(Number(w.value)) : Number(w.value);
    if (await act(() => api.progress.saveWeight({ date: w.date, weightKg }))) setW({ ...w, value: '' });
  };
  const addExercise = async (e) => {
    e.preventDefault();
    if (await act(() => api.progress.addExercise(x))) setX({ ...x, minutes: '', kcal: '' });
  };

  const { today, week, month } = data.periods;
  const cols = [['Today', today], ['This week', week], ['This month', month]];
  const line = (label, fn) => <tr><td>{label}</td>{cols.map(([k, p]) => <td key={k} className="mono">{fn(p, k)}</td>)}</tr>;

  return (
    <div className="page">
      {data.lowIntake && <div className="err">Your average logged intake this week is below the safe minimum. Check that everything is logged; if it is, eat more and talk to your doctor.</div>}
      {data.suggestWeight != null && (
        <div className="meal-add">
          <span>Your weekly average is now {show(data.suggestWeight)} {unit}.</span>
          <button className="btn" onClick={() => act(() => api.progress.useAverageWeight())}>Update my daily target</button>
        </div>
      )}

      <div className="card-s">
        <h3>Targeted vs actual</h3>
        <p>Only completed days count toward deficits. A negative weight change means weight lost.</p>
        <table className="food-table">
          <thead><tr><th />{cols.map(([k]) => <th key={k}>{k}</th>)}</tr></thead>
          <tbody>
            {line('Days completed', (p) => p.days)}
            {line('Deficit (kcal)', (p) => (p.days ? p.deficit : '—'))}
            {line('Targeted deficit (kcal)', (p) => (p.days ? p.plannedDeficit : '—'))}
            {line('Targeted change', (p) => (p.days ? change(p.plannedKg) : '—'))}
            {line('Expected from what you logged', (p) => (p.days ? change(p.expectedKg) : '—'))}
            {line('Actual (7-day average)', (p, k) => (k === 'Today' ? '—' : change(p.actualKg)))}
          </tbody>
        </table>
      </div>

      <div className="card-s">
        <h3>Weight</h3>
        <p>7-day average: {show(data.average)} {unit}. Weigh at the same time of day, such as after waking.</p>
        <form className="meal-add" onSubmit={saveWeight}>
          <input className="field" style={{ width: 160 }} type="date" aria-label="Weigh-in date" max={todayStr()} value={w.date} onChange={(e) => setW({ ...w, date: e.target.value })} />
          <input className="field mono" style={{ width: 120 }} type="number" step="any" min="0" aria-label={`Weight in ${unit}`} placeholder={unit} value={w.value} onChange={(e) => setW({ ...w, value: e.target.value })} />
          <button className="btn" type="submit" disabled={!w.value}>Save weight</button>
        </form>
        {data.weights.map((r) => (
          <div key={r._id} className="meal-row">
            <span className="meal-name">{shortDate(r.date)}</span><span className="mono">{show(r.weightKg)} {unit}</span>
            <button className="icon-btn" title="Remove" onClick={() => act(() => api.progress.deleteWeight(r._id))}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>

      <div className="card-s">
        <h3>Exercise</h3>
        <p>Leave calories empty for an estimate. Adding exercise raises that day's deficit, not your food target.</p>
        {data.activity && data.activity !== 'sedentary' && (
          <div className="err" style={{ marginBottom: 10 }}>To avoid counting exercise twice, set Activity level to "Mostly sitting" in Goals &amp; profile if you log it here.</div>
        )}
        <form className="meal-add" onSubmit={addExercise}>
          <input className="field" style={{ width: 160 }} type="date" aria-label="Exercise date" max={todayStr()} value={x.date} onChange={(e) => setX({ ...x, date: e.target.value })} />
          <select className="field" style={{ width: 240 }} aria-label="Activity" value={x.activity} onChange={(e) => setX({ ...x, activity: e.target.value })}>
            {Object.entries(ACTIVITIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <input className="field mono" style={{ width: 100 }} type="number" min="1" aria-label="Minutes" placeholder="min" value={x.minutes} onChange={(e) => setX({ ...x, minutes: e.target.value })} />
          <input className="field mono" style={{ width: 120 }} type="number" min="0" aria-label="Calories burned" placeholder="kcal (auto)" value={x.kcal} onChange={(e) => setX({ ...x, kcal: e.target.value })} />
          <button className="btn" type="submit" disabled={!x.minutes}>Add</button>
        </form>
        {data.exercise.map((r) => (
          <div key={r._id} className="meal-row">
            <span className="meal-name">{shortDate(r.date)} · {ACTIVITIES[r.activity]} · {r.minutes} min</span><span className="mono">{r.kcal} kcal</span>
            <button className="icon-btn" title="Remove" onClick={() => act(() => api.progress.deleteExercise(r._id))}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>

      {!!data.rows.length && (
        <div className="card-s">
          <h3>Completed days this month</h3>
          <table className="food-table">
            <thead><tr><th>Date</th><th>Eaten</th><th>Exercise</th><th>Deficit</th><th>Targeted</th></tr></thead>
            <tbody>{data.rows.map((r) => (
              <tr key={r.date}><td>{shortDate(r.date)}</td><td className="mono">{r.eaten}</td><td className="mono">{r.burned}</td><td className="mono"><b>{r.deficit}</b></td><td className="mono">{r.planned}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
