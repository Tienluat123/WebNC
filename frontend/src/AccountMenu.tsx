import { useEffect, useRef, useState } from 'react';
import { accountInitial, emailParts, groupCode } from './utils/labels';

/** The account in the header: short on the button, in full once opened. */
export default function AccountMenu({
  email,
  groupId,
  admin,
  onGroups,
  onSignOut,
}: Readonly<{
  email: string | null;
  groupId?: string;
  admin: boolean;
  onGroups: () => void;
  /** Resolves to false when signing out failed. */
  onSignOut: () => Promise<boolean>;
}>) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [name] = emailParts(email ?? 'Tài khoản');

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  async function leave() {
    setBusy(true);
    setFailed(false);
    const ok = await onSignOut();
    setBusy(false);
    setFailed(!ok);
  }

  return (
    <div className="account-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="workspace-status"
        aria-expanded={open}
        aria-controls="account-panel"
        aria-label={`Tài khoản ${email ?? ''}`.trim()}
        onClick={() => {
          setFailed(false);
          setOpen(!open);
        }}
      >
        <span className="account-initial" aria-hidden="true">
          {accountInitial(email)}
        </span>
        <span className="account-name">{name}</span>
        {admin && <span className="admin-badge">Admin</span>}
      </button>
      <div id="account-panel" className="account-panel" hidden={!open}>
        <p className="account-full">{email ?? 'Đã đăng nhập'}</p>
        <p className="tags">
          <span>
            {groupId ? `Nhóm ${groupCode(groupId)}` : 'Chưa chọn nhóm'}
          </span>
          {admin && <span className="admin-badge">Admin</span>}
        </p>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onGroups();
          }}
        >
          {groupId ? 'Đến trang Nhóm' : 'Chọn nhóm'}
        </button>
        <button type="button" disabled={busy} onClick={() => void leave()}>
          {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
        {failed && (
          <p className="error" role="alert">
            Chưa đăng xuất được. Kiểm tra mạng rồi thử lại.
          </p>
        )}
      </div>
    </div>
  );
}
