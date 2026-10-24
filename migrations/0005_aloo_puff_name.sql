-- FR-012: owner corrected the item name; preserve ID, price and historical order lines.
UPDATE menu_items SET name = 'Aloo Puff'
WHERE id = 'aloo-puff' AND name = 'Aloo Fat';
