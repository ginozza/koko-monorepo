-- image_url is no longer used; the UI renders domain-based icons instead.
-- Drop the column entirely from ob_badge_classes.
ALTER TABLE ob_badge_classes DROP COLUMN IF EXISTS image_url;
