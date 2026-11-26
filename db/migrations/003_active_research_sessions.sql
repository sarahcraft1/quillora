-- Enforce logout/revocation in database authorization, including direct REST/RPC.
-- Review/apply on the existing identified Supabase project after migration 002.
begin;
create function public.research_session_active() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
  select 1 from auth.sessions s
  where s.user_id = (select auth.uid())
   and s.id::text = ((select auth.jwt())->>'session_id')
 );
$$;
revoke all on function public.research_session_active() from public, anon;
grant execute on function public.research_session_active() to authenticated;

alter policy research_owner_select on public.research_workspaces
 using ((select auth.uid()) = owner_id and (select public.research_session_active()));
alter policy research_owner_insert on public.research_workspaces
 with check ((select auth.uid()) = owner_id and (select public.research_session_active()));
alter policy research_owner_update on public.research_workspaces
 using ((select auth.uid()) = owner_id and (select public.research_session_active()))
 with check ((select auth.uid()) = owner_id and (select public.research_session_active()));
alter policy research_owner_delete on public.research_workspaces
 using ((select auth.uid()) = owner_id and (select public.research_session_active()));
commit;
