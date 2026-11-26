-- Replace __AUTHORIZED_OWNER__ only with the signed-in owner's verified UUID.
-- Removes only the exact previously verified synthetic assignment and orphaned sources.
-- No other owner rows or unrelated assignments/sources are changed.
begin;
with target as (
 select owner_id,document from public.research_workspaces where owner_id='__AUTHORIZED_OWNER__'::uuid for update
), marked as (
 select a.value as assignment from target t cross join lateral jsonb_array_elements(t.document->'assignments') a
 where a.value->>'name'='Quillora cloud verification — test only'
 and a.value->>'notes'='Synthetic test note: verify that assignment notes persist in the signed-in account.'
 and a.value->>'question'='Urban climate adaptation'
), remaining as (
 select coalesce(jsonb_agg(a.value order by a.ordinality),'[]'::jsonb) as assignments
 from target t cross join lateral jsonb_array_elements(t.document->'assignments') with ordinality a
 where not exists(select 1 from marked m where m.assignment->>'id'=a.value->>'id')
), sources as (
 select coalesce(jsonb_agg(s.value order by s.ordinality),'[]'::jsonb) as saved
 from target t cross join lateral jsonb_array_elements(t.document->'saved') with ordinality s
 cross join remaining r
 where not (
  exists(select 1 from marked m cross join lateral jsonb_array_elements(m.assignment->'sources') x where x.value->>'id'=s.value->>'id')
  and not exists(select 1 from jsonb_array_elements(r.assignments) a cross join lateral jsonb_array_elements(a.value->'sources') x where x.value->>'id'=s.value->>'id')
  and not exists(select 1 from jsonb_array_elements(r.assignments) a cross join lateral jsonb_array_elements(coalesce(a.value->'research'->'notes','[]'::jsonb)) n where n.value->'source'->>'id'=s.value->>'id')
 )
), updated as (
 update public.research_workspaces w
 set document=jsonb_set(jsonb_set(w.document,'{assignments}',r.assignments),'{saved}',s.saved),revision=w.revision+1,last_mutation=gen_random_uuid(),updated_at=now()
 from remaining r,sources s
 where w.owner_id='__AUTHORIZED_OWNER__'::uuid and exists(select 1 from marked)
 returning 1
)
select (select count(*) from marked) as test_assignments_removed,(select count(*) from updated) as owner_rows_updated;
commit;
