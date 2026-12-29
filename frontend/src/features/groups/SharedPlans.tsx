import { useEffect, useState } from 'react';
import { listSharedPlans, type SharedPlan } from '../../api/groups';
import CopyButton from '../../utils/CopyButton';
import { dayLabel } from '../../utils/labels';
import { planUrl } from '../../utils/links';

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
      <h3>Lịch đã chia sẻ{plans?.length ? ` (${plans.length})` : ''}</h3>
      {error && <p className="error">{error}</p>}
      {plans === null && !error && <p role="status">Đang tải…</p>}
      {plans?.length === 0 && (
        <p>Chưa có lịch nào. Lịch đã lưu của nhóm sẽ hiện ở đây.</p>
      )}
      <ul className="member-list shared-plans">
        {plans?.map((plan) => (
          <li key={plan.id} className="member-row shared-plan">
            <span>
              <strong>{plan.dates.map(dayLabel).join(', ')}</strong>
              <span className="tags">
                <span>{plan.stopCount} điểm dừng</span>
                <span className="tag-money">
                  {plan.totalVnd.toLocaleString('vi-VN')} ₫
                </span>
              </span>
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
