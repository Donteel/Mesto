-- Existing specialists keep their editor; only wizard saves opt into setup.
alter table public.profiles
  add column onboarding_step smallint not null default 6
  constraint profiles_onboarding_step_check check (onboarding_step between 0 and 6);

grant insert(onboarding_step), update(onboarding_step) on public.profiles to authenticated;
