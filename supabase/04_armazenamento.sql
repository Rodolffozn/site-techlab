-- =====================================================================
-- TECHLAB IA | 04_armazenamento.sql  (Etapa 05 passo 03, Etapa 13 passo 05)
-- Bucket PRIVADO para fotos e documentos. Limite: 5 MB; tipos: JPG, PNG,
-- WEBP e PDF. Caminho obrigatório: {entidade}/{id}/{nome-aleatório}.{ext}
-- Downloads só por link assinado de curta duração.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anexos', 'anexos', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Verifica se a pasta {entidade}/{id} pertence a algo que o usuário pode ver/editar
create or replace function public.pasta_anexo_permitida(p_nome text, p_editar boolean)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_partes text[] := string_to_array(p_nome, '/');
  v_id uuid;
begin
  if array_length(v_partes, 1) <> 3 then return false; end if;
  begin
    v_id := v_partes[2]::uuid;
  exception when others then
    return false;
  end;
  if v_partes[1] = 'os' then
    return case when p_editar then public.pode_editar_os(v_id) else public.pode_ver_os(v_id) end;
  elsif v_partes[1] = 'equipamento' then
    return case when p_editar then public.pode_editar_equip(v_id) else public.pode_ver_equip(v_id) end;
  end if;
  return false;
end $$;
grant execute on function public.pasta_anexo_permitida(text, boolean) to authenticated;

drop policy if exists tl_anexos_ler on storage.objects;
drop policy if exists tl_anexos_enviar on storage.objects;
drop policy if exists tl_anexos_apagar on storage.objects;

create policy tl_anexos_ler on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and public.pasta_anexo_permitida(name, false));

create policy tl_anexos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and public.pasta_anexo_permitida(name, true));

create policy tl_anexos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and public.eh_gestor());
