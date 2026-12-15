-- PA3 schema: groups, group membership and saved plans.
-- Auth users live in auth.users (managed by Supabase Auth).
-- Express uses the service-role key and enforces application-level authorization;
-- RLS policies below are defense-in-depth.

-- ---------------------------------------------------------------------------
-- groups
-- ---------------------------------------------------------------------------
CREATE TABLE groups (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  total_budget_vnd integer     NOT NULL CHECK (total_budget_vnd >= 0),
  -- Rotating invite token: share the link /join?token=<invite_token> to invite.
  -- Regenerating the token invalidates all outstanding invite links.
  invite_token     uuid        NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- group_members
-- ---------------------------------------------------------------------------
-- One row per (group, user). member_ref is an opaque alias sent to the model
-- instead of the real user id; it must never be a user identifier.
CREATE TABLE group_members (
  group_id          uuid        NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id           uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Slug-safe alias used in plan JSON and tool calls; never the user's real id.
  member_ref        text        NOT NULL
                                CHECK (member_ref ~ '^[A-Za-z0-9_-]{1,64}$'),
  cap_vnd           integer     NOT NULL CHECK (cap_vnd >= 0),
  interests         text[]      NOT NULL DEFAULT '{}',
  visited_place_ids text[]      NOT NULL DEFAULT '{}',
  joined_at         timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (group_id, user_id),
  -- member_ref must be unique within a group so it can safely identify a slot.
  UNIQUE (group_id, member_ref)
);

-- ---------------------------------------------------------------------------
-- plans
-- ---------------------------------------------------------------------------
-- Stores the agent's output plus cost. Status transitions: draft → saved.
-- A draft is not visible to other group members; only the creator can read it
-- through the API. The backend validator runs once more before marking saved.
CREATE TABLE plans (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    uuid        NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  creator_id  uuid        NOT NULL REFERENCES auth.users(id),
  plan_json   jsonb       NOT NULL,
  cost_json   jsonb       NOT NULL,
  status      text        NOT NULL DEFAULT 'draft'
                          CHECK (status IN ('draft', 'saved')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  saved_at    timestamptz,
  -- saved_at must be set iff status = 'saved'.
  CONSTRAINT saved_has_timestamp CHECK (
    (status = 'saved') = (saved_at IS NOT NULL)
  )
);

-- Index for fetching a group's saved plans in creation order.
CREATE INDEX plans_group_saved ON plans (group_id, created_at)
  WHERE status = 'saved';

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE groups       ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE plans        ENABLE ROW LEVEL SECURITY;

-- groups: visible only to members.
CREATE POLICY "members can view their group"
  ON groups FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = groups.id
        AND group_members.user_id  = auth.uid()
    )
  );

-- group_members: readable by anyone in the same group.
CREATE POLICY "members can view group roster"
  ON group_members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM group_members gm
      WHERE gm.group_id = group_members.group_id
        AND gm.user_id  = auth.uid()
    )
  );

-- group_members: a user may only update their own row (cap, interests, visited).
-- Express enforces 403 for cross-user cap changes at the API layer (B4).
CREATE POLICY "member can update own row"
  ON group_members FOR UPDATE
  USING     (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- plans: creator can manage their own plans (draft and saved).
CREATE POLICY "creator can manage own plans"
  ON plans FOR ALL
  USING     (creator_id = auth.uid())
  WITH CHECK (creator_id = auth.uid());

-- plans: group members can read saved plans only; drafts are private.
CREATE POLICY "members can read saved plans"
  ON plans FOR SELECT
  USING (
    status = 'saved'
    AND EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = plans.group_id
        AND group_members.user_id  = auth.uid()
    )
  );
