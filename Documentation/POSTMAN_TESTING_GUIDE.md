# Postman Testing Guide & Quick-Start Reference
## Flicksy – Photobooth Booking Marketplace

This guide explains how to import and test the complete API suite using Postman in under 2 minutes.

---

### 1. Files Included in the Repository

You will find two pre-configured Postman JSON files in the `Postman/` folder:
1. `Postman/Flicksy_API.postman_collection.json` — The full collection containing 45+ endpoints organized by module with pre-built request bodies, headers, and automated token extraction scripts.
2. `Postman/Flicksy_API.postman_environment.json` — The environment variables file containing base URLs, test IDs, and automatic JWT token storage.

---

### 2. How to Start the Backend Server

Open PowerShell in the project root (`c:\Users\Martin\Desktop\WebDev-Final-Project`) and run:

```powershell
python Backend/run.py
```

The Flask server will boot on `http://localhost:5000` with active connections to the **Neon PostgreSQL** database and **Cloudinary** media storage:

```text
[INFO] in db: Neon PostgreSQL connection pool initialized successfully.
[INFO] in cloudinary_helper: Cloudinary SDK configured successfully.
 * Running on http://127.0.0.1:5000
```

---

### 3. Importing into Postman (3 Clicks)

1. Open **Postman**.
2. In the top-left corner, click **Import**.
3. Drag and drop both files from the `Postman/` folder into the import window:
   - `Postman/Flicksy_API.postman_collection.json`
   - `Postman/Flicksy_API.postman_environment.json`
4. In the top-right environment selector in Postman, select:
   **`Flicksy API - Local Environment`**

---

### 4. Automatic JWT Token Capture & 1-Click Persona Switcher (No Manual Copy-Pasting!)

The collection includes automated Postman test scripts that extract JWT tokens on login and save them to `{{client_token}}`, `{{vendor_token}}`, and `{{admin_token}}`.

#### Step 1: Login as Client (Event Host)
- Open folder **`2. Authentication & Demo Personas`** $\to$ Click **`Login as Client`**.
- Click **Send**.
- *Result:* Returns `200 OK` with client JWT token. Postman automatically stores this into `{{client_token}}`.
- All requests in **User Profile**, **Bookings**, **Payments**, **Reviews**, and **Chat** will now authenticate automatically!

#### Step 2: Login as Vendor (Photo Booth by PB&J)
- Open folder **`2. Authentication & Demo Personas`** $\to$ Click **`Login as Vendor`**.
- Click **Send**.
- *Result:* Returns `200 OK` with vendor JWT token. Postman automatically stores this into `{{vendor_token}}`.
- All requests in **Vendor Management**, **Packages**, **Addons**, **Templates**, and **Order Tracker** will now authenticate automatically!

#### Step 3: Login as Platform Admin
- Open folder **`2. Authentication & Demo Personas`** $\to$ Click **`Login as Admin`**.
- Click **Send**.
- *Result:* Returns `200 OK` with admin JWT token. Postman automatically stores this into `{{admin_token}}`.
- All requests in **Admin Governance**, **KYC Verification Queue**, **Analytics KPIs**, and **Moderation Reports** will now authenticate automatically!

#### Step 4: 1-Click Demo Persona Switcher (Classroom Demo Helper)
- Open **`Switch Demo Persona`** (`POST /api/v1/auth/switch-demo`).
- Send body `{"persona": "pbj"}` or `{"persona": "mvn"}` or `{"persona": "admin"}` (legacy aliases like `"noir"` and `"retrosnap"` are also supported).
- *Result:* Generates a fresh JWT for that seeded account and updates the active Postman token variable dynamically.

---

### 5. Pre-Seeded Test Credentials & Studios

All accounts have pre-seeded data in `Database/seed.sql`:

| Role | Studio / Persona | Email | Password | Pre-Configured State |
|---|---|---|---|---|
| **Client** | Sarah Jenkins | `client@flicksy.com` | `password123` | Active client account eligible to book studios, pay downpayments, and review completed orders. |
| **Vendor** | Photo Booth by PB&J | `pbj@flicksy.com` | `password123` | Verified studio in Metro Manila (Studio ID: 1) with packages, add-ons, and templates. |
| **Vendor** | MVN Photostudio Photobooth | `mvn@flicksy.com` | `password123` | Verified classic & 360° photobooth studio (Studio ID: 2). |
| **Vendor** | The Flashbox | `flashbox@flicksy.com` | `password123` | Verified retro enclosed photobooth studio (Studio ID: 3). |
| **Vendor** | Selfie Booth PH | `selfiebooth@flicksy.com` | `password123` | Verified modern glam & custom template studio (Studio ID: 4). |
| **Vendor** | Good Take PH | `goodtake@flicksy.com` | `password123` | Verified event & celebration photobooth studio (Studio ID: 5). |
| **Vendor** | FOTOGRAFI MNL | `fotografi@flicksy.com` | `password123` | Verified editorial & wedding photobooth studio (Studio ID: 6). |
| **Admin** | HQ Platform Admin | `admin@flicksy.com` | `password123` | Full access to moderation, KYC vetting, user soft-deletes, and global revenue analytics. |

---

### 6. End-to-End Testing Workflow Walkthrough

Here is the recommended sequence to verify the entire system in Postman:

#### Test Group A: System Health & Public Discovery
1. **`1. System Health`** $\to$ `Health Check` (Returns `200 OK` with DB & Cloudinary status)
2. **`4. Public Marketplace`** $\to$ `List Active Categories` (Returns Weddings, Birthdays, Corporate, etc.)
3. **`4. Public Marketplace`** $\to$ `Browse Studios` (Calculates live ratings, review counts, starting prices)
4. **`4. Public Marketplace`** $\to$ `Get Studio Details` (Fetches full storefront, packages, gallery, and reviews)
5. **`4. Public Marketplace`** $\to$ `Get Studio Availability Calendar` (Calculates manual blackouts vs active booking capacity)
6. **`4. Public Marketplace`** $\to$ `Get Package Details & Quote` (Instant quote breakdown with 30% downpayment estimate)

#### Test Group B: Authentication & User Profile Management
1. **`2. Authentication`** $\to$ `Login as Client` (Captures `{{client_token}}`)
2. **`2. Authentication`** $\to$ `Get Current Profile (Me)` (Returns user identity)
3. **`3. User Profile`** $\to$ `Get Profile` & `Update Profile` (Updates name/avatar)
4. **`3. User Profile`** $\to$ `Change Password` (Bcrypt hash verification)

#### Test Group C: Vendor Catalog & Availability Control
1. **`2. Authentication`** $\to$ `Login as Vendor` (Captures `{{vendor_token}}`)
2. **`5. Vendor Management`** $\to$ `Get Studio Settings` & `Update Studio Settings` (Modifies travel fee, capacity)
3. **`5. Vendor Management`** $\to$ `List Packages`, `List Addons`, `List Templates` (Full catalog inspect)
4. **`5. Vendor Management`** $\to$ `Toggle Manual Calendar Blackout` (Toggles blackout date on vendor calendar)
5. **`5. Vendor Management`** $\to$ `Get KYC Verification History` (1:N audit trail of submissions and admin remarks)

#### Test Group D: Booking Flow & 5-Step Operational Tracker
1. **`6. Bookings`** $\to$ `Create Booking Request (Zero Upfront)` (Client creates reservation; status `'pending'`)
2. **`6. Bookings`** $\to$ `Vendor Accept Booking` (Vendor accepts; date locked in `studio_availability`; status `'approved'`)
3. **`7. Payments`** $\to$ `Pay 30% Downpayment (Direct Split)` (Client pays 30%; 90/10 split recorded; status `'confirmed'`)
4. **`6. Bookings`** $\to$ `Vendor Advance Order Stage` (Vendor advances tracker: `dispatched` $\to$ `on_site` $\to$ `completed`)
5. **`10. Verified Reviews`** $\to$ `Submit Review` (Client leaves 5-star rating on completed booking; single review enforced)
6. **`10. Verified Reviews`** $\to$ `Vendor Reply to Review` (Vendor posts public reply)

#### Test Group E: Direct Split Settlements & Financial Receipts
1. **`7. Payments`** $\to$ `Get Payment History` (Lists historical transactions with itemized 90% / 10% splits)
2. **`7. Payments`** $\to$ `Get Settlement Receipt` (Fetches full settlement receipt record)

#### Test Group F: Messaging & In-App Notifications
1. **`8. Messaging & Chat`** $\to$ `Create / Get Conversation` (Client starts thread with studio)
2. **`8. Messaging & Chat`** $\to$ `Send Message` & `Get Messages in Conversation` (Sends text and attachments)
3. **`9. Notifications`** $\to$ `Get Notifications Feed` & `Mark All Notifications as Read` (Clickable action URLs)

#### Test Group G: Content Moderation & Admin Governance
1. **`11. Content Moderation`** $\to$ `Submit Moderation Report` (User flags content with screenshot evidence)
2. **`11. Content Moderation`** $\to$ `Admin KPI Dashboard` (Live metrics: GMV, 10% Take-rate, Users, Studios)
3. **`11. Content Moderation`** $\to$ `Admin KYC Verification Queue` & `Admin Review KYC Application` (Approve/Reject with remarks)
4. **`11. Content Moderation`** $\to$ `Admin List Users` & `Admin Update User Status` (Soft-delete or suspend user)
5. **`11. Content Moderation`** $\to$ `Admin Moderation Queue` & `Admin Resolve Moderation Report` (Action flagged reports)

#### Test Group H: Cloudinary Media Uploads
1. **`12. Cloudinary Media Uploads`** $\to$ `Upload Single Image` (Uploads file $\le 5\text{MB}$, returns CDN URL & `public_id`)
2. **`12. Cloudinary Media Uploads`** $\to$ `Delete Image from Cloudinary` (Destroys asset via `public_id`)

---

### 7. Automated Test Suite (CLI)

You can run the complete automated test suite anytime directly from PowerShell:

```powershell
python Backend/test_all_endpoints.py
```

Expected result:
```text
=================================================================
TEST SUMMARY: 45 / 45 Passed (100.0%)
ALL ENDPOINTS VERIFIED & WORKING PERFECTLY!
=================================================================
```
