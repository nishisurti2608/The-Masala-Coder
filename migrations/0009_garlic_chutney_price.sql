-- FR-012: owner's revised Garlic Chutney price; historical lines remain unchanged.
UPDATE menu_items SET base_price_cents = 149, updated_at = CURRENT_TIMESTAMP WHERE id = 'garlic-chutney';
