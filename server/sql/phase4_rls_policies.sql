-- Phase 4: Row Level Security (RLS) safety-net policies for all 4 core tables
-- Run this in the Supabase SQL Editor. Script is idempotent (safe to re-run).
--
-- IMPORTANT PRIVACY NOTE:
-- Public reads of public.experiences MUST go through the Express API so
-- rows with is_anonymous = true never leak author_id, name, or email.

-- ---------------------------------------------------------------------------
-- Helper index for idempotent bookmarks and sorted profile bookmarks feed
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_user_experience
    ON public.bookmarks (user_id, experience_id);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_created_at
    ON public.bookmarks (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookmarks_experience_id
    ON public.bookmarks (experience_id);

-- ---------------------------------------------------------------------------
-- 1. public.profiles
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- 2. public.companies
-- ---------------------------------------------------------------------------
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "companies_select_public" ON public.companies;
CREATE POLICY "companies_select_public"
    ON public.companies
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "companies_insert_unverified_authenticated" ON public.companies;
CREATE POLICY "companies_insert_unverified_authenticated"
    ON public.companies
    FOR INSERT
    TO authenticated
    WITH CHECK (is_verified = false);

-- ---------------------------------------------------------------------------
-- 3. public.experiences
-- ---------------------------------------------------------------------------
ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "experiences_select_public" ON public.experiences;
CREATE POLICY "experiences_select_public"
    ON public.experiences
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "experiences_insert_own" ON public.experiences;
CREATE POLICY "experiences_insert_own"
    ON public.experiences
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "experiences_update_own" ON public.experiences;
CREATE POLICY "experiences_update_own"
    ON public.experiences
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = author_id)
    WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "experiences_delete_own" ON public.experiences;
CREATE POLICY "experiences_delete_own"
    ON public.experiences
    FOR DELETE
    TO authenticated
    USING (auth.uid() = author_id);

-- ---------------------------------------------------------------------------
-- 4. public.bookmarks
-- ---------------------------------------------------------------------------
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bookmarks_select_own" ON public.bookmarks;
CREATE POLICY "bookmarks_select_own"
    ON public.bookmarks
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "bookmarks_insert_own" ON public.bookmarks;
CREATE POLICY "bookmarks_insert_own"
    ON public.bookmarks
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "bookmarks_delete_own" ON public.bookmarks;
CREATE POLICY "bookmarks_delete_own"
    ON public.bookmarks
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);
