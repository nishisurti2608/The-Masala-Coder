-- FR-012/013: owner menu corrections; retain retired item for historical order references.
UPDATE menu_items SET name = 'Veg Schezwan Rice' WHERE id = 'fried-rice';
UPDATE menu_items SET is_active = 0 WHERE id = 'chinese-bhel';
