import { useState } from 'react';
import { Segmented, Topbar } from '../../components/ui.jsx';
import Foods from './Foods.jsx';
import GoalsProfile from './GoalsProfile.jsx';

const TABS = [{ id: 'foods', label: 'Foods' }, { id: 'goals', label: 'Goals & profile' }];

// Personal Health stays self-contained: nothing here reads or writes work data.
export default function Health() {
  const [tab, setTab] = useState('foods');
  return (
    <>
      <Topbar title="Personal Health">
        <Segmented value={tab} onChange={setTab} options={TABS} />
      </Topbar>
      <div className="view">{tab === 'foods' ? <Foods /> : <GoalsProfile />}</div>
    </>
  );
}
