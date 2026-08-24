UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg((item - 'input_files') ORDER BY ordinal)
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';
