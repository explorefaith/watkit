-- ============================================================
-- pgvector must live in `public` (or a schema on search_path).
--
-- The dashboard's Extensions page installs `vector` into the
-- `extensions` schema by default. Migration 030 references the
-- `vector` type unqualified (`::vector(1536)`), which only resolves
-- when the owning schema is on the connection's search_path — pooler
-- sessions don't include `extensions` by default. Reinstalling into
-- `public` makes the type resolvable everywhere, whatever the
-- connection's search_path is.
--
-- Safe to run on projects where `vector` was never installed: the
-- DROP is a no-op and the CREATE installs it fresh.
-- ============================================================

DROP EXTENSION IF EXISTS vector;
CREATE EXTENSION IF NOT EXISTS vector SCHEMA public;
