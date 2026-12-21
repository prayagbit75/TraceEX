-- Phase 3: Indexes for public.experiences filtering and feed sorting

CREATE INDEX IF NOT EXISTS idx_experiences_company_id
    ON public.experiences (company_id);

CREATE INDEX IF NOT EXISTS idx_experiences_year
    ON public.experiences (year);

CREATE INDEX IF NOT EXISTS idx_experiences_type
    ON public.experiences (type);

CREATE INDEX IF NOT EXISTS idx_experiences_result
    ON public.experiences (result);

CREATE INDEX IF NOT EXISTS idx_experiences_created_at
    ON public.experiences (created_at DESC);

-- Composite index supporting common filtered feed sorted newest first
CREATE INDEX IF NOT EXISTS idx_experiences_company_year_created_at
    ON public.experiences (company_id, year, created_at DESC);
