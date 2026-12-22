-- Additive migration: no existing questions, notes or review history are changed.
-- Automation is opt-in per user. No historical notes are automatically backfilled.
create table if not exists public.review_generation_preferences (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false
);
create table if not exists public.review_generation_jobs (
  note_id uuid primary key references public.notebook_notes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content_hash text not null,
  revision bigint not null default 1,
  status text not null default 'pending' check (status in ('pending','processing','retry','completed','skipped','failed')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  generated_count int not null default 0,
  error_message text,
  updated_at timestamptz not null default now()
);
create index if not exists review_jobs_ready_idx on public.review_generation_jobs (status,next_attempt_at);
create index if not exists review_jobs_owner_idx on public.review_generation_jobs (user_id,updated_at desc);
alter table public.review_generation_preferences enable row level security;
alter table public.review_generation_jobs enable row level security;
drop policy if exists review_preferences_own on public.review_generation_preferences;
create policy review_preferences_own on public.review_generation_preferences for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists review_jobs_read_own on public.review_generation_jobs;
create policy review_jobs_read_own on public.review_generation_jobs for select to authenticated using (user_id=auth.uid());
revoke all on public.review_generation_jobs from anon, authenticated;
grant select on public.review_generation_jobs to authenticated;
grant select,insert,update on public.review_generation_preferences to authenticated;
-- Only whitespace differences are ignored; case can be meaningful in code.
create or replace function public.review_content_hash(body text) returns text
language sql immutable set search_path='' as $$
  select md5(btrim(regexp_replace(coalesce(body,''),'[[:space:]]+',' ','g')))
$$;

-- Internal queue function; trigger and authenticated wrapper only.
create or replace function public.review_enqueue_internal(p_note uuid,p_force boolean default false,p_immediate boolean default false)
returns public.review_generation_jobs language plpgsql security definer set search_path='' as $$
declare n public.notebook_notes; j public.review_generation_jobs; h text; short_note boolean;
begin
  select * into n from public.notebook_notes where id=p_note;
  if not found then raise exception 'Anotação não encontrada'; end if;
  h:=public.review_content_hash(n.body);
  short_note:=length(btrim(coalesce(n.body,'')))<40;
  insert into public.review_generation_jobs(note_id,user_id,content_hash,status,next_attempt_at)
    values(n.id,n.user_id,h,case when short_note then 'skipped' else 'pending' end,now()+case when p_immediate then interval '0 seconds' else interval '45 seconds' end)
    on conflict(note_id) do nothing;
  select * into j from public.review_generation_jobs where note_id=n.id for update;
  if j.content_hash<>h or (p_force and j.status in ('failed','skipped')) then
    update public.review_generation_jobs set content_hash=h, revision=revision+1, status=case when short_note then 'skipped' else 'pending' end,
      attempts=0,next_attempt_at=now()+case when p_immediate then interval '0 seconds' else interval '45 seconds' end,
      lease_until=null,lease_token=null,error_message=null,generated_count=0,updated_at=now()
      where note_id=n.id returning * into j;
  end if;
  return j;
end $$;
revoke all on function public.review_enqueue_internal(uuid,boolean,boolean) from public,anon,authenticated;
create or replace function public.enqueue_review_note(p_note uuid)
returns public.review_generation_jobs language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.notebook_notes where id=p_note and user_id=auth.uid()) then
    raise exception 'Anotação não encontrada ou sem acesso' using errcode='42501';
  end if;
  return public.review_enqueue_internal(p_note,true,true);
end $$;
revoke all on function public.enqueue_review_note(uuid) from public,anon;
grant execute on function public.enqueue_review_note(uuid) to authenticated;
create or replace function public.queue_review_on_note_save()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and public.review_content_hash(new.body)=public.review_content_hash(old.body) then return new; end if;
  if exists(select 1 from public.review_generation_preferences where user_id=new.user_id and enabled) then
    perform public.review_enqueue_internal(new.id,false,false);
  end if;
  return new;
end $$;
revoke all on function public.queue_review_on_note_save() from public,anon,authenticated;
drop trigger if exists auto_review_note on public.notebook_notes;
create trigger auto_review_note after insert or update of body on public.notebook_notes
  for each row execute function public.queue_review_on_note_save();

-- Claims are atomic and leased; stale workers cannot publish.
create or replace function public.claim_review_job()
returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.review_generation_jobs; n public.notebook_notes; existing jsonb;
begin
  update public.review_generation_jobs set status='failed',error_message='O processamento não terminou após várias tentativas.',lease_token=null,lease_until=null,updated_at=now()
    where status='processing' and lease_until<=now() and attempts>=4;
  select * into j from public.review_generation_jobs
    where attempts<4 and ((status in ('pending','retry') and next_attempt_at<=now()) or (status='processing' and lease_until<=now()))
    order by next_attempt_at,note_id for update skip locked limit 1;
  if not found then return null; end if;
  select * into n from public.notebook_notes where id=j.note_id and user_id=j.user_id;
  if not found then return null; end if;
  -- Note may have been edited with automation disabled: do not process stale content.
  if j.content_hash<>public.review_content_hash(n.body) then
    update public.review_generation_jobs set status='skipped',error_message='A anotação mudou; coloque a versão atual na fila.',lease_token=null,lease_until=null,updated_at=now() where note_id=j.note_id;
    return null;
  end if;
  update public.review_generation_jobs set status='processing',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes',updated_at=now()
    where note_id=j.note_id returning * into j;
  select coalesce(jsonb_agg(x.question),'[]'::jsonb) into existing from (select question from public.quiz_questions where note_id=j.note_id and user_id=j.user_id order by created_at desc limit 80) x;
  return jsonb_build_object('note_id',j.note_id,'lease_token',j.lease_token,'revision',j.revision,'attempts',j.attempts,
    'title',n.title,'text',n.body,'existing',existing);
end $$;
revoke all on function public.claim_review_job() from public,anon,authenticated;
grant execute on function public.claim_review_job() to service_role;

-- Complete and insert in the same transaction. Existing answers/history are untouched.
create or replace function public.finish_review_job(p_note uuid,p_revision bigint,p_lease uuid,p_questions jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.review_generation_jobs; n public.notebook_notes; q jsonb; count_new int:=0; normalized text;
begin
  select * into j from public.review_generation_jobs where note_id=p_note for update;
  if not found or j.status<>'processing' or j.revision<>p_revision or j.lease_token is distinct from p_lease or j.lease_until<=now() then return false; end if;
  select * into n from public.notebook_notes where id=j.note_id and user_id=j.user_id;
  if not found or j.content_hash<>public.review_content_hash(n.body) then
    update public.review_generation_jobs set status='skipped',error_message='A anotação mudou durante o processamento.',lease_token=null,lease_until=null,updated_at=now() where note_id=j.note_id;
    return false;
  end if;
  if jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions)>8 then raise exception 'Lote de perguntas inválido'; end if;
  for q in select value from jsonb_array_elements(p_questions) loop
    if jsonb_typeof(q->'options')<>'array' or jsonb_array_length(q->'options')<>4 or coalesce(q->>'correct','') !~ '^[0-3]$' or length(btrim(coalesce(q->>'question','')))=0 then
      raise exception 'Pergunta inválida';
    end if;
    normalized:=btrim(regexp_replace(lower(q->>'question'),'[^[:alnum:]]+',' ','g'));
    if not exists(select 1 from public.quiz_questions where note_id=j.note_id and user_id=j.user_id and btrim(regexp_replace(lower(question),'[^[:alnum:]]+',' ','g'))=normalized) then
      insert into public.quiz_questions(user_id,note_id,question,options,correct,explanation)
      values(j.user_id,j.note_id,q->>'question',q->'options',(q->>'correct')::int,q->>'explanation');
      count_new:=count_new+1;
    end if;
  end loop;
  update public.review_generation_jobs set status='completed',generated_count=count_new,error_message=null,lease_token=null,lease_until=null,updated_at=now() where note_id=j.note_id;
  return true;
end $$;
revoke all on function public.finish_review_job(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.finish_review_job(uuid,bigint,uuid,jsonb) to service_role;
create or replace function public.fail_review_job(p_note uuid,p_revision bigint,p_lease uuid,p_error text,p_retry boolean,p_delay int)
returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
  update public.review_generation_jobs set status=case when p_retry and attempts<4 then 'retry' else 'failed' end,
    error_message=left(coalesce(p_error,'Falha de geração.'),200),next_attempt_at=now()+make_interval(secs=>greatest(60,least(coalesce(p_delay,60),3600))),
    lease_token=null,lease_until=null,updated_at=now()
    where note_id=p_note and revision=p_revision and status='processing' and lease_token=p_lease and lease_until>now();
  get diagnostics n=row_count; return n=1;
end $$;
revoke all on function public.fail_review_job(uuid,bigint,uuid,text,boolean,int) from public,anon,authenticated;
grant execute on function public.fail_review_job(uuid,bigint,uuid,text,boolean,int) to service_role;
