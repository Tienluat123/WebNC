-- PA5 account-level interests, independent of group membership.
CREATE TABLE profiles (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  interests  text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users can view own profile"
  ON profiles FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "users can update own profile"
  ON profiles FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
