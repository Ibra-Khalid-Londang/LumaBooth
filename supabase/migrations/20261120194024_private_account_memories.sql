insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('account-memories', 'account-memories', false, 33554432, array['application/json']);

create policy "Members read their memories" on storage.objects
for select to authenticated using (
  bucket_id = 'account-memories' and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "Members save their memories" on storage.objects
for insert to authenticated with check (
  bucket_id = 'account-memories' and (storage.foldername(name))[1] = (select auth.uid()::text)
  and not coalesce((select auth.jwt()->>'is_anonymous')::boolean, false)
);

create policy "Members delete their memories" on storage.objects
for delete to authenticated using (
  bucket_id = 'account-memories' and (storage.foldername(name))[1] = (select auth.uid()::text)
);
