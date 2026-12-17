BEGIN;
CREATE TABLE public.kb_profiles(id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, username text UNIQUE NOT NULL, email text NOT NULL, full_name text NOT NULL, phone text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true, can_create boolean NOT NULL DEFAULT false);
ALTER TABLE public.sessions ADD COLUMN owner_id uuid REFERENCES public.kb_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.events ADD COLUMN owner_id uuid REFERENCES public.kb_profiles(id);
ALTER TABLE public.tickets ADD COLUMN customer_name text, ADD COLUMN customer_phone text;
CREATE INDEX kb_events_owner ON public.events(owner_id);
CREATE TABLE public.kb_drafts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.kb_profiles(id), name text NOT NULL, design jsonb NOT NULL, price integer NOT NULL, updated_at timestamptz DEFAULT now());
ALTER TABLE public.kb_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kb_profiles,public.kb_drafts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.kb_profiles,public.kb_drafts TO service_role;
CREATE FUNCTION public.kb_generate(p_owner uuid,p_name text,p_quantity integer,p_price integer,p_design jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v_event uuid; v_codes jsonb;
BEGIN
IF NOT EXISTS(SELECT 1 FROM public.kb_profiles WHERE id=p_owner AND active AND can_create) OR p_quantity NOT BETWEEN 1 AND 1000 OR p_price NOT BETWEEN 0 AND 100000000 THEN RAISE EXCEPTION 'Invalid parameters'; END IF;
INSERT INTO public.events(name,design,owner_id) VALUES(p_name,p_design,p_owner) RETURNING id INTO v_event;
WITH ins AS (INSERT INTO public.tickets(code,event_id,price) SELECT 'KB-'||upper(replace(gen_random_uuid()::text,'-','')),v_event,p_price FROM generate_series(1,p_quantity) RETURNING code) SELECT jsonb_agg(code) INTO v_codes FROM ins;
RETURN jsonb_build_object('event_id',v_event,'codes',v_codes); END; $$;
CREATE FUNCTION public.kb_sell(p_owner uuid,p_codes text[],p_name text,p_phone text) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE n integer; r jsonb;
BEGIN
IF cardinality(p_codes) NOT BETWEEN 1 AND 100 OR NOT EXISTS(SELECT 1 FROM public.kb_profiles WHERE id=p_owner AND active) THEN RAISE EXCEPTION 'Invalid selection'; END IF;
WITH changed AS (UPDATE public.tickets t SET status='sold',sold_at=now(),customer_name=p_name,customer_phone=p_phone FROM public.events e WHERE t.event_id=e.id AND e.owner_id=p_owner AND t.code=ANY(p_codes) AND t.status='available' RETURNING t.code,t.price,t.status) SELECT count(*),jsonb_agg(to_jsonb(changed)) INTO n,r FROM changed;
IF n<>cardinality(p_codes) THEN RAISE EXCEPTION 'Unavailable ticket'; END IF; RETURN r; END; $$;
CREATE FUNCTION public.kb_entry(p_owner uuid,p_code text) RETURNS boolean LANGUAGE plpgsql SET search_path='' AS $$ BEGIN UPDATE public.tickets t SET status='used',used_at=now() FROM public.events e WHERE t.event_id=e.id AND e.owner_id=p_owner AND t.code=p_code AND t.status='sold' AND EXISTS(SELECT 1 FROM public.kb_profiles WHERE id=p_owner AND active); RETURN FOUND; END; $$;
CREATE FUNCTION public.kb_stats(p_owner uuid) RETURNS jsonb LANGUAGE sql SET search_path='' AS $$ SELECT jsonb_build_object('issued',count(*),'available',count(*) FILTER(WHERE t.status='available'),'sold',count(*) FILTER(WHERE t.status IN ('sold','used')),'used',count(*) FILTER(WHERE t.status='used'),'revenue',coalesce(sum(t.price) FILTER(WHERE t.status IN ('sold','used')),0)) FROM public.tickets t JOIN public.events e ON e.id=t.event_id WHERE e.owner_id=p_owner; $$;
REVOKE ALL ON FUNCTION public.kb_generate(uuid,text,integer,integer,jsonb),public.kb_sell(uuid,text[],text,text),public.kb_entry(uuid,text),public.kb_stats(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kb_generate(uuid,text,integer,integer,jsonb),public.kb_sell(uuid,text[],text,text),public.kb_entry(uuid,text),public.kb_stats(uuid) TO service_role;
COMMIT;
