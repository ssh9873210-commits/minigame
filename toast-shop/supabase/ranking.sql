-- 🍞 토스트집 랭킹 (Supabase 프로젝트 block-puzzle 에 적용됨)
-- 닉네임마다 최고 점수 하나만 남겨요. 표는 RPC로만 읽고 써요(anon 직접 접근 막음).
create table if not exists public.toast_ranking (
  nickname   text primary key check (char_length(nickname) between 1 and 10),
  score      integer not null check (score >= 0),
  ok         integer not null default 0,
  bad        integer not null default 0,
  plays      integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.toast_ranking enable row level security;
revoke all on public.toast_ranking from anon, authenticated;
create index if not exists toast_ranking_score_idx on public.toast_ranking (score desc, updated_at);

-- 점수 올리기: 최고 점수가 바뀔 때만 덮어쓰고, 내 순위를 돌려줘요
create or replace function public.toast_submit(p_nickname text, p_score integer, p_ok integer default 0, p_bad integer default 0)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_nick text := btrim(coalesce(p_nickname, ''));
  v_prev integer; v_best integer; v_rank bigint;
begin
  if char_length(v_nick) < 1 or char_length(v_nick) > 10 then raise exception 'invalid nickname' using errcode = '22023'; end if;
  if p_score is null or p_score < 0 or p_score > 1000000 then raise exception 'invalid score' using errcode = '22023'; end if;
  select score into v_prev from toast_ranking where nickname = v_nick for update;
  insert into toast_ranking as r (nickname, score, ok, bad)
  values (v_nick, p_score, greatest(coalesce(p_ok,0),0), greatest(coalesce(p_bad,0),0))
  on conflict (nickname) do update
    set plays = r.plays + 1,
        score = greatest(r.score, excluded.score),
        ok  = case when excluded.score > r.score then excluded.ok  else r.ok  end,
        bad = case when excluded.score > r.score then excluded.bad else r.bad end,
        updated_at = case when excluded.score > r.score then now() else r.updated_at end;
  select score into v_best from toast_ranking where nickname = v_nick;
  select count(*) + 1 into v_rank from toast_ranking where score > v_best;
  return json_build_object('best', v_best, 'previous', v_prev,
    'improved', v_prev is null or p_score > v_prev, 'rank', v_rank);
end $$;

-- 상위 랭킹 읽기
create or replace function public.toast_top(p_limit integer default 20)
returns table (nickname text, score integer, ok integer, bad integer)
language sql stable security definer set search_path = public as $$
  select nickname, score, ok, bad from toast_ranking
  order by score desc, updated_at asc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;

-- 선생님용 랭킹 초기화 (오락실 관리자 비밀번호로 확인)
create or replace function public.toast_admin_clear(p_admin text)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare s arcade_settings; n integer;
begin
  select * into s from arcade_settings where id = 1;
  if s.admin_hash <> crypt(coalesce(p_admin,''), s.admin_hash) then
    perform pg_sleep(0.6);
    raise exception 'bad_admin';
  end if;
  delete from toast_ranking where true;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.toast_submit(text, integer, integer, integer) from public;
revoke all on function public.toast_top(integer) from public;
revoke all on function public.toast_admin_clear(text) from public;
grant execute on function public.toast_submit(text, integer, integer, integer) to anon, authenticated;
grant execute on function public.toast_top(integer) to anon, authenticated;
grant execute on function public.toast_admin_clear(text) to anon, authenticated;

-- 선생님용 한 줄 삭제 (오락실 관리자 비밀번호로 확인)
create or replace function public.toast_admin_delete(p_admin text, p_nickname text)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare s arcade_settings; n integer;
begin
  select * into s from arcade_settings where id = 1;
  if s.admin_hash <> crypt(coalesce(p_admin,''), s.admin_hash) then
    perform pg_sleep(0.6);
    raise exception 'bad_admin';
  end if;
  delete from toast_ranking where nickname = p_nickname;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.toast_admin_delete(text, text) from public;
grant execute on function public.toast_admin_delete(text, text) to anon, authenticated;
