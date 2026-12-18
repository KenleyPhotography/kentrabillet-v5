BEGIN;
CREATE OR REPLACE FUNCTION public.kb_generate_access(p_owner uuid,p_name text,p_quantity integer,p_price integer,p_design jsonb,p_hashes text[]) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r jsonb;
BEGIN
 IF p_hashes IS NULL OR cardinality(p_hashes) IS DISTINCT FROM p_quantity THEN RAISE EXCEPTION 'Invalid hashes'; END IF;
 r := public.kb_generate(p_owner,p_name,p_quantity,p_price,p_design);
 INSERT INTO public.kb_access_codes(ticket_code,code_hash)
 SELECT c.value,h.value FROM jsonb_array_elements_text(r->'codes') WITH ORDINALITY c(value,n) JOIN unnest(p_hashes) WITH ORDINALITY h(value,n) USING(n);
 RETURN r;
END; $$;
REVOKE ALL ON FUNCTION public.kb_generate_access(uuid,text,integer,integer,jsonb,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kb_generate_access(uuid,text,integer,integer,jsonb,text[]) TO service_role;
COMMIT;
