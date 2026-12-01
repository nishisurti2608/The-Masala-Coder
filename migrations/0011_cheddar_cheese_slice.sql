-- Owner-approved burger category extra, distinct from the existing Extra Cheese.
INSERT INTO menu_items (id, category_id, name, base_price_cents, sort_order)
VALUES ('cheddar-cheese-slice', 'category-2', 'Cheddar Cheese Slice', 99, 46)
ON CONFLICT(id) DO NOTHING;
