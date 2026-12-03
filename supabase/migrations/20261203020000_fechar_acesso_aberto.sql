-- Fecha a app: cada conta vê e altera só o que é seu.
-- Aplicar SÓ depois de a entrada por email funcionar em produção (PR das contas de cliente).

-- Orçamentos: seguem o dono do projecto.
create policy "quotes_owner_all" on public.quotes
  for all to authenticated
  using (exists (select 1 from public.projects p where p.id = quotes.project_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.projects p where p.id = quotes.project_id and p.owner_id = (select auth.uid())));

-- Retirar o acesso aberto (criado em 20261201030000_sem_login.sql).
drop policy if exists "projects_link_all" on public.projects;
drop policy if exists "plans_link_all" on public.plans;
drop policy if exists "variants_link_all" on public.variants;
drop policy if exists "quotes_link_all" on public.quotes;

drop policy if exists "plantas_link_select" on storage.objects;
drop policy if exists "plantas_link_insert" on storage.objects;
drop policy if exists "plantas_link_update" on storage.objects;
drop policy if exists "plantas_link_delete" on storage.objects;
