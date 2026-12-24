-- Backend scheduler writes; only Express's stored-admin route can read history.
CREATE TABLE public.slo_checks (
  window_end timestamptz PRIMARY KEY,
  record jsonb NOT NULL CHECK (jsonb_typeof(record) = 'object')
);
CREATE TABLE public.slo_alerts (
  id uuid PRIMARY KEY,
  window_end timestamptz NOT NULL,
  intentional boolean NOT NULL,
  created_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('pending','sent','failed')),
  record jsonb NOT NULL CHECK (jsonb_typeof(record) = 'object'),
  UNIQUE (window_end,intentional),
  CHECK (record->>'id' = id::text),
  CHECK (record->>'status' = status)
);
CREATE INDEX slo_alerts_created ON public.slo_alerts (created_at DESC);
ALTER TABLE public.slo_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slo_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.slo_checks, public.slo_alerts FROM anon, authenticated;
