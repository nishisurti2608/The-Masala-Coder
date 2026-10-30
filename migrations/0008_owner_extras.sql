-- FR-010/012: owner-approved Extras additions; preserve all existing items and history.
INSERT INTO menu_items (id, category_id, name, base_price_cents, sort_order)
VALUES ('garlic-chutney', 'category-6', 'Garlic Chutney', 200, 43),
       ('butter-bun', 'category-6', 'Butter Bun', 100, 44)
ON CONFLICT(id) DO NOTHING;
