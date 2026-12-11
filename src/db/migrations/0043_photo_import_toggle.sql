-- Plaud Highlight photos get their own setting (#331), separate from
-- import_plaud_content. Default on, so existing accounts keep (or get back)
-- photo sync even when Plaud transcript import is off.
ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "import_plaud_photos" boolean DEFAULT true NOT NULL;
