-- ============================================================================
-- Migration 006: Declare booking_templates in Schema Migrations
-- ============================================================================
-- Multi-template join table previously created lazily at runtime in
-- Backend/app/blueprints/bookings/routes.py (_ensure_booking_templates_table).
-- ============================================================================

CREATE TABLE IF NOT EXISTS booking_templates (
    booking_id  BIGINT NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    template_id BIGINT NOT NULL REFERENCES photostrip_templates(template_id) ON DELETE RESTRICT,
    PRIMARY KEY (booking_id, template_id)
);
