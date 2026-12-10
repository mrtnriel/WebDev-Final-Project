# Clicksy Marketplace (Flicksy) — Comprehensive Technical Documentation & Developer Handover Guide

> **Note on Project Naming:** Although this project is referred to as **Clicksy Marketplace** in the handover request, the actual repository, UI branding, database, API responses, and configuration files use the name **Flicksy** (*Flicksy – Curated Multi-Vendor Photobooth Marketplace*). Throughout this document, **Clicksy Marketplace** refers to the **Flicksy** system implemented in this repository.

---

## Table of Contents

- [Chapter 1: Project Overview](#chapter-1-project-overview)
- [Chapter 2: Technology Stack](#chapter-2-technology-stack)
- [Chapter 3: System Architecture](#chapter-3-system-architecture)
- [Chapter 4: Project Folder Structure](#chapter-4-project-folder-structure)
- [Chapter 5: Database Documentation](#chapter-5-database-documentation)
- [Chapter 6: API Documentation](#chapter-6-api-documentation)
- [Chapter 7: System Workflows](#chapter-7-system-workflows)
- [Chapter 8: Authentication and Authorization](#chapter-8-authentication-and-authorization)
- [Chapter 9: Business Logic](#chapter-9-business-logic)
- [Chapter 10: Installation and Local Development Setup](#chapter-10-installation-and-local-development-setup)
- [Chapter 11: Environment Variables and Configuration](#chapter-11-environment-variables-and-configuration)
- [Chapter 12: Error Handling and Validation](#chapter-12-error-handling-and-validation)
- [Chapter 13: Deployment and Hosting](#chapter-13-deployment-and-hosting)
- [Chapter 14: Testing and Quality Assurance](#chapter-14-testing-and-quality-assurance)
- [Chapter 15: Development and Maintenance Guidelines](#chapter-15-development-and-maintenance-guidelines)

---

## Chapter 1: Project Overview

### 1.1 Project Name
**Clicksy Marketplace** (implemented in the codebase as **Flicksy** — *Curated Multi-Vendor Photobooth Marketplace*).

### 1.2 Project Description
Clicksy Marketplace (Flicksy) is a full-stack, multi-vendor web marketplace connecting event hosts (**Clients**) with verified independent photobooth operators (**Vendors**) under the governance of **Platform Administrators** (HQ Admin). The platform digitizes photobooth discovery, package and add-on customization, photostrip template selection, real-time calendar availability checking, reservation requests with zero upfront charge, simulated direct split-payments (90% vendor allocation / 10% platform commission), and a 5-step operational event-day tracker.

### 1.3 Project Objectives
- Centralize photobooth studio discovery with structured package pricing, equipment/space requirements, and verified customer reviews.
- Enforce studio daily booking capacity (`max_bookings_per_day`) and manual date blackouts via a real-time monthly calendar.
- Gate public studio visibility behind a **KYC (Know Your Customer) Verification** workflow reviewed by Platform Administrators.
- Track event fulfillment end-to-end through a strict operational lifecycle (`pending` → `approved` → `confirmed` → `dispatched` → `on_site` → `completed`).
- Maintain an auditable financial ledger for simulated downpayments (30%), full payments (100%), remaining balance settlements (70%), platform commissions (10%), and admin-issued refunds.

### 1.4 Main Features and Functionalities
| Feature Area | Implementation Status | Details |
|---|---|---|
| **Public Marketplace Discovery** | Fully Implemented | Browse/search/filter studios, packages, and photostrip templates by category, location, price range, duration, and event date availability (`Backend/app/blueprints/marketplace/routes.py`, `public/pages/packages/`, `public/pages/studios/`, `public/pages/gallery/`). |
| **Authentication & Password Reset** | Fully Implemented | Registration (Client/Vendor), JWT login, `/me` verification, forgot/reset password via Gmail SMTP, and configurable 1-click demo persona switcher (`Backend/app/blueprints/auth/routes.py`). |
| **Client Portal** | Fully Implemented | Booking creation (zero upfront charge), checkout & simulated 30%/100% payment, printable/JSON receipts, booking detail & 5-step tracker, saved studios & saved packages, 1-on-1 studio chat, verified reviews, and profile settings (`public/pages/client/`, `public/pages/booking/`). |
| **Vendor Portal & KYC Gate** | Fully Implemented | 3-step vendor registration with business permit upload, KYC submission history, storefront settings, package/multi-photo gallery/add-on/template CRUD, calendar blackout toggles, booking accept/decline, 5-step tracker progression, 70% balance marking, chat, and review replies (`Backend/app/blueprints/vendor/routes.py`, `public/pages/vendor/`). |
| **Platform Admin Portal** | Fully Implemented | Live KPIs (users, studios, active bookings, GMV, 10% commission revenue), KYC verification queue with email notifications, user directory (suspend/soft-delete/permanent delete), moderation report queue, global category CRUD, and payments/refunds ledger (`Backend/app/blueprints/admin/routes.py`, `public/pages/admin/`). |
| **Cloud Media Pipeline** | Fully Implemented | Single image upload, bulk studio portfolio upload, KYC document upload, and ownership-checked asset deletion via Cloudinary (`Backend/app/blueprints/uploads/routes.py`). |
| **Real Payment Gateway** | Simulated (Not Integrated) | Payments (`POST /api/v1/payments/downpayment`, `POST /api/v1/payments/balance`) are **simulated** in-database transactions generating `FLK-PAY-*`, `FLK-FULL-*`, and `FLK-BAL-*` reference numbers. No external payment processor (e.g., Stripe, PayMongo, GCash API) is integrated. |
| **Real-Time WebSockets** | Not Implemented | Chat (`public/js/client/messages.js`) and notifications (`public/js/layout.js`) operate over standard HTTP REST calls (polling/page refresh) rather than WebSockets/SSE. |

### 1.5 Target Users
1. **Event Hosts (Clients):** Couples, debutantes, birthday hosts, and corporate event organizers looking for transparent photobooth packages, availability, and verified reviews.
2. **Photobooth Studios (Vendors):** Independent photobooth businesses managing their digital storefront, packages, add-ons, photostrip templates, calendar capacity, and bookings.
3. **Platform Administrators (HQ Admin):** Marketplace operators overseeing vendor KYC approvals, user accounts, content moderation, global occasion categories, and payment/refund governance.

### 1.6 System Scope and Limitations
- **Geography & Currency:** Validation and formatting target the Philippines (`₱` PHP currency in UI/emails, Philippine mobile number normalization to `09XXXXXXXXX` in `users/routes.py` and `bookings/routes.py`).
- **Simulated Payments:** All monetary transactions are simulated ledger entries; no real money movement occurs.
- **In-Memory Rate Limiting:** `Backend/app/utils/rate_limit.py` stores sliding-window counters in Python process memory (`_buckets`), which resets on server restart and is not shared across multiple serverless instances.

### 1.7 User Roles and Permissions
Roles are enforced in PostgreSQL (`users.role CHECK (role IN ('client', 'vendor', 'admin'))`) and via `@token_required` / `@require_role(...)` decorators in `Backend/app/utils/auth.py`.

| Capability | Client (`client`) | Vendor (`vendor`) | Platform Admin (`admin`) |
|---|:---:|:---:|:---:|
| Browse public studios, packages, templates, reviews | Yes | Yes | Yes |
| Register account (`POST /auth/register`) | Yes | Yes | No (seeded/DB only) |
| Place booking requests & pay downpayment/full | Yes | No (403) | No (403) |
| Save favorite studios & packages | Yes | No (403) | No (403) |
| Submit & edit verified reviews (on own `completed` bookings) | Yes | No (403) | No (403) |
| Initiate studio chat (`POST /conversations`) | Yes | No (403) | No (403) |
| Reply in existing chat threads & archive threads | Yes (own) | Yes (own studio) | No (403 on archive) |
| Manage studio profile, packages, add-ons, templates, calendar | No (403) | Yes (own studio) | No (403) |
| Submit KYC verification & upload KYC documents | No (403) | Yes | No (403) |
| Accept/decline bookings, advance 5-step tracker, mark 70% balance paid | No (403) | Yes (own studio) | No (403) |
| Reply to customer reviews | No (403) | Yes (own studio) | No (403) |
| Cancel active bookings | Yes (own) | Yes (own studio) | Yes (any) |
| Submit content moderation reports | Yes | Yes | Yes |
| View KPIs, approve/reject KYC, manage users, resolve reports, manage categories, issue/revert refunds | No (403) | No (403) | Yes |

---

## Chapter 2: Technology Stack

### 2.1 Frontend
| Technology | Version / Details | Purpose & Usage | Dependent Components |
|---|---|---|---|
| **HTML5** | Semantic HTML5 | Structure for landing page (`public/index.html`) and portal pages (`public/pages/**/*.html`). | All browser views |
| **CSS3** | Custom CSS + design tokens | Styling, responsive Shopee-inspired mobile layout, shimmer skeletons (`public/css/styles.css` and feature stylesheets in `public/css/`). | All HTML pages |
| **Vanilla JavaScript (ES6+)** | No frontend framework | Modular IIFE scripts for API calls (`public/js/api.js`), shared header/footer/notifications (`public/js/layout.js`), and page controllers (`public/js/**/*.js`). | All HTML pages |
| **WebP & SVG Assets** | Static assets | Optimized hero/studio imagery and vector icons (`public/assets/`). | Landing & storefront UI |

### 2.2 Backend
| Technology | Version | Purpose & Usage | Dependent Components |
|---|---|---|---|
| **Python** | 3.10–3.12 (runtime; bytecode `.pyc` in repo shows Python 3.14 locally) | Server-side language for Flask API and test suite. | `Backend/`, `api/index.py` |
| **Flask** | `>=3.0.0` (`Backend/requirements.txt`) | REST API framework using Application Factory (`create_app` in `Backend/app/__init__.py`) and 11 modular Blueprints. | All `/api/v1/*` endpoints |
| **python-dotenv** | `>=1.0.0` | Loads environment variables from `Backend/.env` or root `.env` in `Backend/app/config.py`. | `Config` class |

### 2.3 Database
| Technology | Version | Purpose & Usage | Dependent Components |
|---|---|---|---|
| **Neon Serverless PostgreSQL** | PostgreSQL (cloud) | Primary relational data store (24 schema tables + 1 lazily created `booking_templates` table). | All backend blueprints |
| **psycopg2-binary** | `>=2.9.9` | PostgreSQL driver and `ThreadedConnectionPool` (`minconn=1, maxconn=10`) with `RealDictCursor` in `Backend/app/db.py`. | `get_db_cursor()` context manager |

### 2.4 API and Communication
| Technology | Version | Purpose & Usage | Dependent Components |
|---|---|---|---|
| **REST / JSON** | HTTP/1.1+ | Uniform `{ "status": "success" \| "error", "message": ..., "data": ... }` envelope via `Backend/app/utils/responses.py`. | `public/js/api.js` and all blueprints |
| **Flask-CORS** | `>=5.0.0` | Cross-Origin Resource Sharing scoped to `/api/*` in `Backend/app/__init__.py`. | Frontend-to-backend requests |
| **Gmail SMTP (`smtplib`)** | Python stdlib | Transactional HTML/text emails for password resets, KYC decisions, and booking/payment lifecycle events (`Backend/app/utils/email_helper.py`). | `auth`, `admin`, `bookings`, `payments` |

### 2.5 Authentication and Security
| Technology | Version | Purpose & Usage | Dependent Components |
|---|---|---|---|
| **PyJWT** | `>=2.8.0` | HS256 JWT signing/verification for session tokens (24h default) and single-use password reset tokens (30m) in `Backend/app/utils/auth.py`. | `@token_required`, `@require_role` |
| **Werkzeug** | `>=3.0.0` | `generate_password_hash` / `check_password_hash` (`scrypt`) for password hashing; `secure_filename` imported in `uploads/routes.py`. | `auth/routes.py`, `users/routes.py` |
| **Custom Rate Limiter** | Custom (`rate_limit.py`) | In-memory sliding-window per-IP rate limiter (`X-Forwarded-For` aware) on `/auth/register`, `/auth/login`, `/auth/switch-demo`, `/auth/forgot-password`, `/auth/reset-password`. | `Backend/app/blueprints/auth/routes.py` |

### 2.6 File and Image Storage
| Technology | Version | Purpose & Usage | Dependent Components |
|---|---|---|---|
| **Cloudinary** | `>=1.40.0` (`cloudinary` SDK) | Cloud media storage & CDN for avatars, studio logos/covers/portfolios, package galleries, photostrip templates, chat attachments, and KYC documents (`Backend/app/utils/cloudinary_helper.py`). | `Backend/app/blueprints/uploads/routes.py` |

### 2.7 Development, Testing, Version Control & Hosting
| Technology | Purpose & Usage | Location |
|---|---|---|
| **Postman** | Manual/automated API testing collection & environment | `Postman/Flicksy_API.postman_collection.json`, `Postman/Flicksy_API.postman_environment.json` |
| **Flask Test Client + Pillow** | Automated endpoint verification script (`Backend/test_all_endpoints.py`) | `Backend/test_all_endpoints.py` |
| **Git** | Version control using Conventional Commits | `.git/` |
| **Vercel** | Serverless WSGI hosting (`api/index.py`, `vercel.json`) + static `public/` hosting | `vercel.json`, `api/index.py`, `requirements.txt` |

---

## Chapter 3: System Architecture

### 3.1 Overall System Architecture
Clicksy Marketplace (Flicksy) follows a **decoupled 3-tier client–server architecture**:
1. **Presentation Layer (`public/`):** Static HTML5, CSS3, and Vanilla JS files served from `public/`. All API calls go through `window.FlicksyAPI` (`public/js/api.js`), which automatically targets `http://127.0.0.1:5000/api/v1` on localhost or `/api/v1` in production (Vercel).
2. **Application / API Layer (`Backend/app/`):** Python Flask REST API exposing 84 `/api/v1/*` routes (83 blueprint routes + `/api/v1/health`) across 11 blueprints, wrapped by `api/index.py` for Vercel serverless deployment.
3. **Data & External Services Layer:**
   - **Neon Serverless PostgreSQL** via `psycopg2.pool.ThreadedConnectionPool` (`Backend/app/db.py`).
   - **Cloudinary** via `cloudinary.uploader` (`Backend/app/utils/cloudinary_helper.py`).
   - **Gmail SMTP** via `smtplib.SMTP` (`Backend/app/utils/email_helper.py`).

```mermaid
flowchart TB
    subgraph ClientLayer["Client Layer (Browser — public/)"]
        UI["HTML5 / CSS3 / Vanilla JS Portals<br/>(Public, Client, Vendor, HQ Admin)"]
        APIClient["public/js/api.js<br/>(FlicksyAPI + localStorage JWT)"]
        UI --> APIClient
    end

    subgraph APILayer["Backend API Layer (Flask — Backend/app/)"]
        Entry["Backend/run.py (Local :5000)<br/>or api/index.py (Vercel WSGI)"]
        CORS["Flask-CORS & 16MB Request Cap"]
        RL["Sliding-Window Rate Limiter<br/>(utils/rate_limit.py)"]
        Auth["JWT & RBAC Decorators<br/>(@token_required, @require_role)"]
        BP["11 Modular Blueprints<br/>(auth, marketplace, users, vendor,<br/>bookings, payments, reviews,<br/>chat, notifications, uploads, admin)"]
        Entry --> CORS --> RL --> Auth --> BP
    end

    subgraph DataLayer["Data & External Services"]
        DB[("Neon Serverless PostgreSQL<br/>ThreadedConnectionPool (db.py)")]
        Cloud["Cloudinary Media CDN<br/>(cloudinary_helper.py)"]
        SMTP["Gmail SMTP Server<br/>(email_helper.py)"]
    end

    APIClient -- "HTTPS / JSON + Bearer JWT" --> Entry
    BP -- "SQL / RealDictCursor" --> DB
    BP -- "Multipart Upload / Destroy" --> Cloud
    BP -- "TLS :587 Transactional Email" --> SMTP
```

### 3.2 Frontend-to-Backend Communication
- Implemented in `public/js/api.js` (`FlicksyAPI.request`).
- Reads JWT from `localStorage.getItem("flicksy_token")` and attaches `Authorization: Bearer <token>` unless `skipAuth: true`.
- Sets `Content-Type: application/json` for JSON payloads, or omits it for `FormData` file uploads (`isFormData = true`).
- Parses JSON responses and throws an `Error` with `.status` and `.data` on any non-2xx HTTP status.

### 3.3 Backend-to-Database Communication
- Managed in `Backend/app/db.py`.
- `init_db_pool(app)` creates a `ThreadedConnectionPool(minconn=1, maxconn=10, dsn=DATABASE_URL)` at app startup.
- `get_db_connection()` checks `conn.closed != 0` and runs a lightweight `SELECT 1;` ping to detect stale Neon serverless sockets; if dead, it closes the stale connection and opens a fresh `psycopg2.connect(DATABASE_URL)`.
- `get_db_cursor(commit=False)` is a context manager yielding a `RealDictCursor` that commits on success (when `commit=True`), rolls back on exception, and returns the connection to the pool in `finally`.

### 3.4 Request and Response Flow
1. Client sends HTTP request to `/api/v1/<module>/<endpoint>`.
2. Flask matches the blueprint route; CORS headers are applied to `/api/*`.
3. If `@rate_limit` is present, IP is checked (`X-Forwarded-For` or `remote_addr`).
4. If `@token_required` or `@require_role(...)` is present, the Bearer JWT is decoded and the user's `account_status` and `role` are verified live against `users` in PostgreSQL.
5. Route handler validates input, executes SQL via `get_db_cursor()`, triggers any Cloudinary/SMTP side effects, and returns `success_response(data, message, status_code)` or `error_response(message, status_code)`.

---

## Chapter 4: Project Folder Structure

```text
WebDev-Final-Project/
├── api/
│   └── index.py                          # Vercel serverless WSGI entry point; redirects / -> /index.html
├── Backend/
│   ├── app/
│   │   ├── blueprints/                   # 11 Flask Blueprints (each has __init__.py + routes.py)
│   │   │   ├── admin/                    # HQ KPIs, KYC review, user management, moderation, categories, refunds
│   │   │   ├── auth/                     # Register, login, /me, switch-demo, logout, forgot/reset password
│   │   │   ├── bookings/                 # Booking creation, listing, detail, accept, decline, 5-step tracker, cancel
│   │   │   ├── chat/                     # Conversations, messages, delete message, archive toggle
│   │   │   ├── marketplace/              # Public categories, studios, calendar, packages, templates
│   │   │   ├── notifications/            # User notification feed, mark read, mark all read
│   │   │   ├── payments/                 # Downpayment/full payment, 70% balance, payment history, receipt
│   │   │   ├── reviews/                  # Studio reviews, create/edit review, vendor reply
│   │   │   ├── uploads/                  # Cloudinary single image, bulk portfolio, KYC doc, delete asset
│   │   │   ├── users/                    # Profile get/update, change password, soft-delete, saved studios/packages
│   │   │   └── vendor/                   # Studio profile, availability, packages, addons, templates, KYC
│   │   ├── utils/
│   │   │   ├── auth.py                   # JWT generation/verification, @token_required, @require_role
│   │   │   ├── cloudinary_helper.py      # Cloudinary SDK init, upload_image(), delete_image()
│   │   │   ├── email_helper.py           # Gmail SMTP sender & HTML templates (KYC, reset, booking lifecycle)
│   │   │   ├── rate_limit.py             # Sliding-window per-IP rate limiter decorator
│   │   │   └── responses.py              # success_response() & error_response() JSON helpers
│   │   ├── __init__.py                   # create_app(), CORS, health check, error handlers, blueprint registration
│   │   ├── config.py                     # Config class loading .env variables
│   │   └── db.py                         # Neon PostgreSQL ThreadedConnectionPool & get_db_cursor()
│   ├── .env                              # Local environment secrets (DO NOT COMMIT)
│   ├── .env.example                      # Environment variable template
│   ├── requirements.txt                  # Backend Python dependencies
│   ├── run.py                            # Local Flask dev server runner (127.0.0.1:5000)
│   └── test_all_endpoints.py             # Automated integration test suite using Flask test_client
├── Database/
│   ├── migrations/
│   │   ├── 001_recommended_improvements.sql
│   │   ├── 002_ui_alignment.sql
│   │   ├── 003_saved_packages.sql
│   │   ├── 004_vendor_pending_status.sql
│   │   └── 005_qa_roadmap_fixes.sql
│   ├── schema.sql                        # Master PostgreSQL schema (24 tables + 10 indexes)
│   └── seed.sql                          # Pre-seeded demo accounts, 6 studios, packages, addons, templates, reviews
├── Documentation/                        # Existing project reference docs (ERD, Frontend Guide, Postman Guide, etc.)
├── Postman/
│   ├── Flicksy_API.postman_collection.json
│   └── Flicksy_API.postman_environment.json
├── public/                               # Static Frontend (HTML5, CSS3, Vanilla JS)
│   ├── assets/                           # WebP images & SVG logos/icons
│   ├── css/                              # Global styles.css + per-feature CSS folders
│   ├── js/
│   │   ├── api.js                        # FlicksyAPI client & FlicksySkeleton helpers
│   │   ├── layout.js                     # Shared navbar, mobile bottom nav, notifications, footer
│   │   ├── main.js                       # Landing page script
│   │   ├── admin/                        # dashboard.js, login.js
│   │   ├── auth/                         # auth.js
│   │   ├── booking/                      # booking.js, checkout.js
│   │   ├── client/                       # booking-detail.js, bookings.js, messages.js, payments.js, saved.js, settings.js
│   │   ├── gallery/                      # gallery.js
│   │   ├── packages/                     # package-details.js, packages.js
│   │   ├── studios/                      # studio-details.js, studios.js
│   │   └── vendor/                       # dashboard.js, login.js, register.js
│   ├── pages/                            # Feature HTML pages mirroring public/js/ structure
│   └── index.html                        # Landing page
├── README.md                             # Project overview & setup guide
├── requirements.txt                      # Root Python dependencies for Vercel
└── vercel.json                           # Vercel function excludeFiles config
```

---

## Chapter 5: Database Documentation

### 5.1 Database Management System
- **DBMS:** PostgreSQL (hosted on **Neon Serverless PostgreSQL**, connected with `sslmode=require`).
- **Schema Source:** `Database/schema.sql` defines **24 tables** and **10 indexes**. Additionally, `Backend/app/blueprints/bookings/routes.py` (`_ensure_booking_templates_table`) lazily creates a 25th table (`booking_templates`) at runtime if it does not exist.

### 5.2 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ vendor_verifications : "submits (vendor_id)"
    users ||--o{ vendor_verifications : "reviews (reviewed_by)"
    vendor_verifications ||--o{ vendor_documents : "has (CASCADE)"
    users ||--o{ studios : "owns (vendor_id)"
    studios ||--o{ studio_images : "has (CASCADE)"
    studios ||--o{ studio_categories : "tagged (CASCADE)"
    categories ||--o{ studio_categories : "maps (CASCADE)"
    studios ||--o{ packages : "offers (CASCADE)"
    packages ||--o{ package_images : "gallery (CASCADE)"
    packages ||--o{ package_addons : "compatible (CASCADE)"
    addons ||--o{ package_addons : "compatible (CASCADE)"
    studios ||--o{ addons : "owns (CASCADE)"
    studios ||--o{ photostrip_templates : "owns (CASCADE)"
    users ||--o{ saved_studios : "favorites (CASCADE)"
    studios ||--o{ saved_studios : "favorited_by (CASCADE)"
    users ||--o{ saved_packages : "favorites (CASCADE)"
    packages ||--o{ saved_packages : "favorited_by (CASCADE)"
    users ||--o{ bookings : "books (client_id)"
    studios ||--o{ bookings : "receives (studio_id)"
    packages ||--o{ bookings : "includes (package_id)"
    photostrip_templates ||--o{ bookings : "primary_template"
    bookings ||--o{ booking_templates : "multi_templates (CASCADE)"
    photostrip_templates ||--o{ booking_templates : "selected_in"
    bookings ||--o{ booking_addons : "includes (CASCADE)"
    addons ||--o{ booking_addons : "selected_in"
    bookings ||--o{ studio_availability : "locks (SET NULL)"
    studios ||--o{ studio_availability : "calendar (CASCADE)"
    bookings ||--o{ payments : "paid_via"
    bookings ||--o| commissions : "settled_by"
    users ||--o{ commissions : "earned_by (vendor_id)"
    bookings ||--o| reviews : "reviewed_in"
    users ||--o{ reviews : "writes (client_id)"
    studios ||--o{ reviews : "receives"
    users ||--o{ conversations : "client_in"
    studios ||--o{ conversations : "studio_in"
    conversations ||--o{ messages : "contains (CASCADE)"
    users ||--o{ messages : "sends (sender_id)"
    users ||--o{ notifications : "receives (CASCADE)"
    users ||--o{ moderation_reports : "files (reporter_id)"
    users ||--o{ moderation_reports : "resolves (resolved_by)"
```

### 5.3 Complete Table Reference

#### 1. `users`
Stores all Client, Vendor, and Admin accounts with soft-delete support.
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `user_id` | `BIGSERIAL` | `PRIMARY KEY` | Unique user ID |
| `full_name` | `VARCHAR(150)` | `NOT NULL` | User's display name |
| `email` | `VARCHAR(255)` | `UNIQUE NOT NULL` | Login email (stored lowercase) |
| `password_hash` | `TEXT` | `NOT NULL` | Werkzeug `scrypt` password hash |
| `role` | `VARCHAR(20)` | `NOT NULL`, `CHECK (role IN ('client', 'vendor', 'admin'))` | RBAC role |
| `email_verified` | `BOOLEAN` | `DEFAULT TRUE` | Verification flag |
| `phone` | `VARCHAR(50)` | Nullable | Normalized PH mobile (`09XXXXXXXXX`) |
| `profile_pic_url` | `TEXT` | Nullable | Avatar URL |
| `account_status` | `VARCHAR(20)` | `DEFAULT 'active'`, `CHECK (account_status IN ('active', 'suspended', 'deleted'))` | Account state |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Creation timestamp |
| `deleted_at` | `TIMESTAMP` | Nullable | Soft-delete timestamp |

#### 2. `vendor_verifications`
1:N KYC submission history per vendor.
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `verification_id` | `BIGSERIAL` | `PRIMARY KEY` | Submission ID |
| `vendor_id` | `BIGINT` | `NOT NULL REFERENCES users(user_id)` | Submitting vendor |
| `business_name` | `VARCHAR(150)` | `NOT NULL` | Registered business name |
| `business_info` | `TEXT` | `NOT NULL` | Business details/description |
| `status` | `VARCHAR(30)` | `DEFAULT 'pending'`, `CHECK (status IN ('pending', 'approved', 'rejected', 'resubmit_required'))` | KYC review status |
| `admin_remarks` | `TEXT` | Nullable | Reviewer remarks |
| `reviewed_by` | `BIGINT` | `REFERENCES users(user_id)` | Admin reviewer |
| `submitted_at` | `TIMESTAMP` | `DEFAULT NOW()` | Submission timestamp |
| `updated_at` | `TIMESTAMP` | `DEFAULT NOW()` | Last update timestamp |

#### 3. `vendor_documents`
Supporting KYC documents attached to a `vendor_verifications` record.
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `document_id` | `BIGSERIAL` | `PRIMARY KEY` | Document ID |
| `verification_id` | `BIGINT` | `NOT NULL REFERENCES vendor_verifications(verification_id) ON DELETE CASCADE` | Parent KYC submission |
| `document_type` | `VARCHAR(50)` | `NOT NULL` | e.g., `business_permit`, `dti_sec_registration`, `coi_insurance`, `bir_cor` |
| `file_url` | `TEXT` | `NOT NULL` | Cloudinary URL |
| `uploaded_at` | `TIMESTAMP` | `DEFAULT NOW()` | Upload timestamp |

#### 4. `categories`
Global occasion categories (Weddings, Birthdays, Corporate, etc.).
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `category_id` | `SERIAL` | `PRIMARY KEY` | Category ID |
| `name` | `VARCHAR(100)` | `UNIQUE NOT NULL` | Category name |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Visibility flag |

#### 5. `studios`
Vendor storefront profiles. New vendor registrations start with `status = 'pending'`.
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `studio_id` | `BIGSERIAL` | `PRIMARY KEY` | Studio ID |
| `vendor_id` | `BIGINT` | `NOT NULL REFERENCES users(user_id)` | Owner user ID |
| `studio_name` | `VARCHAR(150)` | `NOT NULL` | Studio name |
| `description` | `TEXT` | Nullable | Studio bio |
| `logo_url` | `TEXT` | Nullable | Studio logo URL |
| `cover_photo_url` | `TEXT` | Nullable | Storefront banner URL |
| `location` | `VARCHAR(255)` | `NOT NULL` | Primary city/location |
| `service_areas` | `TEXT` | Nullable | Comma-separated serviceable cities |
| `operating_hours` | `VARCHAR(100)` | Nullable | Operating hours |
| `travel_fee` | `NUMERIC(10, 2)` | `DEFAULT 0.00` | Base travel fee |
| `max_bookings_per_day` | `INT` | `DEFAULT 1`, `CHECK (max_bookings_per_day >= 1)` | Daily booking capacity |
| `contact_info` | `VARCHAR(150)` | Nullable | Contact details |
| `book_ahead` | `VARCHAR(100)` | Nullable | Lead-time requirement |
| `space_needed` | `VARCHAR(100)` | Nullable | Venue space requirement |
| `digital_delivery` | `VARCHAR(150)` | Nullable | Digital copy delivery info |
| `print_formats` | `VARCHAR(150)` | Nullable | Supported print sizes |
| `addons_summary` | `TEXT` | Nullable | Add-ons overview |
| `booking_policy` | `TEXT` | Nullable | Studio booking/cancellation policy |
| `status` | `VARCHAR(20)` | `DEFAULT 'pending'`, `CHECK (status IN ('pending', 'active', 'suspended', 'removed'))` | Storefront visibility state |

#### 6. `saved_studios`
Client favorite studios (M:N join table).
| Column | Type | Constraints / Default |
|---|---|---|
| `user_id` | `BIGINT` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE`, PK part 1 |
| `studio_id` | `BIGINT` | `NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE`, PK part 2 |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` |

#### 7. `studio_categories`
M:N mapping between `studios` and `categories` (`PRIMARY KEY (studio_id, category_id)`, both `ON DELETE CASCADE`).

#### 8. `studio_images`
Studio portfolio gallery photos (`image_id BIGSERIAL PK`, `studio_id BIGINT FK -> studios ON DELETE CASCADE`, `image_url TEXT NOT NULL`, `public_id VARCHAR(255)`, `uploaded_at TIMESTAMP DEFAULT NOW()`).

#### 9. `packages`
Photobooth packages offered by a studio.
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `package_id` | `BIGSERIAL` | `PRIMARY KEY` | Package ID |
| `studio_id` | `BIGINT` | `NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE` | Owning studio |
| `name` | `VARCHAR(150)` | `NOT NULL` | Package title |
| `description` | `TEXT` | Nullable | Package description |
| `inclusions` | `TEXT` | `NOT NULL` | Equipment & service inclusions |
| `price` | `NUMERIC(10, 2)` | `NOT NULL` | Base price |
| `duration_hours` | `INT` | `NOT NULL` | Included operating hours |
| `image_url` | `TEXT` | Nullable | Primary package image URL |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Soft-delete/active flag |

#### 10. `saved_packages`
Client favorite packages (`user_id`, `package_id` composite PK, both `ON DELETE CASCADE`, `created_at TIMESTAMP DEFAULT NOW()`).

#### 11. `package_images`
Multi-photo gallery for packages (`image_id BIGSERIAL PK`, `package_id BIGINT FK -> packages ON DELETE CASCADE`, `image_url TEXT NOT NULL`, `sort_order INT NOT NULL DEFAULT 0`, `uploaded_at TIMESTAMP DEFAULT NOW()`).

#### 12. `addons`
Modular add-ons owned by a studio (`addon_id BIGSERIAL PK`, `studio_id BIGINT FK -> studios ON DELETE CASCADE`, `name VARCHAR(150) NOT NULL`, `price NUMERIC(10, 2) NOT NULL`, `is_active BOOLEAN DEFAULT TRUE`).

#### 13. `package_addons`
M:N compatibility mapping between `packages` and `addons` (`PRIMARY KEY (package_id, addon_id)`, both `ON DELETE CASCADE`).

#### 14. `photostrip_templates`
Photostrip designs owned by a studio (`template_id BIGSERIAL PK`, `studio_id BIGINT FK -> studios ON DELETE CASCADE`, `name VARCHAR(150) NOT NULL`, `preview_url TEXT NOT NULL`, `is_active BOOLEAN DEFAULT TRUE`).

#### 15. `bookings`
Core reservation records with snapshotted pricing and lifecycle status.
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `booking_id` | `BIGSERIAL` | `PRIMARY KEY` | Booking ID (`#FLK-{id}`) |
| `client_id` | `BIGINT` | `NOT NULL REFERENCES users(user_id)` | Client user |
| `studio_id` | `BIGINT` | `NOT NULL REFERENCES studios(studio_id)` | Studio |
| `package_id` | `BIGINT` | `NOT NULL REFERENCES packages(package_id)` | Selected package |
| `template_id` | `BIGINT` | `REFERENCES photostrip_templates(template_id)` | Primary photostrip template |
| `event_date` | `DATE` | `NOT NULL` | Event date |
| `event_time` | `TIME` | `NOT NULL` | Event start time (24h) |
| `event_type` | `VARCHAR(100)` | Nullable | Occasion type |
| `event_location` | `VARCHAR(255)` | `NOT NULL` | Event venue address |
| `event_details` | `TEXT` | Nullable | Notes/power requirements |
| `contact_name`, `contact_phone`, `contact_email` | `VARCHAR(150/50/255)` | Nullable | Event-day contact |
| `package_price_snapshot` | `NUMERIC(10, 2)` | `NOT NULL` | Locked package price |
| `travel_fee_snapshot` | `NUMERIC(10, 2)` | `DEFAULT 0.00` | Locked travel fee |
| `total_amount` | `NUMERIC(10, 2)` | `NOT NULL` | Total contract amount |
| `status` | `VARCHAR(20)` | `DEFAULT 'pending'`, `CHECK (status IN ('pending', 'approved', 'confirmed', 'dispatched', 'on_site', 'completed', 'cancelled', 'rejected'))` | Lifecycle stage |
| `idempotency_key` | `VARCHAR(100)` | `UNIQUE` | Duplicate submission guard |
| `cancellation_reason`, `cancelled_by`, `cancelled_at` | `TEXT`, `VARCHAR(20)`, `TIMESTAMP` | Nullable | Cancellation/decline audit |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Creation timestamp |

#### 16. `booking_templates` *(Lazily created in `bookings/routes.py`)*
M:N join table for multi-template bookings (`booking_id INTEGER FK -> bookings ON DELETE CASCADE`, `template_id INTEGER FK -> photostrip_templates ON DELETE RESTRICT`, `PRIMARY KEY (booking_id, template_id)`).

#### 17. `studio_availability`
Tracks both manual vendor date blackouts (`booking_id IS NULL`) and booking date locks (`booking_id` set).
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `availability_id` | `BIGSERIAL` | `PRIMARY KEY` | Availability entry ID |
| `studio_id` | `BIGINT` | `NOT NULL REFERENCES studios(studio_id) ON DELETE CASCADE` | Studio |
| `booking_id` | `BIGINT` | `REFERENCES bookings(booking_id) ON DELETE SET NULL` | Linked booking (NULL = manual block) |
| `date` | `DATE` | `NOT NULL` | Blocked/reserved date |
| `is_available` | `BOOLEAN` | `DEFAULT TRUE` | `FALSE` when blocked |
| `reason` | `VARCHAR(100)` | Nullable | Block reason |

#### 18. `booking_addons`
Selected add-ons per booking with snapshotted unit price (`booking_id` FK `ON DELETE CASCADE`, `addon_id` FK, `quantity INT DEFAULT 1 CHECK (quantity >= 1)`, `price_snapshot NUMERIC(10, 2) NOT NULL`, `PRIMARY KEY (booking_id, addon_id)`).

#### 19. `payments`
Simulated payment transactions (`payment_id BIGSERIAL PK`, `booking_id BIGINT FK -> bookings`, `amount NUMERIC(10, 2)`, `payment_type CHECK ('downpayment', 'balance', 'full')`, `payment_method VARCHAR(50)`, `reference_number VARCHAR(100) UNIQUE`, `status CHECK ('pending', 'completed', 'refunded')`, `paid_at TIMESTAMP`).

#### 20. `commissions`
Direct 90/10 split settlement ledger per booking (`commission_id BIGSERIAL PK`, `booking_id BIGINT UNIQUE FK -> bookings`, `vendor_id BIGINT FK -> users`, `commission_rate NUMERIC(5, 2)`, `commission_amount NUMERIC(10, 2)`, `net_vendor_earnings NUMERIC(10, 2)`, `settlement_status CHECK ('unpaid', 'settled')`, `settlement_receipt_url TEXT`, `settled_at TIMESTAMP`).

#### 21. `conversations`
1-on-1 chat threads (`conversation_id BIGSERIAL PK`, `client_id BIGINT FK -> users`, `studio_id BIGINT FK -> studios`, `client_archived BOOLEAN DEFAULT FALSE`, `vendor_archived BOOLEAN DEFAULT FALSE`, `created_at TIMESTAMP`, `UNIQUE (client_id, studio_id)`).

#### 22. `messages`
Chat messages (`message_id BIGSERIAL PK`, `conversation_id BIGINT FK -> conversations ON DELETE CASCADE`, `sender_id BIGINT FK -> users`, `body TEXT`, `attachment_url TEXT`, `is_read BOOLEAN DEFAULT FALSE`, `sent_at TIMESTAMP`).

#### 23. `reviews`
Verified customer reviews (`review_id BIGSERIAL PK`, `booking_id BIGINT UNIQUE FK -> bookings`, `client_id BIGINT FK -> users`, `studio_id BIGINT FK -> studios`, `rating INT CHECK (rating BETWEEN 1 AND 5)`, `comment TEXT`, `vendor_reply TEXT`, `created_at TIMESTAMP`, `updated_at TIMESTAMP`).

#### 24. `notifications`
In-app notification feed (`notification_id BIGSERIAL PK`, `user_id BIGINT FK -> users ON DELETE CASCADE`, `type CHECK ('booking', 'payment', 'message', 'verification', 'cancellation', 'moderation')`, `message TEXT NOT NULL`, `reference_id BIGINT`, `action_url TEXT`, `is_read BOOLEAN DEFAULT FALSE`, `created_at TIMESTAMP`).

#### 25. `moderation_reports`
Abuse/content reports (`report_id BIGSERIAL PK`, `reporter_id BIGINT FK -> users`, `target_type CHECK ('studio', 'user', 'image', 'review', 'message')`, `target_id BIGINT NOT NULL`, `reason TEXT NOT NULL`, `evidence_url TEXT`, `status CHECK ('open', 'resolved', 'dismissed')`, `resolved_by BIGINT FK -> users`, `created_at TIMESTAMP`).

### 5.4 Performance Indexes
Defined in `Database/schema.sql` lines 284–293:
- `idx_bookings_client` on `bookings(client_id)`
- `idx_bookings_studio` on `bookings(studio_id)`
- `idx_bookings_date` on `bookings(event_date)`
- `idx_bookings_status` on `bookings(status)`
- `idx_studio_availability_lookup` on `studio_availability(studio_id, date)`
- `idx_notifications_user_unread` partial index on `notifications(user_id) WHERE is_read = FALSE`
- `idx_messages_conversation` on `messages(conversation_id)`
- `idx_studio_categories_category` on `studio_categories(category_id)`
- `idx_saved_studios_user` on `saved_studios(user_id)`
- `idx_saved_packages_user` on `saved_packages(user_id)`

---

## Chapter 6: API Documentation

All API endpoints are prefixed with `/api/v1` (except `GET /` in `api/index.py`, which redirects `302` to `/index.html`).

**Standard Success Envelope:**
```json
{ "status": "success", "message": "...", "data": {} }
```
**Standard Error Envelope:**
```json
{ "status": "error", "message": "..." }
```
*(Optional `"details"` field may be included on partial failures such as bulk portfolio uploads.)*

**Authenticated Endpoints:** Require header `Authorization: Bearer <jwt_token>`.

### 6.1 Health Check (`Backend/app/__init__.py`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Returns `{ "service": "Flicksy Backend API", "version": "1.0.0", "status": "online" }`. |

### 6.2 Authentication (`Backend/app/blueprints/auth/routes.py`, prefix `/api/v1/auth`)
| Method | Endpoint | Auth / Role | Rate Limit | Request Body / Params | Key Responses & Rules |
|---|---|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | 5 req / 15 min | `full_name` (req), `email` (req), `password` (req, >=6 chars), `role` (`client` \| `vendor`, default `client`), `studio_name`, `location` | `201`: `{ user }` (vendors get a `pending` studio). `400`: validation error. `409`: email exists. |
| `POST` | `/api/v1/auth/login` | Public | 10 req / 1 min | `email` (req), `password` (req) | `200`: `{ user, token }`. `401`: invalid credentials or `deleted` account. `403`: `suspended` account. |
| `GET` | `/api/v1/auth/me` | `@token_required` | — | — | `200`: `{ user }` (includes `studio` if vendor). `404`: inactive/missing. |
| `POST` | `/api/v1/auth/switch-demo` | Public (if `ALLOW_DEMO_SWITCH=True`) | 20 req / 1 min | `persona` (`admin`, `client`, `vendor`, `pbj`, `mvn`, `flashbox`, `selfiebooth`, `goodtake`, `fotografi`, plus legacy aliases) | `200`: `{ persona, user, token }`. `403`: disabled in environment. `400`: unknown persona. `404`: seeded user missing. |
| `POST` | `/api/v1/auth/logout` | `@token_required` | — | — | `200`: `{ data: {} }` ("Logged out successfully."). Stateless; client clears `localStorage`. |
| `POST` | `/api/v1/auth/forgot-password` | Public | 3 req / 15 min | `email` (req) | `200`: `{ requested: true }` (always generic message; sends 30-min single-use reset link if active). |
| `POST` | `/api/v1/auth/reset-password` | Public | 5 req / 15 min | `token` (req), `new_password` (req, >=6 chars) | `200`: `{ email, role }`. `400`: expired, invalid, or already-used token (`pwd_fp` mismatch). |

### 6.3 Public Marketplace (`Backend/app/blueprints/marketplace/routes.py`, prefix `/api/v1/marketplace`)
| Method | Endpoint | Auth | Query Params | Description & Response |
|---|---|---|---|---|
| `GET` | `/api/v1/marketplace/categories` | Public | — | Lists active occasion categories ordered by `name ASC`. |
| `GET` | `/api/v1/marketplace/studios` | Public | `category_id`, `location`, `search`, `sort_by` (`rating`\|`price_low`\|`price_high`\|`name`), `min_price`, `max_price`, `date`/`event_date` (`YYYY-MM-DD`) | Lists `active` studios with `average_rating`, `total_reviews`, `starting_price`, and `categories`. Filters out studios blocked or at `max_bookings_per_day` on `date`. |
| `GET` | `/api/v1/marketplace/studios/<studio_id>` | Public | — | Full studio storefront: studio details, `categories`, `portfolio_images`, `packages` (with `compatible_addons`), `photostrip_templates`, `reviews`, and `rating_breakdown` (`1`–`5`). `404` if not `active`. |
| `GET` | `/api/v1/marketplace/studios/<studio_id>/calendar` | Public | `year`, `month` (1–12) | Returns `max_bookings_per_day` and `dates[]` (`blocked` vs `available` with `active_bookings` and `reason`). |
| `GET` | `/api/v1/marketplace/packages` | Public | `studio_id`, `min_price`, `max_price`, `min_duration`, `location`, `search`, `date`/`event_date` | Lists active packages across active studios ordered by `p.price ASC`. |
| `GET` | `/api/v1/marketplace/packages/<package_id>` | Public | — | Package details, `gallery_images`, `compatible_addons`, and `quote_preview` (30% downpayment / 70% balance). |
| `GET` | `/api/v1/marketplace/templates` | Public | `studio_id` (optional) | Lists active photostrip templates across active studios. |

### 6.4 Users & Favorites (`Backend/app/blueprints/users/routes.py`, prefix `/api/v1/users`)
| Method | Endpoint | Auth / Role | Request Body | Description & Responses |
|---|---|---|---|---|
| `GET` | `/api/v1/users/profile` | `@token_required` | — | Returns user profile (`phone`, `profile_pic_url`, etc.) + `studio` if vendor. |
| `PATCH` | `/api/v1/users/profile` | `@token_required` | `full_name`, `phone` (PH mobile format), `profile_pic_url` | Updates provided fields. `400` if none provided or invalid PH mobile. |
| `PATCH` | `/api/v1/users/change-password` | `@token_required` | `current_password`, `new_password` (>=6 chars, != current) | `200` on success; `401` if current password wrong. |
| `DELETE` | `/api/v1/users/account` | `@token_required` | `password` | Soft-deletes user (`account_status='deleted'`) and suspends vendor studio if vendor. `403` for `admin`. |
| `GET` | `/api/v1/users/favorites` | `@require_role('client')` | — | Lists client's saved active studios. |
| `POST` | `/api/v1/users/favorites/<studio_id>` | `@require_role('client')` | — | Saves studio (`201`). `404` if studio missing/inactive. |
| `DELETE` | `/api/v1/users/favorites/<studio_id>` | `@require_role('client')` | — | Removes studio from favorites (`200`). |
| `GET` | `/api/v1/users/favorites/packages` | `@require_role('client')` | — | Lists client's saved active packages. |
| `POST` | `/api/v1/users/favorites/packages/<package_id>` | `@require_role('client')` | — | Saves package (`201`). `404` if package/studio inactive. |
| `DELETE` | `/api/v1/users/favorites/packages/<package_id>` | `@require_role('client')` | — | Removes package from favorites (`200`). |

### 6.5 Uploads (`Backend/app/blueprints/uploads/routes.py`, prefix `/api/v1/uploads`)
| Method | Endpoint | Auth / Role | Request Body (`multipart/form-data` or JSON) | Description & Rules |
|---|---|---|---|---|
| `POST` | `/api/v1/uploads/image` | `@token_required` | Form-data: `file` (`jpg`, `jpeg`, `png`, `webp`, max 5MB), optional `folder` (`flicksy/general`, `flicksy/avatars`, `flicksy/packages`, `flicksy/templates`, `flicksy/chat`, `flicksy/studios`) | Uploads to Cloudinary (`201`). Returns `{ image_url, public_id, format, bytes }`. |
| `POST` | `/api/v1/uploads/portfolio` | `@require_role('vendor')` | Form-data: `files` (multiple images, max 5MB each) | Uploads to `flicksy/studios/portfolio` and inserts into `studio_images` (`201`). |
| `POST` | `/api/v1/uploads/document` | `@require_role('vendor')` | Form-data: `file` (`pdf`, `jpg`, `jpeg`, `png`, max 10MB), optional `document_type` | Uploads to `flicksy/documents/kyc` (`201`). Returns `{ document_url, public_id, document_type, format, bytes }`. |
| `DELETE` | `/api/v1/uploads/image` | `@token_required` | JSON: `{ "public_id": "..." }` | Verifies ownership (or `admin`), blocks `flicksy/documents/` for non-admins, deletes from Cloudinary & `studio_images`. *(Note: see Chapter 14 regarding `addons.image_url` bug.)* |

### 6.6 Vendor Portal (`Backend/app/blueprints/vendor/routes.py`, prefix `/api/v1/vendor`)
All endpoints require `@require_role('vendor')`.
| Method | Endpoint | Request Body / Query | Description |
|---|---|---|---|
| `GET` | `/api/v1/vendor/studio` | — | Fetches vendor's studio profile and assigned `categories`. |
| `PUT` | `/api/v1/vendor/studio` | `studio_name`, `description`, `logo_url`, `cover_photo_url`, `location`, `service_areas`, `operating_hours`, `travel_fee`, `max_bookings_per_day`, `contact_info`, `book_ahead`, `space_needed`, `digital_delivery`, `print_formats`, `addons_summary`, `booking_policy`, `category_ids` | Updates studio fields via `COALESCE` and replaces `studio_categories` if `category_ids` provided. |
| `GET` | `/api/v1/vendor/availability` | — | Lists all `studio_availability` rows for vendor's studio. |
| `POST` | `/api/v1/vendor/availability/toggle-block` | `date` (`YYYY-MM-DD`, req), `reason` (opt) | Toggles manual blackout (`booking_id IS NULL`). Blocks past dates (`400`). |
| `GET` | `/api/v1/vendor/packages` | — | Lists all studio packages with `compatible_addons` and `gallery_images`. |
| `POST` | `/api/v1/vendor/packages` | `name`, `inclusions`, `price`, `duration_hours` (req); `description`, `image_url`, `gallery_images[]`, `addon_ids[]` | Creates package (`201`), inserts `package_images` & `package_addons` (verifies addon ownership). |
| `PUT` | `/api/v1/vendor/packages/<package_id>` | Same fields (partial via `COALESCE`) | Updates package, gallery, and compatible add-ons. |
| `DELETE` | `/api/v1/vendor/packages/<package_id>` | Query: `?permanent=true` (opt) | Soft-deactivates (`is_active=FALSE`), or permanently deletes if `permanent=true` and no bookings exist (`409` if linked). |
| `GET` | `/api/v1/vendor/addons` | — | Lists studio add-ons ordered by `price ASC`. |
| `POST` | `/api/v1/vendor/addons` | `name` (req), `price` (req) | Creates add-on (`201`). |
| `PUT` | `/api/v1/vendor/addons/<addon_id>` | `name`, `price`, `is_active` | Updates add-on. |
| `DELETE` | `/api/v1/vendor/addons/<addon_id>` | Query: `?permanent=true` (opt) | Soft-deactivates, or permanently deletes if unlinked to `booking_addons` (`409` if linked). |
| `GET` | `/api/v1/vendor/templates` | — | Lists studio photostrip templates. |
| `POST` | `/api/v1/vendor/templates` | `name` (req), `preview_url` (req) | Creates photostrip template (`201`). |
| `PUT` | `/api/v1/vendor/templates/<template_id>` | `name`, `preview_url`, `is_active` | Updates template. |
| `DELETE` | `/api/v1/vendor/templates/<template_id>` | Query: `?permanent=true` (opt) | Soft-deactivates, or permanently deletes if unlinked to `bookings`/`booking_templates` (`409` if linked). |
| `GET` | `/api/v1/vendor/verification` | — | Lists vendor's 1:N KYC submission history with attached `documents`. |
| `POST` | `/api/v1/vendor/verification` | `business_name` (req), `business_info` (req), `documents[]` (`{ document_type, file_url }`) | Submits KYC (`201`, status `'pending'`) and notifies all active admins. |

### 6.7 Bookings (`Backend/app/blueprints/bookings/routes.py`, prefix `/api/v1/bookings`)
| Method | Endpoint | Auth / Role | Request Body / Headers | Description & Rules |
|---|---|---|---|---|
| `POST` | `/api/v1/bookings` | `@token_required` (`client` only) | `studio_id`, `package_id`, `event_date`, `event_time`, `event_location` (req); `event_end_time`, `event_type`, `service_city`, `event_details`, `contact_name`, `contact_phone`, `contact_email`, `template_id`, `template_ids[]`, `addons[]` (`{addon_id, quantity}`), `Idempotency-Key` header or `idempotency_key` | Creates `pending` booking (`201`) with `₱0` upfront charge. Snapshots prices, checks blackout/capacity with `FOR UPDATE OF s`, deduplicates addons, sends notifications & emails. |
| `GET` | `/api/v1/bookings` | `@token_required` | — | Role-aware list: Client sees own, Vendor sees own studio's, Admin sees all. Includes `payment_status`, `amount_paid`, `remaining_balance`, `has_review`. |
| `GET` | `/api/v1/bookings/<booking_id>` | `@token_required` | — | Full booking detail, `templates`, `addons`, `payments`, computed `payment_status`, `has_review`. Enforces ownership for client/vendor. |
| `PATCH` | `/api/v1/bookings/<booking_id>/accept` | `@require_role('vendor')` | — | Transitions `pending` → `approved`. Locks `studio_availability`, sends notification, automated chat message with checkout link, and email. |
| `PATCH` | `/api/v1/bookings/<booking_id>/decline` | `@require_role('vendor')` | `reason` (opt) | Transitions `pending` → `rejected`, saves `cancellation_reason`, notifies & emails client. |
| `PATCH` | `/api/v1/bookings/<booking_id>/tracker` | `@require_role('vendor')` | `next_stage` (`dispatched` \| `on_site` \| `completed`) | Enforces `confirmed` → `dispatched` → `on_site` → `completed`. Requires 100% payment before `completed`. |
| `PATCH` | `/api/v1/bookings/<booking_id>/cancel` | `@token_required` (Client, Vendor, or Admin) | `reason` (opt) | Cancels non-final booking (`pending`/`approved`/`confirmed`/`dispatched`/`on_site`), releases `studio_availability`, marks completed payments `refunded`, sets commission `unpaid`, notifies & emails counterparty. |

### 6.8 Payments (`Backend/app/blueprints/payments/routes.py`, prefix `/api/v1/payments`)
| Method | Endpoint | Auth / Role | Request Body | Description & Rules |
|---|---|---|---|---|
| `POST` | `/api/v1/payments/downpayment` | `@token_required` (`client` only) | `booking_id` (req), `payment_method` (default `simulated_card`), `payment_type` (`downpayment` \| `full`) | Processes simulated 30% downpayment or 100% full payment on `approved` booking. Creates `payments` & `commissions` (10% fee / 90% net), sets booking `confirmed`, notifies & emails both parties. |
| `POST` | `/api/v1/payments/balance` | `@token_required` (`vendor` only) | `booking_id` (req), `payment_method` (default `cash`) | Records remaining 70% balance on `confirmed`/`dispatched`/`on_site`/`completed` booking after downpayment. Updates `commissions` cumulatively, notifies & emails client. |
| `GET` | `/api/v1/payments/history` | `@token_required` | — | Role-aware payment & commission ledger. |
| `GET` | `/api/v1/payments/receipt/<booking_id>` | `@token_required` | — | Aggregated settlement receipt with itemized `addons`, `payments[]`, `amount_paid`, `remaining_balance`, and `commission_*` fields. |

### 6.9 Reviews (`Backend/app/blueprints/reviews/routes.py`, prefix `/api/v1/reviews`)
| Method | Endpoint | Auth / Role | Request Body | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/reviews/studio/<studio_id>` | Public | — | Lists all reviews for a studio ordered by `created_at DESC`. |
| `POST` | `/api/v1/reviews` | `@token_required` (`client` only) | `booking_id` (req), `rating` (1–5, req), `comment` (opt) | Creates 1 review per `completed` booking (`201`), notifies vendor. `409` if already reviewed. |
| `PATCH` | `/api/v1/reviews/<review_id>` | `@token_required` (Client owner) | `rating` (1–5), `comment` | Updates client's own review. |
| `POST`, `PATCH`, `PUT` | `/api/v1/reviews/<review_id>/reply` | `@require_role('vendor')` | `reply` (req) | Posts or edits `vendor_reply`; notifies client on initial reply. |

### 6.10 Chat (`Backend/app/blueprints/chat/routes.py`, prefix `/api/v1/conversations`)
| Method | Endpoint | Auth / Role | Request Body / Query | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/conversations` | `@token_required` | `?archived=all\|true\|false` | Lists user's conversations with `last_message`, `last_message_time`, `unread_count`, and `is_archived`. |
| `POST` | `/api/v1/conversations` | `@token_required` (`client` only) | `studio_id` (req) | Gets or creates 1-on-1 thread with an `active` studio (`200`). |
| `GET` | `/api/v1/conversations/<conversation_id>/messages` | `@token_required` (participant) | — | Marks incoming unread messages `is_read=TRUE` and returns messages ordered by `sent_at ASC`. |
| `POST` | `/api/v1/conversations/<conversation_id>/messages` | `@token_required` (participant) | `body`, `attachment_url` (at least one req) | Sends message (`201`), unarchives thread for both participants, notifies recipient. |
| `DELETE` | `/api/v1/conversations/<conversation_id>/messages/<message_id>` | `@token_required` (sender) | — | Deletes user's own message. |
| `PATCH` | `/api/v1/conversations/<conversation_id>/archive` | `@token_required` (`client`/`vendor` participant) | `archived` (boolean, opt; toggles if omitted) | Archives/unarchives thread independently for client or vendor. |

### 6.11 Notifications (`Backend/app/blueprints/notifications/routes.py`, prefix `/api/v1/notifications`)
| Method | Endpoint | Auth | Query | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/notifications` | `@token_required` | `?unread_only=true` | Returns up to 50 latest notifications for `current_user`. |
| `PATCH` | `/api/v1/notifications/<notification_id>/read` | `@token_required` | — | Marks a single notification as read. |
| `PATCH` | `/api/v1/notifications/mark-all-read` | `@token_required` | — | Marks all unread notifications as read. |

### 6.12 Platform Administration (`Backend/app/blueprints/admin/routes.py`, prefix `/api/v1/admin`)
| Method | Endpoint | Auth / Role | Request Body / Query | Description |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/reports/submit` | `@token_required` (Any role) | `target_type` (`studio`\|`user`\|`image`\|`review`\|`message`), `target_id`, `reason`, `evidence_url` (opt) | Submits moderation report (`201`) and notifies active admins. |
| `GET` | `/api/v1/admin/analytics/kpis` | `@require_role('admin')` | — | Returns `metrics` (users, clients, verified studios, active reservations, GMV, 10% revenue, 90% payouts) and `action_queues`. |
| `GET` | `/api/v1/admin/verifications` | `@require_role('admin')` | `?status=pending` | Lists KYC submissions with aggregated `documents[]`. |
| `PATCH` | `/api/v1/admin/verifications/<verification_id>` | `@require_role('admin')` | `status` (`approved`\|`rejected`\|`resubmit_required`), `admin_remarks` | Updates KYC record, activates studio if `approved`, notifies vendor in-app & via Gmail SMTP. |
| `GET` | `/api/v1/admin/users` | `@require_role('admin')` | `?role=`, `?status=`, `?search=` | Lists users with filtering. |
| `PATCH` | `/api/v1/admin/users/<user_id>/status` | `@require_role('admin')` | `status` (`active`\|`suspended`\|`deleted`) | Updates user status and cascades studio `suspended`/`active` state. |
| `DELETE` | `/api/v1/admin/users/<user_id>` | `@require_role('admin')` | — | Permanently deletes user and all cascading bookings, reviews, payments, commissions, messages, verifications, and studios (blocks self-deletion). |
| `GET` | `/api/v1/admin/moderation-reports` | `@require_role('admin')` | `?status=open` | Lists moderation reports with reporter info. |
| `PATCH` | `/api/v1/admin/moderation-reports/<report_id>` | `@require_role('admin')` | `status` (`resolved`\|`dismissed`) | Resolves or dismisses a report. |
| `GET` | `/api/v1/admin/categories` | `@require_role('admin')` | — | Lists all categories (active & inactive). |
| `POST` | `/api/v1/admin/categories` | `@require_role('admin')` | `name` (req) | Creates category (`201`). `409` if duplicate name. |
| `PATCH` | `/api/v1/admin/categories/<category_id>` | `@require_role('admin')` | `name`, `is_active` | Updates category name or active state. |
| `GET` | `/api/v1/admin/payments` | `@require_role('admin')` | `?status=all\|completed\|refunded`, `?search=` | Lists aggregated per-booking payment & commission ledger. |
| `PATCH` | `/api/v1/admin/payments/<booking_id>/refund` | `@require_role('admin')` | `refunded` (bool, opt), `reason` (opt) | Issues simulated refund (cancels booking, releases calendar date, sets commission `unpaid`) or reverts refund (restores `confirmed` & date lock). |

---

## Chapter 7: System Workflows

### 7.1 User Registration & Login/Logout
1. **Registration:** User fills out the registration form on `public/pages/auth/login.html` (`public/js/auth/auth.js`). Frontend calls `FlicksyAPI.register({ full_name, email, password, role: "client" })` → `POST /api/v1/auth/register`. Backend validates email regex and password length (`>=6`), hashes password with `werkzeug.security.generate_password_hash`, inserts into `users` (`account_status='active'`), and returns `201`.
2. **Login:** User submits credentials → `FlicksyAPI.login(email, password)` → `POST /api/v1/auth/login`. Backend checks `account_status` (`deleted` → `401`, `suspended` → `403`), verifies hash with `check_password_hash`, generates 24h HS256 JWT (`generate_token`), and returns `{ user, token }`. Frontend stores both in `localStorage` (`flicksy_token`, `flicksy_user`) and dispatches `flicksy:auth-changed`.
3. **Logout:** `FlicksyAPI.logout()` calls `POST /api/v1/auth/logout` and clears `localStorage` via `clearSession()`.

### 7.2 Vendor Registration & KYC-Gated Onboarding
```mermaid
flowchart LR
    A["Vendor Step 1-2:<br/>Account + Permit File<br/>(vendor/register.html)"] --> B["POST /api/v1/auth/register<br/>(role='vendor')<br/>Creates studio status='pending'"]
    B --> C["POST /api/v1/auth/login<br/>Obtain Vendor JWT"]
    C --> D["POST /api/v1/uploads/document<br/>Upload Permit to Cloudinary"]
    D --> E["POST /api/v1/vendor/verification<br/>Create KYC record ('pending')"]
    E --> F{"HQ Admin Reviews<br/>PATCH /api/v1/admin/verifications/:id"}
    F -- "approved" --> G["Studio status='active'<br/>Email sent via SMTP<br/>Dashboard unlocked"]
    F -- "resubmit_required / rejected" --> H["Email sent with remarks<br/>Vendor resubmits KYC"]
```
- **Frontend (`public/js/vendor/register.js`):** 3-step onboarding wizard collects user/studio info, business name, document type, and permit file. On submit, it sequentially registers the vendor, logs in to obtain a JWT, uploads the document (`POST /api/v1/uploads/document`), and submits KYC (`POST /api/v1/vendor/verification`).
- **KYC Gate:** Until HQ Admin sets `status = 'approved'`, the studio remains `pending` and is excluded from public `GET /api/v1/marketplace/studios` queries.

### 7.3 Package Creation, Multi-Photo Uploads & Studio Management
1. **Studio Management:** Vendor updates profile fields and `category_ids` in `public/pages/vendor/dashboard.html` (`public/js/vendor/dashboard.js`), triggering `PUT /api/v1/vendor/studio`.
2. **Package Creation & Multi-Photo Uploads:** Vendor selects multiple package photos; frontend uploads each via `POST /api/v1/uploads/image` (`folder='flicksy/packages'`), collects the returned Cloudinary URLs into `gallery_images[]`, and calls `POST /api/v1/vendor/packages` (or `PUT /api/v1/vendor/packages/<id>`). Backend stores the primary URL in `packages.image_url` and all ordered URLs in `package_images(package_id, image_url, sort_order)`.

### 7.4 Browsing Studios, Packages & Availability
- Clients browse `public/pages/packages/packages.html`, `public/pages/studios/studios.html`, and `public/pages/gallery/gallery.html`.
- `GET /api/v1/marketplace/studios` and `GET /api/v1/marketplace/packages` support live search, price bounds, category, location, and date availability filtering.
- `GET /api/v1/marketplace/studios/<id>/calendar?year=&month=` returns blocked dates (manual blackouts or capacity reached) so `public/js/booking/booking.js` disables unavailable dates.

### 7.5 End-to-End Booking, Payment & 5-Step Operational Tracker

```mermaid
flowchart TD
    S1["1. Client submits booking<br/>POST /api/v1/bookings<br/>status='pending' (₱0 charged)"] --> S2{"Vendor Decision"}
    S2 -- "PATCH /bookings/:id/decline" --> REJ["status='rejected'<br/>Reason saved + Client notified"]
    S2 -- "PATCH /bookings/:id/accept" --> APP["2. status='approved'<br/>Date locked in studio_availability<br/>Auto chat + Email sent"]
    APP --> S3["3. Client pays 30% or 100%<br/>POST /api/v1/payments/downpayment<br/>status='confirmed'<br/>90/10 commission recorded"]
    S3 --> S4["4. Vendor: PATCH /tracker<br/>next_stage='dispatched'"]
    S4 --> S5["5. Vendor: PATCH /tracker<br/>next_stage='on_site'"]
    S5 --> BAL{"100% Paid?<br/>(full or 70% balance)"}
    BAL -- "No" --> MARK["Vendor: POST /payments/balance"]
    MARK --> COMP
    BAL -- "Yes" --> COMP["6. Vendor: PATCH /tracker<br/>next_stage='completed'"]
    COMP --> REV["Client unlocks POST /reviews"]
```

### 7.6 Favorites, Customer Reviews & Platform Admin Operations
- **Favorites:** On studio/package cards and detail pages, clients toggle hearts via `POST`/`DELETE /api/v1/users/favorites/<studio_id>` and `/api/v1/users/favorites/packages/<package_id>`, viewed in `public/pages/client/saved.html`.
- **Customer Reviews:** Once a booking reaches `completed`, `public/js/client/booking-detail.js` enables `POST /api/v1/reviews` (1 review per booking, editable via `PATCH /api/v1/reviews/<id>`). Vendors reply via `POST /api/v1/reviews/<id>/reply`.
- **Admin Operations:** `public/pages/admin/dashboard.html` (`public/js/admin/dashboard.js`) loads `GET /api/v1/admin/analytics/kpis`, manages KYC (`GET`/`PATCH /verifications`), users (`GET`/`PATCH`/`DELETE /users`), moderation (`GET`/`PATCH /moderation-reports`), categories (`GET`/`POST`/`PATCH /categories`), and refunds (`GET /payments`, `PATCH /payments/<id>/refund`).

---

## Chapter 8: Authentication and Authorization

### 8.1 Password Hashing
- Passwords are hashed using `werkzeug.security.generate_password_hash(password)` (Werkzeug 3.x defaults to `scrypt`) and verified with `check_password_hash(user['password_hash'], password)`.

### 8.2 JWT Token Management (`Backend/app/utils/auth.py`)
- **Session JWT (`generate_token`):** Signed with `HS256` using `Config.JWT_SECRET_KEY`. Payload contains `user_id`, `email`, `role`, `full_name`, `iat`, and `exp` (`NOW + JWT_EXPIRATION_HOURS`, default 24h).
- **Password Reset JWT (`generate_password_reset_token`):** 30-minute expiry, includes `purpose: 'password_reset'` and `pwd_fp` (first 16 hex chars of SHA-256 of current `password_hash`). Once the password is updated, `pwd_fp` changes, invalidating replay attempts. `token_required` explicitly rejects tokens with `purpose == 'password_reset'`.

### 8.3 Middleware Decorators & Live Status Checks
- `@token_required`: Extracts `Authorization: Bearer <token>`, decodes JWT, queries `SELECT account_status, role FROM users WHERE user_id = %s` in PostgreSQL, rejects non-active accounts (`403`), overwrites `decoded['role']` with the live DB role, and attaches `request.current_user`.
- `@require_role(*allowed_roles)`: Wraps `@token_required` and verifies `request.current_user['role'] in allowed_roles` (otherwise returns `403`).

### 8.4 Role Distinction & Protected Routes
- **Frontend:** `public/js/layout.js`, `public/js/vendor/dashboard.js`, and `public/js/admin/dashboard.js` check `FlicksyAPI.getUser()` / `FlicksyAPI.fetchMe()` and redirect unauthorized roles to the appropriate login page (`pages/auth/login.html`, `pages/vendor/login.html`, or `pages/admin/login.html`).
- **Backend:** Every mutating or private endpoint enforces `@token_required` or `@require_role(...)` plus resource ownership checks (e.g., `booking['client_id'] == user_id` or `studio['vendor_id'] == user_id`).

---

## Chapter 9: Business Logic

| Rule / Domain | Implementation Details | Source Location |
|---|---|---|
| **Zero Upfront Booking** | Submitting a booking (`POST /bookings`) creates a `pending` record with `₱0` charged; payment is unlocked only after vendor acceptance (`approved`). | `Backend/app/blueprints/bookings/routes.py` |
| **Price Snapshotting** | `package_price_snapshot`, `travel_fee_snapshot`, `booking_addons.price_snapshot`, and `total_amount` are locked at booking creation so future catalog edits do not alter existing contracts. | `bookings/routes.py` (lines 271–321) |
| **Extra Hours Calculation** | If `event_end_time` exceeds `event_time + package.duration_hours` (fallback `6.0` hours), an extra fee of `₱1,500.00` per extra hour is added to `total_amount`. | `bookings/routes.py` (lines 249–253) |
| **Concurrency-Safe Capacity & Blackouts** | `POST /bookings` and `PATCH /bookings/<id>/accept` execute `FOR UPDATE OF s` on `studios`, reject manual blackouts (`booking_id IS NULL`), and enforce `active_count < max_bookings_per_day`. | `bookings/routes.py` (lines 194–236, 608–644) |
| **Idempotency & Duplicate Guard** | `Idempotency-Key` header/field replays existing bookings (`200`); same client + studio + package + date + time active booking is blocked with `409`. | `bookings/routes.py` (lines 179–219) |
| **90/10 Direct Split & Downpayment** | `DOWNPAYMENT_PERCENTAGE` defaults to `0.30` (30%); `PLATFORM_COMMISSION_RATE` defaults to `0.10` (10%). `commission_amount = round(charge_amount * 0.10, 2)` and `net_vendor_earnings = charge_amount - commission_amount`. | `Backend/app/config.py`, `payments/routes.py` (lines 85–94, 279–282) |
| **Completion Payment Gate** | `PATCH /bookings/<id>/tracker` blocks transitioning `on_site` → `completed` until `payments` shows `full`/`balance` or `SUM(amount) >= total_amount`. | `bookings/routes.py` (lines 835–850) |
| **Cancellation & Refund Reversal** | Cancelling releases `studio_availability` rows for `booking_id`, sets `completed` payments to `refunded`, and sets `commissions.settlement_status = 'unpaid'`. | `bookings/routes.py` (lines 948–953), `admin/routes.py` (lines 598–623) |
| **Review Eligibility** | Only the booking's `client_id` may post 1 review (`UNIQUE (booking_id)`) and only when `bookings.status == 'completed'`. | `reviews/routes.py` (lines 78–96) |
| **Upload Restrictions** | Global request cap: `16MB` (`MAX_CONTENT_LENGTH`). Images: `jpg, jpeg, png, webp` (`<= 5MB`). KYC docs: `pdf, jpg, jpeg, png` (`<= 10MB`). | `config.py`, `uploads/routes.py` (lines 10–13) |

---

## Chapter 10: Installation and Local Development Setup

### 10.1 Prerequisites
- **Python:** 3.10, 3.11, or 3.12+
- **Git**
- **PostgreSQL Database:** Neon Serverless PostgreSQL (recommended) or local PostgreSQL
- **Cloudinary Account:** Cloud Name, API Key, API Secret (for media uploads)
- **Gmail Account with App Password:** Optional, required only for testing SMTP email delivery

### 10.2 Step-by-Step Setup

1. **Clone the Repository:**
   ```bash
   git clone <repository-url>
   cd WebDev-Final-Project
   ```

2. **Create and Activate Python Virtual Environment:**
   ```powershell
   # Windows PowerShell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
   ```bash
   # macOS / Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install Dependencies:**
   ```bash
   pip install -r Backend/requirements.txt
   ```

4. **Configure Environment Variables:**
   Copy `Backend/.env.example` to `Backend/.env` and fill in your credentials (`DATABASE_URL`, `SECRET_KEY`, `JWT_SECRET_KEY`, Cloudinary keys, and optional SMTP credentials).

5. **Initialize Database:**
   In your Neon SQL Editor or `psql`:
   - Run `Database/schema.sql` to create all 24 tables and 10 indexes.
   - *(Only if upgrading an older database)* Run unapplied scripts in `Database/migrations/001_*.sql` through `005_*.sql`.
   - Run `Database/seed.sql` to populate demo accounts, 6 studios, packages, add-ons, templates, and sample reviews.

6. **Start the Backend API Server:**
   ```bash
   python Backend/run.py
   ```
   Verify by opening `http://127.0.0.1:5000/api/v1/health` (should return `200 OK` with `"status": "online"`).

7. **Serve the Frontend:**
   Serve `public/` using any static HTTP server (e.g., VS Code Live Server on port `5500`, or `python -m http.server 5500 --directory public`) and open `http://localhost:5500/index.html`. (`public/js/api.js` automatically routes API calls to `http://127.0.0.1:5000/api/v1` when running on `localhost` or `127.0.0.1`.)

---

## Chapter 11: Environment Variables and Configuration

Defined in `Backend/app/config.py` and templated in `Backend/.env.example`:

| Variable | Required | Default | Purpose & Where Used |
|---|---|---|---|
| `FLASK_APP` | No | `run.py` | Flask CLI entry point (`Backend/.env.example`). |
| `FLASK_ENV` | No | `development` | Flask environment mode. |
| `DEBUG` | No | `False` | Enables Flask debug mode & suppresses default secret warnings (`config.py`, `__init__.py`). |
| `HOST` | No | `127.0.0.1` | Server bind host (`Backend/run.py`). |
| `PORT` | No | `5000` | Server bind port (`Backend/run.py`). |
| `SECRET_KEY` | Yes (Prod) | `default-dev-secret-key-flicksy-2026` | Flask app secret (`config.py`). |
| `JWT_SECRET_KEY` | Yes (Prod) | `default-dev-jwt-secret-key-flicksy` | HS256 JWT signing key (`utils/auth.py`). |
| `JWT_EXPIRATION_HOURS` | No | `24` | Session JWT lifetime in hours (`utils/auth.py`). |
| `DATABASE_URL` | **Yes** | `None` | PostgreSQL connection string with `?sslmode=require` (`app/db.py`). |
| `CLOUDINARY_CLOUD_NAME` | Yes (Uploads) | `None` | Cloudinary cloud name (`utils/cloudinary_helper.py`). |
| `CLOUDINARY_API_KEY` | Yes (Uploads) | `None` | Cloudinary API key (`utils/cloudinary_helper.py`). |
| `CLOUDINARY_API_SECRET` | Yes (Uploads) | `None` | Cloudinary API secret (`utils/cloudinary_helper.py`). |
| `ALLOW_DEMO_SWITCH` | No | `False` | Enables `POST /api/v1/auth/switch-demo` when `True` (`auth/routes.py`). |
| `MAX_CONTENT_LENGTH` | No | `16777216` (16MB) | Global max HTTP request size (`config.py`). |
| `CORS_ORIGINS` | No | `""` (localhost + `FRONTEND_BASE_URL`) | Comma-separated allowed origins or `*` (`app/__init__.py`). |
| `RATE_LIMIT_ENABLED` | No | `True` | Toggles sliding-window IP rate limiter (`utils/rate_limit.py`). |
| `PLATFORM_COMMISSION_RATE` | No | `0.10` | Platform fee ratio (10%) (`payments/routes.py`). |
| `DOWNPAYMENT_PERCENTAGE` | No | `0.30` | Client downpayment ratio (30%) (`bookings/routes.py`, `payments/routes.py`). |
| `SMTP_HOST` | No | `smtp.gmail.com` | SMTP server host (`utils/email_helper.py`). |
| `SMTP_PORT` | No | `587` | SMTP TLS port (`utils/email_helper.py`). |
| `SMTP_USER` | Yes (Email) | `""` | Sender email address (`utils/email_helper.py`). |
| `SMTP_PASSWORD` | Yes (Email) | `""` | Gmail 16-char App Password (`utils/email_helper.py`). |
| `SMTP_FROM_NAME` | No | `Flicksy Studio Portal` | Email display sender name (`utils/email_helper.py`). |
| `FRONTEND_BASE_URL` | No | `https://flicksy-photobooth-rentals.vercel.app` | Base URL for CORS, password reset links, and email CTAs (`config.py`, `email_helper.py`). |

---

## Chapter 12: Error Handling and Validation

- **Frontend Validation:** Page scripts validate required fields, email format, password length, and file extensions/sizes before calling `FlicksyAPI`. *(Note: `public/js/vendor/register.js` allows `webp` for KYC documents, whereas `Backend/app/blueprints/uploads/routes.py` rejects `webp` on `/uploads/document` with `400`.)*
- **Backend Validation & Global Error Handlers:** `Backend/app/__init__.py` registers JSON handlers for `400`, `404`, `405`, `413` (>16MB payload), and `500`. Route handlers validate types, enums, dates (`YYYY-MM-DD`), times (`HH:MM` / `I:M %p`), and PH mobile numbers (`09XXXXXXXXX`, `+639XXXXXXXXX`, `639XXXXXXXXX`).
- **Database Constraints:** PostgreSQL `CHECK`, `UNIQUE`, `NOT NULL`, and `FOREIGN KEY` constraints enforce data integrity at the storage layer (e.g., `reviews.rating BETWEEN 1 AND 5`, `UNIQUE (client_id, studio_id)` on `conversations`).
- **Authentication & Rate-Limit Errors:** Missing/malformed/expired JWTs return `401`; suspended/deleted accounts or insufficient roles return `403`; exceeded rate limits return `429` with `Retry-After` and `X-RateLimit-*` headers.
- **File Upload Errors:** Missing `file` field, disallowed extension, or exceeding `5MB` (images) / `10MB` (docs) returns `400`; missing Cloudinary config returns `503`.

---

## Chapter 13: Deployment and Hosting

- **Hosting Platform:** Configured for **Vercel** via `vercel.json`, `requirements.txt`, and `api/index.py`.
- **Serverless Entry Point (`api/index.py`):** Adds `Backend/` to `sys.path`, instantiates `app = create_app()`, and redirects `/` (`302`) to `/index.html`.
- **Bundle Optimization (`vercel.json`):** Excludes `{public/**,Documentation/**,Database/**,Postman/**,*.md}` from the Python serverless function bundle so static assets are served directly by Vercel's edge CDN.
- **Database & Media Hosting:** Neon Serverless PostgreSQL (cloud) and Cloudinary (cloud CDN).
- **Production Considerations:**
  - `email_helper.py` detects `VERCEL` or `AWS_LAMBDA_FUNCTION_NAME` (`_is_serverless()`) and sends SMTP emails synchronously instead of on a background thread so Vercel does not freeze/kill the thread before delivery.
  - Ensure `ALLOW_DEMO_SWITCH=False`, strong `SECRET_KEY`/`JWT_SECRET_KEY`, and `FRONTEND_BASE_URL` matching the production Vercel domain are set in Vercel Environment Variables.

---

## Chapter 14: Testing and Quality Assurance

### 14.1 Existing Testing Methods
1. **Automated Python Integration Suite (`Backend/test_all_endpoints.py`):** Uses Flask `app.test_client()` against live Neon DB and Cloudinary. Covers healthcheck, auth, user profile, marketplace, vendor catalog, booking & 5-step tracker, payments, reviews, chat, notifications, admin governance, and Cloudinary upload/delete.
2. **Postman Collection (`Postman/Flicksy_API.postman_collection.json`):** Pre-configured requests with JWT environment scripts.

*Note: The test suite was not executed during this documentation-only inspection; therefore, no live pass/fail run is claimed here.*

### 14.2 Known Bugs, Discrepancies, and Limitations
1. **Broken `addons.image_url` Query in `DELETE /api/v1/uploads/image` (`Backend/app/blueprints/uploads/routes.py` line 256):** The ownership check queries `SELECT 1 FROM addons a ... WHERE s.vendor_id = %s AND a.image_url LIKE %s`, but the `addons` table in `Database/schema.sql` has no `image_url` column. If a vendor deletes an image not matched earlier in `studio_images` or `users.profile_pic_url`, PostgreSQL will raise a `UndefinedColumn` error (`500`).
2. **Test Suite vs. QA-02 Balance Gate (`Backend/test_all_endpoints.py` lines 177–193):** The test script pays only the 30% downpayment and immediately advances the tracker to `completed` without calling `POST /api/v1/payments/balance` (or `payment_type: 'full'`). With QA-02 active in `bookings/routes.py` (line 846), `next_stage='completed'` will return `400`.
3. **Frontend vs. Backend KYC Extension Mismatch:** `public/js/vendor/register.js` allows `.webp` for KYC documents (`ALLOWED_DOC_EXTS`), while `Backend/app/blueprints/uploads/routes.py` (`ALLOWED_DOC_EXTENSIONS`) only allows `pdf`, `jpg`, `jpeg`, `png`.
4. **In-Memory Rate Limiter on Serverless:** `Backend/app/utils/rate_limit.py` uses an in-memory dictionary (`_buckets`), which does not persist across serverless cold starts or multiple instances.
5. **Simulated Payments & No WebSockets:** Payments are simulated DB records, and chat/notifications rely on HTTP requests rather than real-time WebSockets.

---

## Chapter 15: Development and Maintenance Guidelines

### 15.1 Git & Commit Conventions
Recent repository history follows **Conventional Commits**:
- `feat(scope): ...` — new features (e.g., `feat(admin): allow permanent deletion of user accounts`)
- `fix(scope): ...` — bug fixes (e.g., `fix(email): send booking notifications synchronously on serverless`)
- `style(scope): ...` — UI/CSS/layout adjustments
- `docs(scope): ...` — documentation updates

### 15.2 How to Add a New API Endpoint
1. Locate the appropriate blueprint in `Backend/app/blueprints/<module>/routes.py` (or create a new blueprint and register it in `Backend/app/__init__.py` -> `register_blueprints`).
2. Apply `@token_required` or `@require_role(...)` from `app.utils.auth` (and `@rate_limit(...)` if public/sensitive).
3. Use `with get_db_cursor(commit=True) as cur:` for writes or `get_db_cursor()` for reads; use parameterized `%s` queries only.
4. Return `success_response(data, message, status_code)` or `error_response(message, status_code)`.
5. Add corresponding frontend wrapper calls using `window.FlicksyAPI` in `public/js/`.

### 15.3 Working with the Database
- Always add schema changes as numbered SQL migration files in `Database/migrations/` (e.g., `006_description.sql`) **and** keep `Database/schema.sql` synchronized for fresh setups.
- Use `DECIMAL`/`NUMERIC(10, 2)` for monetary values and convert with `_format_row` (`Decimal` → `float`) before JSON serialization.

### 15.4 Key Files Every Developer Should Read First
- `Backend/app/__init__.py` — App factory, CORS, global error handlers, blueprint prefixes
- `Backend/app/config.py` — Environment variables and business rate constants
- `Backend/app/db.py` — Neon connection pool and `get_db_cursor()`
- `Backend/app/utils/auth.py` — JWT & RBAC decorators
- `Database/schema.sql` — Canonical database structure
- `public/js/api.js` — Frontend HTTP client and session management
- `public/js/layout.js` — Shared navigation, notifications, and role-aware links
