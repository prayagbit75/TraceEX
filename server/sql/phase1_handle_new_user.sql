-- Phase 1: Safe handle_new_user trigger for OTP-first & Google OAuth signups
-- Run this in the Supabase SQL Editor.
--
-- Why this fixes "Database error saving new user":
-- During email OTP signup, Supabase inserts into auth.users BEFORE the user sets
-- their full_name. If public.profiles.full_name is NOT NULL without a default,
-- or if the trigger lacks search_path / ON CONFLICT handling, signup fails.

-- 1. Ensure full_name is nullable (adjust column name only if your schema differs)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'profiles'
          AND column_name = 'full_name'
    ) THEN
        ALTER TABLE public.profiles ALTER COLUMN full_name DROP NOT NULL;
    END IF;
END $$;

-- 2. Safe trigger function: SECURITY DEFINER + explicit search_path + ON CONFLICT DO NOTHING
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(
            NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
            NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'name'), ''),
            NULL
        )
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 3. Recreate trigger cleanly on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();
