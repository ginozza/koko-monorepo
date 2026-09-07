-- Older writers persisted an empty primary key. Preserve the surviving post,
-- its replies and moderation reports while assigning usable URL identifiers.
DO $$
DECLARE
    repaired_post_id TEXT := 'post-' || gen_random_uuid()::text;
    repaired_reply_id TEXT := 'reply-' || gen_random_uuid()::text;
BEGIN
    LOCK TABLE community_posts, community_replies, community_reports IN SHARE ROW EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM community_posts WHERE id = '') THEN
        INSERT INTO community_posts (id, author_id, author_name, category, title, body, hidden, created_at)
        SELECT repaired_post_id, author_id, author_name, category, title, body, hidden, created_at
        FROM community_posts WHERE id = '';
        UPDATE community_replies SET post_id = repaired_post_id WHERE post_id = '';
        UPDATE community_reports SET post_id = repaired_post_id WHERE post_id = '';
        DELETE FROM community_posts WHERE id = '';
    END IF;
    IF EXISTS (SELECT 1 FROM community_replies WHERE id = '') THEN
        UPDATE community_replies SET id = repaired_reply_id WHERE id = '';
        UPDATE community_reports SET reply_id = repaired_reply_id WHERE reply_id = '';
    END IF;
END $$;

ALTER TABLE community_posts ADD CONSTRAINT community_posts_id_not_blank CHECK (length(btrim(id)) > 0);
ALTER TABLE community_replies ADD CONSTRAINT community_replies_id_not_blank CHECK (length(btrim(id)) > 0);
