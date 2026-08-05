-- Adds GitHub's "user_name" as the second priority in handle_new_user(),
-- between the email-signup username and the email local-part fallback.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'username',
      new.raw_user_meta_data ->> 'user_name',
      split_part(new.email, '@', 1)
    )
  );
  return new;
end;
$$;
