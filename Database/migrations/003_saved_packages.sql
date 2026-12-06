-- ============================================================
-- Migration 003: Saved Packages (Package Favorites)
-- Target: Neon PostgreSQL (Flicksy Backend)
-- ============================================================

CREATE TABLE IF NOT EXISTS saved_packages (
    user_id    BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    package_id BIGINT NOT NULL REFERENCES packages(package_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, package_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_packages_user ON saved_packages(user_id);
