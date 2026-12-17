BEGIN;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS design jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE OR REPLACE FUNCTION public.studio_generate(p_name text,p_quantity integer,p_price integer,p_design jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v_event uuid; v_codes jsonb;
BEGIN
IF p_quantity IS NULL OR p_quantity NOT BETWEEN 1 AND 100 OR p_price IS NULL OR p_price NOT BETWEEN 0 AND 100000000 THEN RAISE EXCEPTION 'Invalid parameters'; END IF;
INSERT INTO public.events(name,design) VALUES(p_name,p_design) RETURNING id INTO v_event;
WITH ins AS (INSERT INTO public.tickets(code,event_id,price) SELECT 'KB-'||upper(replace(gen_random_uuid()::text,'-','')),v_event,p_price FROM generate_series(1,p_quantity) RETURNING code) SELECT jsonb_agg(code) INTO v_codes FROM ins;
RETURN jsonb_build_object('event_id',v_event,'codes',v_codes);
END; $$;
CREATE OR REPLACE FUNCTION public.studio_sell(p_codes text[]) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v_count integer; v_result jsonb;
BEGIN
IF cardinality(p_codes) IS NULL OR cardinality(p_codes) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid selection'; END IF;
WITH changed AS (UPDATE public.tickets SET status='sold',sold_at=now() WHERE code=ANY(p_codes) AND status='available' RETURNING code,price,status,event_id) SELECT count(*),jsonb_agg(to_jsonb(changed)) INTO v_count,v_result FROM changed;
IF v_count<>cardinality(p_codes) THEN RAISE EXCEPTION 'Unavailable ticket'; END IF;
RETURN v_result;
END; $$;
REVOKE ALL ON FUNCTION public.studio_generate(text,integer,integer,jsonb),public.studio_sell(text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_generate(text,integer,integer,jsonb),public.studio_sell(text[]) TO service_role;
COMMIT;
