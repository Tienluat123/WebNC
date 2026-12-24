import { useEffect, useState } from 'react';
import { listSharedPlans, type SharedPlan } from '../../api/groups';
import CopyButton from '../../utils/CopyButton';
import { planUrl } from '../../utils/links';

const dayFormat = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
// A plan date has no time zone, so it is read and shown in UTC.
function dayLabel(date: string) {
  return dayFormat.format(new Date(`${date}T00:00:00Z`));
}

export default function SharedPlans({
  groupId,
  token,
  active,
  onOpen,
}: {
  groupId: string;
  token: string;
  active: boolean;
  onOpen: (planId: string) => void;
}) {
  const [plans, setPlans] = useState<SharedPlan[] | null>(null);
  const [error, setError] = useState('');

  // Refetch whenever the tab is shown so a new Save appears.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    listSharedPlans(token, groupId).then(
      (value) => {
        if (cancelled) return;
        setPlans(value);
        setError('');
      },
      () => {
        if (!cancelled) setError('Chưa tải được lịch đã chia sẻ.');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [groupId, token, active]);

  return (
    <section className="group-section">
      <h3>Lịch đã chia sẻ</h3>
      {error && <p className="error">{error}</p>}
      {plans === null && !error && <p role="status">Đang tải…</p>}
      {plans?.length === 0 && (
        <p>Chưa có lịch nào. Lịch đã lưu của nhóm sẽ hiện ở đây.</p>
      )}
      <ul className="member-list">
        {plans?.map((plan) => (
          <li key={plan.id} className="member-row shared-plan">
            <span>
              <strong>{plan.dates.map(dayLabel).join(', ')}</strong>
              <small>
                {plan.stopCount} điểm dừng ·{' '}
                {plan.totalVnd.toLocaleString('vi-VN')} ₫
              </small>
            </span>
            <span className="shared-plan-actions">
              <button type="button" onClick={() => onOpen(plan.id)}>
                Mở
              </button>
              <CopyButton
                text={planUrl(groupId, plan.id)}
                label="Sao chép link"
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
