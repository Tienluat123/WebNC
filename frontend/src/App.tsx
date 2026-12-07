import { lazy, Suspense, useState } from 'react';
import PlacesPage from './features/places/PlacesPage';
import GroupsPage from './features/groups/GroupsPage';
import type { PlannerPageProps } from './features/planner/PlannerPage';
import type { PlannerSession, Plan } from './api/plans';
import type { PlacePreview } from './api/places';

const PlannerPage = lazy(() => import('./features/planner/PlannerPage'));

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
  const [plannerOpened, setPlannerOpened] = useState(false);
  const [groupSession, setGroupSession] = useState<PlannerSession | null>(null);
  const [initialDraftId] = useState(
    () => new URLSearchParams(window.location.search).get('plan') ?? undefined,
  );
  const session = plannerSession === undefined ? groupSession : plannerSession;
  return (
    <>
      <a className="skip-link" href="#main-content">
        Đến nội dung chính
      </a>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-brand">
            <span className="brand-mark" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z" />
              </svg>
            </span>
            <div>
              <strong>AI Travel Planner</strong>
              <small>Khám phá cùng nhau</small>
            </div>
          </div>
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
              onClick={() => {
                setPlannerOpened(true);
                setTab('planner');
              }}
            >
              Lập lịch
            </button>
          </nav>
          <button
            className="workspace-status"
            type="button"
            onClick={() => setTab('groups')}
          >
            <span
              className={session ? 'status-dot connected' : 'status-dot'}
              aria-hidden="true"
            />
            {session ? 'Đã chọn nhóm' : 'Chọn nhóm của bạn'}
          </button>
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>
        <div hidden={tab !== 'places'}>
          <PlacesPage />
        </div>
        <div hidden={tab !== 'planner'}>
          {plannerOpened && (
            <Suspense
              fallback={
                <main>
                  <p role="status">Đang mở không gian lập lịch…</p>
                </main>
              }
            >
              <PlannerPage
                session={session}
                proposedPlaces={proposedPlaces}
                initialPlan={initialPlan}
                requestSchedule={requestSchedule}
                initialDraftId={initialDraftId}
              />
            </Suspense>
          )}
        </div>
        <div hidden={tab !== 'groups'}>
          <GroupsPage onContextChange={setGroupSession} />
        </div>
      </div>
    </>
  );
}
