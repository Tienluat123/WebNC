import { useState } from 'react';
import { updateInterests } from '../../api/groups';

// Same limits as docs/contract/groups.md; the backend checks them again.
const MAX_INTERESTS = 10;
const MAX_LENGTH = 200;

function problemIn(interests: string[]) {
  if (interests.length > MAX_INTERESTS)
    return `Tối đa ${MAX_INTERESTS} sở thích, mỗi dòng một sở thích.`;
  if (interests.some((item) => item.length > MAX_LENGTH))
    return `Mỗi sở thích tối đa ${MAX_LENGTH} ký tự.`;
  if (interests.some((item) => /[^\s@]@[^\s@]+\.[^\s@]/.test(item)))
    return 'Đừng ghi email vào sở thích, vì nội dung này được gửi cho AI.';
  return '';
}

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
  const [text, setText] = useState(saved.join('\n'));
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const interests = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const problem = problemIn(interests);
    setDone(false);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const stored = await updateInterests(token, groupId, userId, interests);
      setText(stored.interests.join('\n'));
      setDone(true);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="group-section">
      <h3>Sở thích của bạn</h3>
      <form className="interests-form" onSubmit={handleSubmit}>
        <label htmlFor="interests-input">Mỗi dòng một sở thích</label>
        <textarea
          id="interests-input"
          rows={4}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setDone(false);
          }}
          placeholder={'cà phê yên tĩnh\nbảo tàng\nmón ăn đường phố'}
          aria-describedby="interests-note"
        />
        <p id="interests-note" className="budget-note">
          AI đọc sở thích để gợi ý địa điểm. Thành viên khác không thấy danh
          sách này. Đừng ghi tên hay email.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {done && (
          <p role="status">Đã lưu. Lần tạo đề xuất sau sẽ dùng sở thích này.</p>
        )}
        <button className="button-primary" type="submit" disabled={busy}>
          {busy ? 'Đang lưu…' : 'Lưu sở thích'}
        </button>
      </form>
    </section>
  );
}
