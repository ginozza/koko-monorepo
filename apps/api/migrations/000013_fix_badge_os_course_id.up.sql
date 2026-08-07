-- Remove legacy hardcoded badge classes that used incorrect/generic LP IDs.
-- Badge classes are now created automatically per-course during catalog sync,
-- keyed to the guided course ID (e.g. "badge-{courseID}").
--
-- Must delete assertions first to satisfy the FK constraint on ob_assertions.badge_class_id.
DELETE FROM ob_assertions
WHERE badge_class_id IN (
    'badge-compilers-foundations',
    'badge-os-foundations',
    'badge-ai-foundations'
);

DELETE FROM ob_badge_classes
WHERE id IN (
    'badge-compilers-foundations',
    'badge-os-foundations',
    'badge-ai-foundations'
);
