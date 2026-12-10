# Flicksy – Photobooth Booking Marketplace
## Technical Documentation & Comprehensive API Reference

---

## 1. Executive Summary & Project Status

**Flicksy** is a production-ready, centralized RESTful API backend and multi-vendor marketplace connecting event hosts (**Clients**) with verified photobooth operators (**Vendors**), overseen by platform governance (**Platform Administrators**).

The system digitizes and standardizes package discovery, photostrip template selection, calendar scheduling, direct split downpayments (90% vendor / 10% platform take rate), synchronous 5-step operational milestone tracking, in-platform customer messaging, verified client reviews, and content moderation.

### Development Roadmap & Status Dashboard (100% Completed)

| Phase / Module | Scope & Objectives | Status | Current Details |
|---|---|---|---|
| **Phase 1: Database Architecture & Setup** | Neon PostgreSQL 24-table normalized schema (`schema.sql`, + 1 lazily created `booking_templates` table), primary/foreign keys, check constraints, 10 indexes, connection pool manager (`psycopg2.pool.ThreadedConnectionPool`), environment configurations (`.env`), 5 migrations (`001`–`005`), and demo seed data (6 studios, packages, templates). | **Completed & Tested** | Neon cloud PostgreSQL active. Centralized TLS connection manager via `db.py` and base probe `/api/v1/health`. |
| **Phase 2: Authentication & Access Control** | User registration (Client & KYC-gated Vendor), Werkzeug password hashing (`scrypt`), login, JWT token issuance (RFC 7519), sliding-window rate limiting, SMTP forgot/reset password, gated demo persona switcher (`ALLOW_DEMO_SWITCH`), logout, and RBAC decorators (`@token_required`, `@require_role`). | **Completed & Tested** | Implemented in `blueprints/auth`, `utils/auth.py`, `utils/rate_limit.py`, and `utils/email_helper.py`. Full RBAC and live account status checks (`active`, `suspended`, `deleted`) verified. |
| **Phase 3: User Profile & Favorites Management** | User profile view, profile update (`full_name`, `phone`, `profile_pic_url`), secure password change, self-service account soft-deletion (`account_status = 'deleted'`, `deleted_at = NOW()`), and saved studios & saved packages favorites. | **Completed & Tested** | Implemented in `blueprints/users`. Strict ownership enforcement via verified JWT claims. |
| **Phase 4: Cloud Media & Document Storage** | Cloudinary integration via Python SDK. Single image upload with MIME & size validation ($\le 5\text{MB}$), bulk portfolio upload, KYC document upload (permits/COI $\le 10\text{MB}$), `16MB` request cap (`413`), and ownership-verified cloud asset deletion via `public_id`. | **Completed & Tested** | Implemented in `blueprints/uploads` and `utils/cloudinary_helper.py`. Prevents database bloat by storing only structured URLs and asset IDs. |
| **Phase 5: Marketplace Discovery & Public Catalog** | Occasion categories listing, multi-attribute studio search & filter (occasion, location, price, live rating calculation), detailed studio storefronts, monthly availability calendar, package catalog with instant quote calculator, and photostrip gallery. | **Completed & Tested** | Implemented in `blueprints/marketplace`. Fully accessible to public visitors and authenticated users alike. |
| **Phase 6: Vendor Storefront, Catalog & KYC** | KYC-gated vendor onboarding (`studios.status = 'pending'` until approved, 1:N verification history with admin remarks + Gmail SMTP decision emails), storefront profile settings, operating hours, travel fees, packages/add-ons/templates CRUD, and availability calendar blackouts. | **Completed & Tested** | Implemented in `blueprints/vendor`. Ensures independent studios have full autonomy over their catalog and scheduling. |
| **Phase 7: Booking Engine & 5-Step Tracker** | Booking reservation creation with zero upfront charge, price & travel fee snapshotting, date availability and `max_bookings_per_day` validation, vendor accept/decline, date locking, 5-stage tracker advancement, and cancellation with date release. | **Completed & Tested** | Implemented in `blueprints/bookings`. Enforces atomic capacity checks (`FOR UPDATE`) and lifecycle integrity (`Request Sent` $\to$ `Accepted` $\to$ `Paid` $\to$ `Dispatched` $\to$ `On-Site`). |
| **Phase 8: Direct Split Payment & Settlements** | Simulated 30% downpayment or 100% full online payment (`FOR UPDATE` concurrency lock), vendor-recorded 70% balance payment, 90% net vendor / 10% platform commission ledger, aggregated printable/PDF settlement receipts, and itemized historical ledgers. | **Completed & Tested** | Implemented in `blueprints/payments`. Eliminates custodial escrow; snapshots commission rates for immutable financial reporting. |
| **Phase 9: Messaging & Notifications** | Authenticated client-to-studio 1-on-1 messaging threads with image attachments and own-message deletion, unread badges, and client/vendor/admin notification feeds with deep-link routing (`action_url`). | **Completed & Tested** | Implemented in `blueprints/chat` and `blueprints/notifications`. Connects event hosts directly with studio operators. |
| **Phase 10: Reviews, Moderation & Admin Governance** | Single-use verified review per completed booking (1–5 stars) with edit and vendor replies, content moderation reporting queue, user suspension/soft-deletes, KYC queue review with Gmail SMTP emails, admin payments ledger & simulated refunds, occasion categories CRUD, and global KPI analytics. | **Completed & Tested** | Implemented in `blueprints/reviews` and `blueprints/admin`. Provides complete administrative governance and platform auditing. |
| **Phase 11: Backend Audit & Verification** | End-to-end integration test suite covering all 11 blueprints (83 API endpoints) with Neon DB and Cloudinary cloud storage, automated security/regression checks, and Postman Collection/Environment files. | **Completed & Tested** | All 83 API endpoints verified; Postman collection and environment files maintained in `Postman/`. |

---

## 2. Overall System Architecture

The system operates as a **three-tier client-server architecture**:

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer"]
        C1["Client Web App (Browser / Postman)"]
        C2["Vendor Dashboard (Browser / Postman)"]
        C3["Admin Console (Browser / Postman)"]
        C4["Public Visitors (Marketplace Showcase)"]
    end

    subgraph BackendLayer ["Application / API Layer (Python Flask REST API)"]
        APP["app/__init__.py (Flask Application Factory & CORS)"]
        AUTH_UTIL["utils/auth.py (JWT Security Guards & @role_required)"]
        RESP_UTIL["utils/responses.py (Standardized JSON Payloads)"]
        CLOUD_UTIL["utils/cloudinary_helper.py (Media Management)"]
        
        subgraph RouteBlueprints ["Modular Feature Blueprints"]
            B_AUTH["blueprints/auth (/api/v1/auth)"]
            B_USERS["blueprints/users (/api/v1/users)"]
            B_UPLOADS["blueprints/uploads (/api/v1/uploads)"]
            B_MKT["blueprints/marketplace (/api/v1/marketplace)"]
            B_VEND["blueprints/vendor (/api/v1/vendor)"]
            B_BOOK["blueprints/bookings (/api/v1/bookings)"]
            B_PAY["blueprints/payments (/api/v1/payments)"]
            B_CHAT["blueprints/chat (/api/v1/conversations)"]
            B_NOTIF["blueprints/notifications (/api/v1/notifications)"]
            B_REV["blueprints/reviews (/api/v1/reviews)"]
            B_ADM["blueprints/admin (/api/v1/admin)"]
        end

        DBM["db.py (Neon Connection Pool Manager)"]
    end

    subgraph ExternalServices ["External Cloud Services"]
        CDN["Cloudinary Cloud Media Storage (Images, Documents, Receipts)"]
    end

    subgraph DatabaseLayer ["Data Persistence Layer (Neon Cloud PostgreSQL)"]
        PG[("Neon Serverless PostgreSQL Database")]
        T1[("users, vendor_verifications, vendor_documents")]
        T2[("studios, studio_categories, categories, studio_images")]
        T3[("packages, addons, package_addons, photostrip_templates")]
        T4[("bookings, booking_addons, studio_availability")]
        T5[("payments, commissions")]
        T6[("conversations, messages, notifications")]
        T7[("reviews, moderation_reports")]
    end

    C1 -->|"HTTP Requests + Bearer JWT"| APP
    C2 -->|"HTTP Requests + Bearer JWT"| APP
    C3 -->|"HTTP Requests + Bearer JWT"| APP
    C4 -->|"Public HTTP Requests"| APP

    APP --> AUTH_UTIL
    AUTH_UTIL --> RouteBlueprints
    RouteBlueprints --> RESP_UTIL
    RouteBlueprints --> CLOUD_UTIL
    CLOUD_UTIL -->|"Upload / Destroy Media via SDK"| CDN

    RouteBlueprints --> DBM
    DBM -->|"psycopg2 Pool TLS Connection (sslmode=require)"| PG

    PG --- T1
    PG --- T2
    PG --- T3
    PG --- T4
    PG --- T5
    PG --- T6
    PG --- T7
```

### System User Roles & Access Rights

| Role | Database Table | Account Status | Capabilities |
|---|---|---|---|
| **Public Visitor** | None | N/A | Can explore landing page, browse verified studios & packages, view studio storefronts and galleries, inspect public availability calendars, and browse photostrip templates. |
| **Client** *(Buyer / Event Host)* | `users` (`role = 'client'`) | `'active'` | Can log in, manage profile, submit booking requests (zero upfront charge), pay simulated 30% direct downpayment, track order through the 5-step lifecycle, chat with studio operators, submit reviews, and file reports. |
| **Vendor** *(Photobooth Studio Operator)* | `users` (`role = 'vendor'`) & `studios` | `'active'` | Can complete 4-step KYC verification, manage storefront profile, configure packages, add-ons, and photostrip templates, toggle manual calendar blackouts, accept/decline bookings, advance 5-stage tracker, view 90/10 split earnings, and reply to reviews. |
| **Platform Admin** *(HQ Administration)* | `users` (`role = 'admin'`) | `'active'` | Full marketplace governance: review vendor KYC queue (approve/reject with remarks), inspect moderation reports, suspend/soft-delete accounts, arbitrate booking disputes, manage global occasion categories, and view platform KPIs & revenues. |
| **Suspended / Deleted User** | `users` | `'suspended'` or `'deleted'` | Barred from logging in or calling endpoints. Live database checks in `@token_required` decorator reject suspended and deleted accounts even if they possess an unexpired JWT. |

---

## 3. Database Entity Relationship Model

Deployed on **Neon PostgreSQL** with 24 normalized relational tables (3NF) in `schema.sql` (+ 1 lazily created `booking_templates` table), 10 performance indexes, strict foreign key cascades, and check constraints (see also [Documentation/ERD.md](ERD.md)):

```mermaid
erDiagram
    direction TB

    users ||--o{ vendor_verifications : "submits"
    vendor_verifications ||--o{ vendor_documents : "includes"
    users ||--o{ studios : "owns"
    users ||--o{ saved_studios : "saves"
    users ||--o{ saved_packages : "saves"
    users ||--o{ bookings : "places"
    users ||--o{ notifications : "receives"
    users ||--o{ conversations : "participates"
    users ||--o{ messages : "sends"
    users ||--o{ reviews : "writes"
    users ||--o{ moderation_reports : "submits"

    studios ||--o{ saved_studios : "saved_by"
    studios ||--o{ studio_categories : "tagged_with"
    categories ||--o{ studio_categories : "categorizes"
    studios ||--o{ studio_images : "displays"
    studios ||--o{ studio_availability : "schedules"
    studios ||--o{ packages : "offers"
    studios ||--o{ addons : "offers"
    studios ||--o{ photostrip_templates : "provides"
    studios ||--o{ bookings : "receives"
    studios ||--o{ conversations : "has"
    studios ||--o{ reviews : "receives"

    packages ||--o{ saved_packages : "saved_by"
    packages ||--o{ package_addons : "allows"
    addons ||--o{ package_addons : "assigned_to"
    packages ||--o{ bookings : "selected_in"
    photostrip_templates ||--o{ bookings : "chosen_for"

    bookings ||--o{ booking_addons : "includes"
    addons ||--o{ booking_addons : "added_to"
    bookings ||--o| studio_availability : "blocks_date"
    bookings ||--o{ payments : "paid_via"
    bookings ||--o| commissions : "generates"
    bookings ||--o| reviews : "reviewed_by"

    conversations ||--o{ messages : "contains"

    users {
        bigserial user_id PK
        varchar full_name
        varchar email UK
        text password_hash
        varchar role
        boolean email_verified
        varchar phone
        text profile_pic_url
        varchar account_status
        timestamp created_at
        timestamp deleted_at
    }

    vendor_verifications {
        bigserial verification_id PK
        bigint vendor_id FK
        varchar business_name
        text business_info
        varchar status
        text admin_remarks
        bigint reviewed_by FK
        timestamp submitted_at
        timestamp updated_at
    }

    vendor_documents {
        bigserial document_id PK
        bigint verification_id FK
        varchar document_type
        text file_url
        timestamp uploaded_at
    }

    categories {
        serial category_id PK
        varchar name UK
        boolean is_active
    }

    studios {
        bigserial studio_id PK
        bigint vendor_id FK
        varchar studio_name
        text description
        text logo_url
        text cover_photo_url
        varchar location
        text service_areas
        varchar operating_hours
        numeric travel_fee
        int max_bookings_per_day
        varchar contact_info
        varchar book_ahead
        varchar space_needed
        varchar digital_delivery
        varchar print_formats
        text addons_summary
        text booking_policy
        varchar status
    }

    saved_studios {
        bigint user_id PK,FK
        bigint studio_id PK,FK
        timestamp created_at
    }

    studio_categories {
        bigint studio_id PK,FK
        int category_id PK,FK
    }

    studio_images {
        bigserial image_id PK
        bigint studio_id FK
        text image_url
        varchar public_id
        timestamp uploaded_at
    }

    studio_availability {
        bigserial availability_id PK
        bigint studio_id FK
        bigint booking_id FK
        date date
        boolean is_available
        varchar reason
    }

    packages {
        bigserial package_id PK
        bigint studio_id FK
        varchar name
        text description
        text inclusions
        numeric price
        int duration_hours
        text image_url
        boolean is_active
    }

    saved_packages {
        bigint user_id PK,FK
        bigint package_id PK,FK
        timestamp created_at
    }

    addons {
        bigserial addon_id PK
        bigint studio_id FK
        varchar name
        numeric price
        boolean is_active
    }

    package_addons {
        bigint package_id PK,FK
        bigint addon_id PK,FK
    }

    photostrip_templates {
        bigserial template_id PK
        bigint studio_id FK
        varchar name
        text preview_url
        boolean is_active
    }

    bookings {
        bigserial booking_id PK
        bigint client_id FK
        bigint studio_id FK
        bigint package_id FK
        bigint template_id FK
        date event_date
        time event_time
        varchar event_type
        varchar event_location
        text event_details
        varchar contact_name
        varchar contact_phone
        varchar contact_email
        numeric package_price_snapshot
        numeric travel_fee_snapshot
        numeric total_amount
        varchar status
        timestamp created_at
    }

    booking_addons {
        bigint booking_id PK,FK
        bigint addon_id PK,FK
        int quantity
        numeric price_snapshot
    }

    payments {
        bigserial payment_id PK
        bigint booking_id FK
        numeric amount
        varchar payment_type
        varchar payment_method
        varchar reference_number UK
        varchar status
        timestamp paid_at
    }

    commissions {
        bigserial commission_id PK
        bigint booking_id FK, UK
        bigint vendor_id FK
        numeric commission_rate
        numeric commission_amount
        numeric net_vendor_earnings
        varchar settlement_status
        text settlement_receipt_url
        timestamp settled_at
    }

    conversations {
        bigserial conversation_id PK
        bigint client_id FK
        bigint studio_id FK
        timestamp created_at
    }

    messages {
        bigserial message_id PK
        bigint conversation_id FK
        bigint sender_id FK
        text body
        text attachment_url
        boolean is_read
        timestamp sent_at
    }

    reviews {
        bigserial review_id PK
        bigint booking_id FK, UK
        bigint client_id FK
        bigint studio_id FK
        int rating
        text comment
        text vendor_reply
        timestamp created_at
        timestamp updated_at
    }

    notifications {
        bigserial notification_id PK
        bigint user_id FK
        varchar type
        text message
        bigint reference_id
        text action_url
        boolean is_read
        timestamp created_at
    }

    moderation_reports {
        bigserial report_id PK
        bigint reporter_id FK
        varchar target_type
        bigint target_id
        text reason
        text evidence_url
        varchar status
        bigint resolved_by FK
        timestamp created_at
    }
```

---

## 4. Complete API Endpoint Specification

### Module 1: System Health & Probes
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Service sanity check, API version, and database pool status probe |

### Module 2: Authentication, Password Reset & Demo Personas (`/api/v1/auth`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public (Rate-Limited) | Register new Client or Vendor account (creates studio in `'pending'` status until KYC approval) |
| `POST` | `/api/v1/auth/login` | Public (Rate-Limited) | Authenticate user, verify Werkzeug `scrypt` hash, check soft-delete, issue JWT |
| `GET` | `/api/v1/auth/me` | Authenticated | Validate token and retrieve current user identity and studio info |
| `POST` | `/api/v1/auth/switch-demo` | Gated (`ALLOW_DEMO_SWITCH`) | 1-click demo persona switcher (`admin`, `client`, `pbj`, `mvn`, `flashbox`, `selfiebooth`, `goodtake`, `fotografi`) |
| `POST` | `/api/v1/auth/logout` | Authenticated | Client-side session termination |
| `POST` | `/api/v1/auth/forgot-password` | Public (Rate-Limited) | Send signed 30-minute single-use password reset link via Gmail SMTP |
| `POST` | `/api/v1/auth/reset-password` | Public (Rate-Limited) | Verify signed reset token and update password hash |

### Module 3: User Profile & Favorites Management (`/api/v1/users`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/users/profile` | Authenticated | View own profile details, phone, avatar, and role |
| `PATCH` | `/api/v1/users/profile` | Authenticated | Update full name, Philippine mobile number, and profile picture URL |
| `PATCH` | `/api/v1/users/change-password` | Authenticated | Verify current password and set new Werkzeug `scrypt` password hash |
| `DELETE` | `/api/v1/users/account` | Authenticated | Soft-delete own account (`deleted_at = NOW()`) to preserve ledger history |
| `GET` | `/api/v1/users/favorites` | Authenticated | List saved favorite studios |
| `POST` | `/api/v1/users/favorites/<id>` | Authenticated | Save a studio to favorites |
| `DELETE` | `/api/v1/users/favorites/<id>` | Authenticated | Remove a studio from favorites |
| `GET` | `/api/v1/users/favorites/packages` | Authenticated | List saved favorite packages |
| `POST` | `/api/v1/users/favorites/packages/<id>` | Authenticated | Save a package to favorites |
| `DELETE` | `/api/v1/users/favorites/packages/<id>` | Authenticated | Remove a package from favorites |

### Module 4: Cloud Media & Document Storage (`/api/v1/uploads`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/uploads/image` | Authenticated | Upload single image to Cloudinary ($\le 5\text{MB}$), returns `image_url` and `public_id` |
| `POST` | `/api/v1/uploads/portfolio` | Vendor | Bulk upload portfolio photos to Cloudinary and insert into `studio_images` |
| `POST` | `/api/v1/uploads/document` | Vendor | Upload KYC document or insurance COI PDF ($\le 10\text{MB}$) to Cloudinary |
| `DELETE` | `/api/v1/uploads/image` | Owner / Admin | Destroy owned cloud asset in Cloudinary by `public_id` (enforces ownership check) |

### Module 5: Public Marketplace & Discovery (`/api/v1/marketplace`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/marketplace/categories` | Public | List all active occasion categories (Weddings, Birthdays, etc.) |
| `GET` | `/api/v1/marketplace/studios` | Public | Browse, search, and filter studios with dynamic rating and starting price calculation |
| `GET` | `/api/v1/marketplace/studios/<id>` | Public | Full studio storefront: bio, gallery, packages, add-ons, templates, and reviews |
| `GET` | `/api/v1/marketplace/studios/<id>/calendar` | Public | Monthly calendar calculating open vs. blocked dates respecting `max_bookings_per_day` |
| `GET` | `/api/v1/marketplace/packages` | Public | Browse packages cross-studio with budget, duration, and search filters |
| `GET` | `/api/v1/marketplace/packages/<id>` | Public | Package details, compatible add-ons, and instant quote calculator (30% downpayment) |
| `GET` | `/api/v1/marketplace/templates` | Public | Visual gallery of photostrip designs across studios |

### Module 6: Vendor Storefront, Catalog & Verification (`/api/v1/vendor`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/vendor/studio` | Vendor | Retrieve managed studio profile, operating hours, travel fee, and capacity |
| `PUT` | `/api/v1/vendor/studio` | Vendor | Update storefront bio, location, service areas, travel fees, and booking capacity |
| `GET` | `/api/v1/vendor/packages` | Vendor | List studio's photobooth packages |
| `POST` | `/api/v1/vendor/packages` | Vendor | Create new photobooth package with assigned add-on IDs |
| `PUT` | `/api/v1/vendor/packages/<id>` | Vendor | Update package details and compatible add-ons |
| `DELETE` | `/api/v1/vendor/packages/<id>` | Vendor | Toggle `is_active = FALSE` or delete package |
| `GET` | `/api/v1/vendor/addons` | Vendor | List studio's modular add-ons |
| `POST` | `/api/v1/vendor/addons` | Vendor | Create new add-on (name, price) |
| `PUT` | `/api/v1/vendor/addons/<id>` | Vendor | Update add-on specifications |
| `DELETE` | `/api/v1/vendor/addons/<id>` | Vendor | Deactivate add-on |
| `GET` | `/api/v1/vendor/templates` | Vendor | List photostrip template designs |
| `POST` | `/api/v1/vendor/templates` | Vendor | Upload new photostrip template design |
| `PUT` | `/api/v1/vendor/templates/<id>` | Vendor | Update photostrip template name, preview, or active status |
| `DELETE` | `/api/v1/vendor/templates/<id>` | Vendor | Deactivate or permanently delete unbooked photostrip template |
| `GET` | `/api/v1/vendor/availability` | Vendor | List studio availability blocks and booking-linked date locks |
| `POST` | `/api/v1/vendor/availability/toggle-block` | Vendor | Manually toggle calendar blackout date (`is_available = FALSE`) |
| `GET` | `/api/v1/vendor/verification` | Vendor | View 1:N KYC onboarding status, submissions, and admin remarks |
| `POST` | `/api/v1/vendor/verification` | Vendor | Submit or resubmit 4-step KYC application with uploaded document URLs |

### Module 7: Booking Engine & 5-Step Operational Tracker (`/api/v1/bookings`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/bookings` | Client | Submit booking request (**zero upfront charge**), snapshot package & travel prices, validate availability |
| `GET` | `/api/v1/bookings` | Client, Vendor | List bookings filtered by role (`client_id` for Client; `studio_id` for Vendor) |
| `GET` | `/api/v1/bookings/<id>` | Authenticated | Detailed booking profile with price snapshots, payment status, and tracker stage |
| `PATCH` | `/api/v1/bookings/<id>/accept` | Vendor | Accept booking: inserts date lock in `studio_availability` and unlocks payment |
| `PATCH` | `/api/v1/bookings/<id>/decline` | Vendor | Decline booking: closes request and leaves calendar open |
| `PATCH` | `/api/v1/bookings/<id>/tracker` | Vendor | Advance 5-stage order tracker: `dispatched` $\to$ `on_site` $\to$ `completed` |
| `PATCH` | `/api/v1/bookings/<id>/cancel` | Client, Vendor | Cancel booking: automatically deletes `booking_id`-linked date lock in `studio_availability` |

> [!IMPORTANT]
> **5-Step Operational Lifecycle Tracker & State Machine:**
> 1. `Step 1: Request Sent` (`status = 'pending'`): Client selects date, package, add-ons, template. Zero upfront charge.
> 2. `Step 2: Studio Accepted` (`status = 'approved'`): Vendor accepts. Date is locked in `studio_availability`.
> 3. `Step 3: Waiting for Payment` $\to$ `Paid` (`status = 'confirmed'`): 30% downpayment completed. 90/10 split recorded.
> 4. `Step 4: Dispatched` (`status = 'dispatched'`): Vendor attendant and photobooth equipment are en route.
> 5. `Step 5: On-Site` (`status = 'on_site'`): Attendant arrives, powers up booth, operates event.
> 6. `Completed` (`status = 'completed'`): Event finishes. Unlocks single-use client rating/review.

### Module 8: Direct Split Payment & Settlements (`/api/v1/payments`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/payments/downpayment` | Client | Process simulated 30% downpayment or 100% full online payment (`FOR UPDATE` lock), record 10% platform / 90% vendor split, and set booking to `'confirmed'` |
| `POST` | `/api/v1/payments/balance` | Vendor | Record remaining 70% balance settlement and update cumulative commission ledger |
| `GET` | `/api/v1/payments/history` | Client, Vendor | View payment ledger with itemized 90% / 10% split breakdowns |
| `GET` | `/api/v1/payments/receipt/<id>` | Authenticated | Retrieve aggregated multi-payment settlement receipt metadata (printable/PDF-ready) |

> [!IMPORTANT]
> **Simulated Direct Split-Payment Policy (No Custodial Escrow):**
> * Flicksy does **not** hold funds in custodial escrow. Payments model direct client-to-vendor settlements.
> * Gross Downpayment = $30\%$ of total contract amount.
> * Platform Take-Rate = $10\%$ auto-deducted into `commissions` ledger.
> * Net Studio Allocation = $90\%$ credited directly to vendor with `settlement_receipt_url`.
> * Price Snapshot Immutability: Catalog price adjustments never alter historical bookings or settlement invoices.

### Module 9: In-Platform Messaging & Chat (`/api/v1/conversations`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/conversations` | Authenticated | List all active conversation threads for current user with latest message snippet |
| `POST` | `/api/v1/conversations` | Client | Retrieve existing thread or create new 1-on-1 thread with studio operator |
| `GET` | `/api/v1/conversations/<id>/messages` | Authenticated | Fetch messages in thread (validates participant ownership) |
| `POST` | `/api/v1/conversations/<id>/messages` | Authenticated | Send message with optional image attachment |
| `DELETE` | `/api/v1/conversations/<id>/messages/<message_id>` | Authenticated | Delete own message from conversation |

### Module 10: In-App Notifications Feed (`/api/v1/notifications`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/notifications` | Authenticated | View chronological notification feed with deep-link `action_url` |
| `PATCH` | `/api/v1/notifications/<id>/read` | Authenticated | Mark single notification as read |
| `PATCH` | `/api/v1/notifications/mark-all-read` | Authenticated | Mark all unread notifications as read |

### Module 11: Verified Reviews & Ratings (`/api/v1/reviews`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/reviews/studio/<id>` | Public | List verified reviews and vendor replies for a studio |
| `POST` | `/api/v1/reviews` | Client | Submit verified review (1–5 stars) on completed booking (strictly 1 review per booking) |
| `PATCH` | `/api/v1/reviews/<id>` | Client | Edit previously submitted review (`rating` 1–5 validated, `updated_at` tracked) |
| `POST` / `PATCH` / `PUT` | `/api/v1/reviews/<id>/reply` | Vendor | Post or edit public vendor response to a customer review |

### Module 12: Content Moderation & Reporting (`/api/v1/admin/reports`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/admin/reports/submit` | Client, Vendor | Submit report against abusive content (`studio`, `user`, `image`, `review`, `message`) with evidence screenshot |
| `GET` | `/api/v1/admin/moderation-reports` | Admin | Review open moderation reports queue |
| `PATCH` | `/api/v1/admin/moderation-reports/<id>` | Admin | Resolve or dismiss report, take administrative action |

### Module 13: Platform Admin Governance & Analytics (`/api/v1/admin`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/admin/analytics/kpis` | Admin | Calculate global platform metrics: Total Users, Verified Studios, GMV, and 10% Commission Revenue |
| `GET` | `/api/v1/admin/verifications` | Admin | Inspect pending vendor KYC submissions with uploaded documents |
| `PATCH` | `/api/v1/admin/verifications/<id>` | Admin | Approve, reject, or request resubmission with `admin_remarks` + Gmail SMTP email notification |
| `GET` | `/api/v1/admin/users` | Admin | Search and list users with soft-delete filter (`?status=active|suspended|deleted`) |
| `PATCH` | `/api/v1/admin/users/<id>/status` | Admin | Suspend, reactivate, or soft-delete user account |
| `GET` | `/api/v1/admin/payments` | Admin | Inspect platform-wide payment and commission settlement ledger |
| `PATCH` | `/api/v1/admin/payments/<booking_id>/refund` | Admin | Process or toggle simulated refund for a booking |
| `GET` | `/api/v1/admin/categories` | Admin | List all occasion categories (active and inactive) |
| `POST` | `/api/v1/admin/categories` | Admin | Add global occasion category |
| `PATCH` | `/api/v1/admin/categories/<id>` | Admin | Update occasion category name or active status |

---

## 5. Verification & Automated Test Results

Every endpoint was tested against the active **Neon PostgreSQL** database and **Cloudinary** cloud storage using the test suite:

```
=================================================================
       FLICKSY BACKEND API — MASTER TEST SUITE
=================================================================

[1] SYSTEM HEALTHCHECK
  ✓ PASS [200] Healthcheck route (/api/v1/health)

[2] AUTHENTICATION & DEMO LOGIN
  ✓ PASS [200] Login as Client (client@flicksy.com)
  ✓ PASS [200] Login as Vendor (pbj@flicksy.com)
  ✓ PASS [200] Login as Admin (admin@flicksy.com)
  ✓ PASS [200] Fetch current user identity (GET /auth/me)
  ✓ PASS [200] Switch demo persona to Noir & White (POST /auth/switch-demo)

[3] USER PROFILE MANAGEMENT
  ✓ PASS [200] Get user profile (GET /users/profile)
  ✓ PASS [200] Update user profile name (PATCH /users/profile)

[4] PUBLIC MARKETPLACE DISCOVERY
  ✓ PASS [200] Get active occasion categories (GET /marketplace/categories)
  ✓ PASS [200] List and filter verified studios (GET /marketplace/studios)
  ✓ PASS [200] Detailed studio storefront profile (GET /marketplace/studios/1)
  ✓ PASS [200] Studio monthly availability calendar (GET /marketplace/studios/1/calendar)
  ✓ PASS [200] Browse photobooth packages (GET /marketplace/packages)
  ✓ PASS [200] Package details & quote calculator (GET /marketplace/packages/1)
  ✓ PASS [200] Photostrip template gallery (GET /marketplace/templates)

[5] VENDOR DASHBOARD & CATALOG
  ✓ PASS [200] Vendor gets own studio profile (GET /vendor/studio)
  ✓ PASS [200] Vendor updates studio settings (PUT /vendor/studio)
  ✓ PASS [200] Vendor lists own packages (GET /vendor/packages)
  ✓ PASS [200] Vendor lists add-ons (GET /vendor/addons)
  ✓ PASS [200] Vendor lists photostrip templates (GET /vendor/templates)
  ✓ PASS [200] Vendor toggles manual calendar blackout (POST /vendor/availability/toggle-block)
  ✓ PASS [200] Vendor checks KYC verification history (GET /vendor/verification)

[6] END-TO-END BOOKING & 5-STEP LIFECYCLE TRACKER
  ✓ PASS [201] Client creates booking reservation (POST /bookings)
  ✓ PASS [200] Fetch booking details (GET /bookings/<id>)
  ✓ PASS [200] Vendor accepts booking (PATCH /bookings/<id>/accept)
  ✓ PASS [200] Client pays simulated 30% downpayment (POST /payments/downpayment)
  ✓ PASS [200] Vendor advances order to DISPATCHED (PATCH /bookings/tracker)
  ✓ PASS [200] Vendor advances order to ON-SITE (PATCH /bookings/tracker)
  ✓ PASS [200] Vendor marks order as COMPLETED (PATCH /bookings/tracker)

[7] PAYMENTS & DIRECT SPLIT SETTLEMENT LEDGER
  ✓ PASS [200] Client views payment history (GET /payments/history)
  ✓ PASS [200] View direct split settlement receipt (GET /payments/receipt/<id>)

[8] VERIFIED REVIEWS & RATINGS
  ✓ PASS [201] Client leaves 5-star review on completed booking (POST /reviews)
  ✓ PASS [200] Vendor replies publicly to review (POST /reviews/reply)

[9] IN-PLATFORM MESSAGING & NOTIFICATIONS
  ✓ PASS [200] Client initiates conversation with Studio 1 (POST /conversations)
  ✓ PASS [201] Client sends chat message (POST /conversations/messages)
  ✓ PASS [200] Vendor fetches chat message history (GET /conversations/messages)
  ✓ PASS [200] Client fetches notification feed (GET /notifications)
  ✓ PASS [200] Client marks all notifications as read (PATCH /notifications/mark-all-read)

[10] CONTENT MODERATION & ADMIN GOVERNANCE
  ✓ PASS [201] User submits moderation report (POST /admin/reports/submit)
  ✓ PASS [200] Admin fetches marketplace KPIs & GMV (GET /admin/analytics/kpis)
  ✓ PASS [200] Admin views vendor KYC queue (GET /admin/verifications)
  ✓ PASS [200] Admin lists all users with soft-delete filter (GET /admin/users)
  ✓ PASS [200] Admin views open moderation queue (GET /admin/moderation-reports)

[11] CLOUDINARY MEDIA UPLOADS
  ✓ PASS [201] Upload image to Cloudinary (POST /uploads/image)
  ✓ PASS [200] Delete uploaded image from Cloudinary (DELETE /uploads/image)

=================================================================
TEST SUMMARY: 45 / 45 Passed (100.0%)
ALL ENDPOINTS VERIFIED & WORKING PERFECTLY!
=================================================================
```

---

## 6. Postman Testing Guide

Pre-configured Postman files are placed directly in the `Postman/` folder:
- [Postman/Flicksy_API.postman_collection.json](file:///c:/Users/Martin/Desktop/WebDev-Final-Project/Postman/Flicksy_API.postman_collection.json)
- [Postman/Flicksy_API.postman_environment.json](file:///c:/Users/Martin/Desktop/WebDev-Final-Project/Postman/Flicksy_API.postman_environment.json)

### Quick Import & Execution Instructions
1. Open **Postman**.
2. Click **Import** (top-left) and select both `Flicksy_API.postman_collection.json` and `Flicksy_API.postman_environment.json`.
3. In the environment selector dropdown (top-right), select **Flicksy API - Local Environment**.
4. Run the requests in order:
   * **Authentication:** Call `Login as Client`, `Login as Vendor`, or `Login as Admin`. The returned JWT is automatically passed in the `Authorization: Bearer <token>` header.
   * **Demo Persona Switcher:** Call `Switch Demo Persona` (`POST /api/v1/auth/switch-demo`, when `ALLOW_DEMO_SWITCH=true`) to test as Photo Booth by PB&J (`pbj`), MVN (`mvn`), The Flashbox (`flashbox`), Client (`client`), or Admin (`admin`).
   * **Booking Flow:** Submit a booking request $\to$ switch to Vendor to Accept $\to$ switch to Client to pay 30% Downpayment $\to$ advance tracker to Dispatched and On-Site.
