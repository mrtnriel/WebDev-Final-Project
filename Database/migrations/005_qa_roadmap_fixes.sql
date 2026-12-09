-- ============================================================================
-- Migration 005: QA & Bug Fix Roadmap Schema Additions
-- ============================================================================
-- QA-01: Idempotency key on bookings to block duplicate reservation submissions
-- QA-07: Per-participant conversation archiving (client_archived, vendor_archived)
-- QA-08: Cancellation / decline reason persistence on bookings
-- ============================================================================

-- QA-01: Booking idempotency key
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(100);

CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_idempotency_key
    ON bookings (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- QA-08: Cancellation / decline reason tracking
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS cancelled_by VARCHAR(20);

ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP;

-- QA-07: Conversation archive flags per role
ALTER TABLE conversations
    ADD COLUMN IF NOT EXISTS client_archived BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE conversations
    ADD COLUMN IF NOT EXISTS vendor_archived BOOLEAN NOT NULL DEFAULT FALSE;
