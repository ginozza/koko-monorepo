-- The original statement explicitly requires POSIX threads; the folder name
-- containing its scan was incorrectly used as the platform topic.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE
            WHEN item->>'id' = 'matrix_vector_pipes'
                THEN jsonb_set(item, '{topic}', '"threads"'::jsonb)
            ELSE item
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';
