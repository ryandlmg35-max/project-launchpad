CREATE TABLE public.searches (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), query TEXT NOT NULL, result_count INT NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE public.searches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read searches" ON public.searches FOR SELECT USING (true);
GRANT SELECT ON public.searches TO anon, authenticated;
GRANT ALL ON public.searches TO service_role;