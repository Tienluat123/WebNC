-- Backend-only persistence. The browser uses Express for authorization and Save.
CREATE TABLE public.plan_drafts (
  id uuid PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  creator_id uuid NOT NULL REFERENCES auth.users(id),
  revision bigint NOT NULL CHECK (revision > 0),
  status text NOT NULL CHECK (status IN ('candidates','confirmed','review','saved')),
  record_json jsonb NOT NULL,
  CHECK (record_json->>'id' = id::text),
  CHECK (record_json->>'groupId' = group_id::text),
  CHECK (record_json->>'creatorId' = creator_id::text),
  CHECK ((record_json->>'revision')::bigint = revision),
  CHECK (record_json->>'status' = status)
);
CREATE INDEX plan_drafts_group ON public.plan_drafts (group_id);
ALTER TABLE public.plan_drafts ENABLE ROW LEVEL SECURITY;

-- Application authorization stays in Express. In particular a browser must not
-- change plan status directly to bypass validation and the two confirmations.
REVOKE ALL ON public.groups, public.group_members, public.plans, public.plan_drafts
  FROM anon, authenticated;
DROP POLICY "creator can manage own plans" ON public.plans;
