-- Quillora research only. Apply to the owner-identified Supabase project after review.
-- Does not apply the separate Canvas migration or alter existing auth users.
begin;
create table public.research_workspaces (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 document jsonb not null default '{"saved":[],"assignments":[]}'::jsonb,
 revision bigint not null default 0 check (revision >= 0 and revision < 9007199254740991),
 last_mutation uuid,
 updated_at timestamptz not null default now(),
 constraint research_document_shape check (
  jsonb_typeof(document) = 'object' and document ? 'saved' and document ? 'assignments'
  and jsonb_typeof(document->'saved') = 'array' and jsonb_typeof(document->'assignments') = 'array'
  and octet_length(document::text) <= 11000000
 )
);
alter table public.research_workspaces enable row level security;
alter table public.research_workspaces force row level security;
revoke all on public.research_workspaces from public, anon;
grant select, insert, update, delete on public.research_workspaces to authenticated;
create policy research_owner_select on public.research_workspaces for select to authenticated
 using ((select auth.uid()) = owner_id);
create policy research_owner_insert on public.research_workspaces for insert to authenticated
 with check ((select auth.uid()) = owner_id);
create policy research_owner_update on public.research_workspaces for update to authenticated
 using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy research_owner_delete on public.research_workspaces for delete to authenticated
 using ((select auth.uid()) = owner_id);

-- Revision comparison and update occur in one transaction under a row lock.
-- Owner identity comes from the verified JWT, never an argument from the client.
-- A retried request with the same mutation ID/document returns its confirmed result.
create function public.save_research_workspace(expected_revision bigint, mutation_id uuid, new_document jsonb)
returns table(document jsonb, revision bigint)
language plpgsql security invoker set search_path = '' as $$
declare owner uuid := auth.uid(); current_row public.research_workspaces%rowtype;
begin
 if owner is null then raise exception 'Authentication required' using errcode = '42501'; end if;
 if expected_revision is null or expected_revision < 0 or expected_revision >= 9007199254740991 or mutation_id is null or new_document is null then
  raise exception 'Invalid save request' using errcode = '22023';
 end if;
 if expected_revision = 0 then
  insert into public.research_workspaces(owner_id) values (owner) on conflict (owner_id) do nothing;
 end if;
 select w.* into current_row from public.research_workspaces w where w.owner_id = owner for update;
 if not found then return; end if;
 if current_row.last_mutation = mutation_id then
  if current_row.document = new_document then return query select current_row.document, current_row.revision; end if;
  return;
 end if;
 if current_row.revision <> expected_revision then return; end if;
 return query update public.research_workspaces w
 set document = new_document, revision = w.revision + 1, last_mutation = mutation_id, updated_at = now()
 where w.owner_id = owner returning w.document, w.revision;
end;
$$;
revoke all on function public.save_research_workspace(bigint, uuid, jsonb) from public, anon;
grant execute on function public.save_research_workspace(bigint, uuid, jsonb) to authenticated;
commit;
