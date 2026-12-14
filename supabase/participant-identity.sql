-- Run before deploying participant identity support. Existing users stay unchanged.
begin;
alter table public.students add column if not exists jenis text not null default 'mahasiswa';
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.students'::regclass and conname = 'students_jenis_check') then
    alter table public.students add constraint students_jenis_check
      check (jenis in ('mahasiswa', 'dosen', 'staf')) not valid;
  end if;
end $$;
-- Legacy column names nim/participant_nims remain for session and AHK compatibility.
-- Check existing custom constraints on students.nim before importing 9-digit IDs.
commit;
