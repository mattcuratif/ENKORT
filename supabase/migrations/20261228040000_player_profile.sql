-- Player profile: home court, when they like to play, level, about, a photo, and what ENKORT may contact them about.
-- The contact choices are opt in: all off until the player ticks them.

alter table public.players add column if not exists home_venue_id text;
alter table public.players add column if not exists play_days text[] not null default '{}';
alter table public.players add column if not exists play_times text[] not null default '{}';
alter table public.players add column if not exists level text;
alter table public.players add column if not exists about text;
alter table public.players add column if not exists photo_path text;
alter table public.players add column if not exists alerts_opt_in boolean not null default false;
alter table public.players add column if not exists booking_msgs_opt_in boolean not null default false;

alter table public.players drop constraint if exists players_about_length;
alter table public.players add constraint players_about_length check (about is null or char_length(about) <= 600);
alter table public.players drop constraint if exists players_level_known;
alter table public.players add constraint players_level_known check (level is null or level in ('new', 'social', 'intermediate', 'advanced', 'competition'));

-- Profile photos. Anyone can see a photo; a player can only add, replace or remove files in the folder named with their own id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Players add own photo" on storage.objects;
create policy "Players add own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Players replace own photo" on storage.objects;
create policy "Players replace own photo" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Players remove own photo" on storage.objects;
create policy "Players remove own photo" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
