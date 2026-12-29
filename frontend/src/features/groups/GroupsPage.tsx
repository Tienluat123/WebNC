import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import type { PlannerSession } from '../../api/plans';
import './groups.css';
import {
  createGroup,
  getGroup,
  joinGroup,
  listGroups,
  updateCap,
  type GroupView,
} from '../../api/groups';
import CopyButton from '../../utils/CopyButton';
import { groupCode } from '../../utils/labels';
import { inviteUrl, parseInviteLink } from '../../utils/links';
import InterestsForm from './InterestsForm';
import SharedPlans from './SharedPlans';
import { getProfile, updateProfile } from '../../api/profile';
import Companions from './Companions';

// --- Supabase client ---

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as
  string | undefined;

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

// --- Helpers ---

function formatVnd(amount: number) {
  return amount.toLocaleString('vi-VN') + ' ₫';
}

// --- Sub-components ---

function LoginForm({
  onLogin,
  note,
}: {
  onLogin: (session: Session) => void;
  note: string;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setBusy(false);
    if (err || !data.session) {
      setError(err?.message ?? 'Đăng nhập thất bại.');
    } else {
      onLogin(data.session);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>Đăng nhập để tiếp tục</h2>
      <p>{note}</p>
      <div className="filter-group">
        <label htmlFor="grp-email">Email</label>
        <input
          id="grp-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
      </div>
      <div className="filter-group">
        <label htmlFor="grp-pwd">Mật khẩu</label>
        <input
          id="grp-pwd"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />
      </div>
      {error && <p className="error">{error}</p>}
      <button className="button-primary" type="submit" disabled={busy}>
        {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </button>
    </form>
  );
}

function GroupCard({
  group,
  token,
  userId,
  onRefresh,
  active,
  onOpenPlan,
  onStartPlanning,
}: {
  group: GroupView;
  token: string;
  userId: string;
  onRefresh: () => void;
  active: boolean;
  onOpenPlan: (planId: string) => void;
  onStartPlanning: () => void;
}) {
  const [capInput, setCapInput] = useState('');
  const [capError, setCapError] = useState('');
  const [capBusy, setCapBusy] = useState(false);

  const link = inviteUrl(group.id, group.inviteToken);
  const ownCap = group.members.find(
    (m) => m.memberRef === group.selfMemberRef,
  )?.capVnd;
  const lowestCap = Math.min(...group.members.map((m) => m.capVnd));
  const capsDiffer = group.members.some((m) => m.capVnd !== lowestCap);

  async function handleCapSubmit(e: React.FormEvent) {
    e.preventDefault();
    const capVnd = Number(capInput);
    if (!Number.isInteger(capVnd) || capVnd < 0) {
      setCapError('Nhập số nguyên không âm (VND).');
      return;
    }
    setCapBusy(true);
    setCapError('');
    try {
      await updateCap(token, group.id, userId, capVnd);
      setCapInput('');
      onRefresh();
    } catch (err) {
      setCapError(err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setCapBusy(false);
    }
  }

  return (
    <div className="group-card">
      <div className="group-header">
        <div>
          <h2 className="group-title">Chuyến đi của nhóm</h2>
          <p className="tags">
            <span title={group.id}>Mã {groupCode(group.id)}</span>
          </p>
        </div>
        <button
          type="button"
          className="button-primary"
          onClick={onStartPlanning}
        >
          Lập lịch cho nhóm
        </button>
        <div className="group-budget">
          <span className="group-label">Tổng ngân sách</span>
          <strong>{formatVnd(group.totalBudgetVnd)}</strong>
        </div>
      </div>

      <div className="group-columns">
        <div>
          <SharedPlans
            groupId={group.id}
            token={token}
            active={active}
            onOpen={onOpenPlan}
          />

          <section className="group-section">
            <h3>Thành viên ({group.members.length})</h3>
            <ul className="member-list">
              {group.members.map((m, index) => (
                <li key={m.memberRef} className="member-row">
                  <span className="member-ref">
                    <span className="member-avatar" aria-hidden="true">
                      {index + 1}
                    </span>
                    Thành viên {index + 1}
                    {m.memberRef === group.selfMemberRef && (
                      <span className="self-badge">Bạn</span>
                    )}
                    {capsDiffer && m.capVnd === lowestCap && (
                      <span className="lowest-badge">Thấp nhất</span>
                    )}
                  </span>
                  <span className="member-cap">{formatVnd(m.capVnd)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="group-section">
            <h3>Link mời tham gia nhóm</h3>
            <div className="invite-row">
              <input
                type="text"
                readOnly
                value={link}
                className="invite-input"
                onFocus={(e) => e.target.select()}
              />
              <CopyButton text={link} label="Sao chép" />
            </div>
          </section>
        </div>
        <div>
          <section className="group-section">
            <dl className="budget-facts">
              <div>
                <dt>Mức đang áp dụng cho mỗi người</dt>
                <dd>{formatVnd(lowestCap)}</dd>
              </div>
            </dl>
            <p className="budget-note">
              Lịch chỉ lưu được khi mỗi người chi không quá giới hạn thấp nhất
              trong nhóm, và cả nhóm không quá tổng ngân sách.
            </p>
            {lowestCap === 0 && (
              <p className="error" role="alert">
                Có thành viên đang để giới hạn 0 ₫
                {ownCap === 0 ? ' (là bạn)' : ''}. Lịch có chi phí sẽ không lưu
                được cho tới khi người đó cập nhật.
              </p>
            )}
          </section>

          <div className="own-settings group-section">
            <section className="own-panel">
              <h3>Giới hạn chi tiêu của bạn</h3>
              <p className="own-value">
                {ownCap === undefined ? '—' : formatVnd(ownCap)}
              </p>
              <form className="inline-form" onSubmit={handleCapSubmit}>
                <input
                  id="cap-input"
                  aria-label="Giới hạn mới (VND)"
                  type="number"
                  min="0"
                  step="1000"
                  value={capInput}
                  onChange={(e) => setCapInput(e.target.value)}
                  placeholder="Số mới, ví dụ 150000"
                />
                <button
                  className="button-primary"
                  type="submit"
                  disabled={capBusy || !capInput}
                >
                  {capBusy ? 'Đang lưu…' : 'Lưu'}
                </button>
              </form>
              {capError && <p className="error">{capError}</p>}
            </section>
            <InterestsForm
              key={group.id}
              groupId={group.id}
              token={token}
              userId={userId}
              saved={group.selfInterests}
              onSaved={onRefresh}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function CreateOrJoinForm({
  token,
  onGroup,
}: {
  token: string;
  onGroup: (g: GroupView) => void;
}) {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [budget, setBudget] = useState('');
  const [cap, setCap] = useState('');
  const [invite, setInvite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const totalBudgetVnd = Number(budget);
    const capVnd = Number(cap);
    if (!Number.isInteger(totalBudgetVnd) || totalBudgetVnd < 0) {
      setError('Tổng ngân sách phải là số nguyên không âm.');
      return;
    }
    if (!Number.isInteger(capVnd) || capVnd < 0) {
      setError('Giới hạn cá nhân phải là số nguyên không âm.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const g = await createGroup(token, { totalBudgetVnd, capVnd });
      onGroup(g);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseInviteLink(invite);
    if (!parsed) {
      setError('Link mời chưa đúng. Hãy dán nguyên link bạn nhận được.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onGroup(await joinGroup(token, parsed.groupId, parsed.token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="create-join">
      <div className="tab-bar">
        <button
          type="button"
          className={tab === 'create' ? 'tab active' : 'tab'}
          onClick={() => setTab('create')}
        >
          Tạo nhóm mới
        </button>
        <button
          type="button"
          className={tab === 'join' ? 'tab active' : 'tab'}
          onClick={() => setTab('join')}
        >
          Tham gia nhóm
        </button>
      </div>

      {tab === 'create' && (
        <form className="auth-form" onSubmit={handleCreate}>
          <div className="filter-group">
            <label htmlFor="cg-budget">Tổng ngân sách (VND)</label>
            <input
              id="cg-budget"
              type="number"
              min="0"
              step="1000"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              required
              placeholder="ví dụ: 500000"
            />
          </div>
          <div className="filter-group">
            <label htmlFor="cg-cap">Giới hạn của bạn (VND)</label>
            <input
              id="cg-cap"
              type="number"
              min="0"
              step="1000"
              value={cap}
              onChange={(e) => setCap(e.target.value)}
              required
              placeholder="ví dụ: 150000"
            />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="button-primary" type="submit" disabled={busy}>
            {busy ? 'Đang tạo…' : 'Tạo nhóm'}
          </button>
        </form>
      )}

      {tab === 'join' && (
        <form className="auth-form" onSubmit={handleJoin}>
          <div className="filter-group">
            <label htmlFor="jn-link">Link mời</label>
            <input
              id="jn-link"
              type="url"
              value={invite}
              onChange={(e) => setInvite(e.target.value)}
              required
              placeholder="Dán link mời bạn nhận được"
            />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="button-primary" type="submit" disabled={busy}>
            {busy ? 'Đang tham gia…' : 'Tham gia'}
          </button>
        </form>
      )}
    </div>
  );
}

function MyGroups({
  groups,
  onSelect,
}: {
  groups: GroupView[];
  onSelect: (group: GroupView) => void;
}) {
  return (
    <section className="group-card group-section" aria-label="Nhóm của tôi">
      <h2>Nhóm của tôi ({groups.length})</h2>
      <ul className="my-groups">
        {groups.map((group) => (
          <li key={group.id}>
            <button type="button" onClick={() => onSelect(group)}>
              <span>
                <small>Ngân sách</small>
                <strong>{formatVnd(group.totalBudgetVnd)}</strong>
              </span>
              <span className="tags">
                <span>{group.members.length} thành viên</span>
                <span>Mã {groupCode(group.id)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function InviteCard({
  token,
  invite,
  onGroup,
}: {
  token: string;
  invite: { groupId: string; token: string };
  onGroup: (g: GroupView) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function join() {
    setBusy(true);
    setError('');
    try {
      onGroup(await joinGroup(token, invite.groupId, invite.token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="group-card invite-card">
      <div>
        <h2>Bạn được mời vào một nhóm</h2>
        <p>Tham gia để cùng xem ngân sách và lịch của nhóm.</p>
        {error && <p className="error">{error}</p>}
      </div>
      <button
        type="button"
        className="button-primary"
        disabled={busy}
        onClick={join}
      >
        {busy ? 'Đang tham gia…' : 'Tham gia nhóm'}
      </button>
    </section>
  );
}

// --- Main page ---

function GroupsHeading({ intro = true }: { readonly intro?: boolean }) {
  return (
    <header className="page-header">
      <h1>Nhóm của bạn</h1>
      {intro && (
        <p className="intro">
          Thống nhất ngân sách, mời bạn đồng hành và cùng lên kế hoạch.
        </p>
      )}
    </header>
  );
}

function AccountProfile({ token }: { readonly token: string }) {
  // Null until loaded: adding to an unknown list would replace the saved one.
  const [interests, setInterests] = useState<string[] | null>(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    getProfile(token).then(
      (profile) => {
        setInterests(profile.interests);
        setBusy(false);
      },
      (err: unknown) => {
        setError(err instanceof Error ? err.message : 'Không tải được hồ sơ.');
        setBusy(false);
      },
    );
  }, [token]);

  async function save(next: string[]) {
    setBusy(true);
    setError('');
    try {
      const profile = await updateProfile(token, next);
      setInterests(profile.interests);
      setInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được hồ sơ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="group-card group-section account-profile">
      <h2>Hồ sơ của tôi</h2>
      <p className="budget-note">
        Sở thích này được dùng mặc định khi bạn tạo hoặc tham gia nhóm mới.
      </p>
      {interests === null ? (
        !error && <p className="interest-empty">Đang tải sở thích…</p>
      ) : interests.length > 0 ? (
        <ul className="interest-list" aria-label="Sở thích hồ sơ">
          {interests.map((interest) => (
            <li key={interest}>
              <span>{interest}</span>
              <button
                type="button"
                onClick={() =>
                  void save(interests.filter((item) => item !== interest))
                }
                disabled={busy}
                aria-label={`Xóa ${interest}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="interest-empty">Chưa có sở thích nào.</p>
      )}
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (interests && input.trim()) void save([...interests, input]);
        }}
      >
        <input
          aria-label="Sở thích mới"
          placeholder="Thêm sở thích, ví dụ: đi bộ"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={200}
          disabled={busy || !interests || interests.length >= 10}
        />
        <button
          className="button-primary"
          type="submit"
          disabled={
            busy || !input.trim() || !interests || interests.length >= 10
          }
        >
          {busy && interests ? 'Đang lưu…' : 'Thêm'}
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export default function GroupsPage({
  onContextChange,
  active = true,
  onOpenPlan,
  onStartPlanning,
  onAuthChange,
  onEmailChange,
  onAccessTokenChange,
}: {
  onContextChange?: (session: PlannerSession | null) => void;
  onAuthChange?: (signedIn: boolean) => void;
  onEmailChange?: (email: string | null) => void;
  onAccessTokenChange?: (token: string | null) => void;
  active?: boolean;
  onOpenPlan: (groupId: string, planId: string) => void;
  onStartPlanning: () => void;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [selection, setSelection] = useState<{
    userId: string;
    group: GroupView;
  } | null>(null);
  const group =
    selection?.userId === session?.user.id ? selection?.group : null;
  const [groupError, setGroupError] = useState('');
  const [myGroups, setMyGroups] = useState<GroupView[] | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [companionsOpen, setCompanionsOpen] = useState(false);
  const companionsRef = useRef<HTMLDetailsElement>(null);

  // Read link params once; the token is removed from the URL after joining.
  const [link] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      groupId: params.get('group') ?? undefined,
      token: params.get('token') ?? undefined,
    };
  });
  const urlGroupId = link.groupId;
  const signedIn = !!session;
  useEffect(() => onAuthChange?.(signedIn), [signedIn, onAuthChange]);
  const email = session?.user.email ?? null;
  useEffect(() => onEmailChange?.(email), [email, onEmailChange]);
  useEffect(
    () => onAccessTokenChange?.(session?.access_token ?? null),
    [session?.access_token, onAccessTokenChange],
  );

  // Boot: restore existing session
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const refreshGroup = useCallback(
    async (groupId: string, token: string, userId: string) => {
      try {
        const g = await getGroup(token, groupId);
        setSelection({ userId, group: g });
        // The list keeps the same version, or reopening shows old values.
        setMyGroups(
          (current) =>
            current?.map((entry) => (entry.id === g.id ? g : entry)) ?? null,
        );
        setGroupError('');
      } catch (err) {
        setGroupError(
          err instanceof Error ? err.message : 'Lỗi không xác định.',
        );
      }
    },
    [],
  );

  // After sign-in: open the group from the link, else the only group, else
  // let the user choose.
  const signedInId = session?.user.id;
  const signedInToken = session?.access_token;
  useEffect(() => {
    if (!signedInId || !signedInToken) return;
    let cancelled = false;
    listGroups(signedInToken).then(
      (groups) => {
        if (cancelled) return;
        setMyGroups(groups);
        setGroupError('');
        const wanted = urlGroupId
          ? groups.find((entry) => entry.id === urlGroupId)
          : groups.length === 1
            ? groups[0]
            : undefined;
        if (wanted)
          setSelection((current) =>
            current?.userId === signedInId
              ? current
              : { userId: signedInId, group: wanted },
          );
      },
      (err: unknown) => {
        if (!cancelled)
          setGroupError(
            err instanceof Error ? err.message : 'Lỗi không xác định.',
          );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [signedInId, signedInToken, urlGroupId]);

  useEffect(() => {
    onContextChange?.(
      session && group
        ? {
            userId: session.user.id,
            groupId: group.id,
            accessToken: session.access_token,
            memberRefs: group.members.map((member) => member.memberRef),
            budget: {
              selfMemberRef: group.selfMemberRef,
              totalBudgetVnd: group.totalBudgetVnd,
              members: group.members,
            },
          }
        : null,
    );
  }, [session, group, onContextChange]);

  if (!supabase) {
    return (
      <main className="groups-page">
        <GroupsHeading />
        <p className="error">
          Chưa cấu hình Supabase. Thêm <code>VITE_SUPABASE_URL</code> và{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> vào <code>.env</code>.
        </p>
      </main>
    );
  }

  if (!authReady) {
    return (
      <main className="groups-page">
        <GroupsHeading />
        <p>Đang khởi tạo…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="groups-page">
        <div className="auth-frame">
          <GroupsHeading />
          <LoginForm
            onLogin={(s) => setSession(s)}
            note={
              link.token
                ? 'Đăng nhập xong bạn có thể tham gia nhóm trong link mời.'
                : 'Đăng nhập để lưu kế hoạch và đồng hành cùng nhóm.'
            }
          />
        </div>
      </main>
    );
  }

  const userId = session.user.id;
  const accessToken = session.access_token;
  // No group is open yet: show the list, the forms and the profile together.
  const choosing = !group && (myGroups !== null || !!groupError);
  const outsideLinkedGroup =
    !!urlGroupId &&
    myGroups !== null &&
    !myGroups.some((entry) => entry.id === urlGroupId);

  function showCompanions() {
    setCompanionsOpen(true);
    // Wait for the section to open, or a short page cannot scroll to it.
    requestAnimationFrame(() => {
      companionsRef.current?.scrollIntoView();
      companionsRef.current
        ?.querySelector('summary')
        ?.focus({ preventScroll: true });
    });
  }

  async function handleLogout() {
    await supabase!.auth.signOut();
    setSession(null);
    setSelection(null);
    setMyGroups(null);
  }

  function choose(next: GroupView) {
    if (next.id === urlGroupId && link.token)
      window.history.replaceState(
        null,
        '',
        `/?group=${encodeURIComponent(next.id)}`,
      );
    setSelection({ userId, group: next });
    setMyGroups((current) => [
      next,
      ...(current ?? []).filter((entry) => entry.id !== next.id),
    ]);
  }

  return (
    <main className="groups-page">
      <div className="groups-head">
        <GroupsHeading intro={false} />
        <div className="groups-topbar">
          <div className="groups-topbar-actions">
            <button type="button" onClick={showCompanions}>
              Tìm bạn đồng hành
            </button>
            <button type="button" onClick={handleLogout}>
              Đăng xuất
            </button>
          </div>
        </div>
      </div>

      {groupError && <p className="error">{groupError}</p>}
      {group ? (
        <>
          <button
            type="button"
            className="button-text"
            onClick={() => setSelection(null)}
          >
            ← Nhóm của tôi
          </button>
          <GroupCard
            group={group}
            token={accessToken}
            userId={userId}
            onRefresh={() => refreshGroup(group.id, accessToken, userId)}
            active={active}
            onOpenPlan={(planId) => onOpenPlan(group.id, planId)}
            onStartPlanning={onStartPlanning}
          />
        </>
      ) : myGroups === null && !groupError ? (
        <p role="status">Đang tải nhóm của bạn…</p>
      ) : (
        outsideLinkedGroup &&
        (link.token ? (
          <InviteCard
            token={accessToken}
            invite={{ groupId: urlGroupId, token: link.token }}
            onGroup={choose}
          />
        ) : (
          <p className="error">
            Bạn chưa là thành viên của nhóm trong link này. Hãy xin trưởng nhóm
            link mời.
          </p>
        ))
      )}

      <div
        className={
          !choosing
            ? undefined
            : myGroups?.length
              ? 'groups-overview'
              : 'groups-overview no-groups'
        }
      >
        {choosing && !!myGroups?.length && (
          <MyGroups groups={myGroups} onSelect={choose} />
        )}
        {choosing && <CreateOrJoinForm token={accessToken} onGroup={choose} />}
        <AccountProfile token={accessToken} />
      </div>
      <details
        ref={companionsRef}
        className="companion-discovery"
        hidden={!companionsOpen}
        open={companionsOpen}
        onToggle={(event) => setCompanionsOpen(event.currentTarget.open)}
      >
        <summary>Tìm bạn đồng hành</summary>
        <Companions
          key={userId}
          token={accessToken}
          active={active && companionsOpen}
        />
      </details>
    </main>
  );
}
