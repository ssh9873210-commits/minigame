-- 미니게임 올림픽: Supabase SQL Editor 에 붙여넣고 RUN 하세요.

create table if not exists mg_rooms (
  code text primary key,
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists mg_players (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references mg_rooms(code) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 12),
  total int not null default 0,
  created_at timestamptz not null default now(),
  unique (room_code, nickname)
);

create table if not exists mg_results (
  id bigint generated always as identity primary key,
  room_code text not null references mg_rooms(code) on delete cascade,
  round int not null,
  player_id uuid not null references mg_players(id) on delete cascade,
  score int not null default 0,
  cleared boolean not null default false,
  time_ms int not null default 0,
  created_at timestamptz not null default now(),
  unique (room_code, round, player_id)
);
create index if not exists mg_results_room_round on mg_results(room_code, round);

-- 소수결 게임(0·1) · 꿀단지 나누기(0~5) 선택 저장
create table if not exists mg_votes (
  room_code text not null,
  round int not null,
  player_id uuid not null,
  q int not null,
  pick int not null,
  created_at timestamptz not null default now(),
  primary key (room_code, round, player_id, q)
);
alter table mg_votes drop constraint if exists mg_votes_pick_check;
alter table mg_votes add constraint mg_votes_pick_check check (pick between 0 and 5);
alter table mg_votes enable row level security;
drop policy if exists mg_votes_anon on mg_votes;
create policy mg_votes_anon on mg_votes for all to anon using (true) with check (true);

-- 교실용: 로그인 없이(anon 키) 읽기/쓰기 허용
alter table mg_rooms enable row level security;
alter table mg_players enable row level security;
alter table mg_results enable row level security;
drop policy if exists mg_rooms_anon on mg_rooms;
drop policy if exists mg_players_anon on mg_players;
drop policy if exists mg_results_anon on mg_results;
create policy mg_rooms_anon on mg_rooms for all to anon using (true) with check (true);
create policy mg_players_anon on mg_players for all to anon using (true) with check (true);
create policy mg_results_anon on mg_results for all to anon using (true) with check (true);

-- 실시간(Realtime) 켜기
alter publication supabase_realtime add table mg_rooms, mg_players, mg_results;

-- 서버 시각(ms): 기기마다 시계가 달라도 선생님·학생 화면의 시간을 맞추는 데 씀
create or replace function public.mg_now() returns bigint language sql volatile set search_path = '' as $$ select (extract(epoch from clock_timestamp())*1000)::bigint $$;
grant execute on function public.mg_now() to anon;

-- (선택) 일주일 지난 방 정리: 필요할 때 직접 실행
-- delete from mg_rooms where created_at < now() - interval '7 days';
