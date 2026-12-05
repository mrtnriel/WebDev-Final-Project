-- ============================================================
-- Migration 002: UI Alignment (Studio Details, Favorites, Booking Contact & Event Type)
-- Target: Neon PostgreSQL (Flicksy Backend)
-- ============================================================

-- 1. Add user phone number
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);

-- 2. Add studio storefront "What You'll Need", add-ons overview, and booking policy columns
ALTER TABLE studios ADD COLUMN IF NOT EXISTS book_ahead VARCHAR(100);
ALTER TABLE studios ADD COLUMN IF NOT EXISTS space_needed VARCHAR(100);
ALTER TABLE studios ADD COLUMN IF NOT EXISTS digital_delivery VARCHAR(150);
ALTER TABLE studios ADD COLUMN IF NOT EXISTS print_formats VARCHAR(150);
ALTER TABLE studios ADD COLUMN IF NOT EXISTS addons_summary TEXT;
ALTER TABLE studios ADD COLUMN IF NOT EXISTS booking_policy TEXT;

-- 3. Add saved_studios (User favorites / heart toggle)
CREATE TABLE IF NOT EXISTS saved_studios (
    user_id    BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    studio_id  BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, studio_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_studios_user ON saved_studios(user_id);

-- 4. Add event_type and booking contact fields to bookings
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_type VARCHAR(100);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS contact_name VARCHAR(150);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(50);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255);
