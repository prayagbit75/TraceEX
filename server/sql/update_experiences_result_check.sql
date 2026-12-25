    -- Restrict public.experiences.result to ('Selected', 'Rejected') ONLY.
    --
    -- IMPORTANT: There is currently 1 existing row with result = 'Waitlisted'.
    -- Uncomment ONLY ONE of the two cleanup statements below BEFORE running
    -- the ALTER TABLE constraint update:

    -- Option A: Convert existing Waitlisted row(s) to 'Rejected'
    -- UPDATE public.experiences SET result = 'Rejected' WHERE result NOT IN ('Selected', 'Rejected');

    -- Option B: Delete existing Waitlisted row(s)
    -- DELETE FROM public.experiences WHERE result NOT IN ('Selected', 'Rejected');

    -- After handling the existing row(s), tighten the CHECK constraint:
    ALTER TABLE public.experiences
        DROP CONSTRAINT IF EXISTS experiences_result_check;

    ALTER TABLE public.experiences
        ADD CONSTRAINT experiences_result_check
        CHECK (result IN ('Selected', 'Rejected'));
