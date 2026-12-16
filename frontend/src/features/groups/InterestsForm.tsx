import { useState } from 'react';
import { updateInterests } from '../../api/groups';

// Same limits as docs/contract/groups.md; the backend checks them again.
const MAX_INTERESTS = 10;
const MAX_LENGTH = 200;
const SUGGESTIONS = [
  'Cà phê',
  'Bảo tàng',
  'Món ăn đường phố',
  'Công viên',
  'Nghệ thuật',
  'Mua sắm',
  'Lịch sử',
  'Đi chơi buổi tối',
];

export default function InterestsForm({
  groupId,
  token,
  userId,
  saved,
  onSaved,
}: {
  groupId: string;
  token: string;
  userId: string;
  saved: string[];
  onSaved: () => void;
}) {
  const [interests, setInterests] = useState(saved);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const full = interests.length >= MAX_INTERESTS;
  const unused = SUGGESTIONS.filter((item) => !interests.includes(item));

  // Every change is stored at once, so nothing is lost on reload.
  async function save(next: string[]) {
    setBusy(true);
    setError('');
    setDone(false);
    try {
      const stored = await updateInterests(token, groupId, userId, next);
      setInterests(stored.interests);
      setDone(true);
      onSaved();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi không xác định.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const item = text.trim();
    if (!item) return;
    if (interests.includes(item)) {
      setError('Bạn đã có sở thích này rồi.');
      return;
    }
    if (/[^\s@]@[^\s@]+\.[^\s@]/.test(item)) {
      setError('Đừng ghi email, vì sở thích được gửi cho AI.');
      return;
    }
    if (await save([...interests, item])) setText('');
  }

  return (
    <section className="own-panel">
      <h3>Sở thích của bạn</h3>
      <p className="budget-note">
        AI dựa vào đây để gợi ý địa điểm, nên đừng ghi tên hay email. Chỉ bạn
        thấy danh sách này.
      </p>
      {interests.length > 0 ? (
        <ul className="interest-list" aria-label="Sở thích đã lưu">
          {interests.map((item, index) => (
            <li key={item}>
              <span>{item}</span>
              <button
                type="button"
                aria-label={`Xoá ${item}`}
                disabled={busy}
                onClick={() => save(interests.filter((_, i) => i !== index))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="interest-empty">Chưa có sở thích nào.</p>
      )}
      <form className="inline-form" onSubmit={handleAdd}>
        <input
          type="text"
          aria-label="Thêm sở thích"
          value={text}
          maxLength={MAX_LENGTH}
          disabled={full}
          onChange={(e) => setText(e.target.value)}
          placeholder={full ? 'Đã đủ 10 sở thích' : 'Thêm sở thích khác…'}
        />
        <button
          className="button-primary"
          type="submit"
          disabled={busy || full || !text.trim()}
        >
          Thêm
        </button>
      </form>
      {!full && unused.length > 0 && (
        <div className="interest-suggestions" aria-label="Gợi ý">
          {unused.map((item) => (
            <button
              key={item}
              type="button"
              disabled={busy}
              onClick={() => save([...interests, item])}
            >
              + {item}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="interest-status" role="status">
        {busy ? 'Đang lưu…' : done ? '✓ Đã lưu' : ''}
      </p>
    </section>
  );
}
