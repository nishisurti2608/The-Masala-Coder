-- Owner menu correction: Garlic Chutney $1; new Spicy Dip $1.49.
-- Change current menu only, preserving all historical order line amounts.
UPDATE menu_items SET base_price_cents = 100, updated_at = CURRENT_TIMESTAMP WHERE id = 'garlic-chutney';
INSERT INTO menu_items (id, category_id, name, base_price_cents, sort_order)
VALUES ('spicy-dip', 'category-6', 'Spicy Dip', 149, 44)
ON CONFLICT(id) DO NOTHING;
UPDATE menu_items SET sort_order = 45 WHERE id = 'butter-bun';
