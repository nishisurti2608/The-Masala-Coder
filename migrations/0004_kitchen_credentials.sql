-- Credential rotation invalidates every previous session, including legacy access-code sessions.
ALTER TABLE admin_credentials ADD COLUMN credential_version TEXT NOT NULL DEFAULT '';
ALTER TABLE admin_sessions ADD COLUMN credential_version TEXT NOT NULL DEFAULT '';
DELETE FROM admin_sessions;
DELETE FROM dashboard_heartbeats;
