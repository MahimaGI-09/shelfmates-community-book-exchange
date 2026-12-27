CREATE TABLE public.response_access_attempts (key text PRIMARY KEY, attempts integer NOT NULL, window_start timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.response_access_attempts TO service_role;
REVOKE ALL ON public.response_access_attempts FROM anon, authenticated;
ALTER TABLE public.response_access_attempts ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.take_response_access_attempt(_key text, _limit integer, _window interval) RETURNS boolean LANGUAGE sql SET search_path = '' AS $$
 INSERT INTO public.response_access_attempts AS a (key, attempts) VALUES (_key, 1)
 ON CONFLICT (key) DO UPDATE SET attempts = CASE WHEN a.window_start < now() - _window THEN 1 ELSE a.attempts + 1 END, window_start = CASE WHEN a.window_start < now() - _window THEN now() ELSE a.window_start END
 RETURNING a.attempts <= _limit;
$$;
CREATE FUNCTION public.return_response_access_attempt(_key text) RETURNS void LANGUAGE sql SET search_path = '' AS $$ UPDATE public.response_access_attempts SET attempts = greatest(attempts - 1, 0) WHERE key = _key; $$;
REVOKE ALL ON FUNCTION public.take_response_access_attempt(text,integer,interval), public.return_response_access_attempt(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.take_response_access_attempt(text,integer,interval), public.return_response_access_attempt(text) TO service_role;