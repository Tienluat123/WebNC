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

export function CostSummary({
  cost,
  memberRefs,
}: {
  cost: Cost;
  memberRefs: string[];
}) {
  return (
    <div className="spending-summary">
      <div className="spending-total">
        <span>Tổng chi phí dự kiến</span>
        <strong>{formatMoney(cost.totalVnd)}</strong>
      </div>
      <ul>
        {cost.perMember.map((member, index) => (
          <li key={member.memberRef}>
            Thành viên{' '}
            {memberRefs.includes(member.memberRef)
              ? memberRefs.indexOf(member.memberRef) + 1
              : index + 1}
            : {formatMoney(member.amountVnd)}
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
          Lịch có thay đổi chưa được review. Bấm “Xem lại lịch và chi phí” trước
          khi Save.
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
              Kiểm tra cuối chưa đạt. Hãy cập nhật bản review trước khi Save
              lại.
            </p>
          ) : validation?.valid ? (
            <p>
              Lịch đã qua kiểm tra. Bạn có thể bấm Save để chia sẻ với nhóm.
            </p>
          ) : (
            <ul className="error">
              {validation?.violations.map((issue, index) => (
                <li key={index}>
                  <strong>{ruleLabels[issue.rule]}:</strong> {issue.detail}
                </li>
              ))}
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
        Lưu và chia sẻ với nhóm
      </button>
    </section>
  );
}
