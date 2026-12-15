begin;

alter table public.bank_accounts
  alter column account_number set default lpad(
    ((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint)::text),
    15,
    '0'
  );

update public.bank_accounts
set account_number = lpad(
  ((('x' || case
    when account_number like 'FGF%' then substr(account_number, 4)
    when account_number like 'DEMO%' then substr(account_number, 5)
  end)::bit(48)::bigint)::text),
  15,
  '0'
)
where account_number ~ '^(FGF|DEMO)[A-Fa-f0-9]{12}$';

alter table public.bank_accounts
  add constraint bank_accounts_account_number_numeric_check
  check (account_number ~ '^[0-9]{15}$');

commit;
