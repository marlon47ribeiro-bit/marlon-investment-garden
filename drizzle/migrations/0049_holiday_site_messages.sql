-- Holiday messages are edited through admin-only RPCs and are shown publicly only on the matching Brasília date.
INSERT INTO public.platform_settings(key, value)
VALUES
  ('holiday_christmas_message', 'Neste Natal, agradecemos por fazer parte da nossa história. Que a esperança, a união e a alegria estejam presentes em cada novo começo. Feliz Natal, com carinho, equipe Natal Feliz! 🎄✨'),
  ('holiday_christmas_enabled', 'true'),
  ('holiday_new_year_message', 'Um novo ano começa, cheio de possibilidades. Obrigado por caminhar com a gente. Que este novo ciclo traga saúde, serenidade e muitas realizações. Feliz Ano Novo! 🥂✨'),
  ('holiday_new_year_enabled', 'true')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.holiday_messages_admin()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN
    RAISE EXCEPTION 'Acesso restrito ao administrador.';
  END IF;
  RETURN jsonb_build_object(
    'natal', COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_christmas_message'), ''),
    'natalAtivo', COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_christmas_enabled'), 'true')='true',
    'anoNovo', COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_new_year_message'), ''),
    'anoNovoAtivo', COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_new_year_enabled'), 'true')='true'
  );
END $$;
REVOKE ALL ON FUNCTION public.holiday_messages_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.holiday_messages_admin() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_holiday_messages(
  _christmas_message text,
  _new_year_message text,
  _christmas_enabled boolean,
  _new_year_enabled boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN
    RAISE EXCEPTION 'Acesso restrito ao administrador.';
  END IF;
  IF _christmas_message IS NULL OR length(trim(_christmas_message)) NOT BETWEEN 1 AND 1000
    OR _new_year_message IS NULL OR length(trim(_new_year_message)) NOT BETWEEN 1 AND 1000
    OR _christmas_enabled IS NULL OR _new_year_enabled IS NULL THEN
    RAISE EXCEPTION 'Informe as duas mensagens (até 1.000 caracteres) e o estado de publicação.';
  END IF;
  INSERT INTO public.platform_settings(key,value,updated_at) VALUES
    ('holiday_christmas_message',trim(_christmas_message),clock_timestamp()),
    ('holiday_christmas_enabled',_christmas_enabled::text,clock_timestamp()),
    ('holiday_new_year_message',trim(_new_year_message),clock_timestamp()),
    ('holiday_new_year_enabled',_new_year_enabled::text,clock_timestamp())
  ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=EXCLUDED.updated_at;
  RETURN public.holiday_messages_admin();
END $$;
REVOKE ALL ON FUNCTION public.set_holiday_messages(text,text,boolean,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_holiday_messages(text,text,boolean,boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.holiday_message_for_today()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _today date:=(clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date; _message text;
BEGIN
  IF _today=make_date(extract(year FROM _today)::integer,12,25)
    AND COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_christmas_enabled'),'true')='true' THEN
    _message:=COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_christmas_message'), 'Neste Natal, agradecemos por fazer parte da nossa história. Feliz Natal!');
    RETURN jsonb_build_object('title','Feliz Natal','message',_message);
  END IF;
  IF _today=make_date(extract(year FROM _today)::integer,1,1)
    AND COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_new_year_enabled'),'true')='true' THEN
    _message:=COALESCE((SELECT value FROM public.platform_settings WHERE key='holiday_new_year_message'), 'Que o novo ano traga esperança e novas possibilidades. Feliz Ano Novo!');
    RETURN jsonb_build_object('title','Feliz Ano Novo','message',_message);
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.holiday_message_for_today() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.holiday_message_for_today() TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
