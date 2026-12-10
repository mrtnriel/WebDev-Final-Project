# Clicksy Marketplace (Flicksy) — Student-Friendly Project Guide

> **Quick Note on the Name:** In our prompt/assignment we call the project **Clicksy Marketplace**, while the actual code, website pages, and database use the name **Flicksy**. Whenever you see `Flicksy` in the code, that is our project!

This guide explains how the entire project works in **plain, beginner-friendly language**, without heavy jargon. Every file name, endpoint, and database table mentioned here comes directly from the actual code in this repository.

---

## 1. What Does This Project Do? (The Big Picture)

**Clicksy Marketplace (Flicksy)** is a web platform for booking **photobooths** for events like weddings, birthdays, debuts, and corporate parties.

Think of it like **Airbnb or Grab, but for photobooth rentals**:
- **Clients (Event Hosts)** can browse photobooth studios, check which dates are open, pick a package and add-ons, choose photostrip designs, request a booking (for **₱0 upfront**), pay a **30% downpayment** (or 100% full payment) after the studio says "yes", track the booth on event day, chat with the studio, and leave a review.
- **Vendors (Photobooth Studios)** get their own dashboard to set up their studio profile, upload portfolio photos, create packages/add-ons/photostrip templates, block busy dates on their calendar, accept or decline bookings, and track their earnings (**90% goes to the studio, 10% goes to the platform**).
- **Platform Admins (HQ Admin)** act as the moderators and managers. They check new vendors' business permits before letting them appear on the site, handle user reports, manage event categories, and issue refunds if needed.

### What is Simulated vs. Real?
- **Real:** User accounts, logins, database storage (PostgreSQL), image/document uploads (Cloudinary), and email notifications (Gmail).
- **Simulated:** Payments (`30% downpayment`, `100% full`, `70% balance`, and `refunds`) are **simulated** in the database. No real credit card or GCash money is charged.
- **Not Included:** Live WebSocket chat (messages update when you open or refresh the page/thread, not via instant push sockets).

---

## 2. The Tools & Tech We Used (Plain-English Version)

| Layer | Tool Used | What It Actually Does |
|---|---|---|
| **Frontend (What users see)** | **HTML5, CSS3, Vanilla JavaScript** | Plain web pages (`public/`), styling (`public/css/`), and browser scripts (`public/js/`) — no React or Angular needed. |
| **Backend (The brain/server)** | **Python + Flask** | A lightweight Python web server (`Backend/`) that receives requests from the browser, checks rules, and talks to the database. |
| **Database (Where data lives)** | **Neon PostgreSQL** | A cloud database (`Database/schema.sql`) storing users, studios, packages, bookings, payments, chats, and reviews in organized tables. |
| **Login Security** | **JWT + Werkzeug Password Hashing** | **Password hashing** scrambles passwords so nobody can read them. **JWT** is like a digital wristband/pass given at login so the server knows who you are on every click. |
| **Image & File Storage** | **Cloudinary** | A cloud media service where uploaded studio photos, avatars, chat images, and business permits are stored safely. |
| **Emails** | **Gmail SMTP** | Sends automatic emails for password resets, vendor approval/rejection, and booking updates (`Backend/app/utils/email_helper.py`). |
| **Hosting** | **Vercel** | Hosts both the static frontend pages (`public/`) and the Python backend (`api/index.py`). |

---

## 3. How the Frontend, Backend, and Database Talk to Each Other

When a user clicks a button on a webpage, here is what happens behind the scenes:

```mermaid
flowchart LR
    Browser["Browser (public/pages/...)<br/>HTML + CSS + JS"] -- "1. Sends request + JWT pass<br/>(via public/js/api.js)" --> Server["Python Flask Server<br/>(Backend/app/)"]
    Server -- "2. Checks login & role<br/>Validates inputs" --> DB[("Neon PostgreSQL<br/>(24+ tables)")]
    Server -- "Uploads photos/docs" --> Cloud["Cloudinary"]
    Server -- "Sends emails" --> Gmail["Gmail SMTP"]
    DB -- "3. Returns data" --> Server
    Server -- "4. Sends JSON reply<br/>{status, message, data}" --> Browser
```

1. **Browser (`public/js/api.js`):** Every page uses `window.FlicksyAPI` to send requests. If you are logged in, it automatically attaches your digital pass (`Authorization: Bearer <token>`).
2. **Backend (`Backend/app/`):** Receives the request, checks if your pass is valid (`@token_required`) and if your role is allowed (`@require_role`), then runs the logic.
3. **Database (`Backend/app/db.py`):** Uses a **connection pool** (a small set of reusable database connections) so the server doesn't have to reconnect from scratch on every click.
4. **JSON Reply:** Every API response follows the same neat format:
   - Success: `{ "status": "success", "message": "...", "data": ... }`
   - Error: `{ "status": "error", "message": "..." }`

---

## 4. Folder Map (Where to Find Things)

```text
WebDev-Final-Project/
├── api/index.py              # Entry point when deployed on Vercel
├── Backend/
│   ├── app/
│   │   ├── blueprints/       # Backend features split into 11 folders (auth, bookings, vendor, admin, etc.)
│   │   ├── utils/            # Helper tools (login checks, Cloudinary, Gmail, rate limiting, JSON formatting)
│   │   ├── __init__.py       # Starts Flask, sets up CORS & error handlers, connects all 11 blueprints
│   │   ├── config.py         # Reads settings from .env
│   │   └── db.py             # Connects to Neon PostgreSQL
│   ├── .env.example          # Template showing which secret keys you need in Backend/.env
│   ├── requirements.txt      # List of Python packages to install
│   ├── run.py                # Run this to start the backend locally
│   └── test_all_endpoints.py # Automated test script for all backend routes
├── Database/
│   ├── schema.sql            # Creates all 24 database tables + 10 speed indexes
│   ├── seed.sql              # Fills the database with demo users, 6 studios, packages, and reviews
│   └── migrations/           # Step-by-step SQL updates added over time (001 to 005)
├── Postman/                  # Ready-to-import Postman collection for testing the API
└── public/                   # Everything the user sees in the browser
    ├── index.html            # Home / landing page
    ├── assets/               # Images & icons
    ├── css/                  # Stylesheets
    ├── js/                   # JavaScript files (api.js, layout.js, and page scripts)
    └── pages/                # HTML pages for auth, booking, client, vendor, admin, studios, packages, gallery
```

---

## 5. Database Explained Simply

Our database (`Database/schema.sql`) has **24 tables** (plus 1 extra table `booking_templates` that the backend creates automatically if missing). Think of them in 5 groups:

1. **Accounts & Approvals:**
   - `users` — Stores Clients, Vendors, and Admins (`role`), hashed passwords, and `account_status` (`active`, `suspended`, or `deleted` — we **soft-delete** users so old receipts aren't lost).
   - `vendor_verifications` & `vendor_documents` — Stores vendor business permit submissions (`pending`, `approved`, `rejected`, `resubmit_required`) and uploaded permit links.
2. **Studios & Catalog:**
   - `studios` — Studio profiles (`pending` until Admin approves KYC, then `active`). Includes `max_bookings_per_day` and `travel_fee`.
   - `categories` & `studio_categories` — Event tags like Weddings, Birthdays, Corporate.
   - `studio_images` — Portfolio photos for each studio.
   - `packages`, `package_images`, `addons`, `package_addons`, `photostrip_templates` — What each studio sells.
   - `saved_studios` & `saved_packages` — Client "heart" / favorites lists.
3. **Bookings & Calendar:**
   - `bookings` — The main reservation record. Saves a **price snapshot** (`package_price_snapshot`, `travel_fee_snapshot`, `total_amount`) so if a vendor raises prices later, your old booking price doesn't change!
   - `booking_addons` & `booking_templates` — Which add-ons and photostrip templates were picked for a booking.
   - `studio_availability` — Tracks dates blocked manually by the vendor (`booking_id` is empty) or locked by an accepted booking (`booking_id` is filled).
4. **Money & Commission:**
   - `payments` — Tracks simulated `downpayment` (30%), `full` (100%), or `balance` (70%) payments.
   - `commissions` — Automatically records the **10% platform fee** and **90% net vendor earnings** for each paid booking.
5. **Communication & Moderation:**
   - `conversations` & `messages` — 1-on-1 chat between a client and a studio (each side can archive a chat without deleting it for the other).
   - `reviews` — 1–5 star ratings (only 1 review per `completed` booking, plus optional vendor reply).
   - `notifications` — Bell-icon alerts for bookings, payments, messages, and approvals.
   - `moderation_reports` — User-submitted reports against studios, users, images, reviews, or messages.

---

## 6. How Key Workflows Work (Step-by-Step)

### Workflow A: Client Registration & Login
1. User fills out the form on `public/pages/auth/login.html`.
2. `public/js/auth/auth.js` sends `POST /api/v1/auth/register` (or `/login`).
3. Backend checks email format and password length (minimum 6 characters), scrambles the password, saves to `users`, and on login returns a **JWT token** valid for 24 hours.
4. Frontend saves the token in `localStorage` (`flicksy_token`) and redirects the user.

### Workflow B: Vendor Sign-Up & Admin Approval (KYC Gate)
1. Vendor completes the 3-step form on `public/pages/vendor/register.html` (`public/js/vendor/register.js`).
2. Frontend calls:
   - `POST /api/v1/auth/register` (with `role: "vendor"`) → creates user + studio with `status = 'pending'` (hidden from public search).
   - `POST /api/v1/auth/login` → gets a JWT token.
   - `POST /api/v1/uploads/document` → uploads business permit to Cloudinary.
   - `POST /api/v1/vendor/verification` → saves KYC application and notifies Admins.
3. HQ Admin reviews it on `public/pages/admin/dashboard.html` and calls `PATCH /api/v1/admin/verifications/<id>`.
4. If `approved`, the studio flips to `status = 'active'` (now visible in the marketplace!) and the vendor gets an email.

### Workflow C: The 5-Step Booking & Payment Journey
1. **Request Sent (`pending`):** Client picks a date, package, add-ons, and templates on `booking.html` and submits (`POST /api/v1/bookings`). **₱0 is charged.** Backend checks that the date isn't manually blocked and hasn't hit `max_bookings_per_day`.
2. **Studio Accepted (`approved`):** Vendor clicks Accept (`PATCH /api/v1/bookings/<id>/accept`). Backend locks the date in `studio_availability`, emails the client, and sends an automatic chat message with the checkout link. *(If Vendor clicks Decline, status becomes `rejected`.)*
3. **Payment (`confirmed`):** Client goes to `checkout.html` and pays 30% downpayment or 100% full (`POST /api/v1/payments/downpayment`). Backend creates a `payments` row and a `commissions` row (10% platform / 90% vendor).
4. **Event Day (`dispatched` → `on_site`):** Vendor updates the live tracker (`PATCH /api/v1/bookings/<id>/tracker`) when the crew leaves and when they arrive at the venue.
5. **Completed (`completed`):** Before marking `completed`, **100% of the total must be paid** (if the client only paid 30%, the vendor first clicks "Mark 70% Balance Paid" via `POST /api/v1/payments/balance`). Once `completed`, the client can leave a verified 1–5 star review (`POST /api/v1/reviews`).

---

## 7. Quick API Cheat Sheet (Grouped by Feature)

All URLs start with `/api/v1` (for example, `http://127.0.0.1:5000/api/v1/health`).

- **Auth (`/auth`):** `POST /register`, `POST /login`, `GET /me`, `POST /switch-demo`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`
- **Public Marketplace (`/marketplace`):** `GET /categories`, `GET /studios`, `GET /studios/<id>`, `GET /studios/<id>/calendar`, `GET /packages`, `GET /packages/<id>`, `GET /templates`
- **User & Favorites (`/users`):** `GET/PATCH /profile`, `PATCH /change-password`, `DELETE /account`, `GET/POST/DELETE /favorites/<studio_id>`, `GET/POST/DELETE /favorites/packages/<package_id>`
- **Uploads (`/uploads`):** `POST /image`, `POST /portfolio`, `POST /document`, `DELETE /image`
- **Vendor (`/vendor`):** `GET/PUT /studio`, `GET /availability`, `POST /availability/toggle-block`, `GET/POST /packages`, `PUT/DELETE /packages/<id>`, `GET/POST /addons`, `PUT/DELETE /addons/<id>`, `GET/POST /templates`, `PUT/DELETE /templates/<id>`, `GET/POST /verification`
- **Bookings (`/bookings`):** `POST /`, `GET /`, `GET /<id>`, `PATCH /<id>/accept`, `PATCH /<id>/decline`, `PATCH /<id>/tracker`, `PATCH /<id>/cancel`
- **Payments (`/payments`):** `POST /downpayment`, `POST /balance`, `GET /history`, `GET /receipt/<booking_id>`
- **Reviews (`/reviews`):** `GET /studio/<studio_id>`, `POST /`, `PATCH /<id>`, `POST|PATCH|PUT /<id>/reply`
- **Chat (`/conversations`):** `GET /`, `POST /`, `GET/POST /<id>/messages`, `DELETE /<id>/messages/<msg_id>`, `PATCH /<id>/archive`
- **Notifications (`/notifications`):** `GET /`, `PATCH /<id>/read`, `PATCH /mark-all-read`
- **Admin (`/admin`):** `POST /reports/submit`, `GET /analytics/kpis`, `GET/PATCH /verifications`, `GET /users`, `PATCH /users/<id>/status`, `DELETE /users/<id>`, `GET/PATCH /moderation-reports`, `GET/POST/PATCH /categories`, `GET /payments`, `PATCH /payments/<booking_id>/refund`

---

## 8. Important Business Rules to Remember

- **Extra Hours Fee:** If the event end time is longer than the package's `duration_hours`, the backend automatically adds **₱1,500.00 per extra hour**.
- **Duplicate Booking Protection:** Sending the same `Idempotency-Key` twice won't create two bookings; and a client cannot book the exact same studio, package, date, and time twice while an active booking exists.
- **Upload Size Limits:** Any request over **16 MB** is blocked (`413`). Individual images must be **5 MB or smaller** (`jpg, jpeg, png, webp`). Business documents must be **10 MB or smaller** (`pdf, jpg, jpeg, png`).
- **Rate Limiting:** Login (`10/min`), Register (`5/15min`), Forgot Password (`3/15min`), and Reset Password (`5/15min`) are protected against spam. If you click too fast during testing, you'll get a `429 Too Many Requests` error.

---

## 9. How to Run the Project on Your Laptop

1. **Install Python 3.10–3.12+** and **Git**.
2. **Clone & open the folder:**
   ```bash
   git clone <repository-url>
   cd WebDev-Final-Project
   ```
3. **Create a virtual environment & install packages:**
   ```powershell
   # Windows PowerShell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r Backend/requirements.txt
   ```
4. **Set up `Backend/.env`:** Copy `Backend/.env.example` to `Backend/.env` and ask your team lead for the `DATABASE_URL` (Neon), `CLOUDINARY_*` keys, and optional `SMTP_*` Gmail App Password. *(Never share or commit `.env` to GitHub!)*
5. **Set up the Database (only once for a new DB):** Run `Database/schema.sql` and then `Database/seed.sql` in your Neon SQL Editor.
6. **Start the Backend:**
   ```powershell
   python Backend/run.py
   ```
   Check `http://127.0.0.1:5000/api/v1/health` in your browser — it should say `"status": "online"`.
7. **Open the Frontend:** Start VS Code **Live Server** (or `python -m http.server 5500 --directory public`) and open `http://localhost:5500/index.html`.

### Demo Accounts (from `Database/seed.sql`)
- **Client:** `client@flicksy.com` / `password123`
- **Vendor (PB&J):** `pbj@flicksy.com` / `password123`
- **Admin:** `admin@flicksy.com` / `password123`
*(If `ALLOW_DEMO_SWITCH=True` in `Backend/.env`, you can also use the 1-click demo login buttons.)*

---

## 10. Known Bugs & Gotchas (Good to Know Before Coding!)

1. **Deleting an image (`DELETE /api/v1/uploads/image`):** In `Backend/app/blueprints/uploads/routes.py` (line 256), the ownership check queries `addons.image_url`, even though the `addons` table doesn't have an `image_url` column. If a vendor deletes an unlinked image, it can trigger a `500` database error.
2. **Automated test script (`Backend/test_all_endpoints.py`):** Lines 177–193 pay only the 30% downpayment and then try to mark the booking `completed` without paying the 70% balance first. Because our booking tracker now requires 100% payment before completion, that step will return `400` unless `/payments/balance` is called first.
3. **KYC file formats:** The frontend (`public/js/vendor/register.js`) allows `.webp` files, but the backend (`Backend/app/blueprints/uploads/routes.py`) only accepts `.pdf`, `.jpg`, `.jpeg`, and `.png`.

---

## 11. Team Coding Rules

- **Git Commits:** Use short prefixes like `feat(booking): ...`, `fix(auth): ...`, `style(css): ...`, or `docs(readme): ...`.
- **Database Changes:** Never edit Neon tables manually without saving a new `.sql` file in `Database/migrations/` and updating `Database/schema.sql`.
- **Adding a New Route:** Put it in the right folder under `Backend/app/blueprints/`, add `@token_required` or `@require_role(...)`, and always return `success_response(...)` or `error_response(...)`.
- **Need the full deep-dive?** Check [CLICKSY_TECHNICAL_DOCUMENTATION.md](file:///c:/Users/Martin/Desktop/WebDev-Final-Project/Documentation/CLICKSY_TECHNICAL_DOCUMENTATION.md) for the complete 15-chapter reference with every column, parameter, and response detail.
