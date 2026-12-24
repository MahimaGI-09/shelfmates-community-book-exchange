CREATE TABLE public.survey_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  email text,
  city text NOT NULL,
  area text,
  latitude numeric(6,2),
  longitude numeric(6,2),
  would_lend text NOT NULL,
  would_borrow text NOT NULL,
  wants_community text NOT NULL,
  books_per_month text NOT NULL,
  genres text[] NOT NULL DEFAULT '{}',
  concerns text,
  agreed_to_terms boolean NOT NULL DEFAULT false,
  flagged_as_bot boolean NOT NULL DEFAULT false
);
CREATE INDEX survey_responses_created_at_idx ON public.survey_responses (created_at DESC);
GRANT ALL ON public.survey_responses TO service_role;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;