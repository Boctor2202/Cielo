-- « Rétrospective 2026 »: each pilot's year-in-review video (and its cover), rendered by us and stored in the pilot's
-- own folder of a private bucket (<pilot id>/2026.mp4, <pilot id>/2026.jpg). The pilot reads only their own folder,
-- through short-lived signed links; only the service key writes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('retrospectives', 'retrospectives', false, 52428800, array['video/mp4', 'image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "retrospectives: own read" on storage.objects;
create policy "retrospectives: own read" on storage.objects
  for select to authenticated
  using (bucket_id = 'retrospectives' and (storage.foldername(name))[1] = auth.uid()::text);
