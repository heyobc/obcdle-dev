-- Run only against an isolated test database after the migration.
begin;

insert into auth.users(id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');

set local role anon;
do $$
begin
  begin
    perform public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, 'like', null, null, 1);
    raise exception 'API anon can call RPC';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","is_anonymous":false}', true);
do $$
begin
  begin
    perform public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, 'like', null, null, 1);
    raise exception 'Non-anonymous session can call RPC';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","is_anonymous":true}', true);
select public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, 'like', null, null, 1);
select public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, 'like', null, null, 1);
do $$
begin
  begin
    perform public.submit_obcdle_feedback('relation', 'ara', 'yol', 'like', null, null, 2);
    raise exception 'Rate limit did not block writes';
  exception when sqlstate 'PT429' then null;
  end;
  begin
    perform public.submit_obcdle_feedback('relation', repeat('a', 129), 'yol', 'like', null, null, 2);
    raise exception 'Oversized input was accepted';
  exception when invalid_parameter_value then null;
  end;
end;
$$;
select pg_sleep(1.05);
select public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, 'dislike', null, null, 2);
select pg_sleep(1.05);
select public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, null, null, null, 3);
select public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, 'like', null, null, 1);
select pg_sleep(1.05);
select public.submit_obcdle_feedback('relation', 'ara', 'yol', 'like', null, null, 4);
select pg_sleep(1.05);
select public.submit_obcdle_feedback('relation', 'ara', 'yol', null, null, null, 5);
select pg_sleep(1.05);
select public.submit_obcdle_feedback('report', 'ara', 'yol', null, repeat('a', 64), 'unknown', 6);
select public.submit_obcdle_feedback('report', 'ara', 'yol', null, repeat('b', 64), 'unverified', 7);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","is_anonymous":true}', true);
select public.submit_obcdle_feedback('puzzle', repeat('a', 64), null, 'like', null, null, 8);
do $$
declare
  feedback_table text;
  statement text;
begin
  foreach feedback_table in array array['puzzle_feedback', 'relation_feedback', 'answer_reports'] loop
    foreach statement in array array[
      'select * from public.' || feedback_table,
      'update public.' || feedback_table || ' set player_id = auth.uid()',
      'delete from public.' || feedback_table
    ] loop
      begin
        execute statement;
        raise exception 'Direct table access allowed';
      exception when insufficient_privilege then null;
      end;
    end loop;
  end loop;
end;
$$;

reset role;
do $$
begin
  if (select count(*) from public.puzzle_feedback) <> 2
     or (select count(*) from public.puzzle_feedback where vote is null and revision = 3) <> 1
     or (select count(*) from public.relation_feedback where vote is null and revision = 5) <> 1
     or (select count(*) from public.answer_reports where reason = 'unknown') <> 1
     or (select count(*) from public.answer_reports) <> 1 then
    raise exception 'Feedback isolation, undo or deduplication failed';
  end if;
end;
$$;

rollback;
