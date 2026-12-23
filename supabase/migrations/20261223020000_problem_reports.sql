CREATE TABLE public.problem_reports (
  id uuid PRIMARY KEY,
  plan_id uuid NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES public.planner_runs(id) ON DELETE CASCADE,
  day_index integer NOT NULL CHECK (day_index >= 0),
  stop_index integer NOT NULL CHECK (stop_index >= 0),
  place_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('closed','wrong_price','too_far','poor_fit')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL
);
CREATE INDEX problem_reports_by_plan ON public.problem_reports(plan_id, created_at DESC, id);
ALTER TABLE public.problem_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.problem_reports FROM anon, authenticated;

ALTER TABLE public.run_events DROP CONSTRAINT run_events_event_check;
ALTER TABLE public.run_events ADD CONSTRAINT run_events_event_check CHECK (
  event IN ('request_opened','model_call','tool_call','repair_round','validator_run',
            'run_limited','schedule_edited','plan_saved','problem_reported')
);
