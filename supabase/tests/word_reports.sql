-- Run only in an isolated Supabase test database after applying the migration.
begin;
insert into auth.users(id) values
  ('00000000-0000-0000-0000-000000000011'),
  ('00000000-0000-0000-0000-000000000012');

set local role anon;
do $$
begin
  begin
    perform public.submit_obcdle_word_report('abcde', 'sekizle', 5, 'rc4');
    raise exception 'Unauthenticated RPC accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","is_anonymous":false}', true);
do $$
begin
  begin
    perform public.submit_obcdle_word_report('abcde', 'sekizle', 5, 'rc4');
    raise exception 'Non-anonymous session accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","is_anonymous":true}', true);
do $$
begin
  begin
    perform public.submit_obcdle_word_report('çay', 'sekizle', 3, 'rc4');
    raise exception 'Wrong word length accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.submit_obcdle_word_report('ABCde', 'sekizle', 5, 'rc4');
    raise exception 'Non-normalized word accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.submit_obcdle_word_report('abcde', 'harfles', 4, 'rc4');
    raise exception 'False declared length accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.submit_obcdle_word_report('abcde', 'sekizle', 5, repeat('a', 65));
    raise exception 'Oversized version accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform 1 from public.word_reports;
    raise exception 'Player can read reports';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.reported_words set review_status = 'approved';
    raise exception 'Player can change moderation data';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.reported_words(word) values ('abcde');
    raise exception 'Player can write outside RPC';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select public.submit_obcdle_word_report('abcde', 'sekizle', 5, 'rc4');
select public.submit_obcdle_word_report('abcde', 'sekizle', 5, 'rc5');
select public.submit_obcdle_word_report('abcde', 'harfles', 5, 'rc4');
select public.submit_obcdle_word_report('çay', 'harfles', 3, 'rc4');
select public.submit_obcdle_word_report('kalem', 'sekizle', 5, 'rc4');
select public.submit_obcdle_word_report('kitap', 'sekizle', 5, 'rc4');
do $$
begin
  begin
    perform public.submit_obcdle_word_report('biber', 'sekizle', 5, 'rc4');
    raise exception 'Report rate limit bypassed';
  exception when sqlstate 'PT429' then null;
  end;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000012","is_anonymous":true}', true);
select public.submit_obcdle_word_report('abcde', 'sekizle', 5, 'rc4');
reset role;
do $$
begin
  if (select count(*) from public.word_reports where word = 'abcde') <> 3
     or (select count(distinct player_id) from public.word_reports where word = 'abcde') <> 2
     or (select count(*) from public.reported_words where word = 'abcde' and review_status = 'pending') <> 1 then
    raise exception 'Report deduplication or aggregation failed';
  end if;
end;
$$;

-- Isolate the 24-hour cap from the minute cap.
update public.word_reports set created_at = now() - interval '2 minutes'
  where player_id = '00000000-0000-0000-0000-000000000011';
insert into public.reported_words (word)
  select 'a' || substr('abcçdefgğhıijklmnoöprsştuüvyz', n, 1) from generate_series(1, 25) n;
insert into public.word_reports (player_id, word, game_id, word_length, dictionary_version, created_at)
  select '00000000-0000-0000-0000-000000000011',
    'a' || substr('abcçdefgğhıijklmnoöprsştuüvyz', n, 1), 'harfles', 2, 'rc4', now() - interval '2 minutes'
  from generate_series(1, 25) n;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011","is_anonymous":true}', true);
do $$
begin
  begin
    perform public.submit_obcdle_word_report('biber', 'sekizle', 5, 'rc4');
    raise exception 'Daily report limit bypassed';
  exception when sqlstate 'PT429' then null;
  end;
end;
$$;
rollback;
