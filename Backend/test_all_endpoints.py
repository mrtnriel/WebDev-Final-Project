"""
============================================================
Flicksy Backend API — Master Verification Test Suite
Runs tests across all 11 blueprints with live Neon DB and Cloudinary
Usage: python Backend/test_all_endpoints.py
============================================================
"""

import sys
import io
import time
from datetime import datetime, timedelta
from pathlib import Path
from PIL import Image

# Ensure Backend directory is in path
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app import create_app

app = create_app()
client = app.test_client()

PASS = "✓ PASS"
FAIL = "✗ FAIL"
total_tests = 0
passed_tests = 0
failed_tests = 0

def test(name, res, expected_status=200):
    global total_tests, passed_tests, failed_tests
    total_tests += 1
    actual_status = res.status_code
    if actual_status == expected_status:
        passed_tests += 1
        print(f"  {PASS} [{actual_status}] {name}", flush=True)
        return True
    else:
        failed_tests += 1
        print(f"  {FAIL} Expected [{expected_status}], got [{actual_status}] {name}", flush=True)
        try:
            print(f"        Detail: {res.get_json()}", flush=True)
        except Exception:
            print(f"        Body: {res.data[:200]}", flush=True)
        return False

print("=" * 65, flush=True)
print("       FLICKSY BACKEND API — MASTER TEST SUITE", flush=True)
print("=" * 65, flush=True)

# ============================================================
# 1. Healthcheck
# ============================================================
print("\n[1] SYSTEM HEALTHCHECK")
res = client.get('/api/v1/health')
test("Healthcheck route (/api/v1/health)", res, 200)

# ============================================================
# 2. Authentication & Demo Personas
# ============================================================
print("\n[2] AUTHENTICATION & DEMO LOGIN")
res_client = client.post('/api/v1/auth/login', json={'email': 'client@flicksy.com', 'password': 'password123'})
test("Login as Client (client@flicksy.com)", res_client, 200)
client_token = res_client.get_json()['data']['token']
client_headers = {'Authorization': f'Bearer {client_token}'}

res_vendor = client.post('/api/v1/auth/login', json={'email': 'pbj@flicksy.com', 'password': 'password123'})
test("Login as Vendor (pbj@flicksy.com)", res_vendor, 200)
vendor_token = res_vendor.get_json()['data']['token']
vendor_headers = {'Authorization': f'Bearer {vendor_token}'}

res_admin = client.post('/api/v1/auth/login', json={'email': 'admin@flicksy.com', 'password': 'password123'})
test("Login as Admin (admin@flicksy.com)", res_admin, 200)
admin_token = res_admin.get_json()['data']['token']
admin_headers = {'Authorization': f'Bearer {admin_token}'}

res = client.get('/api/v1/auth/me', headers=client_headers)
test("Fetch current user identity (GET /auth/me)", res, 200)

prev_demo_switch = app.config.get('ALLOW_DEMO_SWITCH', False)
app.config['ALLOW_DEMO_SWITCH'] = True
res = client.post('/api/v1/auth/switch-demo', json={'persona': 'mvn'})
app.config['ALLOW_DEMO_SWITCH'] = prev_demo_switch
test("Switch demo persona to MVN (POST /auth/switch-demo)", res, 200)

# ============================================================
# 3. User Profile Management
# ============================================================
print("\n[3] USER PROFILE MANAGEMENT")
res = client.get('/api/v1/users/profile', headers=client_headers)
test("Get user profile (GET /users/profile)", res, 200)

res = client.patch('/api/v1/users/profile', headers=client_headers, json={'full_name': 'Sarah Jenkins (Verified)'})
test("Update user profile name (PATCH /users/profile)", res, 200)

# ============================================================
# 4. Public Marketplace & Catalog
# ============================================================
print("\n[4] PUBLIC MARKETPLACE DISCOVERY")
res = client.get('/api/v1/marketplace/categories')
test("Get active occasion categories (GET /marketplace/categories)", res, 200)

res = client.get('/api/v1/marketplace/studios')
test("List and filter verified studios (GET /marketplace/studios)", res, 200)

res = client.get('/api/v1/marketplace/studios/1')
test("Detailed studio storefront profile (GET /marketplace/studios/1)", res, 200)

res = client.get('/api/v1/marketplace/studios/1/calendar?year=2026&month=11')
test("Studio monthly availability calendar (GET /marketplace/studios/1/calendar)", res, 200)

res = client.get('/api/v1/marketplace/packages')
test("Browse photobooth packages (GET /marketplace/packages)", res, 200)

res = client.get('/api/v1/marketplace/packages/1')
test("Package details & quote calculator (GET /marketplace/packages/1)", res, 200)

res = client.get('/api/v1/marketplace/templates')
test("Photostrip template gallery (GET /marketplace/templates)", res, 200)

# ============================================================
# 5. Vendor Storefront & Catalog Management
# ============================================================
print("\n[5] VENDOR DASHBOARD & CATALOG")
res = client.get('/api/v1/vendor/studio', headers=vendor_headers)
test("Vendor gets own studio profile (GET /vendor/studio)", res, 200)

res = client.put('/api/v1/vendor/studio', headers=vendor_headers, json={'operating_hours': '09:00 AM - 11:30 PM'})
test("Vendor updates studio settings (PUT /vendor/studio)", res, 200)

res = client.get('/api/v1/vendor/packages', headers=vendor_headers)
test("Vendor lists own packages (GET /vendor/packages)", res, 200)

res = client.get('/api/v1/vendor/addons', headers=vendor_headers)
test("Vendor lists add-ons (GET /vendor/addons)", res, 200)

res = client.get('/api/v1/vendor/templates', headers=vendor_headers)
test("Vendor lists photostrip templates (GET /vendor/templates)", res, 200)

tomorrow_str = (datetime.now() + timedelta(days=20)).strftime('%Y-%m-%d')
res = client.post('/api/v1/vendor/availability/toggle-block', headers=vendor_headers, json={'date': tomorrow_str, 'reason': 'Maintenance day'})
test("Vendor toggles manual calendar blackout (POST /vendor/availability/toggle-block)", res, 200)

res = client.get('/api/v1/vendor/verification', headers=vendor_headers)
test("Vendor checks KYC verification history (GET /vendor/verification)", res, 200)

# ============================================================
# 6. End-to-End Booking & 5-Step Operational Lifecycle
# ============================================================
print("\n[6] END-TO-END BOOKING & 5-STEP LIFECYCLE TRACKER")
# Generate unique future date to avoid collision with previous test runs
days_offset = 30 + (int(time.time() * 1000) % 300)
event_target_date = (datetime.now() + timedelta(days=days_offset)).strftime('%Y-%m-%d')

# Step 1: Client submits request (Zero Upfront Charge)
res_booking = client.post('/api/v1/bookings', headers=client_headers, json={
    'studio_id': 1,
    'package_id': 1,
    'template_id': 1,
    'event_date': event_target_date,
    'event_time': '18:00',
    'event_location': 'BGC Shangri-La Grand Ballroom, Taguig',
    'event_details': 'College Graduation celebration booth',
    'addons': [{'addon_id': 1, 'quantity': 1}]
})
test("Client creates booking reservation (POST /bookings)", res_booking, 201)
booking_id = res_booking.get_json()['data']['booking_id']

# View booking
res = client.get(f'/api/v1/bookings/{booking_id}', headers=client_headers)
test(f"Fetch booking #{booking_id} details (GET /bookings/{booking_id})", res, 200)

# Step 2: Vendor accepts booking (locks date)
res_accept = client.patch(f'/api/v1/bookings/{booking_id}/accept', headers=vendor_headers)
test(f"Vendor accepts booking #{booking_id} (PATCH /bookings/{booking_id}/accept)", res_accept, 200)

# Step 3: Client pays 30% Downpayment (Unlocks & Confirms)
res_pay = client.post('/api/v1/payments/downpayment', headers=client_headers, json={
    'booking_id': booking_id,
    'payment_method': 'simulated_card'
})
test("Client pays simulated 30% downpayment (POST /payments/downpayment)", res_pay, 200)

# Step 4: Vendor advances tracker to 'dispatched'
res_dispatch = client.patch(f'/api/v1/bookings/{booking_id}/tracker', headers=vendor_headers, json={'next_stage': 'dispatched'})
test("Vendor advances order to DISPATCHED (PATCH /bookings/tracker)", res_dispatch, 200)

# Step 5: Vendor advances tracker to 'on_site'
res_onsite = client.patch(f'/api/v1/bookings/{booking_id}/tracker', headers=vendor_headers, json={'next_stage': 'on_site'})
test("Vendor advances order to ON-SITE (PATCH /bookings/tracker)", res_onsite, 200)

# Settle remaining 70% balance before completing (QA-02)
res_bal = client.post('/api/v1/payments/balance', headers=vendor_headers, json={
    'booking_id': booking_id,
    'payment_method': 'cash'
})
test("Vendor marks remaining 70% balance as paid (POST /payments/balance)", res_bal, 200)

# Completed: Vendor completes event
res_completed = client.patch(f'/api/v1/bookings/{booking_id}/tracker', headers=vendor_headers, json={'next_stage': 'completed'})
test("Vendor marks order as COMPLETED (PATCH /bookings/tracker)", res_completed, 200)

# ============================================================
# 7. Payments Ledger & Settlement Receipts
# ============================================================
print("\n[7] PAYMENTS & DIRECT SPLIT SETTLEMENT LEDGER")
res = client.get('/api/v1/payments/history', headers=client_headers)
test("Client views payment history (GET /payments/history)", res, 200)

res = client.get(f'/api/v1/payments/receipt/{booking_id}', headers=client_headers)
test(f"View direct split settlement receipt (GET /payments/receipt/{booking_id})", res, 200)

# ============================================================
# 8. Verified Reviews & Ratings
# ============================================================
print("\n[8] VERIFIED REVIEWS & RATINGS")
res_rev = client.post('/api/v1/reviews', headers=client_headers, json={
    'booking_id': booking_id,
    'rating': 5,
    'comment': 'Exceptional service! The prints were instant and high-definition.'
})
test("Client leaves 5-star review on completed booking (POST /reviews)", res_rev, 201)
review_id = res_rev.get_json()['data']['review_id']

res_reply = client.post(f'/api/v1/reviews/{review_id}/reply', headers=vendor_headers, json={
    'reply': 'Thank you Sarah! It was our pleasure to serve your graduation!'
})
test("Vendor replies publicly to review (POST /reviews/reply)", res_reply, 200)

# ============================================================
# 9. In-Platform Messaging & Notifications
# ============================================================
print("\n[9] IN-PLATFORM MESSAGING & NOTIFICATIONS")
res_conv = client.post('/api/v1/conversations', headers=client_headers, json={'studio_id': 1})
test("Client initiates conversation with Studio 1 (POST /conversations)", res_conv, 200)
conv_id = res_conv.get_json()['data']['conversation_id']

res_msg = client.post(f'/api/v1/conversations/{conv_id}/messages', headers=client_headers, json={'body': 'Hi Lumina! What time will your team arrive for setup?'})
test("Client sends chat message (POST /conversations/messages)", res_msg, 201)

res_msgs = client.get(f'/api/v1/conversations/{conv_id}/messages', headers=vendor_headers)
test("Vendor fetches chat message history (GET /conversations/messages)", res_msgs, 200)

res_notifs = client.get('/api/v1/notifications', headers=client_headers)
test("Client fetches notification feed (GET /notifications)", res_notifs, 200)

res_read_all = client.patch('/api/v1/notifications/mark-all-read', headers=client_headers)
test("Client marks all notifications as read (PATCH /notifications/mark-all-read)", res_read_all, 200)

# ============================================================
# 10. Content Moderation & Platform Admin Governance
# ============================================================
print("\n[10] CONTENT MODERATION & ADMIN GOVERNANCE")
res_rep = client.post('/api/v1/admin/reports/submit', headers=client_headers, json={
    'target_type': 'studio',
    'target_id': 2,
    'reason': 'Testing content moderation flagging pipeline'
})
test("User submits moderation report (POST /admin/reports/submit)", res_rep, 201)

res_kpis = client.get('/api/v1/admin/analytics/kpis', headers=admin_headers)
test("Admin fetches marketplace KPIs & GMV (GET /admin/analytics/kpis)", res_kpis, 200)

res_verifs = client.get('/api/v1/admin/verifications', headers=admin_headers)
test("Admin views vendor KYC queue (GET /admin/verifications)", res_verifs, 200)

res_users = client.get('/api/v1/admin/users', headers=admin_headers)
test("Admin lists all users with soft-delete filter (GET /admin/users)", res_users, 200)

res_mod = client.get('/api/v1/admin/moderation-reports', headers=admin_headers)
test("Admin views open moderation queue (GET /admin/moderation-reports)", res_mod, 200)

# ============================================================
# 11. Cloudinary Upload & Cleanup
# ============================================================
print("\n[11] CLOUDINARY MEDIA UPLOADS")
img = Image.new('RGB', (80, 80), color='dodgerblue')
buf = io.BytesIO()
img.save(buf, format='JPEG')
buf.seek(0)

res_up = client.post('/api/v1/uploads/image', headers=vendor_headers, data={
    'file': (buf, 'test_suite_image.jpg'),
    'folder': 'flicksy/tests'
}, content_type='multipart/form-data')
test("Upload image to Cloudinary (POST /uploads/image)", res_up, 201)

if res_up.status_code == 201:
    pub_id = res_up.get_json()['data']['public_id']
    res_del_forbidden = client.delete('/api/v1/uploads/image', headers=client_headers, json={'public_id': pub_id})
    test("Block non-owner client from deleting cloud image (DELETE /uploads/image)", res_del_forbidden, 403)
    res_del = client.delete('/api/v1/uploads/image', headers=vendor_headers, json={'public_id': pub_id})
    test("Vendor deletes uploaded image from Cloudinary (DELETE /uploads/image)", res_del, 200)

# ============================================================
# Test Summary
# ============================================================
print("\n" + "=" * 65)
print(f"TEST SUMMARY: {passed_tests} / {total_tests} Passed ({(passed_tests/total_tests)*100:.1f}%)")
if failed_tests == 0:
    print("ALL ENDPOINTS VERIFIED & WORKING PERFECTLY!")
else:
    print(f"WARNING: {failed_tests} tests failed.")
print("=" * 65)
