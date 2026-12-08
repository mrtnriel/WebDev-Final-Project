# flicksy – Sitemap and Functional Requirements Analysis

## 1. Project Overview

**flicksy** is a specialized multi-vendor photobooth booking marketplace that connects event hosts (clients) with verified photobooth studios and operators. The platform provides a streamlined, transparent experience for discovering studios, comparing standardized packages, selecting photostrip templates, coordinating event logistics, and managing bookings and payments.

### Core Architectural Pillars

* **Curated Multi-Vendor Marketplace:** Verified independent studios offering transparent package inclusions, equipment specifications, multi-category occasion tagging, photostrip template galleries, and real-time availability calendars.
* **Direct Split-Payment Architecture (No Escrow):** Eliminates third-party escrow holding. Client payments are modeled as direct client-to-vendor settlements, with **flicksy** automatically calculating and deducting a standardized platform commission (10% platform take rate, 90% net studio allocation) and generating a settlement receipt record.
* **Vendor Acceptance Before Payment:** Clients submit reservation requests with zero upfront charge. Payment options unlock only after the studio reviews and confirms schedule and venue logistics.
* **5-Step Operational Lifecycle Tracker:** Synchronous, milestone-driven tracking across both Client and Vendor portals from initial calendar request to on-site booth operation.
* **Full-Stack Web Architecture:** Built with **Python (Flask)** on the backend, **PostgreSQL (Neon DB)** with a fully normalized 23-table (3NF) relational schema, **Cloudinary** for media storage, and lightweight **HTML5, CSS3, and vanilla JavaScript** on the frontend.
* **Academic Simulation & Email Scope:** Payment processing, card/GCash authorization, and automatic commission split deductions are simulated for demonstration without live banking gateways. Transactional emails via **Gmail SMTP** notify vendors on KYC decisions and power password reset links, while pre-seeded Client, Vendor, and Admin demo accounts (`email_verified = TRUE` by default) enable quick portal switching during evaluation.

---

## 2. User Roles and Responsibilities

### A. Client (Event Host / Buyer)

The client uses the marketplace to discover photobooth studios, customize photostrip templates, reserve event dates, complete simulated direct downpayments, and coordinate event logistics.

**Main Responsibilities:**

* Explore the public showcase (Landing Page) or log in to view the personalized Home Feed and Client Dashboard.
* Browse, search, sort, and filter studios and packages by occasion (multi-category), price, location, duration, and equipment specs.
* Inspect detailed studio profiles, portfolios, hardware specs, and verified customer reviews.
* Browse and preview available **photostrip templates** via the Gallery and select a preferred template during booking.
* Check live vendor availability calendars and select open dates.
* Configure packages with optional studio add-ons (extra hours, audio guestbooks, acrylic magnetic favor frames, neon signs).
* Submit reservation requests with venue and load-in notes (zero upfront charge).
* Complete the simulated 30% direct downpayment only after the studio accepts the booking request.
* Monitor booking milestones via the real-time 5-step operational progress tracker and navigate directly to updates via clickable notifications.
* Communicate directly with studio operators via the **authenticated Studio Inbox** (guests must log in before messaging any studio).
* Review historical payment split records, submit and edit post-event studio reviews, and report inappropriate studios, images, reviews, messages, or users.

### B. Vendor (Photobooth Studio / Seller)

The vendor is an independent photobooth studio operator managing verification credentials, storefront details, packages, photostrip templates, availability, order fulfillment, and earnings.

**Main Responsibilities:**

* Complete **4-step vendor onboarding** (account registration, business info, business documents, and multi-file verification requirements) and resubmit rejected documents with full version history.
* Configure public storefront profiles, logo/cover/portfolio images, multi-category occasion tags, service area radiuses, out-of-town travel fees, operating hours, and daily booking capacity (`max_bookings_per_day`).
* Build and maintain standardized photobooth packages, add-ons, and downloadable/selectable **photostrip templates**.
* Manage studio availability by toggling open/blocked dates on the interactive calendar; accepted bookings automatically block capacity linked to the booking record and release it if cancelled.
* Review incoming booking requests, check venue load-in feasibility, and Accept or Decline requests.
* Advance orders through the 5-step operational lifecycle tracker (`Request Sent → Studio Accepted → Waiting for Payment → Dispatched → On-Site`).
* Coordinate event load-in, elevator clearance, and power requirements via direct customer chat.
* Track gross revenue, automatic 10% platform commission deductions, 90% net vendor earnings, and commission settlement receipts.
* View and respond to customer reviews, and report abusive clients, messages, or inappropriate reviews.

### C. Platform Admin (HQ Administration)

The platform administrator oversees marketplace integrity, vendor vetting, content moderation, dispute resolution, and global revenue analytics.

**Main Responsibilities:**

* Review pending vendor applications and full **1:N verification history**, inspect uploaded business permits and COI insurance documents, and approve, reject, or request additional documents with remarks (triggering in-app and Gmail SMTP email notifications).
* Monitor marketplace KPIs: total registered users, clients, verified studios, active reservations, gross merchandise volume (GMV), 10% platform commission revenue, and 90% net vendor allocations.
* Manage user accounts (search, filter by role/status, suspend/reactivate, and **soft-delete** accounts to preserve financial and booking audit trails; suspending or soft-deleting a vendor automatically suspends their studio listing).
* Manage global multi-category occasion taxonomies (create, rename, and activate/deactivate categories).
* Review the **Content Moderation Queue** fed by Client and Vendor reports (studios, users, portfolio images, reviews, and chat messages with optional evidence attachments) and mark reports resolved or dismissed.
* Review the **Payments & Refunds** ledger and toggle simulated refunds (cancelling the booking, reversing commission settlement, and releasing the studio's calendar date) or revert them as needed.

---

## 3. Client Functional Requirements (Buyer Marketplace)

### A. Discovery and Browsing

| Page / Section | Access Level | Core Functionalities |
| --- | --- | --- |
| **Landing Page** | Public (Guests) | Brand showcase, top utility bar (`Verified Studios`, `How It Works`, `Become a Vendor`, `Sign In`), main nav (`Home`, `Packages`, `Studios`, `Gallery`), occasion search bar, hero CTA, featured studios, and photostrip pricing previews. |
| **Home / Feed** | Authenticated | Auth-gated dashboard feed displaying active reservation radar with 5-step tracker, personalized studio recommendations, trending event formats, and recent activity. |
| **Browse Packages** | Public / Authenticated | Search and multi-attribute filtering (occasion, budget, location, duration). Displays package cards with pricing, downpayment requirement, and inclusions preview. |
| **Package Detail View** | Public / Authenticated | Dedicated view showing complete package inclusions, attendant specs, electrical power requirements, backdrop preview, compatible add-ons selector, and instant quote calculator. |
| **Studios Directory** | Public / Authenticated | Curated directory of verified photobooth studios with location, price, rating, and multi-category occasion filters. |
| **Studio Storefronts (6 Seeded Studios)** | Public / Authenticated | Dedicated storefronts (Lumina Craft, Noir & White, RetroSnap, Bloom Booths, NeonVibe, Vintage Vignette) displaying studio bio, portfolio gallery, equipment specs, service radius, travel fees, full package menu, photostrip templates, reviews, live availability calendar, and auth-gated `Message Vendor` / `Report` actions. |
| **Gallery (Photostrip Templates)** | Public / Authenticated | Visual catalog of available photostrip templates across studios with preview modals and quick selection into the booking flow. |

### B. Booking Flow & Simulated Direct Split Checkout

| Step / Feature | Core Functionalities |
| --- | --- |
| **Step 1: Auth Gate & Event Logistics** | Requires logged-in Client account. Interactive monthly vendor availability calendar highlighting open, blocked, and full-capacity dates (respecting `max_bookings_per_day`). Captures event date, start time, venue address, occasion category, guest count, and freight elevator/power notes. |
| **Step 2: Add-ons & Photostrip Selection** | Select optional studio add-ons assigned to the chosen package and browse/select a photostrip template design. |
| **Step 3: Review Quote & Submit Request** | Full summary locking in `package_price_snapshot`, `travel_fee_snapshot`, and `booking_addons.price_snapshot`. Shows total contract value, 30% downpayment due upon acceptance (with 90% vendor / 10% platform split breakdown), and 70% remaining balance. Zero upfront charge banner; client submits request (`Status: Pending`). |
| **Confirmation Screen** | Displays reservation reference code (e.g., `FLK-9102`), confirms studio notification, and explains that the payment button unlocks once the vendor accepts. |

### C. Account Management, Communication & Trust

| Subsection | Core Functionalities |
| --- | --- |
| **My Bookings Tab** | Active and past reservations list with real-time 5-Step Operational Tracker Bar (`1. Request Sent → 2. Studio Accepted → 3. Waiting for Payment → 4. Dispatched → 5. On-Site`), cancellation option (releases blocked date), and `Pay Direct Downpayment →` button unlocked upon studio acceptance. |
| **Simulated Direct Downpayment Modal** | Unlocked upon vendor acceptance: displays contract total, 30% downpayment amount, 90% direct studio share, 10% auto-deducted platform commission, simulated payment method/card inputs, and instant payment confirmation with generated `reference_number`. |
| **Studio Inbox Tab (Auth-Gated)** | Direct multi-thread messaging between logged-in clients and studio operators (guests are prompted to sign in first). Supports text messages, image/file attachments, message history, and in-thread reporting. |
| **Payments & Splits Tab** | Historical ledger of all simulated payments, transaction reference numbers, payment methods, and itemized 90% / 10% split breakdowns. |
| **My Reviews Tab** | Rate completed bookings (1–5 stars, strictly one review per booking), write feedback, edit previously submitted reviews (`updated_at` tracked), and view vendor replies. |
| **Notifications Dropdown** | Real-time activity feed for booking, payment, message, cancellation, and moderation updates. Every notification stores `reference_id` and `action_url` for direct one-click routing. |
| **Report Issue Modal** | Allows logged-in clients to flag a studio, portfolio image, review, chat message, or user with a violation reason and optional evidence screenshot (`evidence_url`), routing directly to Admin Content Moderation. |
| **Account Settings Tab** | Edit personal info, upload/change profile picture, change password, manage notification preferences, and log out. |

---

## 4. Vendor Functional Requirements (Vendor Portal)

### A. Step-by-Step Onboarding & Profile Management

| Subsection | Core Functionalities |
| --- | --- |
| **4-Step Vendor Registration & KYC** | Guided flow: **Step 1** Register Vendor Account → **Step 2** Submit Business Information → **Step 3** Submit Business Documents (business permits, COI liability policy) → **Step 4** Upload Verification Requirements (supports multiple files via `vendor_documents`). |
| **Verification Status & Resubmission** | Displays current status (`Pending`, `Approved`, `Rejected`, `Resubmit Required`) along with admin remarks. Resubmissions create new entries in `vendor_verifications` (`1:N`) so full audit history is preserved. Includes a demo state simulator toggle if needed for classroom presentation. |
| **Storefront Profile Settings** | Edit studio name, bio, logo, cover photo, portfolio images, **multiple occasion categories** (`studio_categories`), base location, service area radius, out-of-town travel fees, operating hours, contact info, and `max_bookings_per_day` capacity. |

### B. Catalog, Photostrips & Availability Management

| Subsection | Core Functionalities |
| --- | --- |
| **Package Catalog** | Create, edit, delete, and activate/deactivate photobooth packages with base hours, pricing, descriptions, inclusions, and thumbnail images. |
| **Add-on Configuration** | Create, edit, delete, and activate/deactivate modular add-ons and assign them to specific packages (`package_addons`). |
| **Photostrip Management** | Upload, preview, activate/deactivate, and delete photostrip template designs (`photostrip_templates`) visible in the client Gallery and booking checkout. |
| **Interactive Availability Calendar** | Monthly calendar grid displaying open dates, booked events, and manual vendor blackouts. Vendors click any date to toggle manual blocks. Accepted bookings automatically insert a `booking_id`-linked lock so cancellations cleanly free the date without deleting manual vendor blocks. |

### C. Bookings, Fulfillment & Communication

| Subsection | Core Functionalities |
| --- | --- |
| **Incoming Booking Requests** | Review client info, event date/time, venue, guest count, selected package/add-ons/photostrip, and load-in notes. Warns vendor if multiple pending requests collide on the same date. One-click Accept or Decline. |
| **Acceptance & 5-Stage Tracker** | Accepting a request blocks capacity on `studio_availability` and transitions the booking to `Stage 3: Waiting for Payment`. Dropdown control updates order progress through `Dispatched` and `On-Site`. Supports policy-based cancellations (which release the date) and completed booking history. |
| **Customer Communication** | View client conversations, reply with text or attachments, view full message history, and report abusive clients or messages. |
| **Reviews & Feedback** | View studio ratings and client reviews, post public vendor replies (`vendor_reply`), and flag inappropriate or spam reviews for Admin moderation. |

### D. Earnings & Commission Management

| Subsection | Core Functionalities |
| --- | --- |
| **Earnings Dashboard** | Tracks gross booking revenue, automatic 10% platform commission deductions, and 90% net vendor earnings across completed transactions. |
| **Direct Split & Settlement Receipts** | Itemized ledger of client payments showing gross downpayment, auto-deducted 10% **flicksy** commission, 90% net studio share, `settled` status, and viewable/downloadable `settlement_receipt_url` records. |
| **Simulated Payment Trigger** | Optional classroom demo button (`⚡ Simulate Client Pay`) to trigger an instant simulated downpayment and demonstrate automatic split logging. |

---

## 5. Platform Admin Functional Requirements (HQ Administration)

### A. Dashboard & Analytics

* **Marketplace KPIs:** Live metrics tracking Total Registered Users, Total Clients, Verified Studios, Active Reservations, Gross Merchandise Volume (GMV), and Platform Take Rate Revenue (fixed 10% split).
* **Financial Split Overview:** Live breakdown of gross customer volume vs. 90% net vendor allocations vs. 10% retained platform commissions, updated automatically when payments settle or are refunded.
* **Action Alerts & Notifications:** Topbar notification bell and quick-access queues for pending vendor verifications and open moderation reports.

### B. Vendor Oversight & Verification History

* **Application Queue:** Inspect pending vendor submissions and view full **1:N verification history** alongside all uploaded `vendor_documents` (permits, IDs, COI PDFs).
* **Approval Actions:** One-click Approve, Reject, or Request Additional Documents with custom `admin_remarks` that trigger both an in-app notification and a Gmail SMTP email to the vendor. Newly registered studios remain in `'pending'` status (hidden from the marketplace and gated behind a pending-approval screen) until approved.

### C. User Management, Content Moderation & Refunds

* **User Directory (Soft-Delete Protected):** Search and filter all users by role (`client`, `vendor`, `admin`) and status, suspend/reactivate accounts, or **soft-delete** accounts (`account_status = 'deleted'`, `deleted_at = NOW()`) so linked bookings, payments, and commission ledgers remain intact. Suspending or soft-deleting a vendor account automatically cascades to suspend their studio listing.
* **Content Moderation Queue:** Centralized review queue for all Client- and Vendor-submitted `moderation_reports` covering `'studio'`, `'user'`, `'image'`, `'review'`, and `'message'` targets, including submitted `reason` and `evidence_url`. Admins can mark reports resolved or dismissed.
* **Payments & Refunds Ledger:** Searchable ledger of all completed and refunded bookings with a one-click **Issue Refund / Revert Refund** toggle. Issuing a refund marks payments `'refunded'`, reverses commission settlement (`settlement_status = 'unpaid'`), cancels the booking, frees the studio's calendar date, and notifies both client and vendor.

### D. Global Occasion Categories

* **Global Category Management:** Create, rename, and activate/deactivate global occasion categories (`categories`) used across multi-category studio tagging and marketplace filters (soft deactivation preserves referential integrity with existing studios).

---

## 6. Operational Booking & Tracker Lifecycle

The platform enforces a synchronous 5-stage lifecycle across both Client and Vendor portals:

```text
[ Step 1: Request Sent ]
   │  Authenticated client selects open date, package, add-ons, and photostrip template.
   │  Submits reservation request (Zero upfront charge; prices & travel fee snapshotted).
   ▼
[ Step 2: Studio Accepted ]
   │  Vendor reviews venue, schedule, and capacity; clicks "Accept Booking".
   │  Booking date is locked in studio_availability (linked to booking_id).
   ▼
[ Step 3: Waiting for Payment ] ──► [ Simulated 30% Downpayment Paid ]
   │  Payment modal unlocks in client dashboard. Client submits simulated downpayment.
   │  10% flicksy commission is auto-deducted; 90% net allocated to vendor with settlement receipt.
   ▼
[ Step 4: Dispatched ]
   │  Studio attendant, backdrop, and photobooth equipment are en route to the venue.
   ▼
[ Step 5: On-Site ]
   │  Attendant arrives, completes power/safety check, and operates booth during event hours.
   ▼
[ Completed & Reviewable ]
      Client unlocks single-use studio rating/review (editable); record archived in history.

```

---

## 7. Business Rules, Payment Architecture & Data Integrity

### A. Direct Split-Payment Policy (Simulated, No Escrow)

1. **No Custodial Escrow:** **flicksy** does not hold client funds in escrow; payments are modeled as direct client-to-vendor settlements.
2. **Automatic Commission Deduction & Receipt:** Upon simulated payment completion (`status = 'completed'`), the backend automatically logs a `commissions` record splitting **90% Net Vendor Earnings** and **10% Platform Commission**, marks `settlement_status = 'settled'`, and attaches a `settlement_receipt_url`.
3. **Flexible 30% Downpayment or 100% Full Online Payment:**
* **30% Downpayment:** Due upon studio acceptance to officially confirm the booking; the remaining **70% Balance** is recorded by the vendor once collected on-site (`POST /api/v1/payments/balance`).
* **100% Full Payment:** Clients may optionally pay the full contract amount upfront during online checkout (`payment_type = 'full'`).


4. **Full Price & Commission Snapshot Immutability:** Every booking permanently snapshots `package_price_snapshot`, `travel_fee_snapshot`, `booking_addons.price_snapshot`, and `commissions.commission_rate`. Future catalog price updates or platform commission rate changes never alter historical invoices or financial reports.

### B. Availability, Cancellation & Refund Rules

1. **Capacity & Collision Control:** Studios define `max_bookings_per_day` (default `1`). Dates are unavailable once accepted bookings reach that limit or when manually blocked by the vendor.
2. **Automatic Date Release:** Declining a request leaves the calendar open; cancelling an accepted or confirmed booking automatically removes/frees the `booking_id`-linked lock in `studio_availability` without disturbing manual vendor blackouts.
3. **Vendor Declines Request:** Zero charge (`₱0` / `$0`); tentative request closes immediately.
4. **Vendor Cancellation After Payment:** 100% simulated refund of the downpayment is issued to the client, and the platform commission deduction is reversed.
5. **Client Cancellation:** Cancellations requested more than 30 days prior to the event follow the studio's refund policy; cancellations trigger immediate notifications to both parties.

### C. Trust, Safety & Academic Scope Rules

1. **Authenticated Messaging Only:** Guests can browse studios, packages, and photostrip galleries freely, but must log in to initiate a conversation, submit a booking, or file a report.
2. **Cross-Portal Moderation:** Both clients and vendors can submit reports (`studio`, `user`, `image`, `review`, `message`) with optional evidence screenshots, feeding directly into the Admin Content Moderation queue.
3. **Soft Deletes for Financial Retention:** Deleting a user account sets `account_status = 'deleted'` and records `deleted_at` rather than executing a hard `DELETE`, protecting relational integrity across bookings, payments, and commissions.
4. **Seeded Demo Accounts:** Pre-seeded Client, Vendor, and Admin accounts bypass external email/SMTP verification so all three portals can be demonstrated seamlessly during evaluation.