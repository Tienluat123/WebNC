import { useEffect, useMemo, useState } from 'react';
import { postsClient, type Feed, type PostView } from '../../api/posts';
import './posts.css';

const PAGE_SIZE = 10;

type Client = ReturnType<typeof postsClient>;
type Mutate = (
  work: () => Promise<unknown>,
  success: string,
) => Promise<boolean>;
type Controls = { client: Client; busy: boolean; mutate: Mutate };
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function Composer({
  client,
  busy,
  mutate,
  promotion,
}: Readonly<Controls & { promotion: boolean }>) {
  const [text, setText] = useState('');
  async function publish() {
    const ok = await mutate(
      () => client.publish(promotion, text),
      promotion ? 'Đã gửi quảng cáo chờ duyệt.' : 'Đã đăng khoảnh khắc.',
    );
    if (ok) setText('');
  }
  return (
    <form
      className="post-card post-composer"
      onSubmit={(e) => {
        e.preventDefault();
        void publish();
      }}
    >
      <label htmlFor="post-text">
        {promotion ? 'Tạo bài quảng cáo' : 'Chia sẻ khoảnh khắc'}
      </label>
      {promotion && (
        <p>Quảng cáo chỉ hiển thị với cộng đồng sau khi quản trị viên duyệt.</p>
      )}
      <textarea
        id="post-text"
        rows={4}
        maxLength={2000}
        disabled={busy}
        required
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          promotion
            ? 'Giới thiệu địa điểm hoặc ưu đãi…'
            : 'Điều gì khiến bạn nhớ nhất trên chuyến đi?'
        }
      />
      <div className="post-row">
        <small>{text.length}/2000</small>
        <button
          type="submit"
          className="button-primary"
          disabled={busy || !text.trim()}
        >
          {promotion ? 'Gửi duyệt' : 'Đăng bài'}
        </button>
      </div>
    </form>
  );
}

function PostCard({
  post,
  admin,
  client,
  busy,
  mutate,
}: Readonly<Controls & { post: PostView; admin: boolean }>) {
  const [comment, setComment] = useState('');
  const pending = post.status === 'pending';
  async function send() {
    if (
      await mutate(() => client.comment(post.id, comment), 'Đã gửi bình luận.')
    )
      setComment('');
  }
  return (
    <article className="post-card">
      <header className="post-row">
        <div className="post-badges">
          <strong className={`post-kind post-kind-${post.kind}`}>
            {post.kind === 'moment' ? 'Khoảnh khắc' : 'Quảng cáo'}
          </strong>
          {post.mine && <span>Của bạn</span>}
          {pending && <span className="post-pending">Chờ duyệt</span>}
        </div>
        <time dateTime={post.createdAt}>
          {dateFormat.format(new Date(post.createdAt))}
        </time>
      </header>
      <p className="post-copy">{post.text}</p>
      {pending && admin && !post.mine && (
        <button
          className="button-primary"
          type="button"
          disabled={busy}
          onClick={() =>
            void mutate(() => client.approve(post.id), 'Đã duyệt quảng cáo.')
          }
        >
          Duyệt quảng cáo
        </button>
      )}
      {!pending && (
        <>
          <div className="post-row post-actions">
            <button
              type="button"
              disabled={busy}
              aria-pressed={post.liked}
              onClick={() =>
                void mutate(
                  () => client.like(post.id, !post.liked),
                  post.liked ? 'Đã bỏ thích.' : 'Đã thích bài viết.',
                )
              }
            >
              <span aria-hidden="true">{post.liked ? '♥' : '♡'}</span>{' '}
              {post.liked ? 'Đã thích' : 'Thích'}{' '}
              <strong className="post-count">{post.likeCount}</strong>
            </button>
            {post.comments.length > 0 && (
              <small>
                <strong className="post-count">{post.comments.length}</strong>{' '}
                bình luận
              </small>
            )}
          </div>
          {post.comments.length > 0 && (
            <ol className="post-comments">
              {post.comments.map((c, i) => (
                <li key={i}>
                  <p className="post-copy">{c.text}</p>
                  <time dateTime={c.createdAt}>
                    {dateFormat.format(new Date(c.createdAt))}
                  </time>
                </li>
              ))}
            </ol>
          )}
          <form
            className="post-comment"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <input
              aria-label="Bình luận"
              placeholder="Viết bình luận…"
              required
              maxLength={500}
              disabled={busy}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <button type="submit" disabled={busy || !comment.trim()}>
              Gửi
            </button>
          </form>
        </>
      )}
    </article>
  );
}

function FeedView({ token }: Readonly<{ token: string }>) {
  const client = useMemo(() => postsClient(token), [token]);
  const [data, setData] = useState<Feed>();
  const [shown, setShown] = useState(PAGE_SIZE);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    client
      .list()
      .then(
        (feed) => {
          if (active) setData(feed);
        },
        () => {
          if (active) setError('Không tải được bài đăng. Hãy thử lại.');
        },
      )
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [client]);
  async function reload() {
    setBusy(true);
    setError('');
    try {
      setData(await client.list());
    } catch {
      setError('Không cập nhật được danh sách. Hãy tải lại.');
    } finally {
      setBusy(false);
    }
  }
  const mutate: Mutate = async (work, success) => {
    setMessage('');
    setError('');
    setBusy(true);
    try {
      await work();
    } catch {
      setBusy(false);
      setError('Không xác nhận được thao tác. Hãy tải lại trước khi thử tiếp.');
      return false;
    }
    setMessage(success);
    await reload();
    return true;
  };
  const controls = { client, mutate, busy };
  const pending = data?.posts.filter((p) => p.status === 'pending') ?? [];
  const published = data?.posts.filter((p) => p.status === 'published') ?? [];
  const admin = data?.role === 'admin';
  return (
    <>
      <div className="post-row posts-head">
        <h1>Bài đăng</h1>
        <button
          type="button"
          onClick={() => {
            setMessage('');
            void reload();
          }}
          disabled={busy}
        >
          Tải lại
        </button>
      </div>
      <div role="status">{busy ? 'Đang cập nhật…' : message}</div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <div className="posts-layout">
          <div>
            {!admin && (
              <>
                <h2>Viết bài</h2>
                <Composer {...controls} promotion={data.role === 'business'} />
              </>
            )}
            {(admin || pending.length > 0) && (
              <section>
                <h2>
                  Quảng cáo chờ duyệt{' '}
                  <span className="post-count">{pending.length}</span>
                </h2>
                {pending.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    admin={admin}
                    {...controls}
                  />
                ))}
              </section>
            )}
          </div>
          <section>
            <h2>Bảng tin cộng đồng</h2>
            {!published.length && <p>Chưa có bài đăng nào.</p>}
            {published.slice(0, shown).map((post) => (
              <PostCard key={post.id} post={post} admin={admin} {...controls} />
            ))}
            {published.length > shown && (
              <button
                type="button"
                onClick={() => setShown((count) => count + PAGE_SIZE)}
              >
                Xem thêm {Math.min(PAGE_SIZE, published.length - shown)} bài
              </button>
            )}
          </section>
        </div>
      )}
    </>
  );
}

export default function PostsPage({
  token,
  onSignIn,
}: Readonly<{ token: string | null; onSignIn: () => void }>) {
  return (
    <main className="posts-page">
      {token ? (
        <FeedView key={token} token={token} />
      ) : (
        <div className="auth-frame">
          <header className="page-header">
            <h1>Bài đăng</h1>
            <p className="intro">
              Khoảnh khắc và ưu đãi từ cộng đồng đi chơi Sài Gòn.
            </p>
          </header>
          <div className="auth-action">
            <h2>Đăng nhập để tiếp tục</h2>
            <p>Đăng nhập để xem bài, thích và bình luận.</p>
            <button type="button" className="button-primary" onClick={onSignIn}>
              Đăng nhập để xem bài
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
