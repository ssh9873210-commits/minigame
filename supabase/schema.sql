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

-- (선택) 일주일 지난 방 정리: 필요할 때 직접 실행
-- delete from mg_rooms where created_at < now() - interval '7 days';
