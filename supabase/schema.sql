-- BenderBase database. There is no login: anyone with the link can read, add and edit.
-- Nothing can be permanently deleted from the app: "delete" only sets deleted_at.

create table public.parts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 4000),
  made text not null default 'no' check (made in ('yes', 'no', 'other')),
  made_note text not null default '' check (char_length(made_note) <= 40),
  printed text not null default 'no' check (printed in ('yes', 'no', 'other')),
  printed_note text not null default '' check (char_length(printed_note) <= 40),
  files jsonb not null default '[]'
    check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 40 and pg_column_size(files) < 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger parts_updated_at before update on public.parts
  for each row execute function public.touch_updated_at();

alter table public.parts enable row level security;
create policy "anyone can read" on public.parts for select to anon, authenticated using (true);
create policy "anyone can add" on public.parts for insert to anon, authenticated with check (deleted_at is null);
create policy "anyone can edit" on public.parts for update to anon, authenticated using (true) with check (true);

revoke all on public.parts from anon, authenticated;
grant select on public.parts to anon, authenticated;
grant insert (id, name, description, made, made_note, printed, printed_note, files) on public.parts to anon, authenticated;
grant update (name, description, made, made_note, printed, printed_note, files, deleted_at) on public.parts to anon, authenticated;

-- Adds and removes files in one statement, so two people editing do not overwrite each other.
create function public.change_part_files(part_id uuid, added jsonb, removed text[])
returns setof public.parts language sql security invoker set search_path = '' as $$
  update public.parts p
     set files = (
       select coalesce(jsonb_agg(f), '[]'::jsonb)
         from jsonb_array_elements(p.files) f
        where not (f ->> 'path' = any (removed))
     ) || added
   where p.id = part_id and p.deleted_at is null
  returning p.*;
$$;
grant execute on function public.change_part_files(uuid, jsonb, text[]) to anon, authenticated;

-- File storage: public to read, anyone can add, nobody can overwrite or delete.
insert into storage.buckets (id, name, public, file_size_limit)
values ('parts', 'parts', true, 52428800);

create policy "anyone can upload part files" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'parts'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}\.(png|jpg|jpeg|gif|webp|bmp|avif|stl|obj|3mf|glb|gltf|step|stp|iges|igs|f3d|sldprt|sldasm|dxf|gcode|bgcode)$'
  );
