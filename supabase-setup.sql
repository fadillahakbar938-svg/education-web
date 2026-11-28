-- Jalankan SQL ini di Supabase -> SQL Editor -> New Query
CREATE TABLE IF NOT EXISTS opinquest_store (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Nonaktifkan RLS agar API serverless bisa baca/tulis (atau gunakan SERVICE_ROLE_KEY)
ALTER TABLE opinquest_store DISABLE ROW LEVEL SECURITY;
