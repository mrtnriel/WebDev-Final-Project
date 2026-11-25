-- ============================================================
-- Migration 001: Recommended Schema Improvements & Indexes
-- Target: Neon PostgreSQL (Flicksy Backend)
-- ============================================================

-- 1. Expand bookings status constraint to support 5-step operational lifecycle
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_status_check 
    CHECK (status IN ('pending', 'approved', 'confirmed', 'dispatched', 'on_site', 'completed', 'cancelled', 'rejected'));

-- 2. Add public_id to studio_images for Cloudinary asset deletion/replacement
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS public_id VARCHAR(255);

-- 3. Add payment_type to payments to distinguish downpayment from remaining balance
ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_type VARCHAR(20) DEFAULT 'downpayment' 
    CHECK (payment_type IN ('downpayment', 'balance', 'full'));

-- 4. Add is_read flag to messages for unread badge counters
ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE;

-- 5. Add Performance & Query Optimization Indexes
CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id);
CREATE INDEX IF NOT EXISTS idx_bookings_studio ON bookings(studio_id);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(event_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_studio_availability_lookup ON studio_availability(studio_id, date);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id) WHERE is_read = FALSE;
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_studio_categories_category ON studio_categories(category_id);
