import { locateViolation } from '../schedule/retime';
import { memberLabel, useBudget } from '../budget';
import type { Cost, ValidationResult } from '../../../api/plans';

export const ruleLabels: Record<string, string> = {
  existence: 'Địa điểm / món / thành viên',
  'opening-hours': 'Giờ mở cửa',
  'travel-gap': 'Thời gian di chuyển',
  budget: 'Ngân sách',
  rain: 'Thời tiết',
};
export const formatMoney = (amount: number) =>
  `${amount.toLocaleString('vi-VN')} ₫`;
const remaining = (amount: number) =>
  amount >= 0 ? `còn ${formatMoney(amount)}` : `vượt ${formatMoney(-amount)}`;

export function CostSummary({
  cost,
  memberRefs,
}: {
  cost: Cost;
  memberRefs: string[];
}) {
  const budget = useBudget();
  const lowestCap = budget
    ? Math.min(...budget.members.map((member) => member.capVnd))
    : null;
  return (
    <div className="spending-summary">
      <div className="spending-total">
        <span>Tổng chi phí dự kiến</span>
        <strong>{formatMoney(cost.totalVnd)}</strong>
        {budget && budget.totalBudgetVnd > 0 && (
          <progress
            aria-label="Phần ngân sách nhóm đã dùng"
            max={budget.totalBudgetVnd}
            value={Math.min(cost.totalVnd, budget.totalBudgetVnd)}
          />
        )}
      </div>
      {budget && (
        <p>
          Ngân sách nhóm {formatMoney(budget.totalBudgetVnd)} ·{' '}
          {remaining(budget.totalBudgetVnd - cost.totalVnd)}
        </p>
      )}
      {lowestCap !== null && (
        <p>
          Giới hạn đang áp dụng cho mỗi người: {formatMoney(lowestCap)} (thấp
          nhất trong nhóm).
        </p>
      )}
      <ul>
        {cost.perMember.map((member) => (
          <li key={member.memberRef}>
            {memberLabel(member.memberRef, memberRefs, budget?.selfMemberRef)}:{' '}
            {formatMoney(member.amountVnd)}
            {lowestCap !== null &&
              ` · ${remaining(lowestCap - member.amountVnd)}`}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Props {
  cost: Cost | null;
  validation: ValidationResult | null;
  memberRefs: string[];
  dirty: boolean;
  busy: boolean;
  reviewed: boolean;
  ready: boolean;
  blocked: boolean;
  onSave: () => void;
  onLocate?: (day: number, stop?: number) => void;
}

export default function SpendingReview({
  cost,
  validation,
  memberRefs,
  dirty,
  busy,
  reviewed,
  ready,
  blocked,
  onSave,
  onLocate,
}: Props) {
  return (
    <section
      className="planner-panel spending-panel"
      aria-labelledby="spending-heading"
      aria-live="polite"
    >
      <h3 id="spending-heading">Chi phí và kiểm tra lịch</h3>
      {dirty || !reviewed ? (
        <p>
          Lịch có thay đổi chưa được kiểm tra. Bấm “Kiểm tra lịch và chi phí”
          trước khi lưu và chia sẻ.
        </p>
      ) : (
        <>
          {cost ? (
            <CostSummary cost={cost} memberRefs={memberRefs} />
          ) : (
            <p>
              Chưa tính được chi phí. Hãy sửa các địa điểm hoặc món chưa hợp lệ.
            </p>
          )}
          {blocked ? (
            <p className="error">
              Kiểm tra cuối chưa đạt. Hãy bấm kiểm tra lại trước khi lưu.
            </p>
          ) : validation?.valid ? (
            <p>Lịch đã qua kiểm tra. Bạn có thể lưu và chia sẻ với nhóm.</p>
          ) : (
            <ul className="error">
              {validation?.violations.map((issue, index) => {
                const found = locateViolation(issue.detail);
                return (
                  <li key={index}>
                    <strong>{ruleLabels[issue.rule]}:</strong> {found.text}
                    {found.day !== undefined && onLocate && (
                      <button
                        type="button"
                        className="button-text"
                        onClick={() => onLocate(found.day, found.stop)}
                      >
                        Tới chỗ cần sửa
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      <button
        type="button"
        className="planner-primary"
        disabled={
          busy ||
          dirty ||
          blocked ||
          !reviewed ||
          !ready ||
          !cost ||
          !validation?.valid
        }
        onClick={onSave}
      >
        Lưu và chia sẻ
      </button>
    </section>
  );
}
