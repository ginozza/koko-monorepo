-- Restore image_url column (with default empty string so existing rows don't break).
ALTER TABLE ob_badge_classes ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';
