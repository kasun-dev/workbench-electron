import { useState } from 'react';
import { Segmented, Topbar } from '../../components/ui.jsx';
import Day from './Day.jsx';
import Foods from './Foods.jsx';
import GoalsProfile from './GoalsProfile.jsx';
import Progress from './Progress.jsx';

const TABS = [
  { id: 'today', label: 'Today' }, { id: 'plan', label: 'Meal plan' },
  { id: 'progress', label: 'Progress' }, { id: 'foods', label: 'Foods' }, { id: 'goals', label: 'Goals & profile' },
];

// Personal Health stays self-contained: nothing here reads or writes work data.
export default function Health() {
  const [tab, setTab] = useState('today');
  return (
    <>
      <Topbar title="Personal Health">
        <Segmented value={tab} onChange={setTab} options={TABS} />
      </Topbar>
      <div className="view">
        {(tab === 'today' || tab === 'plan') && <Day key={tab} mode={tab} />}
        {tab === 'progress' && <Progress />}
        {tab === 'foods' && <Foods />}
        {tab === 'goals' && <GoalsProfile />}
      </div>
    </>
  );
}
