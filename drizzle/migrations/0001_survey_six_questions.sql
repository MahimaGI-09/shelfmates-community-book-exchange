ALTER TABLE public.survey_responses
  ALTER COLUMN name DROP NOT NULL,
  ALTER COLUMN city DROP NOT NULL,
  ALTER COLUMN would_lend DROP NOT NULL,
  ALTER COLUMN would_borrow DROP NOT NULL,
  ALTER COLUMN wants_community DROP NOT NULL,
  ALTER COLUMN books_per_month DROP NOT NULL,
  ADD COLUMN books_last_3_months text,
  ADD COLUMN sources text[] NOT NULL DEFAULT '{}',
  ADD COLUMN wanted_titles text,
  ADD COLUMN fee_two_weeks integer,
  ADD COLUMN deposit_ok integer,
  ADD COLUMN would_pick_up text,
  ADD COLUMN phone text;

COMMENT ON COLUMN public.survey_responses.name IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.email IS 'DEPRECATED: replaced by phone';
COMMENT ON COLUMN public.survey_responses.city IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.area IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.latitude IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.longitude IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.would_lend IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.would_borrow IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.wants_community IS 'DEPRECATED: not asked in the six-question survey';
COMMENT ON COLUMN public.survey_responses.books_per_month IS 'DEPRECATED: replaced by books_last_3_months';
COMMENT ON COLUMN public.survey_responses.concerns IS 'DEPRECATED: not asked in the six-question survey';