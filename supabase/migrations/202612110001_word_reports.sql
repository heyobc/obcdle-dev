begin;

create table public.reported_words (
  word text collate "C" primary key check (word ~ '^[abcçdefgğhıijklmnoöprsştuüvyz]{2,15}$'),
  created_at timestamptz not null default now(),
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  linguistic_valid boolean,
  distribution_allowed boolean,
  sekizle_guess_allowed boolean,
  sekizle_answer_allowed boolean,
  harfles_allowed boolean
);

create table public.word_reports (
  player_id uuid not null references auth.users(id) on delete cascade,
  word text collate "C" not null references public.reported_words(word),
  game_id text not null check (game_id in ('sekizle', 'harfles')),
  word_length smallint not null check (
    word_length = char_length(word) and
    ((game_id = 'sekizle' and word_length = 5) or (game_id = 'harfles' and word_length between 2 and 15))
  ),
  dictionary_version text collate "C" not null check (dictionary_version ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  created_at timestamptz not null default now(),
  primary key (player_id, word, game_id)
);

create index word_reports_recent on public.word_reports (player_id, created_at desc);
create index word_reports_by_word on public.word_reports (word, game_id);
alter table public.reported_words enable row level security;
alter table public.word_reports enable row level security;
revoke all on public.reported_words, public.word_reports from public, anon, authenticated;

create function public.submit_obcdle_word_report(
  p_word text, p_game text, p_length integer, p_dictionary_version text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  received_at timestamptz;
begin
  if player is null or (auth.jwt()->>'is_anonymous') is distinct from 'true' then
    raise exception using errcode = '42501', message = 'Anonymous player session required';
  end if;

  if p_word is null or octet_length(p_word) > 30
     or p_word collate "C" !~ '^[abcçdefgğhıijklmnoöprsştuüvyz]{2,15}$'
     or p_game is null or p_game not in ('sekizle', 'harfles')
     or p_length is distinct from char_length(p_word)
     or (p_game = 'sekizle' and p_length <> 5)
     or p_dictionary_version is null or octet_length(p_dictionary_version) > 64
     or p_dictionary_version collate "C" !~ '^[a-z0-9][a-z0-9._-]{0,63}$' then
    raise exception using errcode = '22023', message = 'Invalid word report';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(player::text, 192049));
  if exists (select 1 from public.word_reports
      where player_id = player and word = p_word and game_id = p_game) then
    return true;
  end if;

  received_at := clock_timestamp();
  if (select count(*) from public.word_reports
      where player_id = player and created_at > received_at - interval '1 minute') >= 5
     or (select count(*) from public.word_reports
      where player_id = player and created_at > received_at - interval '1 day') >= 30 then
    raise sqlstate 'PT429' using message = 'Word report rate limit';
  end if;

  insert into public.reported_words (word, created_at) values (p_word, received_at)
    on conflict (word) do nothing;
  insert into public.word_reports (player_id, word, game_id, word_length, dictionary_version, created_at)
    values (player, p_word, p_game, p_length, p_dictionary_version, received_at);
  return true;
end;
$$;

revoke all on function public.submit_obcdle_word_report(text, text, integer, text) from public, anon, authenticated;
grant execute on function public.submit_obcdle_word_report(text, text, integer, text) to authenticated;

commit;
