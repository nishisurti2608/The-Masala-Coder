-- Local-only Stripe test checkout, restricted order-status access, and kitchen sign-in throttling.
ALTER TABLE orders ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1));
CREATE TABLE test_checkout_requests (
  token_hash TEXT PRIMARY KEY,
  request_hash TEXT NOT NULL,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  attempt_id TEXT NOT NULL UNIQUE REFERENCES payment_attempts(id),
  expires_at TEXT NOT NULL
);
CREATE TABLE kitchen_login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attempted_at TEXT NOT NULL
);
CREATE INDEX idx_kitchen_login_attempts_time ON kitchen_login_attempts(attempted_at);
