-- Private place activity. Review text is never read by the model tools.
CREATE TABLE place_want_to_go (
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  place_id   text NOT NULL CHECK (place_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, place_id)
);

CREATE TABLE place_check_ins (
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  place_id      text NOT NULL CHECK (place_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, place_id)
);

CREATE TABLE place_reviews (
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  place_id   text NOT NULL CHECK (place_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  rating     smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text       text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, place_id),
  CONSTRAINT review_requires_check_in FOREIGN KEY (user_id, place_id)
    REFERENCES place_check_ins (user_id, place_id) ON DELETE CASCADE
);

ALTER TABLE place_want_to_go ENABLE ROW LEVEL SECURITY;
ALTER TABLE place_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE place_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users manage their wanted places"
  ON place_want_to_go FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "users manage their check-ins"
  ON place_check_ins FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "users manage their reviews"
  ON place_reviews FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
