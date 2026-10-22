-- Initial TMC ordering schema.
-- Prices are integer cents. Timestamps are UTC ISO-8601 strings.

PRAGMA foreign_keys = ON;

CREATE TABLE restaurant_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  timezone TEXT NOT NULL DEFAULT 'America/Toronto',
  default_prep_minutes INTEGER NOT NULL DEFAULT 30 CHECK (default_prep_minutes > 0),
  order_cutoff_local_time TEXT NOT NULL DEFAULT '00:30',
  ordering_paused INTEGER NOT NULL DEFAULT 0 CHECK (ordering_paused IN (0, 1)),
  pickup_address TEXT NOT NULL DEFAULT '1725 Matheson Blvd Unit #3, Mississauga, ON L4W 1Z1',
  support_phone TEXT NOT NULL DEFAULT '+16478768813',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE business_hours (
  weekday INTEGER PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
  opens_at_local TEXT NOT NULL,
  closes_at_local TEXT NOT NULL,
  close_day_offset INTEGER NOT NULL DEFAULT 0 CHECK (close_day_offset IN (0, 1)),
  is_closed INTEGER NOT NULL DEFAULT 0 CHECK (is_closed IN (0, 1))
);

CREATE TABLE menu_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE menu_items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES menu_categories(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  base_price_cents INTEGER NOT NULL CHECK (base_price_cents >= 0),
  item_kind TEXT NOT NULL DEFAULT 'item' CHECK (item_kind IN ('item', 'combo')),
  image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_out_of_stock INTEGER NOT NULL DEFAULT 0 CHECK (is_out_of_stock IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE modifier_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  min_selections INTEGER NOT NULL DEFAULT 0 CHECK (min_selections >= 0),
  max_selections INTEGER NOT NULL DEFAULT 1 CHECK (max_selections >= min_selections),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE modifier_options (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES modifier_groups(id),
  name TEXT NOT NULL,
  price_delta_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_delta_cents >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE menu_item_modifier_groups (
  menu_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  modifier_group_id TEXT NOT NULL REFERENCES modifier_groups(id),
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (menu_item_id, modifier_group_id)
);

CREATE TABLE combo_components (
  combo_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  component_item_id TEXT NOT NULL REFERENCES menu_items(id),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  is_customer_choice INTEGER NOT NULL DEFAULT 0 CHECK (is_customer_choice IN (0, 1)),
  PRIMARY KEY (combo_item_id, component_item_id),
  CHECK (combo_item_id <> component_item_id)
);

CREATE TABLE promotions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  starts_at TEXT,
  ends_at TEXT,
  rule_json TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE admin_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE admin_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  pickup_type TEXT NOT NULL CHECK (pickup_type IN ('asap', 'scheduled')),
  selected_window_start TEXT,
  selected_window_end TEXT,
  payment_state TEXT NOT NULL DEFAULT 'pending' CHECK (payment_state IN ('pending', 'paid', 'failed', 'partially_refunded', 'refunded')),
  kitchen_status TEXT CHECK (kitchen_status IS NULL OR kitchen_status IN ('new', 'preparing', 'ready', 'picked_up')),
  subtotal_cents INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  tax_cents INTEGER NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  total_cents INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  requested_ready_at TEXT,
  accepted_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((pickup_type = 'asap' AND selected_window_start IS NULL AND selected_window_end IS NULL) OR
         (pickup_type = 'scheduled' AND selected_window_start IS NOT NULL AND selected_window_end IS NOT NULL AND selected_window_end > selected_window_start))
);

CREATE TABLE order_lines (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  source_payment_attempt_id TEXT REFERENCES payment_attempts(id),
  menu_item_id TEXT REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name_snapshot TEXT NOT NULL,
  selected_options_json TEXT NOT NULL DEFAULT '[]',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents INTEGER NOT NULL CHECK (line_total_cents >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payment_attempts (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('initial_order', 'addition')),
  stripe_checkout_session_id TEXT UNIQUE,
  stripe_payment_intent_id TEXT,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'succeeded', 'failed', 'expired', 'refunded', 'partially_refunded')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payment_attempt_lines (
  id TEXT PRIMARY KEY,
  payment_attempt_id TEXT NOT NULL REFERENCES payment_attempts(id) ON DELETE CASCADE,
  menu_item_id TEXT REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name_snapshot TEXT NOT NULL,
  selected_options_json TEXT NOT NULL DEFAULT '[]',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents INTEGER NOT NULL CHECK (line_total_cents >= 0)
);

CREATE TABLE stripe_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_status_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('system', 'admin')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE dashboard_heartbeats (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_seen_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_menu_items_category_active_order
  ON menu_items(category_id, is_active, is_out_of_stock, sort_order);
CREATE INDEX idx_modifier_options_group_active_order
  ON modifier_options(group_id, is_active, sort_order);
CREATE INDEX idx_orders_kitchen_queue
  ON orders(payment_state, kitchen_status, requested_ready_at, created_at);
CREATE INDEX idx_orders_customer_email_created
  ON orders(customer_email, created_at);
CREATE INDEX idx_payment_attempts_order_state
  ON payment_attempts(order_id, state);
CREATE INDEX idx_payment_attempt_lines_attempt
  ON payment_attempt_lines(payment_attempt_id);
CREATE INDEX idx_order_lines_order
  ON order_lines(order_id, created_at);

INSERT INTO restaurant_settings (id) VALUES (1);

INSERT INTO business_hours (weekday, opens_at_local, closes_at_local, close_day_offset) VALUES
  (0, '11:00', '01:00', 1),
  (1, '10:00', '01:00', 1),
  (2, '10:00', '01:00', 1),
  (3, '10:00', '01:00', 1),
  (4, '10:00', '01:00', 1),
  (5, '10:00', '01:00', 1),
  (6, '10:00', '01:00', 1);
