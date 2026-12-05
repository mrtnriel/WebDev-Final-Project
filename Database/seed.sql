-- ============================================================
-- Flicksy — Initial Mock Data Seeding (seed.sql)
-- Target: Neon PostgreSQL
-- Passwords for all demo accounts: password123
-- Matches the 6 curated Figma studios & 18 packages
-- ============================================================

-- ------------------------------------------------------------
-- 1. USERS (Admin, Client, and 6 Figma Studio Vendors)
-- Password hash generated using Werkzeug scrypt for 'password123'
-- ------------------------------------------------------------
INSERT INTO users (user_id, full_name, email, password_hash, role, email_verified, profile_pic_url, account_status)
VALUES
    (1, 'Flicksy Platform Admin', 'admin@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'admin', TRUE, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80', 'active'),
    (2, 'Sarah Jenkins (Demo Client)', 'client@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'client', TRUE, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80', 'active'),
    (3, 'Photo Booth by PB&J', 'pbj@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/d12ff.jpg', 'active'),
    (4, 'MVN Photostudio Photobooth', 'mvn@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497585/flicksy/seed/3307f.png', 'active'),
    (5, 'The Flashbox', 'flashbox@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497590/flicksy/seed/65ca0.png', 'active'),
    (6, 'Selfie Booth PH', 'selfiebooth@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497660/flicksy/seed/fb7c7.png', 'active'),
    (7, 'Good Take PH', 'goodtake@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497584/flicksy/seed/16bec.png', 'active'),
    (8, 'FOTOGRAFI MNL', 'fotografi@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/e3188.png', 'active')
ON CONFLICT (user_id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    profile_pic_url = EXCLUDED.profile_pic_url,
    account_status = 'active';

SELECT setval('users_user_id_seq', (SELECT MAX(user_id) FROM users));

-- ------------------------------------------------------------
-- 2. VENDOR VERIFICATIONS (Pre-Approved for 6 Studios)
-- ------------------------------------------------------------
INSERT INTO vendor_verifications (verification_id, vendor_id, business_name, business_info, status, admin_remarks, reviewed_by, submitted_at, updated_at)
VALUES
    (1, 3, 'Photo Booth by PB&J', 'Vintage-style enclosed photobooths for events with unlimited sessions, matte strips, and customizable curtains and frames.', 'approved', 'Fully verified DTI permit and general liability insurance on file.', 1, NOW() - INTERVAL '30 days', NOW() - INTERVAL '29 days'),
    (2, 4, 'MVN Photostudio Photobooth', 'Classic, interactive, spectrum, and Korean-inspired 0.5 photobooths with custom print layouts and digital galleries.', 'approved', 'Documents verified. High-end equipment inspected.', 1, NOW() - INTERVAL '25 days', NOW() - INTERVAL '24 days'),
    (3, 5, 'The Flashbox', 'Open-air and enclosed retro photobooths with custom photo strips, GIFs, boomerangs, and instant digital sharing.', 'approved', 'Business registration verified.', 1, NOW() - INTERVAL '20 days', NOW() - INTERVAL '19 days'),
    (4, 6, 'Selfie Booth PH', 'Sleek ring-lit selfie stations, Spin360 slow-motion video booths, and DSLR portrait studio setups.', 'approved', 'Verified and compliant.', 1, NOW() - INTERVAL '15 days', NOW() - INTERVAL '14 days'),
    (5, 7, 'Good Take PH', 'Staffed enclosed pop-up photobooths for private celebrations, school events, and corporate gatherings.', 'approved', 'Comprehensive safety and electrical compliance verified.', 1, NOW() - INTERVAL '10 days', NOW() - INTERVAL '9 days'),
    (6, 8, 'FOTOGRAFI MNL', 'New York-inspired enclosed and deconstructed photobooths with dual-camera 0.5x options and bespoke strip templates.', 'approved', 'Verified vendor.', 1, NOW() - INTERVAL '5 days', NOW() - INTERVAL '4 days')
ON CONFLICT (verification_id) DO UPDATE SET
    business_name = EXCLUDED.business_name,
    business_info = EXCLUDED.business_info,
    status = EXCLUDED.status,
    admin_remarks = EXCLUDED.admin_remarks;

SELECT setval('vendor_verifications_verification_id_seq', (SELECT MAX(verification_id) FROM vendor_verifications));

-- ------------------------------------------------------------
-- 3. GLOBAL CATEGORIES (Matches Figma Occasion Pills)
-- ------------------------------------------------------------
INSERT INTO categories (category_id, name, is_active)
VALUES
    (1, 'Birthday', TRUE),
    (2, 'Corporate', TRUE),
    (3, 'Debut', TRUE),
    (4, 'Graduation', TRUE),
    (5, 'Wedding', TRUE),
    (6, 'Others', TRUE)
ON CONFLICT (category_id) DO UPDATE SET
    name = EXCLUDED.name,
    is_active = TRUE;

SELECT setval('categories_category_id_seq', (SELECT MAX(category_id) FROM categories));

-- ------------------------------------------------------------
-- 4. STUDIOS (6 Curated Figma Storefronts)
-- ------------------------------------------------------------
INSERT INTO studios (
    studio_id, vendor_id, studio_name, description, logo_url, cover_photo_url,
    location, service_areas, operating_hours, travel_fee, max_bookings_per_day,
    contact_info, book_ahead, space_needed, digital_delivery, print_formats,
    addons_summary, booking_policy, status
)
VALUES
    (
        1, 3, 'Photo Booth by PB&J',
        'Vintage-style booths for events, with unlimited sessions, printed matte strips and customizable curtains and frames.',
        'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/d12ff.jpg', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/d12ff.jpg',
        'Metro Manila', 'Makati City, Pasay City, Quezon City, Taguig, Manila',
        '09:00 AM - 11:00 PM', 0.00, 2, '+63 917 111 2233',
        '3 months', '10 x 10 ft', 'QR or email', 'Strips, Polaroid',
        'We offer optional enhancements including custom booth decals, additional reprints, extra service hours, framed photo strips, and three-strip print upgrades. Please refer to the individual package details to view which add-ons are included or available for your selection.',
        'Reservations must be made at least three months prior to the event. A 30% down payment is required upon studio approval to confirm your booking. Complimentary rescheduling is permitted up to seven days before the event, while initial deposits remain non-refundable upon cancellation.',
        'active'
    ),
    (
        2, 4, 'MVN Photostudio Photobooth',
        'Classic, interactive and 360° photobooths for events, with custom print layouts and digital photo galleries to keep every captured moment close.',
        'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497585/flicksy/seed/3307f.png', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497585/flicksy/seed/3307f.png',
        'Metro Manila', 'Makati, BGC, Pasig, Quezon City, Alabang',
        '09:00 AM - 11:00 PM', 500.00, 2, '+63 917 222 3344',
        '1 month', '8 x 8 ft', 'SMS, QR, or gallery', '4×6, Strips, Glam',
        'We offer optional enhancements including extended idle hours, custom backdrop installations, luxury prop packages, magnetic print sleeves, and additional service hours. Please refer to the individual package details to view which add-ons are included or available for your selection.',
        'Reservations must be made at least one month prior to the event. A 30% retainer is required upon studio approval to lock in your date, with the remaining balance due seven days before the event. Complimentary rescheduling is permitted up to fourteen days prior, subject to studio availability.',
        'active'
    ),
    (
        3, 5, 'The Flashbox',
        'Open-air and enclosed retro booths with custom photo strips, GIFs, boomerangs and instant digital sharing.',
        'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497590/flicksy/seed/65ca0.png', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497590/flicksy/seed/65ca0.png',
        'Metro Manila', 'Quezon City, San Juan, Ortigas, Makati, Manila',
        '08:00 AM - 10:00 PM', 400.00, 2, '+63 917 333 4455',
        '2 weeks', '8 x 8 ft', 'QR code & online gallery', 'Standard 4R & photo strips',
        'We offer optional enhancements including extra print copies, magnetic backing upgrades, custom scrapbook stations, acrylic keyrings, and out-of-town transportation coverage across Luzon. Please refer to the individual package details to view which add-ons are included or available for your selection.',
        'Reservations must be made at least two weeks prior to the event. A 30% down payment is required upon studio approval to secure your event date, with the remaining balance settled on or before the event day. Complimentary rescheduling is permitted up to seven days prior.',
        'active'
    ),
    (
        4, 6, 'Selfie Booth PH',
        'Ring-lit selfie stations, Spin360 slow-motion video platforms, and DSLR studio portrait booths for weddings, birthdays, and brand activations.',
        'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497660/flicksy/seed/fb7c7.png', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497660/flicksy/seed/fb7c7.png',
        'Metro Manila', 'Taguig, Makati, Pasay, Parañaque, Alabang',
        '09:00 AM - 11:00 PM', 500.00, 2, '+63 917 444 5566',
        '2 weeks', '10 x 10 ft', 'QR, AirDrop & online gallery', '4R standees & photo strips',
        'We offer optional enhancements including extra service hours, magnetic print upgrades, custom backdrop installations, red-carpet stanchion setups, and out-of-town transport coverage.',
        'Reservations must be made at least two weeks prior to the event. A 30% down payment is required upon studio approval to secure your event date, with the remaining balance settled on or before the event day.',
        'active'
    ),
    (
        5, 7, 'Good Take PH',
        'Staffed enclosed pop-up photobooth experiences featuring managed unlimited sessions, custom overlay templates, and XL photo strips.',
        'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497584/flicksy/seed/16bec.png', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497584/flicksy/seed/16bec.png',
        'Metro Manila', 'Metro Manila, Quezon City, Mandaluyong, Pasig',
        '09:00 AM - 10:00 PM', 400.00, 2, '+63 917 555 6677',
        '2 weeks', '8 x 8 ft', 'QR & online gallery', 'Photo strips & XL strips',
        'We offer optional enhancements including magnetic print backs, custom keychains, guestbook prints, XL photo strips, and sponsored session credits.',
        'Reservations must be made at least two weeks prior to the event. A 30% down payment is required upon studio approval to secure your event date, with the remaining balance settled on or before the event day.',
        'active'
    ),
    (
        6, 8, 'FOTOGRAFI MNL',
        'Timeless New York-inspired enclosed and deconstructed photobooths with standard and 0.5x wide-angle lenses and bespoke layout styling.',
        'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/e3188.png', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/e3188.png',
        'Metro Manila', 'Metro Manila, Makati, Taguig, Manila, Pasay',
        '09:00 AM - 10:00 PM', 0.00, 2, '+63 917 666 7788',
        '1 month', '8 x 8 ft', 'QR & online gallery', '2"×6" & 4"×6" strips',
        'We offer optional enhancements including succeeding service hours, magnetic photo strips, additional reprints, an arch mirror with personalized decals, custom booth reskinning, and special backdrop designs. Please refer to the individual package details to view which add-ons are included or available for your selection.',
        'Reservations are recommended at least one month prior to the event, with setup time excluded from your three-hour live session. A 30% down payment is required upon studio approval to confirm your date, while Metro Manila bookings receive complimentary transport and out-of-town venues incur logistics fees. Complimentary rescheduling is permitted up to seven days before the event.',
        'active'
    )
ON CONFLICT (studio_id) DO UPDATE SET
    studio_name = EXCLUDED.studio_name,
    description = EXCLUDED.description,
    logo_url = EXCLUDED.logo_url,
    cover_photo_url = EXCLUDED.cover_photo_url,
    location = EXCLUDED.location,
    service_areas = EXCLUDED.service_areas,
    operating_hours = EXCLUDED.operating_hours,
    travel_fee = EXCLUDED.travel_fee,
    max_bookings_per_day = EXCLUDED.max_bookings_per_day,
    contact_info = EXCLUDED.contact_info,
    book_ahead = EXCLUDED.book_ahead,
    space_needed = EXCLUDED.space_needed,
    digital_delivery = EXCLUDED.digital_delivery,
    print_formats = EXCLUDED.print_formats,
    addons_summary = EXCLUDED.addons_summary,
    booking_policy = EXCLUDED.booking_policy,
    status = 'active';

SELECT setval('studios_studio_id_seq', (SELECT MAX(studio_id) FROM studios));

-- ------------------------------------------------------------
-- 5. STUDIO CATEGORIES (Occasion Tagging - M:N)
-- ------------------------------------------------------------
DELETE FROM studio_categories WHERE studio_id BETWEEN 1 AND 6;

INSERT INTO studio_categories (studio_id, category_id)
VALUES
    (1, 1), (1, 2), (1, 3), (1, 5), -- PB&J: Birthday, Corporate, Debut, Wedding
    (2, 1), (2, 2), (2, 5),         -- MVN: Birthday, Corporate, Wedding
    (3, 5),                         -- The Flashbox: Wedding
    (4, 1), (4, 2), (4, 3), (4, 5), -- Selfie Booth PH: Birthday, Corporate, Debut, Wedding
    (5, 1), (5, 2), (5, 3), (5, 4), -- Good Take PH: Birthday, Corporate, Debut, Graduation
    (6, 1), (6, 5), (6, 6)          -- FOTOGRAFI MNL: Birthday, Wedding, Others
ON CONFLICT (studio_id, category_id) DO NOTHING;

-- ------------------------------------------------------------
-- 6. STUDIO PORTFOLIO IMAGES (1:N — Banner Gallery Photos)
-- ------------------------------------------------------------
DELETE FROM studio_images WHERE studio_id BETWEEN 1 AND 6;

INSERT INTO studio_images (studio_id, image_url, public_id)
VALUES
    (1, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/d12ff.jpg', 'flicksy/seed/d12ff'),
    (1, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497586/flicksy/seed/35911.png', 'flicksy/seed/35911'),
    (2, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497585/flicksy/seed/3307f.png', 'flicksy/seed/3307f'),
    (2, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497588/flicksy/seed/41f77.jpg', 'flicksy/seed/41f77'),
    (3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497590/flicksy/seed/65ca0.png', 'flicksy/seed/65ca0'),
    (3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497591/flicksy/seed/71f78.png', 'flicksy/seed/71f78'),
    (4, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497660/flicksy/seed/fb7c7.png', 'flicksy/seed/fb7c7'),
    (4, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497597/flicksy/seed/9686d.png', 'flicksy/seed/9686d'),
    (5, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497584/flicksy/seed/16bec.png', 'flicksy/seed/16bec'),
    (5, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497581/flicksy/seed/04729.png', 'flicksy/seed/04729'),
    (6, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497656/flicksy/seed/e3188.png', 'flicksy/seed/e3188'),
    (6, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497585/flicksy/seed/17681.png', 'flicksy/seed/17681');

-- ------------------------------------------------------------
-- 7. PACKAGES (18 Packages Matching Figma Studio Storefronts)
-- ------------------------------------------------------------
INSERT INTO packages (package_id, studio_id, name, description, inclusions, price, duration_hours, image_url, is_active)
VALUES
    -- Studio 1: Photo Booth by PB&J
    (1, 1, 'PB&J OG', 'Our PB&J OG booth offers a cozy and private photo experience, perfect for capturing intimate, candid moments with your loved ones. Step inside this charming vintage-inspired booth for a timeless touch to your event.', '• Unlimited photo sessions for 3 hours\n• High-quality photo strips in matte finish\n• Physical copies\n• Digital copies of photos & GIFs\n• Online photo gallery of the event\n• Customizable photo strips\n• Customizable curtain options\n• On-site support', 18000.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497606/flicksy/seed/d0f7a.jpg', TRUE),
    (2, 1, 'PB&J OG Max', 'Slightly larger than our OG booth, the PB&J OG Max offers a more spacious set up for bigger group shots. Enjoy the same timeless, vintage-inspired booth with added room to capture unforgettable moments.', '• Unlimited photo sessions for 3 hours\n• Extra-wide interior for 4–6 guests per shot\n• High-quality photo strips in matte finish\n• Physical copies & digital copies of photos & GIFs\n• Online photo gallery of the event\n• Customizable photo strips & curtain options\n• Dedicated studio attendant & setup/teardown', 20000.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497657/flicksy/seed/e31f4.jpg', TRUE),
    (3, 1, 'PB&J 2.0', 'Slightly larger than our OG booth, the PB&J 2.0 provides just a bit more space, allowing guests to stand comfortably while still maintaining the intimate, personal feel. Ideal for group photos or those who want a little extra room.', '• Unlimited standing-room sessions for 3 hours\n• Curved blue canopy & plush velvet curtain\n• High-quality matte 2×6 photo strips\n• Digital copies of photos & GIFs\n• Online photo gallery of the event\n• Customizable photo strips\n• On-site attendant & 2M COI liability coverage', 20000.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497598/flicksy/seed/a4360.jpg', TRUE),
    (4, 1, 'PB&J 0.5', 'Capture your guests from a whole new perspective with PB&J 0.5. Using a fisheye lens for that fun, wide-angle effect, this booth takes photos from above, giving each shot a unique and playful twist.', '• Unlimited overhead 0.5x fisheye sessions for 3 hours\n• Sleek modern matte-black enclosed booth\n• High-quality photo strips in matte finish\n• Digital copies of photos & GIFs\n• Online photo gallery of the event\n• Customizable photo strips\n• On-site lighting technician & attendant', 20000.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497588/flicksy/seed/4e3e8.jpg', TRUE),

    -- Studio 2: MVN Photostudio Photobooth
    (5, 2, 'Enclosed Vintage-Style Photobooth', 'Our enclosed vintage-style photobooth is the perfect addition to create lasting memories and bring a nostalgic vibe to any occasion.', '• 3 hours unlimited enclosed vintage booth sessions\n• Studio-grade strobe lighting & DSLR capture\n• Custom branded print layouts (4×6 or strips)\n• SMS, QR, and online digital gallery\n• Dedicated on-site booth attendants', 28000.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497600/flicksy/seed/b2660.png', TRUE),
    (6, 2, 'Interactive Booth', 'Whether it''s a wedding, birthday party, corporate event, or any special occasion, our self-serve photobooth will take your guests'' experience to the next level.', '• 3 hours unlimited interactive booth sessions\n• Custom event print templates\n• Instant QR and SMS sharing\n• Online photo gallery\n• On-site attendant & setup', 8500.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497602/flicksy/seed/b9c29.png', TRUE),
    (7, 2, 'Spectrum Booth', 'The spectrum photobooth is a high-tech video and photo booth that offers an RGB LED lighting bar so your guests can pose and be a model in a minute.', '• 4 hours high-tech RGB LED photo & video booth\n• Studio editorial lighting effects\n• Unlimited glam prints & animated clips\n• Instant QR, AirDrop, and cloud gallery\n• 2 studio technicians on site', 65000.00, 4, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497603/flicksy/seed/ba268.png', TRUE),
    (8, 2, 'Korean-Inspired 0.5 Photobooth', 'Step into a charming fusion of Korean pop culture and Manila''s vibrant spirit with our Korean-Inspired 0.5 Photobooth!', '• 3 hours unlimited 0.5x wide-angle Korean booth\n• Curated pastel backdrop & props\n• Custom 2×6 and 4×6 K-style strip templates\n• Instant digital copies via QR\n• On-site booth attendant', 30000.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497594/flicksy/seed/7b012.png', TRUE),

    -- Studio 3: The Flashbox
    (9, 3, 'Starter Package', 'An enclosed, modern curtain booth experience offering two hours of unlimited photo strips, curated basic props, and instant digital gallery access for intimate celebrations.', '• 2 hours unlimited photo strips\n• Enclosed modern curtain booth\n• Curated basic props\n• Instant QR & online digital gallery\n• On-site attendant', 2500.00, 2, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497591/flicksy/seed/724f0.png', TRUE),
    (10, 3, 'Classic Package', 'An open-air studio photobooth setup featuring professional DSLR capture, flattering studio lighting, custom event print layouts, and instant digital gallery access for guests.', '• 3 hours unlimited 4R or strip prints\n• Open-air DSLR studio lighting setup\n• Custom event print layout\n• Instant QR & online gallery\n• On-site attendant', 4500.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497596/flicksy/seed/8440f.png', TRUE),
    (11, 3, 'Deluxe Package', 'An extended six-hour enclosed booth package complete with unlimited prints, Polaroid-style keepsakes, a custom backdrop installation, and a dedicated physical scrapbook for guest messages.', '• 6 hours unlimited prints & Polaroid-style keepsakes\n• Enclosed retro booth with custom backdrop\n• Physical guestbook scrapbook station\n• Animated GIFs & instant digital sharing\n• 2 dedicated studio attendants', 6500.00, 6, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497605/flicksy/seed/c77c5.png', TRUE),

    -- Studio 4: Selfie Booth PH
    (12, 4, 'Selfie Booth Photobooth', 'A sleek, ring-lit iPad selfie station complete with red-carpet stanchions, curated props, custom overlay templates, and instant digital sharing for modern parties and brand activations.', '• 3 hours ring-lit iPad selfie station\n• Red-carpet stanchions & curated props\n• Custom overlay templates\n• Instant QR, AirDrop & online gallery\n• On-site attendant', 4499.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497600/flicksy/seed/b0b93.png', TRUE),
    (13, 4, 'Spin360 Video Booth', 'An interactive slow-motion 360-degree video platform with studio LED lighting, custom music and graphic overlays, and instant QR or AirDrop downloads for high-energy guest clips.', '• 3 hours interactive 360° slow-motion video platform\n• Studio LED tube lighting\n• Custom music & graphic overlays\n• Instant QR & AirDrop downloads\n• 2 dedicated booth operators', 19999.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497595/flicksy/seed/821c6.png', TRUE),
    (14, 4, 'Studio Booth', 'A professional DSLR portrait studio brought directly to your venue, featuring dual studio strobes, a luxe sequin or solid backdrop, custom-designed layouts, and high-quality prints on photo standees.', '• 3 hours DSLR portrait studio booth\n• Dual studio strobes & luxe backdrop\n• High-quality 4R standee prints & strips\n• Custom-designed layouts & cloud gallery\n• 2 studio attendants', 15999.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497587/flicksy/seed/38edb.png', TRUE),

    -- Studio 5: Good Take PH
    (15, 5, 'Private Events Package', 'A staffed, enclosed pop-up photobooth experience featuring three hours of coverage, managed unlimited sessions, two printed photo strips per session, custom overlay templates, and instant digital gallery access.', '• 3 hours managed unlimited sessions\n• Enclosed pop-up photobooth\n• 2 printed photo strips per session\n• Custom overlay templates\n• Instant QR & online digital gallery', 11000.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497600/flicksy/seed/b0b93.png', TRUE),

    -- Studio 6: FOTOGRAFI MNL
    (16, 6, 'New York Classic', 'A timeless enclosed photo booth experience offering three hours of unlimited sessions, two printed copies per shot in 2"×6" or 4"×6" formats, Normal, Sepia, or Black & White filter options and customizable strip layouts.', '• 3 hours unlimited enclosed booth sessions\n• 2 printed copies per shot (2"×6" or 4"×6")\n• Normal, Sepia, or Black & White filters\n• Customizable strip layouts\n• Instant QR & online gallery', 16888.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497593/flicksy/seed/794b0.png', TRUE),
    (17, 6, 'New York Contemporary', 'An upgraded dual-camera booth setup featuring both a wide 0.5x lens and a standard-view camera for three hours of unlimited use, complete with two prints per session, classic color or monochrome filters, and custom layout styling.', '• 3 hours dual-camera booth (0.5x wide + standard)\n• 2 prints per session\n• Classic color or monochrome filters\n• Custom layout styling & online gallery\n• Dedicated on-site attendant', 19888.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497658/flicksy/seed/eb12e.png', TRUE),
    (18, 6, 'New York Favorite (Deconstructed Photo Booth)', 'An open-air studio concept styled with an elegant haspe backdrop for three hours of unlimited capture, delivering two 2"×6" or 4"×6" prints per shot, selectable filters, customizable templates, and complimentary Metro Manila transportation.', '• 3 hours open-air deconstructed studio booth\n• Elegant haspe backdrop\n• 2 prints per shot (2"×6" or 4"×6")\n• Selectable filters & customizable templates\n• Complimentary Metro Manila transport', 14888.00, 3, 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497592/flicksy/seed/79483.png', TRUE)
ON CONFLICT (package_id) DO UPDATE SET
    studio_id = EXCLUDED.studio_id,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    inclusions = EXCLUDED.inclusions,
    price = EXCLUDED.price,
    duration_hours = EXCLUDED.duration_hours,
    image_url = EXCLUDED.image_url,
    is_active = TRUE;

SELECT setval('packages_package_id_seq', (SELECT MAX(package_id) FROM packages));

-- ------------------------------------------------------------
-- 8. ADD-ONS (Matching Booking & Package Details UI)
-- ------------------------------------------------------------
INSERT INTO addons (addon_id, studio_id, name, price, is_active)
VALUES
    -- PB&J Add-ons
    (1, 1, 'Extra Operating Hour', 2000.00, TRUE),
    (2, 1, 'Custom Booth Decal', 2000.00, TRUE),
    (3, 1, 'Extra Photo Strip Print Upgrade', 2000.00, TRUE),
    (4, 1, 'Hardcover Photo Strip Guestbook', 2000.00, TRUE),
    (5, 1, 'Magnetic Photo Strip Backing', 1500.00, TRUE),
    -- MVN Add-ons
    (6, 2, 'Extra Operating Hour', 3000.00, TRUE),
    (7, 2, 'Luxury Prop & Backdrop Upgrade', 2500.00, TRUE),
    -- The Flashbox Add-ons
    (8, 3, 'Extra Operating Hour', 1500.00, TRUE),
    (9, 3, 'Custom Scrapbook Station', 2000.00, TRUE),
    -- Selfie Booth PH Add-ons
    (10, 4, 'Extra Operating Hour', 2500.00, TRUE),
    (11, 4, 'Magnetic Print Upgrade', 1800.00, TRUE),
    -- Good Take PH Add-ons
    (12, 5, 'XL Photo Strip Upgrade', 2000.00, TRUE),
    -- FOTOGRAFI MNL Add-ons
    (13, 6, 'Succeeding Service Hour', 3500.00, TRUE),
    (14, 6, 'Arch Mirror with Personalized Decal', 3000.00, TRUE)
ON CONFLICT (addon_id) DO UPDATE SET
    studio_id = EXCLUDED.studio_id,
    name = EXCLUDED.name,
    price = EXCLUDED.price,
    is_active = TRUE;

SELECT setval('addons_addon_id_seq', (SELECT MAX(addon_id) FROM addons));

-- ------------------------------------------------------------
-- 9. PACKAGE ADD-ONS (M:N)
-- ------------------------------------------------------------
INSERT INTO package_addons (package_id, addon_id)
VALUES
    -- PB&J Packages (1..4)
    (1, 1), (1, 2), (1, 3), (1, 4), (1, 5),
    (2, 1), (2, 2), (2, 3), (2, 4), (2, 5),
    (3, 1), (3, 2), (3, 3), (3, 4), (3, 5),
    (4, 1), (4, 2), (4, 3), (4, 4), (4, 5),
    -- MVN Packages (5..8)
    (5, 6), (5, 7), (6, 6), (6, 7), (7, 6), (7, 7), (8, 6), (8, 7),
    -- The Flashbox Packages (9..11)
    (9, 8), (9, 9), (10, 8), (10, 9), (11, 8), (11, 9),
    -- Selfie Booth PH Packages (12..14)
    (12, 10), (12, 11), (13, 10), (13, 11), (14, 10), (14, 11),
    -- Good Take PH (15)
    (15, 12),
    -- FOTOGRAFI MNL (16..18)
    (16, 13), (16, 14), (17, 13), (17, 14), (18, 13), (18, 14)
ON CONFLICT (package_id, addon_id) DO NOTHING;

-- ------------------------------------------------------------
-- 10. PHOTOSTRIP TEMPLATES (Matches Gallery Strips)
-- ------------------------------------------------------------
INSERT INTO photostrip_templates (template_id, studio_id, name, preview_url, is_active)
VALUES
    (1, 1, 'PB&J Classic Matte 2×6 Strip', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497597/flicksy/seed/95654.jpg', TRUE),
    (2, 1, 'PB&J Vintage Editorial 4-Shot', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497589/flicksy/seed/5daf8.png', TRUE),
    (3, 2, 'MVN Glam Monochrome Strip', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497659/flicksy/seed/f49fb.png', TRUE),
    (4, 3, 'Flashbox Retro Film Border', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497604/flicksy/seed/c67a0.png', TRUE),
    (5, 4, 'Selfie Booth Modern Ring Strip', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497599/flicksy/seed/af27d.jpg', TRUE),
    (6, 5, 'Good Take Pop-Up Party Strip', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497583/flicksy/seed/14bb3.png', TRUE),
    (7, 6, 'FOTOGRAFI MNL New York Strip', 'https://res.cloudinary.com/sqyfgsvq/image/upload/v1796497601/flicksy/seed/b6e8a.png', TRUE)
ON CONFLICT (template_id) DO UPDATE SET
    studio_id = EXCLUDED.studio_id,
    name = EXCLUDED.name,
    preview_url = EXCLUDED.preview_url,
    is_active = TRUE;

SELECT setval('photostrip_templates_template_id_seq', (SELECT MAX(template_id) FROM photostrip_templates));

-- ------------------------------------------------------------
-- 11. SAMPLE COMPLETED BOOKINGS & VERIFIED REVIEWS
-- ------------------------------------------------------------
INSERT INTO bookings (booking_id, client_id, studio_id, package_id, template_id, event_date, event_time, event_location, event_details, package_price_snapshot, travel_fee_snapshot, total_amount, status, created_at)
VALUES
    (1, 2, 1, 1, 1, '2026-10-15', '18:00:00', 'Manila Grand Hotel, Pasay', '18th Birthday Debut celebration', 18000.00, 0.00, 18000.00, 'completed', NOW() - INTERVAL '40 days'),
    (2, 2, 2, 6, 3, '2026-11-01', '19:00:00', 'Ayala Museum Ballroom, Makati', 'Anniversary Gala Dinner', 8500.00, 500.00, 9000.00, 'completed', NOW() - INTERVAL '24 days')
ON CONFLICT (booking_id) DO NOTHING;

SELECT setval('bookings_booking_id_seq', (SELECT MAX(booking_id) FROM bookings));

INSERT INTO reviews (review_id, booking_id, client_id, studio_id, rating, comment, vendor_reply, created_at, updated_at)
VALUES
    (1, 1, 2, 1, 5, 'Photo Booth by PB&J made our debut event unforgettable! The matte strips came out crisp and the velvet curtain booth looked amazing in our venue.', 'Thank you so much Sarah! It was an absolute pleasure celebrating with your family!', NOW() - INTERVAL '38 days', NOW() - INTERVAL '38 days'),
    (2, 2, 2, 2, 5, 'MVN Photostudio was a huge hit at our gala! Everyone loved the studio lighting and instant QR gallery downloads.', 'Thank you Sarah! We are thrilled your guests loved the interactive booth experience.', NOW() - INTERVAL '22 days', NOW() - INTERVAL '22 days')
ON CONFLICT (review_id) DO NOTHING;

SELECT setval('reviews_review_id_seq', (SELECT MAX(review_id) FROM reviews));

-- ------------------------------------------------------------
-- Done! Database seed completed successfully.
-- ------------------------------------------------------------
