import { useBudget } from '../budget';
import { formatMoney } from './SpendingReview';
import { saveState, type ReviewState } from './saveState';

const STATUS = {
  unchecked: 'Chưa kiểm tra',
  recheck: 'Cần kiểm tra lại',
  passed: 'Đạt',
};

/** Cost, limit, problems and Save, in view while the schedule scrolls. */
export default function SaveBar({
  review,
  canCheck,
  checkForm,
  onShowProblems,
  onSave,
}: Readonly<{
  review: ReviewState;
  canCheck: boolean;
  /** The schedule form that the check button submits. */
  checkForm: string;
  onShowProblems: () => void;
  onSave: () => void;
}>) {
  const budget = useBudget();
  const state = saveState(review);
  const limit = budget
    ? Math.min(...budget.members.map((member) => member.capVnd))
    : null;
  const over =
    limit !== null && state.highestVnd !== null && state.highestVnd > limit;
  return (
    <section className="save-bar" aria-label="Chi phí và lưu lịch">
      <div className="save-bar-status" role="status" data-status={state.status}>
        {state.status === 'violations' ? (
          <button type="button" onClick={onShowProblems}>
            {state.violations} lỗi
          </button>
        ) : (
          <span>{STATUS[state.status]}</span>
        )}
      </div>
      <dl>
        <div>
          <dt>{state.sameForAll ? 'Mỗi người' : 'Người trả nhiều nhất'}</dt>
          <dd className={over ? 'over-limit' : ''}>
            {state.highestVnd === null ? '—' : formatMoney(state.highestVnd)}
          </dd>
        </div>
        {limit !== null && (
          <div>
            <dt>Giới hạn</dt>
            <dd>{formatMoney(limit)}</dd>
          </div>
        )}
      </dl>
      <div className="save-bar-actions">
        {state.status !== 'passed' && (
          <button
            type="submit"
            form={checkForm}
            className="button-primary"
            disabled={!canCheck}
          >
            Kiểm tra lịch
          </button>
        )}
        <button
          type="button"
          className={state.status === 'passed' ? 'button-primary' : ''}
          disabled={!state.canSave}
          onClick={onSave}
        >
          Lưu và chia sẻ
        </button>
      </div>
    </section>
  );
}
