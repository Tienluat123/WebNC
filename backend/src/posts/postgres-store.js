import { databaseUnavailable } from '../database.js';

const published = "(p.kind='moment' OR p.approved_at IS NOT NULL)";

/** @param {ReturnType<typeof import('../database.js').createDatabase>} pool
 * @returns {import('./types.ts').PostsStore} */
export function createPostsStore(pool) {
  async function query(sql, args) {
    try {
      return await pool.query(sql, args);
    } catch {
      throw databaseUnavailable();
    }
  }
  return {
    async list(userId, admin) {
      const result = await query(
        `SELECT p.id,p.kind,p.body AS text,p.created_at AS "createdAt",
   p.author_id=$1 AS mine, CASE WHEN ${published} THEN 'published' ELSE 'pending' END AS status,
   (SELECT count(*)::int FROM public.post_likes WHERE post_id=p.id) AS "likeCount",
   EXISTS(SELECT 1 FROM public.post_likes WHERE post_id=p.id AND user_id=$1) AS liked,
   COALESCE((SELECT jsonb_agg(jsonb_build_object('text',c.body,'createdAt',c.created_at) ORDER BY c.id)
      FROM public.post_comments c WHERE c.post_id=p.id),'[]'::jsonb) AS comments
   FROM public.posts p WHERE ${published} OR p.author_id=$1 OR $2::boolean
   ORDER BY p.created_at DESC,p.id`,
        [userId, admin],
      );
      return result.rows;
    },
    async insert({ id, authorId, kind, text }) {
      await query(
        'INSERT INTO public.posts (id,author_id,kind,body) VALUES ($1,$2,$3,$4)',
        [id, authorId, kind, text],
      );
    },
    async approve(id, userId) {
      const { rowCount } = await query(
        `UPDATE public.posts SET approved_by=$2,approved_at=now()
    WHERE id=$1 AND kind='promotion' AND approved_at IS NULL AND author_id<>$2`,
        [id, userId],
      );
      return rowCount === 1;
    },
    async like(id, userId, liked) {
      // The outer SELECT distinguishes a safe retry from an inaccessible post.
      const change = liked
        ? 'INSERT INTO public.post_likes(post_id,user_id) SELECT id,$2 FROM visible ON CONFLICT DO NOTHING'
        : 'DELETE FROM public.post_likes WHERE post_id IN (SELECT id FROM visible) AND user_id=$2';
      const { rowCount } = await query(
        `WITH visible AS (SELECT id FROM public.posts p WHERE id=$1 AND ${published}),
     changed AS (${change}) SELECT id FROM visible`,
        [id, userId],
      );
      return rowCount === 1;
    },
    async comment(id, userId, text) {
      const { rowCount } = await query(
        `INSERT INTO public.post_comments(post_id,author_id,body)
    SELECT id,$2,$3 FROM public.posts p WHERE id=$1 AND ${published}`,
        [id, userId, text],
      );
      return rowCount === 1;
    },
  };
}
