-- ============================================================================
-- Migration 004: Pending Studio Status for KYC-Gated Vendor Onboarding
-- ============================================================================
-- Newly registered vendor studios start in 'pending' status (hidden from the
-- public marketplace) until HQ Admin approves their KYC verification.
-- ============================================================================

ALTER TABLE studios
    DROP CONSTRAINT IF EXISTS studios_status_check;

ALTER TABLE studios
    ADD CONSTRAINT studios_status_check
    CHECK (status IN ('pending', 'active', 'suspended', 'removed'));
