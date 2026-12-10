-- Jalankan sekali di Supabase SQL Editor setelah deploy TMS.
-- Halaman publik membaca tms_public_pages yang sudah disanitasi.
drop policy if exists "public reads teams" on public.teams;
revoke select on public.teams from anon;
revoke select on public.tournaments, public.categories, public.tournament_groups, public.matches from anon;
