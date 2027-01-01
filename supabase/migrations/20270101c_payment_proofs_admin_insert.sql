-- Admin browsers can insert historical payment proofs. No service role is used.
drop policy if exists payment_proofs_admin_insert on storage.objects;
create policy payment_proofs_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payment-proofs' and public.is_admin());
