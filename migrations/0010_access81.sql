BEGIN;
CREATE OR REPLACE FUNCTION public.kb_reissue_access81(p_owner uuid,p_event uuid,p_ticket text,p_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM 1 FROM public.tickets t JOIN public.events e ON e.id=t.event_id JOIN public.kb_profiles p ON p.id=e.owner_id WHERE t.code=p_ticket AND t.event_id=p_event AND e.owner_id=p_owner AND p.active AND t.status='available' FOR UPDATE OF t;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO public.kb_access_codes(ticket_code,code_hash,status) VALUES(p_ticket,p_hash,'available') ON CONFLICT(ticket_code) DO UPDATE SET code_hash=excluded.code_hash,status='available',used_at=NULL;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.kb_reissue_access81(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kb_reissue_access81(uuid,uuid,text,text) TO service_role;
COMMIT;