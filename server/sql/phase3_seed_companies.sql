-- Phase 3: Seed 20 popular verified companies into public.companies
-- Run this in the Supabase SQL Editor. Idempotent (safe to re-run).

WITH seed(name) AS (
    VALUES
        ('TCS'),
        ('Infosys'),
        ('Wipro'),
        ('Accenture'),
        ('Cognizant'),
        ('Capgemini'),
        ('HCLTech'),
        ('Amazon'),
        ('Google'), 
        ('Microsoft'),
        ('Meta'),
        ('Apple'),
        ('Adobe'),
        ('Flipkart'),
        ('Goldman Sachs'),
        ('Atlassian'),
        ('Uber'),
        ('Stripe'),
        ('Salesforce'),
        ('Oracle')
)
INSERT INTO public.companies (name, is_verified)
SELECT s.name, true
FROM seed s
WHERE NOT EXISTS (
    SELECT 1
    FROM public.companies c
    WHERE LOWER(BTRIM(c.name)) = LOWER(s.name)
);

-- Ensure any previously added unverified entries for these 20 companies are marked verified
UPDATE public.companies c
SET is_verified = true
WHERE LOWER(BTRIM(c.name)) IN (
    'tcs', 'infosys', 'wipro', 'accenture', 'cognizant',
    'capgemini', 'hcltech', 'amazon', 'google', 'microsoft',
    'meta', 'apple', 'adobe', 'flipkart', 'goldman sachs',
    'atlassian', 'uber', 'stripe', 'salesforce', 'oracle'
)
AND c.is_verified IS DISTINCT FROM true;
