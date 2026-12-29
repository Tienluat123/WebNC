import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import AccountMenu from './AccountMenu';
import AppFooter from './AppFooter';
import PlacesPage from './features/places/PlacesPage';
import GroupsPage from './features/groups/GroupsPage';
import type { PlannerPageProps } from './features/planner/PlannerPage';
import type { PlannerSession, Plan } from './api/plans';
import type { PlacePreview } from './api/places';
import { supabase } from './api/supabase';
import { signOut } from './utils/signOut';
import { startTab, withoutPlan, withPlan, type AppTab } from './utils/links';

const TAB_KEY = 'travel-planner-tab';

function wasReloaded() {
  const [entry] = performance.getEntriesByType('navigation');
  return (
    entry instanceof PerformanceNavigationTiming && entry.type === 'reload'
  );
}

function setAddress(search: string) {
  window.history.replaceState(null, '', window.location.pathname + search);
}

const PostsPage = lazy(() => import('./features/posts/PostsPage'));
const PlannerPage = lazy(() => import('./features/planner/PlannerPage'));
const ObservabilityPage = lazy(
  () => import('./features/observability/ObservabilityPage'),
);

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
  // Links: ?group&plan opens a shared schedule, ?group&token is an invitation.
  const [link] = useState(() => new URLSearchParams(window.location.search));
  // `version` remounts the planner; an empty `planId` means a new plan.
  const [openPlan, setOpenPlan] = useState<{
    planId?: string;
    groupId: string | null;
    version: number;
  } | null>(() => {
    const planId = link.get('plan');
    return planId ? { planId, groupId: link.get('group'), version: 0 } : null;
  });
  const [tab, setTab] = useState<AppTab>(() =>
    startTab(link, sessionStorage.getItem(TAB_KEY), wasReloaded()),
  );
  // A reload stays on the same tab.
  useEffect(() => sessionStorage.setItem(TAB_KEY, tab), [tab]);
  // Each tab keeps its own scroll position instead of inheriting the last one.
  const scrollByTab = useRef<Partial<Record<typeof tab, number>>>({});
  useLayoutEffect(() => {
    const positions = scrollByTab.current;
    window.scrollTo(0, positions[tab] ?? 0);
    const remember = () => {
      positions[tab] = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [tab]);
  const [plannerOpened, setPlannerOpened] = useState(
    () => !!openPlan || tab === 'planner',
  );
  const [working, setWorking] = useState(false);
  const [groupSession, setGroupSession] = useState<PlannerSession | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const authToken = plannerSession?.accessToken ?? accessToken;
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const canObserve = !!authToken && adminToken === authToken;
  useEffect(() => {
    if (!authToken) return;
    const controller = new AbortController();
    fetch('/admin/observability/access', {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(async (response) => {
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (
          !controller.signal.aborted &&
          body &&
          typeof body === 'object' &&
          Object.keys(body).length === 1 &&
          'admin' in body &&
          body.admin === true
        )
          setAdminToken(authToken);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [authToken]);
  const session = plannerSession === undefined ? groupSession : plannerSession;
  // Where to go back to once sign-in and group selection are done.
  const returnToPlanner = useRef(false);
  const handleContext = useCallback((next: PlannerSession | null) => {
    setGroupSession(next);
    // Choosing another group leaves the plan in the address behind.
    const shown = new URLSearchParams(window.location.search);
    if (next && shown.get('group') !== next.groupId)
      setAddress(withoutPlan(window.location.search));
    if (next && returnToPlanner.current) {
      returnToPlanner.current = false;
      setTab('planner');
    }
  }, []);
  // Signing out closes the plan, so the next account does not reload into it.
  const wasSignedIn = useRef(false);
  const handleAuth = useCallback((next: boolean) => {
    if (wasSignedIn.current && !next)
      setAddress(withoutPlan(window.location.search));
    wasSignedIn.current = next;
    setSignedIn(next);
  }, []);
  // Keep the open plan in the address, so a reload opens it again.
  const handlePlanOpen = useCallback((groupId: string, planId: string) => {
    setAddress(withPlan(window.location.search, groupId, planId));
  }, []);
  // Signing in from a place comes back to that place, still open.
  const returnToPlaces = useRef(false);
  const handleAccessToken = useCallback((token: string | null) => {
    setAccessToken(token);
    if (token && returnToPlaces.current) {
      returnToPlaces.current = false;
      setTab('places');
    }
  }, []);
  function signInFromPlace() {
    returnToPlanner.current = false;
    returnToPlaces.current = true;
    setTab('groups');
  }
  // Any other way to leave the sign-in form drops the return to the place.
  useEffect(() => {
    if (tab !== 'groups') returnToPlaces.current = false;
  }, [tab]);
  function signIn() {
    returnToPlanner.current = true;
    setTab('groups');
  }
  const initialDraftId =
    openPlan?.planId &&
    (!session || !openPlan.groupId || session.groupId === openPlan.groupId)
      ? openPlan.planId
      : undefined;

  function showSharedPlan(groupId: string, planId: string) {
    if (
      working &&
      !window.confirm(
        'Mở lịch này sẽ đóng lịch đang lập trên màn hình. Tiếp tục?',
      )
    )
      return;
    setOpenPlan((current) => ({
      planId,
      groupId,
      version: (current?.version ?? 0) + 1,
    }));
    setWorking(false);
    setPlannerOpened(true);
    setTab('planner');
  }
  /** From the footer: open a page at its top. */
  function openPage(next: typeof tab) {
    if (next !== 'groups') returnToPlanner.current = false;
    if (next === 'planner') setPlannerOpened(true);
    scrollByTab.current[next] = 0;
    setTab(next);
    window.scrollTo(0, 0);
  }
  function startNewPlan() {
    setOpenPlan((current) => ({
      groupId: null,
      version: (current?.version ?? 0) + 1,
    }));
    // A reload must not reopen the plan that was just left.
    setAddress('');
  }
  /** Signing out closes the open plan and shows the sign-in form. */
  async function leaveAccount() {
    if (
      working &&
      !window.confirm(
        'Đăng xuất sẽ đóng lịch đang lập trên màn hình. Tiếp tục?',
      )
    )
      return true;
    if (!supabase || !(await signOut(supabase))) return false;
    returnToPlanner.current = false;
    startNewPlan();
    setWorking(false);
    openPage('groups');
    return true;
  }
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
          <nav
            className={canObserve ? 'app-nav admin-nav' : 'app-nav'}
            aria-label="Điều hướng chính"
          >
            <button
              type="button"
              aria-pressed={tab === 'places'}
              onClick={() => {
                returnToPlanner.current = false;
                setTab('places');
              }}
            >
              Địa điểm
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
            <button
              type="button"
              aria-pressed={tab === 'groups'}
              onClick={() => setTab('groups')}
            >
              Nhóm
            </button>
            <button
              type="button"
              aria-pressed={tab === 'posts'}
              onClick={() => {
                returnToPlanner.current = false;
                setTab('posts');
              }}
            >
              Bài đăng
            </button>
            {canObserve && (
              <button
                type="button"
                aria-pressed={tab === 'observability'}
                onClick={() => setTab('observability')}
              >
                Theo dõi
              </button>
            )}
          </nav>
          {signedIn ? (
            <AccountMenu
              email={email}
              groupId={session?.groupId}
              admin={canObserve}
              onGroups={() => setTab('groups')}
              onSignOut={leaveAccount}
            />
          ) : (
            <button
              className="workspace-status signed-out"
              type="button"
              onClick={() => setTab('groups')}
            >
              Đăng nhập
            </button>
          )}
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>
        {tab === 'observability' && (
          <Suspense
            fallback={
              <main className="page-loading">
                <output>Đang mở trang theo dõi…</output>
              </main>
            }
          >
            <ObservabilityPage token={authToken} />
          </Suspense>
        )}
        <div hidden={tab !== 'places'}>
          <PlacesPage accessToken={accessToken} onSignIn={signInFromPlace} />
        </div>
        <div hidden={tab !== 'planner'}>
          {plannerOpened && (
            <Suspense
              fallback={
                <main className="page-loading">
                  <p role="status">Đang mở không gian lập lịch…</p>
                </main>
              }
            >
              <PlannerPage
                key={openPlan?.version ?? 0}
                onWorkingChange={setWorking}
                onSignIn={signIn}
                onNewPlan={startNewPlan}
                onPlanOpen={handlePlanOpen}
                signedIn={signedIn}
                session={session}
                proposedPlaces={proposedPlaces}
                initialPlan={initialPlan}
                requestSchedule={requestSchedule}
                initialDraftId={initialDraftId}
              />
            </Suspense>
          )}
        </div>
        {tab === 'posts' && (
          <Suspense
            fallback={
              <main className="page-loading">
                <p role="status">Đang tải bài đăng…</p>
              </main>
            }
          >
            <PostsPage token={accessToken} onSignIn={() => setTab('groups')} />
          </Suspense>
        )}
        <div hidden={tab !== 'groups'}>
          <GroupsPage
            onContextChange={handleContext}
            onAuthChange={handleAuth}
            onEmailChange={setEmail}
            onAccessTokenChange={handleAccessToken}
            active={tab === 'groups'}
            onOpenPlan={showSharedPlan}
            onStartPlanning={() => {
              setPlannerOpened(true);
              setTab('planner');
            }}
          />
        </div>
      </div>
      <AppFooter
        pages={[
          { label: 'Địa điểm', open: () => openPage('places') },
          { label: 'Lập lịch', open: () => openPage('planner') },
          { label: 'Nhóm', open: () => openPage('groups') },
          { label: 'Bài đăng', open: () => openPage('posts') },
        ]}
      />
    </>
  );
}
