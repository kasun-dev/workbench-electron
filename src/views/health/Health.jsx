import { Topbar } from '../../components/ui.jsx';
import GoalsProfile from './GoalsProfile.jsx';

// Personal Health stays self-contained: nothing here reads or writes work data.
export default function Health() {
  return (
    <>
      <Topbar title="Personal Health" meta="Goals & profile" />
      <div className="view">
        <GoalsProfile />
      </div>
    </>
  );
}
