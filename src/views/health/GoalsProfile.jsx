import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useStore } from '../../store.jsx';
import { Segmented, Select } from '../../components/ui.jsx';
import { cmToFtIn, ftInToCm, kgToLb, lbToKg } from './units.js';

const EMPTY = {
  sex: 'male', birthYear: '', heightCm: '', weightKg: '', activity: 'sedentary',
  units: 'metric', goalType: 'lose', targetWeightKg: '', kgPerMonth: '',
};
const ACTIVITY = [
  { id: 'sedentary', label: 'Mostly sitting' },
  { id: 'light', label: 'Light (exercise 1–3 days a week)' },
  { id: 'moderate', label: 'Moderate (3–5 days a week)' },
  { id: 'very', label: 'Very active (6–7 days a week)' },
];

const show = (n) => (n === '' || n == null ? '' : String(Math.round(n * 10) / 10));

// Keeps the typed text locally; the form always holds metric values, so switching units never drifts.
function NumberField({ label, value, onChange, toView = (v) => v, fromView = (v) => v }) {
  const [text, setText] = useState(() => (value === '' ? '' : show(toView(value))));
  return (
    <label className="fl"><span>{label}</span>
      <input className="field mono" type="number" step="any" min="0" value={text}
        onChange={(e) => { setText(e.target.value); onChange(e.target.value === '' ? '' : fromView(Number(e.target.value))); }} />
    </label>
  );
}

function HeightImperial({ value, onChange }) {
  const [t, setT] = useState(() => {
    if (value === '') return { ft: '', inch: '' };
    const { ft, inch } = cmToFtIn(value);
    return { ft: String(ft), inch: String(inch) };
  });
  const set = (k) => (e) => {
    const next = { ...t, [k]: e.target.value };
    setT(next);
    onChange(next.ft === '' ? '' : ftInToCm(next.ft, next.inch || 0));
  };
  return (
    <>
      <label className="fl"><span>Height (ft)</span><input className="field mono" type="number" min="0" value={t.ft} onChange={set('ft')} /></label>
      <label className="fl"><span>Height (in)</span><input className="field mono" type="number" min="0" step="any" value={t.inch} onChange={set('inch')} /></label>
    </>
  );
}

const Stat = ({ k, v, note }) => (
  <div className="stat"><div className="k">{k}</div><div className="v">{v}</div><div className="meta">{note}</div></div>
);

export default function GoalsProfile() {
  const { notify } = useStore();
  const [form, setForm] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.health.get()
      .then(({ profile }) => setForm(profile ? { ...EMPTY, ...profile } : EMPTY))
      .catch((e) => { setError(e.message); setForm(EMPTY); });
  }, []);

  // live preview, calculated in the main process so there is one copy of the formulas
  useEffect(() => {
    if (!form) return undefined;
    const required = [form.birthYear, form.heightCm, form.weightKg];
    if (form.goalType !== 'maintain') required.push(form.targetWeightKg, form.kgPerMonth);
    if (required.some((v) => v === '')) { setSummary(null); setError(''); return undefined; }
    let stale = false;
    const id = setTimeout(() => {
      api.health.preview(form)
        .then((s) => { if (!stale) { setSummary(s); setError(''); } })
        .catch((e) => { if (!stale) { setSummary(null); setError(e.message); } });
    }, 250);
    return () => { stale = true; clearTimeout(id); };
  }, [form]);

  if (!form) return null;

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const imperial = form.units === 'imperial';
  const wUnit = imperial ? 'lb' : 'kg';
  const weight = imperial ? { toView: kgToLb, fromView: lbToKg } : {};

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.health.save(form);
      setSummary(r.summary); setError(''); notify('Health profile saved');
    } catch (ex) { setError(ex.message); } finally { setBusy(false); }
  };

  return (
    <div className="page">
      {summary && (
        <div className="stats">
          <Stat k="BMI" v={summary.bmi} note={`${summary.bmiBand} · Asian action points 23 and 27.5`} />
          <Stat k="MAINTENANCE" v={summary.maintenance} note="kcal a day to stay the same" />
          <Stat k="DAILY TARGET" v={summary.target} note={`kcal (${summary.dailyChange > 0 ? '+' : ''}${summary.dailyChange})`} />
          <Stat k="EXPECTED PACE" v={`${show(imperial ? kgToLb(summary.expectedKgPerMonth) : summary.expectedKgPerMonth)} ${wUnit}`}
            note={summary.finishDate ? `a month · goal around ${summary.finishDate}` : 'a month'} />
        </div>
      )}
      {summary?.warnings.map((w) => <div key={w} className="err">{w}</div>)}

      <form className="card-s" onSubmit={save}>
        <h3>Your details</h3>
        <p>Estimates only. Check targets with your doctor, especially with high blood pressure or medication.</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <Segmented value={form.units} onChange={set('units')} options={[{ id: 'metric', label: 'kg / cm' }, { id: 'imperial', label: 'lb / ft' }]} />
          <Segmented value={form.sex} onChange={set('sex')} options={[{ id: 'male', label: 'Male' }, { id: 'female', label: 'Female' }]} />
        </div>
        <div className="grid2">
          <NumberField label="Birth year" value={form.birthYear} onChange={set('birthYear')} />
          <div className="fl"><span>Activity level</span><Select value={form.activity} options={ACTIVITY} onChange={set('activity')} /></div>
          {imperial
            ? <HeightImperial value={form.heightCm} onChange={set('heightCm')} />
            : <NumberField label="Height (cm)" value={form.heightCm} onChange={set('heightCm')} />}
          <NumberField key={`w-${form.units}`} label={`Current weight (${wUnit})`} value={form.weightKg} onChange={set('weightKg')} {...weight} />
        </div>

        <h3 style={{ margin: '22px 0 12px' }}>Your goal</h3>
        <Segmented value={form.goalType} onChange={set('goalType')}
          options={[{ id: 'lose', label: 'Lose' }, { id: 'maintain', label: 'Maintain' }, { id: 'gain', label: 'Gain' }]} />
        {form.goalType !== 'maintain' && (
          <div className="grid2" style={{ marginTop: 14 }}>
            <NumberField key={`t-${form.units}`} label={`Target weight (${wUnit})`} value={form.targetWeightKg} onChange={set('targetWeightKg')} {...weight} />
            <NumberField key={`m-${form.units}`} label={`Change per month (${wUnit})`} value={form.kgPerMonth} onChange={set('kgPerMonth')} {...weight} />
          </div>
        )}
        {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}
        <button className="btn primary" style={{ marginTop: 18 }} disabled={busy} type="submit">Save profile</button>
      </form>
    </div>
  );
}
