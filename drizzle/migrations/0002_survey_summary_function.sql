CREATE OR REPLACE FUNCTION public.survey_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH r AS (
    SELECT * FROM public.survey_responses
    WHERE NOT flagged_as_bot AND books_last_3_months IS NOT NULL
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM r),
    'books', COALESCE((SELECT jsonb_object_agg(k, c) FROM (SELECT books_last_3_months AS k, count(*) AS c FROM r GROUP BY 1) s), '{}'::jsonb),
    'sources', COALESCE((SELECT jsonb_object_agg(k, c) FROM (SELECT unnest(sources) AS k, count(*) AS c FROM r GROUP BY 1) s), '{}'::jsonb),
    'genres', COALESCE((SELECT jsonb_object_agg(k, c) FROM (SELECT unnest(genres) AS k, count(*) AS c FROM r GROUP BY 1) s), '{}'::jsonb),
    'pickup', COALESCE((SELECT jsonb_object_agg(k, c) FROM (SELECT would_pick_up AS k, count(*) AS c FROM r WHERE would_pick_up IS NOT NULL GROUP BY 1) s), '{}'::jsonb),
    'fee', COALESCE((SELECT jsonb_object_agg(k, c) FROM (
      SELECT CASE
        WHEN fee_two_weeks = 0 THEN 'free'
        WHEN fee_two_weeks <= 20 THEN 'upto20'
        WHEN fee_two_weeks <= 50 THEN 'upto50'
        WHEN fee_two_weeks <= 100 THEN 'upto100'
        ELSE 'over100' END AS k, count(*) AS c
      FROM r WHERE fee_two_weeks IS NOT NULL GROUP BY 1) s), '{}'::jsonb),
    'feeMedian', (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY fee_two_weeks) FROM r WHERE fee_two_weeks IS NOT NULL),
    'depositMedian', (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY deposit_ok) FROM r WHERE deposit_ok IS NOT NULL)
  );
$$;

REVOKE ALL ON FUNCTION public.survey_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.survey_summary() TO service_role;