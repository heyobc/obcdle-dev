begin;

create table public.puzzle_feedback (
  player_id uuid not null references auth.users(id) on delete cascade,
  puzzle_key text collate "C" not null check (puzzle_key ~ '^[0-9a-f]{64}$'),
  vote text check (vote in ('like', 'dislike')),
  revision bigint not null check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (player_id, puzzle_key)
);

create table public.relation_feedback (
  player_id uuid not null references auth.users(id) on delete cascade,
  first_word text collate "C" not null check (first_word ~ '^[abcçdefgğhıijklmnoöprsştuüvyz]{1,32}$'),
  second_word text collate "C" not null check (second_word ~ '^[abcçdefgğhıijklmnoöprsştuüvyz]{1,32}$'),
  vote text check (vote in ('like', 'dislike')),
  revision bigint not null check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (first_word <> second_word),
  primary key (player_id, first_word, second_word)
);

create table public.answer_reports (
  player_id uuid not null references auth.users(id) on delete cascade,
  previous_word text collate "C" not null check (previous_word ~ '^[abcçdefgğhıijklmnoöprsştuüvyz]{1,32}$'),
  submitted_word text collate "C" not null check (submitted_word ~ '^[abcçdefgğhıijklmnoöprsştuüvyz]{1,32}$'),
  puzzle_key text collate "C" not null check (puzzle_key ~ '^[0-9a-f]{64}$'),
  reason text not null check (reason in ('unknown', 'unverified', 'dead_end', 'search_limit')),
  created_at timestamptz not null default now(),
  check (previous_word <> submitted_word),
  primary key (player_id, previous_word, submitted_word)
);

create index puzzle_feedback_player_recent on public.puzzle_feedback (player_id, updated_at desc);
create index relation_feedback_player_recent on public.relation_feedback (player_id, updated_at desc);
create index answer_reports_player_recent on public.answer_reports (player_id, created_at desc);

alter table public.puzzle_feedback enable row level security;
alter table public.relation_feedback enable row level security;
alter table public.answer_reports enable row level security;

-- No client table policies. The Dashboard uses its privileged database connection.
revoke all on public.puzzle_feedback, public.relation_feedback, public.answer_reports
  from public, anon, authenticated;

create function public.submit_obcdle_feedback(
  p_kind text, p_target text, p_second text, p_vote text, p_puzzle text, p_reason text, p_revision bigint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  received_at timestamptz;
  word_pattern constant text := '^[abcçdefgğhıijklmnoöprsştuüvyz]{1,32}$';
begin
  if player is null or (auth.jwt()->>'is_anonymous') is distinct from 'true' then
    raise exception using errcode = '42501', message = 'Anonymous player session required';
  end if;

  if p_kind is null or p_kind not in ('puzzle', 'relation', 'report')
     or p_target is null or octet_length(p_target) > 128
     or octet_length(p_second) > 128 or octet_length(p_vote) > 7
     or octet_length(p_puzzle) > 64 or octet_length(p_reason) > 12
     or p_revision is null or p_revision <= 0
     or p_revision > (extract(epoch from clock_timestamp()) + 300) * 1000000
     or (p_kind = 'puzzle' and (p_target collate "C" !~ '^[0-9a-f]{64}$' or p_second is not null))
     or (p_kind <> 'puzzle' and (p_second is null or p_target collate "C" !~ word_pattern
         or p_second collate "C" !~ word_pattern or p_target = p_second))
     or (p_kind = 'report' and (p_vote is not null or p_puzzle is null
         or p_puzzle collate "C" !~ '^[0-9a-f]{64}$' or p_reason is null
         or p_reason not in ('unknown', 'unverified', 'dead_end', 'search_limit')))
     or (p_kind <> 'report' and (p_puzzle is not null or p_reason is not null
         or (p_vote is not null and p_vote not in ('like', 'dislike')))) then
    raise exception using errcode = '22023', message = 'Invalid feedback';
  end if;

  -- Serialize writes for this verified player before checking replay and rate limits.
  perform pg_advisory_xact_lock(hashtextextended(player::text, 192048));
  if (p_kind = 'puzzle' and exists (
        select 1 from public.puzzle_feedback where player_id = player
          and puzzle_key = p_target and revision >= p_revision))
     or (p_kind = 'relation' and exists (
        select 1 from public.relation_feedback where player_id = player
          and first_word = p_target and second_word = p_second and revision >= p_revision))
     or (p_kind = 'report' and exists (
        select 1 from public.answer_reports where player_id = player
          and previous_word = p_target and submitted_word = p_second)) then
    return true;
  end if;

  received_at := clock_timestamp();
  if exists (select 1 from public.puzzle_feedback
        where player_id = player and updated_at > received_at - interval '1 second')
     or exists (select 1 from public.relation_feedback
        where player_id = player and updated_at > received_at - interval '1 second')
     or exists (select 1 from public.answer_reports
        where player_id = player and created_at > received_at - interval '1 second') then
    raise sqlstate 'PT429' using message = 'Feedback rate limit';
  end if;

  if p_kind = 'puzzle' then
    insert into public.puzzle_feedback (player_id, puzzle_key, vote, revision, created_at, updated_at)
      values (player, p_target, p_vote, p_revision, received_at, received_at)
      on conflict (player_id, puzzle_key) do update
        set vote = excluded.vote, revision = excluded.revision, updated_at = excluded.updated_at;
  elsif p_kind = 'relation' then
    insert into public.relation_feedback (player_id, first_word, second_word, vote, revision, created_at, updated_at)
      values (player, p_target, p_second, p_vote, p_revision, received_at, received_at)
      on conflict (player_id, first_word, second_word) do update
        set vote = excluded.vote, revision = excluded.revision, updated_at = excluded.updated_at;
  else
    insert into public.answer_reports (player_id, previous_word, submitted_word, puzzle_key, reason, created_at)
      values (player, p_target, p_second, p_puzzle, p_reason, received_at);
  end if;
  return true;
end;
$$;

revoke all on function public.submit_obcdle_feedback(text, text, text, text, text, text, bigint)
  from public, anon, authenticated;
grant execute on function public.submit_obcdle_feedback(text, text, text, text, text, text, bigint)
  to authenticated;

commit;
