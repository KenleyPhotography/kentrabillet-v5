BEGIN;
ALTER TABLE public.kb_access_codes ADD COLUMN IF NOT EXISTS encrypted_code text;
CREATE OR REPLACE FUNCTION public.kb_generate_access_v9(p_owner uuid,p_name text,p_quantity integer,p_price integer,p_design jsonb,p_hashes text[],p_encrypted text[]) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r jsonb;
BEGIN
 IF cardinality(p_encrypted) IS DISTINCT FROM p_quantity THEN RAISE EXCEPTION 'Invalid encrypted codes'; END IF;
 r:=public.kb_generate_access(p_owner,p_name,p_quantity,p_price,p_design,p_hashes);
 UPDATE public.kb_access_codes a SET encrypted_code=x.value FROM jsonb_array_elements_text(r->'codes') WITH ORDINALITY c(value,n) JOIN unnest(p_encrypted) WITH ORDINALITY x(value,n) USING(n) WHERE a.ticket_code=c.value;
 RETURN r;
END; $$;
CREATE OR REPLACE FUNCTION public.kb_reissue_v9(p_owner uuid,p_event uuid,p_ticket text,p_hash text,p_encrypted text) RETURNS boolean LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NOT public.kb_reissue_access81(p_owner,p_event,p_ticket,p_hash) THEN RETURN false; END IF;
 UPDATE public.kb_access_codes SET encrypted_code=p_encrypted WHERE ticket_code=p_ticket;
 RETURN true;
END; $$;
-- Legacy reissues must clear stale ciphertext.
CREATE OR REPLACE FUNCTION public.kb_clear_stale_cipher() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN IF NEW.code_hash IS DISTINCT FROM OLD.code_hash AND NEW.encrypted_code IS NOT DISTINCT FROM OLD.encrypted_code THEN NEW.encrypted_code:=NULL; END IF; RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS kb_clear_stale_cipher ON public.kb_access_codes;
CREATE TRIGGER kb_clear_stale_cipher BEFORE UPDATE ON public.kb_access_codes FOR EACH ROW EXECUTE FUNCTION public.kb_clear_stale_cipher();
CREATE TABLE IF NOT EXISTS public.kb_scan_refusals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),agent_id uuid NOT NULL REFERENCES public.kb_scanner_agents(id),reason text NOT NULL CHECK(reason IN ('invalid','used','unsold')),created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.kb_scan_refusals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kb_scan_refusals FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.kb_scan_refusals TO service_role;
CREATE INDEX IF NOT EXISTS kb_scan_refusals_agent ON public.kb_scan_refusals(agent_id,reason);
CREATE INDEX IF NOT EXISTS kb_scan_activity_agent ON public.kb_scanner_activity(agent_id);
CREATE OR REPLACE FUNCTION public.kb_scan_v9(p_hash text,p_code text) RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
DECLARE a uuid; o uuid; st text; reason text;
BEGIN
 SELECT g.id,g.owner_id INTO a,o FROM public.kb_scanner_sessions s JOIN public.kb_scanner_agents g ON g.id=s.agent_id JOIN public.kb_profiles p ON p.id=g.owner_id WHERE s.token_hash=p_hash AND s.expires_at>extract(epoch FROM now()) AND g.active AND p.active FOR UPDATE OF s,g,p;
 IF a IS NULL THEN RETURN 'session'; END IF;
 IF public.kb_scanner_validate(p_hash,p_code) THEN RETURN 'valid'; END IF;
 SELECT t.status INTO st FROM public.tickets t JOIN public.events e ON e.id=t.event_id JOIN public.kb_scanner_events se ON se.event_id=e.id AND se.agent_id=a WHERE t.code=p_code AND e.owner_id=o;
 reason:=CASE st WHEN 'used' THEN 'used' WHEN 'available' THEN 'unsold' ELSE 'invalid' END;
 INSERT INTO public.kb_scan_refusals(agent_id,reason) VALUES(a,reason);
 RETURN reason;
END; $$;
REVOKE ALL ON FUNCTION public.kb_generate_access_v9(uuid,text,integer,integer,jsonb,text[],text[]),public.kb_reissue_v9(uuid,uuid,text,text,text),public.kb_scan_v9(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kb_generate_access_v9(uuid,text,integer,integer,jsonb,text[],text[]),public.kb_reissue_v9(uuid,uuid,text,text,text),public.kb_scan_v9(text,text) TO service_role;
COMMIT;

