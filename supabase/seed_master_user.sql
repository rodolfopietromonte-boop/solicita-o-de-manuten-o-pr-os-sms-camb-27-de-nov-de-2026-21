-- ============================================================================
-- Seed do usuário MASTER da Central de Manutenção (Cambé · Saúde)
-- Execute este script no SQL Editor do Supabase (Dashboard → SQL Editor).
--
-- Usuário master:
--   E-mail: manutencaosaude@cambe.pr.gov.br
--   Senha:  Almox123456
--
-- O script é idempotente: se o usuário já existir, nada é alterado.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_uid uuid;
begin
  if not exists (
    select 1 from auth.users where email = 'manutencaosaude@cambe.pr.gov.br'
  ) then
    v_uid := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      created_at,
      updated_at,
      raw_app_meta_data,
      raw_user_meta_data
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_uid,
      'authenticated',
      'authenticated',
      'manutencaosaude@cambe.pr.gov.br',
      crypt('Almox123456', gen_salt('bf')),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Usuário Master · Almoxarifado e Manutenção"}'::jsonb
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_uid,
      jsonb_build_object(
        'sub', v_uid::text,
        'email', 'manutencaosaude@cambe.pr.gov.br'
      ),
      'email',
      v_uid::text,
      now(),
      now(),
      now()
    );
  end if;
end $$;