import { useState } from 'react';
import PlacesPage from './features/places/PlacesPage';
import GroupsPage from './features/groups/GroupsPage';

type Tab = 'places' | 'groups';

export default function App() {
  const [tab, setTab] = useState<Tab>('places');

  return (
    <>
      <nav className="app-nav">
        <button
          type="button"
          className={tab === 'places' ? 'nav-tab active' : 'nav-tab'}
          onClick={() => setTab('places')}
        >
          Địa điểm
        </button>
        <button
          type="button"
          className={tab === 'groups' ? 'nav-tab active' : 'nav-tab'}
          onClick={() => setTab('groups')}
        >
          Nhóm
        </button>
      </nav>
      {tab === 'places' ? <PlacesPage /> : <GroupsPage />}
    </>
  );
}
