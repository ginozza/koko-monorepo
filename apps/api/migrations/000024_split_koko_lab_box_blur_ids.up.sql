-- The source corpus contains two different catalogue entries that used the
-- same `box_blur` identifier. A user could therefore unlock one and gain
-- access to the other. Give both their own durable identity.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE
            WHEN item->>'id' = 'box_blur' AND item->>'topic' = 'shared_memory'
                THEN jsonb_set(item, '{id}', '"box_blur_shared_memory"'::jsonb)
            WHEN item->>'id' = 'box_blur' AND item->>'topic' = 'threads'
                THEN jsonb_set(item, '{id}', '"box_blur_threads"'::jsonb)
            ELSE item
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';

-- Previous unlocks were ambiguous. Preserve learner access by granting both
-- separated partials before removing the legacy record.
INSERT INTO lms_lab_unlocks (user_id, challenge_id, unlocked_at, plan_at_unlock)
SELECT unlock.user_id, replacement.challenge_id, unlock.unlocked_at, unlock.plan_at_unlock
FROM lms_lab_unlocks AS unlock
CROSS JOIN (VALUES ('box_blur_shared_memory'), ('box_blur_threads')) AS replacement(challenge_id)
WHERE unlock.challenge_id = 'box_blur'
ON CONFLICT (user_id, challenge_id) DO NOTHING;

DELETE FROM lms_lab_unlocks WHERE challenge_id = 'box_blur';
