import { transaction, databaseUnavailable } from '../database.js';

/** Persist private place activity. The service remains responsible for auth and validation. */
export function createPostgresPlacesStore(pool) {
  async function query(operation) {
    try {
      return await operation();
    } catch {
      throw databaseUnavailable();
    }
  }

  return {
    addWantToGo(userId, placeId) {
      return query(() =>
        pool.query(
          `INSERT INTO public.place_want_to_go (user_id, place_id)
           VALUES ($1, $2) ON CONFLICT (user_id, place_id) DO NOTHING`,
          [userId, placeId],
        ),
      );
    },
    removeWantToGo(userId, placeId) {
      return query(() =>
        pool.query(
          'DELETE FROM public.place_want_to_go WHERE user_id=$1 AND place_id=$2',
          [userId, placeId],
        ),
      );
    },
    checkIn(userId, placeId) {
      return query(async () => {
        const { rows } = await pool.query(
          `INSERT INTO public.place_check_ins (user_id, place_id)
           VALUES ($1, $2)
           ON CONFLICT (user_id, place_id) DO UPDATE SET checked_in_at = place_check_ins.checked_in_at
           RETURNING checked_in_at`,
          [userId, placeId],
        );
        return rows[0].checked_in_at.toISOString();
      });
    },
    async getStatus(userId, placeId) {
      return query(async () => {
        const [wanted, visited, review] = await Promise.all([
          pool.query(
            'SELECT 1 FROM public.place_want_to_go WHERE user_id=$1 AND place_id=$2',
            [userId, placeId],
          ),
          pool.query(
            'SELECT checked_in_at FROM public.place_check_ins WHERE user_id=$1 AND place_id=$2',
            [userId, placeId],
          ),
          pool.query(
            'SELECT rating, text, created_at AS "createdAt", updated_at AS "updatedAt" FROM public.place_reviews WHERE user_id=$1 AND place_id=$2',
            [userId, placeId],
          ),
        ]);
        return {
          wantToGo: wanted.rowCount > 0,
          checkedInAt: visited.rows[0]?.checked_in_at?.toISOString() ?? null,
          review: review.rows[0] ?? null,
        };
      });
    },
    async listMine(userId) {
      return query(async () => {
        const [wanted, visits, reviews] = await Promise.all([
          pool.query(
            'SELECT place_id AS "placeId" FROM public.place_want_to_go WHERE user_id=$1 ORDER BY created_at, place_id',
            [userId],
          ),
          pool.query(
            'SELECT place_id AS "placeId", checked_in_at AS "checkedInAt" FROM public.place_check_ins WHERE user_id=$1 ORDER BY checked_in_at, place_id',
            [userId],
          ),
          pool.query(
            'SELECT place_id AS "placeId", rating, text, created_at AS "createdAt", updated_at AS "updatedAt" FROM public.place_reviews WHERE user_id=$1 ORDER BY created_at, place_id',
            [userId],
          ),
        ]);
        return {
          wantToGo: wanted.rows.map((row) => row.placeId),
          checkIns: visits.rows.map((row) => ({
            placeId: row.placeId,
            checkedInAt: row.checkedInAt.toISOString(),
          })),
          reviews: reviews.rows,
        };
      });
    },
    createReview(userId, placeId, review) {
      return transaction(pool, async (db) => {
        const { rows } = await db.query(
          `INSERT INTO public.place_reviews (user_id, place_id, rating, text)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id, place_id) DO NOTHING
           RETURNING rating, text`,
          [userId, placeId, review.rating, review.text],
        );
        return rows[0] ?? null;
      });
    },
    updateReview(userId, placeId, review) {
      return transaction(pool, async (db) => {
        const { rows } = await db.query(
          `UPDATE public.place_reviews SET rating=$3, text=$4, updated_at=now()
           WHERE user_id=$1 AND place_id=$2 RETURNING rating, text`,
          [userId, placeId, review.rating, review.text],
        );
        return rows[0] ?? null;
      });
    },
  };
}
