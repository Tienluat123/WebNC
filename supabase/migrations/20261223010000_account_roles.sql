-- Backend storage is authoritative; user-editable auth metadata is not a role grant.
ALTER TABLE public.profiles
  ADD COLUMN role text NOT NULL DEFAULT 'member'
  CONSTRAINT profiles_role CHECK (role IN ('member', 'business', 'admin'));

-- An account must not insert an admin row or update its own role through PostgREST.
-- Profile interests continue to be updated by the Express backend connection.
REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
DROP POLICY "users can update own profile" ON public.profiles;
