import { useState } from 'react';
import PlacesPage from './features/places/PlacesPage';
import GroupsPage from './features/groups/GroupsPage';
import PlannerPage, {
  type PlannerPageProps,
} from './features/planner/PlannerPage';
import type { PlannerSession, Plan } from './api/plans';
import type { PlacePreview } from './api/places';

export default function App({
  plannerSession,
  proposedPlaces,
  initialPlan,
  requestSchedule,
}: {
  plannerSession?: PlannerSession | null;
  proposedPlaces?: PlacePreview[];
  initialPlan?: Plan;
  requestSchedule?: PlannerPageProps['requestSchedule'];
}) {
  const [tab, setTab] = useState<'places' | 'groups' | 'planner'>('places');
  const [groupSession, setGroupSession] = useState<PlannerSession | null>(null);
  const [initialDraftId] = useState(
    () => new URLSearchParams(window.location.search).get('plan') ?? undefined,
  );
  return (
    <>
      <nav className="app-nav" aria-label="Điều hướng chính">
        <button
          type="button"
          aria-pressed={tab === 'places'}
          onClick={() => setTab('places')}
        >
          Địa điểm
        </button>
        <button
          type="button"
          aria-pressed={tab === 'groups'}
          onClick={() => setTab('groups')}
        >
          Nhóm
        </button>
        <button
          type="button"
          aria-pressed={tab === 'planner'}
          onClick={() => setTab('planner')}
        >
          Lập lịch
        </button>
      </nav>
      <div hidden={tab !== 'places'}>
        <PlacesPage />
      </div>
      <div hidden={tab !== 'planner'}>
        <PlannerPage
          session={plannerSession === undefined ? groupSession : plannerSession}
          proposedPlaces={proposedPlaces}
          initialPlan={initialPlan}
          requestSchedule={requestSchedule}
          initialDraftId={initialDraftId}
        />
      </div>
      <div hidden={tab !== 'groups'}>
        <GroupsPage onContextChange={setGroupSession} />
      </div>
    </>
  );
}
