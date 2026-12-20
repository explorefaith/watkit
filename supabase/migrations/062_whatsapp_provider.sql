-- whatsapp_config: add a `provider` column so an account can connect
-- either through the official Meta Cloud API ('meta', the default and
-- existing behaviour) or through whatsapp-web.js ('whatsapp_web', which
-- logs in by scanning a QR code and keeps a local session).
--
-- For whatsapp-web rows, phone_number_id / access_token / verify_token
-- are optional (the session lives on disk via LocalAuth), so relax the
-- NOT NULL constraints introduced in 001. Existing rows default to
-- 'meta' and keep all their columns, so this is non-breaking.
ALTER TABLE whatsapp_config
  ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'meta'
  CHECK (provider IN ('meta', 'whatsapp_web'));

ALTER TABLE whatsapp_config
  ALTER COLUMN phone_number_id DROP NOT NULL;

ALTER TABLE whatsapp_config
  ALTER COLUMN access_token DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_whatsapp_config_provider
  ON whatsapp_config(provider);
