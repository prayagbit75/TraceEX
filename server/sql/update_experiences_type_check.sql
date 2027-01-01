-- Enforce public.experiences.type to allow ONLY ('Internship', 'Full-Time').
-- Safe to run in the Supabase SQL Editor (currently 0 rows exist in public.experiences).

ALTER TABLE public.experiences
    DROP CONSTRAINT IF EXISTS experiences_type_check;

ALTER TABLE public.experiences
    ADD CONSTRAINT experiences_type_check
    CHECK (type IN ('Internship', 'Full-Time'));
