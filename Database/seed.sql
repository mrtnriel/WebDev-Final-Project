-- ============================================================
-- Flicksy — Initial Mock Data Seeding (seed.sql)
-- Target: Neon PostgreSQL
-- Passwords for all demo accounts: password123
-- ============================================================

-- ------------------------------------------------------------
-- 1. USERS (Admin, Client, and 6 Studio Vendors)
-- Password hash generated using Werkzeug scrypt for 'password123'
-- Also compatible with standard Flask / Werkzeug check_password_hash
-- ------------------------------------------------------------
INSERT INTO users (user_id, full_name, email, password_hash, role, email_verified, profile_pic_url, account_status)
VALUES
    (1, 'Flicksy Platform Admin', 'admin@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'admin', TRUE, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80', 'active'),
    (2, 'Sarah Jenkins (Demo Client)', 'client@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'client', TRUE, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80', 'active'),
    (3, 'Lumina Craft Studios', 'lumina@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80', 'active'),
    (4, 'Noir & White Monochromatic', 'noir@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80', 'active'),
    (5, 'RetroSnap Vintage Booths', 'retrosnap@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80', 'active'),
    (6, 'Bloom Booths Floral & Events', 'bloombooths@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80', 'active'),
    (7, 'NeonVibe Modern LED Booths', 'neonvibe@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80', 'active'),
    (8, 'Vintage Vignette Antique Setups', 'vintage@flicksy.com', 'scrypt:32768:8:1$YkR22JmqM1KcrNgG$8ca33271dd07806ed2da83bc1fd30bf45cfc7b20b0b0b7c82d4806850ba5e9e1f5e402cd71ca2089264892535fd4240cb4dbf7a19e52556852fd4432b0762f35', 'vendor', TRUE, 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80', 'active')
ON CONFLICT (user_id) DO NOTHING;

-- Advance user_id sequence
SELECT setval('users_user_id_seq', (SELECT MAX(user_id) FROM users));

-- ------------------------------------------------------------
-- 2. VENDOR VERIFICATIONS & DOCUMENTS (Pre-Approved for 6 Studios)
-- ------------------------------------------------------------
INSERT INTO vendor_verifications (verification_id, vendor_id, business_name, business_info, status, admin_remarks, reviewed_by, submitted_at, updated_at)
VALUES
    (1, 3, 'Lumina Craft Photography Inc.', 'Premier high-end studio lighting photobooths established in 2021.', 'approved', 'Fully verified DTI permit and general liability insurance on file.', 1, NOW() - INTERVAL '30 days', NOW() - INTERVAL '29 days'),
    (2, 4, 'Noir & White Aesthetic Studio', 'Specialists in high-contrast Kardashian-style glam black and white photobooths.', 'approved', 'Documents verified. High-end equipment inspected.', 1, NOW() - INTERVAL '25 days', NOW() - INTERVAL '24 days'),
    (3, 5, 'RetroSnap Photobooths Co.', 'Authentic vintage wooden booths with mechanical countdown and physical strips.', 'approved', 'Business registration verified.', 1, NOW() - INTERVAL '20 days', NOW() - INTERVAL '19 days'),
    (4, 6, 'Bloom Floral Booths', 'Artisan hand-crafted flower wall backdrops and interactive ring booths.', 'approved', 'Verified and compliant.', 1, NOW() - INTERVAL '15 days', NOW() - INTERVAL '14 days'),
    (5, 7, 'NeonVibe Experiences', 'Modern 360 and RGB neon tunnel installations for galas and brand pop-ups.', 'approved', 'Comprehensive safety and electrical compliance verified.', 1, NOW() - INTERVAL '10 days', NOW() - INTERVAL '9 days'),
    (6, 8, 'Vintage Vignette Co.', 'Period props, archival film printing, and classic sepia instant portraiture.', 'approved', 'Verified vendor.', 1, NOW() - INTERVAL '5 days', NOW() - INTERVAL '4 days')
ON CONFLICT (verification_id) DO NOTHING;

SELECT setval('vendor_verifications_verification_id_seq', (SELECT MAX(verification_id) FROM vendor_verifications));

-- ------------------------------------------------------------
-- 3. GLOBAL CATEGORIES (Occasion Taxonomy)
-- ------------------------------------------------------------
INSERT INTO categories (category_id, name, is_active)
VALUES
    (1, 'Weddings', TRUE),
    (2, 'Birthdays & Debuts', TRUE),
    (3, 'Corporate & Brand Activations', TRUE),
    (4, 'Proms & School Galas', TRUE),
    (5, 'Anniversaries & Private Parties', TRUE),
    (6, 'Holiday Galas & Festivals', TRUE)
ON CONFLICT (category_id) DO NOTHING;

SELECT setval('categories_category_id_seq', (SELECT MAX(category_id) FROM categories));

-- ------------------------------------------------------------
-- 4. STUDIOS (6 Seeded Storefronts)
-- ------------------------------------------------------------
INSERT INTO studios (studio_id, vendor_id, studio_name, description, logo_url, cover_photo_url, location, service_areas, operating_hours, travel_fee, max_bookings_per_day, contact_info, status)
VALUES
    (1, 3, 'Lumina Craft', 'Specializing in studio-grade flash lighting, ultra-fast dye-sublimation printing, and custom-branded photostrips tailored for grand celebrations.', 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=300&q=80', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=80', 'Downtown Metro & BGC', 'Metro Manila, Taguig, Makati, Pasig, Mandaluyong', '09:00 AM - 11:00 PM', 500.00, 2, '+63 917 111 2233', 'active'),
    (2, 4, 'Noir & White', 'The ultimate monochromatic glam experience. Flawless skin-smoothing filters, high-contrast studio flashes, and minimalist editorial prints.', 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=300&q=80', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80', 'Makati Arts District', 'Makati, Alabang, Parañaque, Pasay', '10:00 AM - 12:00 AM', 750.00, 1, '+63 917 222 3344', 'active'),
    (3, 5, 'RetroSnap', 'Nostalgic, warm, and vintage. Handcrafted cedar-wood open-air booths, retro typography, and film-grain photostrip layouts.', 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=300&q=80', 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80', 'Quezon City North', 'Quezon City, San Juan, Ortigas, Marikina', '08:00 AM - 10:00 PM', 400.00, 2, '+63 917 333 4455', 'active'),
    (4, 6, 'Bloom Booths', 'Romantic silk floral walls, enchanted botanical backdrops, and golden hour lighting. The top choice for garden weddings and elegant debuts.', 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=300&q=80', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=80', 'Alabang & South Metro', 'Alabang, Laguna, Cavite, Tagaytay', '09:00 AM - 10:00 PM', 1000.00, 1, '+63 917 444 5566', 'active'),
    (5, 7, 'NeonVibe', 'High-energy cyberpunk aesthetics, custom neon signs, RGB aura lighting, and synchronized GIF/Boomerang iPad stations for corporate launches and raves.', 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=300&q=80', 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1200&q=80', 'BGC High Street', 'Taguig, Pasig, Mandaluyong, Manila', '12:00 PM - 02:00 AM', 600.00, 2, '+63 917 555 6677', 'active'),
    (6, 8, 'Vintage Vignette', 'Antique velvet backdrops, ornate golden frames, and timeless sepia portraiture designed for classic heritage venues and formal anniversaries.', 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=300&q=80', 'https://images.unsplash.com/photo-1478147427282-58a87a120781?auto=format&fit=crop&w=1200&q=80', 'Intramuros Cultural Basin', 'Manila, Pasay, Caloocan, QC', '09:00 AM - 09:00 PM', 500.00, 1, '+63 917 666 7788', 'active')
ON CONFLICT (studio_id) DO NOTHING;

SELECT setval('studios_studio_id_seq', (SELECT MAX(studio_id) FROM studios));

-- ------------------------------------------------------------
-- 5. STUDIO CATEGORIES (Occasion Tagging - M:N)
-- ------------------------------------------------------------
INSERT INTO studio_categories (studio_id, category_id)
VALUES
    (1, 1), (1, 2), (1, 3), -- Lumina: Weddings, Birthdays, Corporate
    (2, 1), (2, 3), (2, 4), -- Noir & White: Weddings, Corporate, Proms
    (3, 2), (3, 5), (3, 6), -- RetroSnap: Birthdays, Anniversaries, Festivals
    (4, 1), (4, 2), (4, 5), -- Bloom: Weddings, Debuts, Anniversaries
    (5, 3), (5, 4), (5, 6), -- NeonVibe: Corporate, Proms, Festivals
    (6, 1), (6, 5)          -- Vintage Vignette: Weddings, Anniversaries
ON CONFLICT (studio_id, category_id) DO NOTHING;

-- ------------------------------------------------------------
-- 6. STUDIO PORTFOLIO IMAGES (1:N)
-- ------------------------------------------------------------
INSERT INTO studio_images (studio_id, image_url, public_id)
VALUES
    (1, 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80', 'studios/lumina_portfolio_1'),
    (1, 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=800&q=80', 'studios/lumina_portfolio_2'),
    (2, 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80', 'studios/noir_portfolio_1'),
    (2, 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80', 'studios/noir_portfolio_2'),
    (3, 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=800&q=80', 'studios/retro_portfolio_1'),
    (4, 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=800&q=80', 'studios/bloom_portfolio_1'),
    (5, 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=800&q=80', 'studios/neon_portfolio_1'),
    (6, 'https://images.unsplash.com/photo-1478147427282-58a87a120781?auto=format&fit=crop&w=800&q=80', 'studios/vintage_portfolio_1')
ON CONFLICT (image_id) DO NOTHING;

-- ------------------------------------------------------------
-- 7. PACKAGES
-- ------------------------------------------------------------
INSERT INTO packages (package_id, studio_id, name, description, inclusions, price, duration_hours, image_url, is_active)
VALUES
    -- Lumina Craft Packages
    (1, 1, 'Lumina Classic 2-Hour', 'Perfect for intimate gatherings and birthday celebrations.', '• 2 Hours Unlimited Printing\n• Standard Sequined Backdrop\n• High-speed Dye-sub Prints\n• 2 Booth Attendants\n• Online Live Gallery Access', 8500.00, 2, 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=600&q=80', TRUE),
    (2, 1, 'Lumina Grand Gala 4-Hour', 'Full-evening coverage for weddings and high-profile corporate galas.', '• 4 Hours Unlimited Printing\n• Studio-grade Ring Light & Diffuser\n• Choice of Premium Backdrops\n• Custom Photostrip Layout Branding\n• USB Drive of all RAW Photos\n• 2 Attendants', 15000.00, 4, 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=600&q=80', TRUE),
    
    -- Noir & White Packages
    (3, 2, 'Noir Monochromatic Glam 3-Hour', 'The signature black and white editorial experience.', '• 3 Hours Glam B&W Session\n• Skin-smoothing Diffusion Filter\n• Minimalist 4x6 Postcard Prints\n• White Tension Fabric Backdrop\n• AirDrop / QR Code Instant Sharing', 12000.00, 3, 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=80', TRUE),
    
    -- RetroSnap Packages
    (4, 3, 'Retro Vintage Wooden 3-Hour', 'Nostalgic wooden booth setup with authentic film tone.', '• 3 Hours Unlimited Prints\n• Authentic Handcrafted Cedar Booth\n• Classic 2x6 Double Strips\n• Vintage Suitcase Prop Collection\n• Scrapbook Guestbook station included', 10500.00, 3, 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=600&q=80', TRUE),
    
    -- Bloom Booths Packages
    (5, 4, 'Botanical Bloom Romance 4-Hour', 'Complete wedding package featuring an 8x8 handcrafted floral wall.', '• 4 Hours Unlimited 4R or Strip Prints\n• Handcrafted 8x8 Floral Backdrop\n• Gold Mirrored Photo Booth Shell\n• Custom Laser-cut Wooden Signage\n• Dedicated Album Attendant', 18000.00, 4, 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=600&q=80', TRUE),
    
    -- NeonVibe Packages
    (6, 5, 'Cyber Neon Experience 3-Hour', 'Vibrant RGB neon aesthetic designed for lively parties.', '• 3 Hours Unlimited Prints & GIFs\n• Custom Neon Word Sign\n• RGB Color-changing Tube Lighting\n• Boomerang & Video Clips to Phone\n• 2 Attendants', 13500.00, 3, 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80', TRUE),
    
    -- Vintage Vignette Packages
    (7, 6, 'Antique Heritage 3-Hour', 'Timeless elegance for historic ballrooms and classic occasions.', '• 3 Hours Unlimited Portrait Prints\n• Rich Velvet Drape Backdrop\n• Golden Ornate Frames\n• Sepia & Warm Tone Custom LUTs', 11000.00, 3, 'https://images.unsplash.com/photo-1478147427282-58a87a120781?auto=format&fit=crop&w=600&q=80', TRUE)
ON CONFLICT (package_id) DO NOTHING;

SELECT setval('packages_package_id_seq', (SELECT MAX(package_id) FROM packages));

-- ------------------------------------------------------------
-- 8. ADD-ONS
-- ------------------------------------------------------------
INSERT INTO addons (addon_id, studio_id, name, price, is_active)
VALUES
    (1, 1, 'Audio Guestbook (Vintage Rotary Phone)', 3500.00, TRUE),
    (2, 1, 'Extra Operating Hour', 2500.00, TRUE),
    (3, 1, 'Magnetic Acrylic Favor Frames (100 pcs)', 3000.00, TRUE),
    (4, 2, 'Kardashian Skin Smoothing Live Upgrade', 2000.00, TRUE),
    (5, 2, 'Extra Operating Hour', 3000.00, TRUE),
    (6, 3, 'Handmade Leather Keepsake Album', 2200.00, TRUE),
    (7, 4, 'Custom LED Neon Initial Sign', 3500.00, TRUE),
    (8, 5, '360 Spinning Platform Addon', 5500.00, TRUE)
ON CONFLICT (addon_id) DO NOTHING;

SELECT setval('addons_addon_id_seq', (SELECT MAX(addon_id) FROM addons));

-- ------------------------------------------------------------
-- 9. PACKAGE ADD-ONS (M:N)
-- ------------------------------------------------------------
INSERT INTO package_addons (package_id, addon_id)
VALUES
    (1, 1), (1, 2), (1, 3), -- Lumina Package 1 add-ons
    (2, 1), (2, 2), (2, 3), -- Lumina Package 2 add-ons
    (3, 4), (3, 5),          -- Noir Package add-ons
    (4, 6),                  -- RetroSnap add-ons
    (5, 7),                  -- Bloom add-ons
    (6, 8)                   -- NeonVibe add-ons
ON CONFLICT (package_id, addon_id) DO NOTHING;

-- ------------------------------------------------------------
-- 10. PHOTOSTRIP TEMPLATES
-- ------------------------------------------------------------
INSERT INTO photostrip_templates (template_id, studio_id, name, preview_url, is_active)
VALUES
    (1, 1, 'Minimalist Clean 3-Shot Strip (2x6)', 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=400&q=80', TRUE),
    (2, 1, 'Modern Bold Serif 4-Shot Grid (4x6)', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80', TRUE),
    (3, 2, 'Editorial Vogue Black Border (2x6)', 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80', TRUE),
    (4, 3, 'Retro 70s Polaroid Warm Tone (3x4)', 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=400&q=80', TRUE),
    (5, 4, 'Botanical Golden Leaves Border (2x6)', 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=400&q=80', TRUE),
    (6, 5, 'Cyber Glow Neon Frame (2x6)', 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=400&q=80', TRUE)
ON CONFLICT (template_id) DO NOTHING;

SELECT setval('photostrip_templates_template_id_seq', (SELECT MAX(template_id) FROM photostrip_templates));

-- ------------------------------------------------------------
-- 11. SAMPLE REVIEWS (For Social Proof on Seeded Studios)
-- ------------------------------------------------------------
-- Insert a past completed booking to associate verified reviews
INSERT INTO bookings (booking_id, client_id, studio_id, package_id, template_id, event_date, event_time, event_location, event_details, package_price_snapshot, travel_fee_snapshot, total_amount, status, created_at)
VALUES
    (1, 2, 1, 1, 1, '2026-10-15', '18:00:00', 'Manila Grand Hotel, Pasay', '18th Birthday Debut celebration', 8500.00, 500.00, 9000.00, 'completed', NOW() - INTERVAL '40 days'),
    (2, 2, 2, 3, 3, '2026-11-01', '19:00:00', 'Ayala Museum Ballroom, Makati', 'Anniversary Gala Dinner', 12000.00, 750.00, 12750.00, 'completed', NOW() - INTERVAL '24 days')
ON CONFLICT (booking_id) DO NOTHING;

SELECT setval('bookings_booking_id_seq', (SELECT MAX(booking_id) FROM bookings));

INSERT INTO reviews (review_id, booking_id, client_id, studio_id, rating, comment, vendor_reply, created_at, updated_at)
VALUES
    (1, 1, 2, 1, 5, 'Lumina Craft made our debut event unforgettable! The prints came out in literally 8 seconds and the attendant was super helpful with all our guests.', 'Thank you so much Sarah! It was an absolute pleasure celebrating with your family!', NOW() - INTERVAL '38 days', NOW() - INTERVAL '38 days'),
    (2, 2, 2, 2, 5, 'The black and white glam filter was breathtaking. Everyone at the gala was obsessed with how flattering the lighting was.', 'Thank you Sarah! We are thrilled your guests loved the monochrome aesthetic.', NOW() - INTERVAL '22 days', NOW() - INTERVAL '22 days')
ON CONFLICT (review_id) DO NOTHING;

SELECT setval('reviews_review_id_seq', (SELECT MAX(review_id) FROM reviews));

-- ------------------------------------------------------------
-- Done! Database seed completed successfully.
-- ------------------------------------------------------------
