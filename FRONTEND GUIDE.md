# Flicksy – Frontend Developer Integration Guide
**API Version:** 1.0.0  
**Backend Base URL:** `http://localhost:5000/api/v1`  
**Authentication Standard:** JSON Web Token (JWT Bearer Token)  

This guide provides everything a frontend developer needs to build, connect, and test the user interface for **Flicksy** (Photobooth Marketplace).

---

## Table of Contents
1. [Backend Setup & Quick Start](#1-backend-setup--quick-start)
2. [API Communication Standards](#2-api-communication-standards)
3. [Authentication & Demo Persona Switcher](#3-authentication--demo-persona-switcher)
4. [Reusable Frontend API Client (`api.js`)](#4-reusable-frontend-api-client-apijs)
5. [Page-by-Page Integration Recipes](#5-page-by-page-integration-recipes)
   - [Landing Page & Public Catalog](#51-landing-page--public-marketplace)
   - [Studio Storefront & Interactive Calendar](#52-studio-storefront--calendar-booking)
   - [Booking Checkout Flow (Zero Upfront Charge)](#53-booking-checkout-flow)
   - [Client Dashboard & 5-Step Order Tracker](#54-client-dashboard--5-step-tracker)
   - [Simulated 30% Downpayment & Direct Split](#55-simulated-downpayment--split-receipts)
   - [Vendor Studio Portal & Order Fulfillment](#56-vendor-portal--order-fulfillment)
   - [In-Platform Messaging & Notifications](#57-messaging--notifications)
   - [Platform Admin Console](#58-platform-admin-console)
6. [Image & Document Upload Guide (Cloudinary)](#6-image--document-upload-guide-cloudinary)
7. [Complete API Endpoints Cheat Sheet](#7-complete-api-endpoints-cheat-sheet)

---

## 1. Backend Setup & Quick Start

Before writing frontend code, make sure the backend server is running locally:

```powershell
# Open terminal in project root
python Backend/run.py
```

Expected terminal output:
```text
[INFO] in db: Neon PostgreSQL connection pool initialized successfully.
[INFO] in cloudinary_helper: Cloudinary SDK configured successfully.
 * Running on http://127.0.0.1:5000
```

### Healthcheck Probe
Test connection in your browser or frontend console:
```text
GET http://localhost:5000/api/v1/health
```
Response:
```json
{
  "status": "success",
  "message": "Flicksy API is running smoothly.",
  "data": {
    "service": "Flicksy Backend API",
    "version": "1.0.0",
    "status": "online"
  }
}
```

---

## 2. API Communication Standards

### 2.1 Request Headers
* For standard JSON endpoints:
  ```http
  Content-Type: application/json
  Authorization: Bearer <your_stored_jwt_token>
  ```
* For image/file uploads:
  * Omit `Content-Type` (let the browser set `multipart/form-data; boundary=...` automatically).
  * Include `Authorization: Bearer <token>`.

### 2.2 Uniform Response Format
Every backend response follows a standardized schema:

#### Success (`200 OK`, `201 Created`)
```json
{
  "status": "success",
  "message": "Human readable confirmation message.",
  "data": { ... } // Or an array [ ... ]
}
```

#### Error (`400`, `401`, `403`, `404`, `409`, `500`)
```json
{
  "status": "error",
  "message": "Clear explanation of what went wrong."
}
```

> [!NOTE]
> The backend will **never** return raw HTML error pages. You can always safely call `await response.json()` without fear of parsing crashes.

---

## 3. Authentication & Demo Persona Switcher

### 3.1 Pre-Seeded Test Accounts

| Role | Persona / Studio | Email | Password | What to Test |
|---|---|---|---|---|
| **Client** | Sarah Jenkins | `client@flicksy.com` | `password123` | Browsing, booking requests, downpayments, chat, reviews |
| **Vendor** | Lumina Craft Studio | `lumina@flicksy.com` | `password123` | Storefront settings, package CRUD, calendar blackouts, accepting bookings |
| **Vendor** | Noir & White Minimalist | `noir@flicksy.com` | `password123` | Monochrome studio offerings |
| **Vendor** | RetroSnap Vintage | `retrosnap@flicksy.com` | `password123` | Vintage analog photobooth packages |
| **Admin** | HQ Platform Admin | `admin@flicksy.com` | `password123` | KYC approval, user soft-delete, moderation queue, GMV KPIs |

### 3.2 1-Click Demo Persona Switcher (For Classroom Presentations)
Instead of logging out and typing passwords, you can put a dropdown/toggle in your header to switch personas in 1 click:

```javascript
// Call POST /api/v1/auth/switch-demo
async function switchDemoPersona(personaName) {
  // personaName can be: 'client', 'vendor', 'admin', 'lumina', 'noir', 'retrosnap', 'bloom', 'neon', 'vintage'
  const res = await apiRequest('/auth/switch-demo', 'POST', { persona: personaName });
  localStorage.setItem('flicksy_token', res.data.token);
  localStorage.setItem('flicksy_user', JSON.stringify(res.data.user));
  window.location.reload(); // Refresh UI with new persona!
}
```

---

## 4. Reusable Frontend API Client (`api.js`)

Drop this helper file into your frontend (`src/services/api.js` or `js/api.js`) and use it across all pages:

```javascript
// api.js - Centralized API Service
export const BASE_URL = 'http://localhost:5000/api/v1';

export async function apiRequest(endpoint, method = 'GET', body = null, isFormData = false) {
  const token = localStorage.getItem('flicksy_token');
  const headers = {};

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const options = {
    method,
    headers,
  };

  if (body) {
    options.body = isFormData ? body : JSON.stringify(body);
  }

  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, options);
    const result = await response.json();

    if (!response.ok) {
      // Throw error with server message so frontend catch blocks can display it
      const error = new Error(result.message || 'An unexpected error occurred.');
      error.status = response.status;
      error.data = result;
      throw error;
    }

    return result;
  } catch (err) {
    console.error(`[API Error] ${method} ${endpoint}:`, err);
    throw err;
  }
}
```

---

## 5. Page-by-Page Integration Recipes

### 5.1 Landing Page & Public Marketplace

#### Fetch Occasion Categories (For Top Filter Pills)
```javascript
const res = await apiRequest('/marketplace/categories');
const categories = res.data; // [{ category_id: 1, name: "Weddings" }, ...]
```

#### Search & Filter Studios
```javascript
// Query parameters: category_id, location, search, sort_by ('rating', 'price_low', 'price_high', 'name')
const params = new URLSearchParams({
  category_id: 1,
  location: 'Taguig',
  sort_by: 'rating'
});

const res = await apiRequest(`/marketplace/studios?${params}`);
const studios = res.data;
/*
Each studio object includes:
- studio_id, studio_name, description, logo_url, cover_photo_url, location, travel_fee
- average_rating (e.g. 4.9)
- total_reviews (e.g. 18)
- starting_price (e.g. 8500.00)
- categories: [{ category_id, name }]
*/
```

#### Browse Package Catalog & Instant Quote Calculator
```javascript
// Get all packages
const res = await apiRequest('/marketplace/packages?max_price=15000&min_duration=3');
const packages = res.data;

// Get package detail with compatible add-ons and quote calculation
const detailRes = await apiRequest(`/marketplace/packages/${packageId}`);
const pkg = detailRes.data;
console.log('Inclusions:', pkg.inclusions);
console.log('Compatible Addons:', pkg.compatible_addons);
console.log('30% Downpayment Quote:', pkg.quote_preview.downpayment_30_percent);
```

---

### 5.2 Studio Storefront & Calendar Booking

#### Studio Storefront View
`GET /api/v1/marketplace/studios/:studio_id` returns the full profile:
* Main studio info & contact details.
* Portfolio gallery photos (`portfolio_images`).
* Packages & compatible add-ons.
* Available photostrip templates (`photostrip_templates`).
* Verified client reviews with vendor replies (`reviews`).

#### Live Monthly Availability Calendar
```javascript
// Call GET /api/v1/marketplace/studios/:id/calendar?year=2026&month=12
const res = await apiRequest(`/marketplace/studios/1/calendar?year=2026&month=12`);
const calendarData = res.data;

calendarData.dates.forEach(day => {
  if (day.status === 'blocked') {
    // Render as GREY / DISABLED on UI
    console.log(`Date ${day.date} is unavailable. Reason: ${day.reason}`);
  } else {
    // Render as GREEN / CLICKABLE date
    console.log(`Date ${day.date} is OPEN!`);
  }
});
```

---

### 5.3 Booking Checkout Flow

Flicksy enforces **Zero Upfront Charges** when submitting a reservation. Payment is unlocked only after the vendor reviews and accepts the request.

#### Step 1: Client Submits Booking Request
```javascript
const bookingData = {
  studio_id: 1,
  package_id: 1,
  template_id: 1,                 // Optional photostrip design
  event_date: '2026-12-25',       // YYYY-MM-DD
  event_time: '18:00',            // HH:MM
  event_location: 'Grand Ballroom, Shangri-La BGC',
  event_details: 'Entrance near freight elevator 2. 220V outlet available.',
  addons: [
    { addon_id: 1, quantity: 1 },  // Extra hour
    { addon_id: 3, quantity: 2 }   // Audio Guestbook
  ]
};

const res = await apiRequest('/bookings', 'POST', bookingData);
const booking = res.data;

alert(`Booking request submitted! Reference: ${booking.booking_id}. Zero payment due now.`);
```

---

### 5.4 Client Dashboard & 5-Step Tracker

The client dashboard visualizes the active reservation radar:

```text
[ 1. Request Sent ] ──► [ 2. Studio Accepted ] ──► [ 3. Waiting for Payment ] ──► [ 4. Dispatched ] ──► [ 5. On-Site ]
```

#### Fetch Client's Bookings
```javascript
const res = await apiRequest('/bookings');
const myBookings = res.data;

myBookings.forEach(b => {
  console.log(`Booking #${b.booking_id}: Status = ${b.status}`);
  
  if (b.status === 'approved') {
    // Show [Pay 30% Downpayment] Button!
  } else if (b.status === 'confirmed') {
    // Downpayment paid! Show tracker: Dispatched / On-Site
  } else if (b.status === 'completed' && !b.has_reviewed) {
    // Show [Leave Verified Review] Button!
  }
});
```

---

### 5.5 Simulated Downpayment & Split Receipts

When a booking is in `'approved'` status, open the **Downpayment Modal**:

```javascript
async function payDownpayment(bookingId) {
  const payload = {
    booking_id: bookingId,
    payment_method: 'simulated_card' // Or 'gcash', 'maya'
  };

  const res = await apiRequest('/payments/downpayment', 'POST', payload);
  const paymentInfo = res.data;

  /*
  paymentInfo contains:
  - gross_downpayment_amount (30% of total)
  - net_vendor_earnings (90% of downpayment)
  - platform_commission_deducted (10% flicksy commission)
  - settlement_receipt_url
  */
  alert('Downpayment confirmed! Order status updated to CONFIRMED.');
}
```

#### Download / View Settlement Receipt
```javascript
const res = await apiRequest(`/payments/receipt/${bookingId}`);
const receipt = res.data;
// Render receipt breakdown modal or downloadable voucher
```

---

### 5.6 Vendor Portal & Order Fulfillment

Logged in as a Vendor (`role = 'vendor'`):

#### Accept or Decline Requests
```javascript
// Vendor accepts: automatically locks date on calendar & unlocks client payment
await apiRequest(`/bookings/${bookingId}/accept`, 'PATCH');

// Vendor declines: date remains open
await apiRequest(`/bookings/${bookingId}/decline`, 'PATCH');
```

#### Advance the 5-Step Operational Tracker
Vendors update order progress on the day of the event:
```javascript
// When crew is en route to venue
await apiRequest(`/bookings/${bookingId}/tracker`, 'PATCH', { next_stage: 'dispatched' });

// When photobooth arrives and powers on
await apiRequest(`/bookings/${bookingId}/tracker`, 'PATCH', { next_stage: 'on_site' });

// When event ends
await apiRequest(`/bookings/${bookingId}/tracker`, 'PATCH', { next_stage: 'completed' });
```

#### Manage Calendar Blackouts
```javascript
// Toggle manual date block on or off
await apiRequest('/vendor/availability/toggle-block', 'POST', {
  date: '2026-12-31',
  reason: 'Studio equipment maintenance'
});
```

#### Vendor 4-Step KYC Verification Flow
```javascript
// Submit KYC verification documents
await apiRequest('/vendor/verification', 'POST', {
  business_name: 'Lumina Craft Studios Inc.',
  business_info: 'Specializing in glam and luxury photobooths since 2021.',
  documents: [
    { document_type: 'business_permit', file_url: permitCloudinaryUrl },
    { document_type: 'coi_insurance', file_url: insuranceCloudinaryUrl }
  ]
});
```

---

### 5.7 Messaging & Notifications

#### In-Platform Studio Chat
```javascript
// 1. Get or create conversation with Studio
const convRes = await apiRequest('/conversations', 'POST', { studio_id: 1 });
const conversationId = convRes.data.conversation_id;

// 2. Fetch message history
const msgsRes = await apiRequest(`/conversations/${conversationId}/messages`);
const messages = msgsRes.data; // [{ sender_id, body, attachment_url, sent_at }, ...]

// 3. Send message (with optional image)
await apiRequest(`/conversations/${conversationId}/messages`, 'POST', {
  body: 'Hi! Does your booth require 110V or 220V power outlets?',
  attachment_url: null
});
```

#### Notification Feed
```javascript
const res = await apiRequest('/notifications');
const notifications = res.data; // [{ notification_id, message, action_url, is_read }, ...]

// When user clicks a notification, route to action_url and mark as read:
await apiRequest(`/notifications/${notifId}/read`, 'PATCH');

// Mark all as read button:
await apiRequest('/notifications/mark-all-read', 'PATCH');
```

---

### 5.8 Platform Admin Console

Logged in as Admin (`role = 'admin'`):

#### KPI Dashboard
```javascript
const res = await apiRequest('/admin/analytics/kpis');
const kpis = res.data;
/*
Returns:
- total_users
- total_clients
- verified_studios
- active_reservations
- gross_merchandise_volume (GMV)
- total_platform_commission_revenue (10% take-rate)
*/
```

#### Vendor KYC Vetting
```javascript
// Fetch pending applications
const res = await apiRequest('/admin/verifications');

// Approve, reject, or request resubmission
await apiRequest(`/admin/verifications/${verificationId}`, 'PATCH', {
  status: 'approved', // or 'rejected', 'resubmit_required'
  admin_remarks: 'All DTI permits and insurance verified.'
});
```

#### Content Moderation Queue
```javascript
// View flagged reports
const res = await apiRequest('/admin/moderation-reports');

// Resolve or dismiss report
await apiRequest(`/admin/moderation-reports/${reportId}`, 'PATCH', {
  status: 'resolved',
  action_taken: 'Violation confirmed. Review removed.'
});
```

---

## 6. Image & Document Upload Guide (Cloudinary)

Flicksy uses **Cloudinary** for cloud media hosting. Files are uploaded via the backend which returns secure CDN URLs.

### Single Image Upload Helper
```javascript
export async function uploadImage(fileInput) {
  const file = fileInput.files[0];
  if (!file) return null;

  // Enforce frontend file size check
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image size exceeds 5MB limit.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', 'flicksy/general');

  // Call API with isFormData = true
  const res = await apiRequest('/uploads/image', 'POST', formData, true);
  return res.data; // { image_url: "https://res.cloudinary...", public_id: "flicksy/..." }
}
```

### Supported File Formats & Limits
* **Images (Avatars, Covers, Portfolios, Photostrips):** `.jpg`, `.jpeg`, `.png`, `.webp` (Max: $5\text{ MB}$).
* **KYC Documents (Permits, Insurance COI):** `.pdf`, `.jpg`, `.png` (Max: $10\text{ MB}$).

---

## 7. Complete API Endpoints Cheat Sheet

| Feature / Screen | HTTP Method | Endpoint | Required Role |
|---|:---:|---|:---:|
| **Health Check** | `GET` | `/api/v1/health` | Public |
| **Register** | `POST` | `/api/v1/auth/register` | Public |
| **Login** | `POST` | `/api/v1/auth/login` | Public |
| **Current User Profile** | `GET` | `/api/v1/auth/me` | Authenticated |
| **Switch Demo Persona** | `POST` | `/api/v1/auth/switch-demo` | Public / Dev |
| **Logout** | `POST` | `/api/v1/auth/logout` | Authenticated |
| **View Profile** | `GET` | `/api/v1/users/profile` | Authenticated |
| **Update Profile** | `PATCH` | `/api/v1/users/profile` | Authenticated |
| **Change Password** | `PATCH` | `/api/v1/users/change-password` | Authenticated |
| **Soft-Delete Account** | `DELETE` | `/api/v1/users/account` | Authenticated |
| **Occasion Categories** | `GET` | `/api/v1/marketplace/categories` | Public |
| **Browse Studios** | `GET` | `/api/v1/marketplace/studios` | Public |
| **Studio Storefront** | `GET` | `/api/v1/marketplace/studios/:id` | Public |
| **Studio Calendar** | `GET` | `/api/v1/marketplace/studios/:id/calendar` | Public |
| **Browse Packages** | `GET` | `/api/v1/marketplace/packages` | Public |
| **Package Details & Quote**| `GET` | `/api/v1/marketplace/packages/:id` | Public |
| **Photostrip Gallery** | `GET` | `/api/v1/marketplace/templates` | Public |
| **Upload Single Image** | `POST` | `/api/v1/uploads/image` | Authenticated |
| **Upload Bulk Portfolio** | `POST` | `/api/v1/uploads/portfolio` | Vendor |
| **Upload KYC Document** | `POST` | `/api/v1/uploads/document` | Vendor |
| **Delete Cloud Image** | `DELETE` | `/api/v1/uploads/image` | Authenticated |
| **Vendor Studio Settings** | `GET` / `PUT` | `/api/v1/vendor/studio` | Vendor |
| **Vendor Packages CRUD** | `GET`/`POST`/`PUT`/`DELETE` | `/api/v1/vendor/packages` | Vendor |
| **Vendor Add-ons CRUD** | `GET`/`POST`/`PUT`/`DELETE` | `/api/v1/vendor/addons` | Vendor |
| **Vendor Templates CRUD** | `GET`/`POST`/`DELETE` | `/api/v1/vendor/templates` | Vendor |
| **Toggle Calendar Blackout**| `POST` | `/api/v1/vendor/availability/toggle-block` | Vendor |
| **Vendor KYC Status/Submit**| `GET` / `POST` | `/api/v1/vendor/verification` | Vendor |
| **Submit Booking Request** | `POST` | `/api/v1/bookings` | Client |
| **List User Bookings** | `GET` | `/api/v1/bookings` | Authenticated |
| **Booking Details** | `GET` | `/api/v1/bookings/:id` | Authenticated |
| **Accept Booking** | `PATCH` | `/api/v1/bookings/:id/accept` | Vendor |
| **Decline Booking** | `PATCH` | `/api/v1/bookings/:id/decline` | Vendor |
| **Advance Order Stage** | `PATCH` | `/api/v1/bookings/:id/tracker` | Vendor |
| **Cancel Booking** | `PATCH` | `/api/v1/bookings/:id/cancel` | Authenticated |
| **Pay 30% Downpayment** | `POST` | `/api/v1/payments/downpayment` | Client |
| **Payment Ledger** | `GET` | `/api/v1/payments/history` | Authenticated |
| **Settlement Receipt** | `GET` | `/api/v1/payments/receipt/:id` | Authenticated |
| **Conversations List** | `GET` | `/api/v1/conversations` | Authenticated |
| **Start / Open Thread** | `POST` | `/api/v1/conversations` | Client |
| **Fetch Messages** | `GET` | `/api/v1/conversations/:id/messages` | Authenticated |
| **Send Message** | `POST` | `/api/v1/conversations/:id/messages` | Authenticated |
| **Notifications Feed** | `GET` | `/api/v1/notifications` | Authenticated |
| **Mark Notification Read** | `PATCH` | `/api/v1/notifications/:id/read` | Authenticated |
| **Mark All Read** | `PATCH` | `/api/v1/notifications/mark-all-read` | Authenticated |
| **Submit Review** | `POST` | `/api/v1/reviews` | Client |
| **Vendor Reply Review** | `POST` | `/api/v1/reviews/reply` | Vendor |
| **Submit Abuse Report** | `POST` | `/api/v1/admin/reports/submit` | Authenticated |
| **Admin KPI Dashboard** | `GET` | `/api/v1/admin/analytics/kpis` | Admin |
| **Admin KYC Queue** | `GET` / `PATCH` | `/api/v1/admin/verifications` | Admin |
| **Admin Users Directory** | `GET` / `PATCH` | `/api/v1/admin/users` | Admin |
| **Admin Moderation Queue** | `GET` / `PATCH` | `/api/v1/admin/moderation-reports` | Admin |
