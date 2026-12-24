-- Backend-only measurements; ownership never appears in the event payload.
CREATE TABLE public.planner_runs (
  id uuid PRIMARY KEY,
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('ai', 'manual')),
  created_at timestamptz NOT NULL
);

CREATE TABLE public.run_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id uuid NOT NULL REFERENCES public.planner_runs(id) ON DELETE CASCADE,
  time timestamptz NOT NULL,
  level text NOT NULL CHECK (level IN ('info', 'warn')),
  service text NOT NULL CHECK (service = 'planner'),
  event text NOT NULL CHECK (event IN ('request_opened', 'model_call', 'tool_call',
    'repair_round', 'validator_run', 'run_limited', 'schedule_edited', 'plan_saved')),
  metrics jsonb NOT NULL CHECK (jsonb_typeof(metrics) = 'object')
);
CREATE INDEX run_events_run_order ON public.run_events (run_id, id);
CREATE INDEX run_events_time ON public.run_events (time);
ALTER TABLE public.planner_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.run_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.planner_runs, public.run_events FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.run_events_id_seq FROM anon, authenticated;
