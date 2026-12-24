-- Optional public pseudonyms/preferences; authentication identities stay backend-only.
CREATE TABLE public.companion_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  public_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT false,
  interests text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(interests) <= 8),
  CHECK (interests <@ ARRAY['coffee','museum','street-food','parks','art','shopping','history','nightlife']::text[]),
  CHECK (NOT enabled OR cardinality(interests) > 0)
);
CREATE TABLE public.companion_blocks (
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id,target_id),
  CHECK (actor_id <> target_id)
);
CREATE INDEX companion_blocks_target ON public.companion_blocks (target_id,actor_id);
CREATE TABLE public.companion_reports (
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('spam','inappropriate','other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id,target_id),
  CHECK (actor_id <> target_id)
);
ALTER TABLE public.companion_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companion_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companion_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.companion_profiles, public.companion_blocks, public.companion_reports FROM anon, authenticated;
