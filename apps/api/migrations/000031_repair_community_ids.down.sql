-- Keep repaired IDs: reverting them would break published links and references.
ALTER TABLE community_posts DROP CONSTRAINT IF EXISTS community_posts_id_not_blank;
ALTER TABLE community_replies DROP CONSTRAINT IF EXISTS community_replies_id_not_blank;
