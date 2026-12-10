-- ============================================================
-- flicksy — PostgreSQL (Neon DB) Schema (25 Normalized Tables)
-- ============================================================

-- 1. users (Soft-delete enabled; email_verified defaults TRUE for fixed demo accounts)
CREATE TABLE IF NOT EXISTS users (
    user_id         BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(150) NOT NULL,
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   TEXT NOT NULL,
    role            VARCHAR(20) NOT NULL CHECK (role IN ('client', 'vendor', 'admin')),
    email_verified  BOOLEAN DEFAULT TRUE,
    phone           VARCHAR(50),
    profile_pic_url TEXT,
    account_status  VARCHAR(20) DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
    created_at      TIMESTAMP DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

-- 2. vendor_verifications (1:N history per vendor)
CREATE TABLE IF NOT EXISTS vendor_verifications (
    verification_id BIGSERIAL PRIMARY KEY,
    vendor_id       BIGINT NOT NULL REFERENCES users(user_id),
    business_name   VARCHAR(150) NOT NULL,
    business_info   TEXT NOT NULL,
    status          VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'resubmit_required')),
    admin_remarks   TEXT,
    reviewed_by     BIGINT REFERENCES users(user_id),
    submitted_at    TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- 3. vendor_documents
CREATE TABLE IF NOT EXISTS vendor_documents (
    document_id     BIGSERIAL PRIMARY KEY,
    verification_id BIGINT NOT NULL REFERENCES vendor_verifications(verification_id) ON DELETE CASCADE,
    document_type   VARCHAR(50) NOT NULL,
    file_url        TEXT NOT NULL,
    uploaded_at     TIMESTAMP DEFAULT NOW()
);

-- 4. categories
CREATE TABLE IF NOT EXISTS categories (
    category_id SERIAL PRIMARY KEY,
    name        VARCHAR(100) UNIQUE NOT NULL,
    is_active   BOOLEAN DEFAULT TRUE
);

-- 5. studios
CREATE TABLE IF NOT EXISTS studios (
    studio_id            BIGSERIAL PRIMARY KEY,
    vendor_id            BIGINT NOT NULL REFERENCES users(user_id),
    studio_name          VARCHAR(150) NOT NULL,
    description          TEXT,
    logo_url             TEXT,
    cover_photo_url      TEXT,
    location             VARCHAR(255) NOT NULL,
    service_areas        TEXT,
    operating_hours      VARCHAR(100),
    travel_fee           NUMERIC(10, 2) DEFAULT 0.00,
    max_bookings_per_day INT DEFAULT 1 CHECK (max_bookings_per_day >= 1),
    contact_info         VARCHAR(150),
    book_ahead           VARCHAR(100),
    space_needed         VARCHAR(100),
    digital_delivery     VARCHAR(150),
    print_formats        VARCHAR(150),
    addons_summary       TEXT,
    booking_policy       TEXT,
    status               VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'removed'))
);

-- 5b. saved_studios (Client Favorites)
CREATE TABLE IF NOT EXISTS saved_studios (
    user_id    BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    studio_id  BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, studio_id)
);

-- 6. studio_categories (M:N)
CREATE TABLE IF NOT EXISTS studio_categories (
    studio_id   BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    category_id INT NOT NULL REFERENCES categories(category_id) ON DELETE CASCADE,
    PRIMARY KEY (studio_id, category_id)
);

-- 7. studio_images
CREATE TABLE IF NOT EXISTS studio_images (
    image_id    BIGSERIAL PRIMARY KEY,
    studio_id   BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    image_url   TEXT NOT NULL,
    public_id   VARCHAR(255),
    uploaded_at TIMESTAMP DEFAULT NOW()
);

-- 8. packages
CREATE TABLE IF NOT EXISTS packages (
    package_id     BIGSERIAL PRIMARY KEY,
    studio_id      BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    name           VARCHAR(150) NOT NULL,
    description    TEXT,
    inclusions     TEXT NOT NULL,
    price          NUMERIC(10, 2) NOT NULL,
    duration_hours INT NOT NULL,
    image_url      TEXT,
    is_active      BOOLEAN DEFAULT TRUE
);

-- 8b. saved_packages (Client Package Favorites)
CREATE TABLE IF NOT EXISTS saved_packages (
    user_id    BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    package_id BIGINT NOT NULL REFERENCES packages(package_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, package_id)
);

-- 8c. package_images (Multi-photo gallery for packages)
CREATE TABLE IF NOT EXISTS package_images (
    image_id    BIGSERIAL PRIMARY KEY,
    package_id  BIGINT NOT NULL REFERENCES packages(package_id) ON DELETE CASCADE,
    image_url   TEXT NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0,
    uploaded_at TIMESTAMP DEFAULT NOW()
);

-- 9. addons
CREATE TABLE IF NOT EXISTS addons (
    addon_id  BIGSERIAL PRIMARY KEY,
    studio_id BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    name      VARCHAR(150) NOT NULL,
    price     NUMERIC(10, 2) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE
);

-- 10. package_addons (M:N)
CREATE TABLE IF NOT EXISTS package_addons (
    package_id BIGINT NOT NULL REFERENCES packages(package_id) ON DELETE CASCADE,
    addon_id   BIGINT NOT NULL REFERENCES addons(addon_id) ON DELETE CASCADE,
    PRIMARY KEY (package_id, addon_id)
);

-- 11. photostrip_templates
CREATE TABLE IF NOT EXISTS photostrip_templates (
    template_id BIGSERIAL PRIMARY KEY,
    studio_id   BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    name        VARCHAR(150) NOT NULL,
    preview_url TEXT NOT NULL,
    is_active   BOOLEAN DEFAULT TRUE
);

-- 12. bookings (with full price & travel fee snapshots)
CREATE TABLE IF NOT EXISTS bookings (
    booking_id             BIGSERIAL PRIMARY KEY,
    client_id              BIGINT NOT NULL REFERENCES users(user_id),
    studio_id              BIGINT NOT NULL REFERENCES studios(studio_id),
    package_id             BIGINT NOT NULL REFERENCES packages(package_id),
    template_id            BIGINT REFERENCES photostrip_templates(template_id),
    event_date             DATE NOT NULL,
    event_time             TIME NOT NULL,
    event_type             VARCHAR(100),
    event_location         VARCHAR(255) NOT NULL,
    event_details          TEXT,
    contact_name           VARCHAR(150),
    contact_phone          VARCHAR(50),
    contact_email          VARCHAR(255),
    package_price_snapshot NUMERIC(10, 2) NOT NULL,
    travel_fee_snapshot    NUMERIC(10, 2) DEFAULT 0.00,
    total_amount           NUMERIC(10, 2) NOT NULL,
    status                 VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'confirmed', 'dispatched', 'on_site', 'completed', 'cancelled', 'rejected')),
    idempotency_key        VARCHAR(100) UNIQUE,
    cancellation_reason    TEXT,
    cancelled_by           VARCHAR(20),
    cancelled_at           TIMESTAMP,
    created_at             TIMESTAMP DEFAULT NOW()
);

-- 13. studio_availability (linked to booking_id for clean cancellation release)
CREATE TABLE IF NOT EXISTS studio_availability (
    availability_id BIGSERIAL PRIMARY KEY,
    studio_id       BIGINT NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE,
    booking_id      BIGINT REFERENCES bookings(booking_id) ON DELETE SET NULL,
    date            DATE NOT NULL,
    is_available    BOOLEAN DEFAULT TRUE,
    reason          VARCHAR(100)
);

-- 14. booking_addons (M:N with snapshot pricing)
CREATE TABLE IF NOT EXISTS booking_addons (
    booking_id     BIGINT NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    addon_id       BIGINT NOT NULL REFERENCES addons(addon_id),
    quantity       INT DEFAULT 1 CHECK (quantity >= 1),
    price_snapshot NUMERIC(10, 2) NOT NULL,
    PRIMARY KEY (booking_id, addon_id)
);

-- 14b. booking_templates (M:N multi-template selection per booking)
CREATE TABLE IF NOT EXISTS booking_templates (
    booking_id  BIGINT NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    template_id BIGINT NOT NULL REFERENCES photostrip_templates(template_id) ON DELETE RESTRICT,
    PRIMARY KEY (booking_id, template_id)
);

-- 15. payments (Simulated payment flow)
CREATE TABLE IF NOT EXISTS payments (
    payment_id       BIGSERIAL PRIMARY KEY,
    booking_id       BIGINT NOT NULL REFERENCES bookings(booking_id),
    amount           NUMERIC(10, 2) NOT NULL,
    payment_type     VARCHAR(20) DEFAULT 'downpayment' CHECK (payment_type IN ('downpayment', 'balance', 'full')),
    payment_method   VARCHAR(50) NOT NULL,
    reference_number VARCHAR(100) UNIQUE NOT NULL,
    status           VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'refunded')),
    paid_at          TIMESTAMP DEFAULT NOW()
);

-- 16. commissions (Auto-deducted from simulated payment + receipt URL)
CREATE TABLE IF NOT EXISTS commissions (
    commission_id          BIGSERIAL PRIMARY KEY,
    booking_id             BIGINT UNIQUE NOT NULL REFERENCES bookings(booking_id),
    vendor_id              BIGINT NOT NULL REFERENCES users(user_id),
    commission_rate        NUMERIC(5, 2) NOT NULL,
    commission_amount      NUMERIC(10, 2) NOT NULL,
    net_vendor_earnings    NUMERIC(10, 2) NOT NULL,
    settlement_status      VARCHAR(20) DEFAULT 'settled' CHECK (settlement_status IN ('unpaid', 'settled')),
    settlement_receipt_url TEXT,
    settled_at             TIMESTAMP DEFAULT NOW()
);

-- 17. conversations (Authenticated clients only)
CREATE TABLE IF NOT EXISTS conversations (
    conversation_id BIGSERIAL PRIMARY KEY,
    client_id       BIGINT NOT NULL REFERENCES users(user_id),
    studio_id       BIGINT NOT NULL REFERENCES studios(studio_id),
    client_archived BOOLEAN NOT NULL DEFAULT FALSE,
    vendor_archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP DEFAULT NOW(),
    UNIQUE (client_id, studio_id)
);

-- 18. messages
CREATE TABLE IF NOT EXISTS messages (
    message_id      BIGSERIAL PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
    sender_id       BIGINT NOT NULL REFERENCES users(user_id),
    body            TEXT,
    attachment_url  TEXT,
    is_read         BOOLEAN DEFAULT FALSE,
    sent_at         TIMESTAMP DEFAULT NOW()
);

-- 19. reviews (1 review per booking + edit tracking)
CREATE TABLE IF NOT EXISTS reviews (
    review_id    BIGSERIAL PRIMARY KEY,
    booking_id   BIGINT UNIQUE NOT NULL REFERENCES bookings(booking_id),
    client_id    BIGINT NOT NULL REFERENCES users(user_id),
    studio_id    BIGINT NOT NULL REFERENCES studios(studio_id),
    rating       INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment      TEXT,
    vendor_reply TEXT,
    created_at   TIMESTAMP DEFAULT NOW(),
    updated_at   TIMESTAMP DEFAULT NOW()
);

-- 20. notifications (Clickable routing via reference_id & action_url)
CREATE TABLE IF NOT EXISTS notifications (
    notification_id BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    type            VARCHAR(30) NOT NULL CHECK (type IN ('booking', 'payment', 'message', 'verification', 'cancellation', 'moderation')),
    message         TEXT NOT NULL,
    reference_id    BIGINT,
    action_url      TEXT,
    is_read         BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- 21. moderation_reports (Supports studio, user, image, review, and message reports)
CREATE TABLE IF NOT EXISTS moderation_reports (
    report_id    BIGSERIAL PRIMARY KEY,
    reporter_id  BIGINT NOT NULL REFERENCES users(user_id),
    target_type  VARCHAR(20) NOT NULL CHECK (target_type IN ('studio', 'user', 'image', 'review', 'message')),
    target_id    BIGINT NOT NULL,
    reason       TEXT NOT NULL,
    evidence_url TEXT,
    status       VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
    resolved_by  BIGINT REFERENCES users(user_id),
    created_at   TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- 22. Performance & Query Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id);
CREATE INDEX IF NOT EXISTS idx_bookings_studio ON bookings(studio_id);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(event_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_studio_availability_lookup ON studio_availability(studio_id, date);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id) WHERE is_read = FALSE;
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_studio_categories_category ON studio_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_saved_studios_user ON saved_studios(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_packages_user ON saved_packages(user_id);
