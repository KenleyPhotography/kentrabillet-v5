PRAGMA foreign_keys = ON;
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE login_attempts (ip_hash TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, reset_at INTEGER NOT NULL);
CREATE TABLE events (id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(name) BETWEEN 3 AND 120), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE tickets (code TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id), price INTEGER NOT NULL CHECK(price >= 0), status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','sold','used')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, sold_at TEXT, used_at TEXT);
CREATE INDEX tickets_event_status ON tickets(event_id,status);
CREATE TABLE logs (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL REFERENCES tickets(code), action TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TRIGGER ticket_sold AFTER UPDATE OF status ON tickets WHEN NEW.status='sold' AND OLD.status='available' BEGIN INSERT INTO logs(code,action) VALUES(NEW.code,'sold'); END;
CREATE TRIGGER ticket_used AFTER UPDATE OF status ON tickets WHEN NEW.status='used' AND OLD.status='sold' BEGIN INSERT INTO logs(code,action) VALUES(NEW.code,'used'); END;
