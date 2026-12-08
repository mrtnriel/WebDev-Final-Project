import re
from decimal import Decimal
from datetime import datetime, date
from flask import request
from app.blueprints.bookings import bookings_bp
from app.config import Config
from app.db import get_db_cursor
from app.utils.auth import token_required, require_role
from app.utils.responses import success_response, error_response

def _normalize_ph_mobile(raw_phone):
    """Validate and normalize Philippine mobile numbers to 09XXXXXXXXX."""
    cleaned = re.sub(r'[\s\-().]+', '', (raw_phone or '').strip())
    if re.match(r'^09\d{9}$', cleaned):
        return cleaned
    if re.match(r'^\+639\d{9}$', cleaned):
        return '0' + cleaned[3:]
    if re.match(r'^639\d{9}$', cleaned):
        return '0' + cleaned[2:]
    return None

def _format_row(row):
    if not row:
        return row
    d = dict(row)
    for k, v in d.items():
        if isinstance(v, Decimal):
            d[k] = float(v)
        elif hasattr(v, 'isoformat'):
            d[k] = v.isoformat()
    return d

def _format_rows(rows):
    return [_format_row(r) for r in rows]

# ------------------------------------------------------------
# 1. Create Reservation Request (Zero Upfront Charge)
# ------------------------------------------------------------
@bookings_bp.route('', methods=['POST'])
@token_required
def create_booking():
    user = request.current_user
    if user['role'] != 'client':
        return error_response("Only clients can place booking reservations.", 403)

    client_id = user['user_id']
    data = request.get_json(silent=True) or {}

    studio_id = data.get('studio_id')
    package_id = data.get('package_id')
    template_id = data.get('template_id')
    event_date_str = data.get('event_date', '').strip()
    event_time_str = data.get('event_time', '').strip()
    event_end_time_str = (data.get('event_end_time') or '').strip()
    event_type = data.get('event_type', '').strip() or None
    event_location = data.get('event_location', '').strip()
    event_details = data.get('event_details', '').strip()
    contact_name = (data.get('contact_name') or user.get('full_name') or '').strip() or None
    raw_contact_phone = (data.get('contact_phone') or '').strip()
    contact_phone = None
    if raw_contact_phone:
        contact_phone = _normalize_ph_mobile(raw_contact_phone)
        if not contact_phone:
            return error_response("Please provide a valid Philippine mobile number (e.g. 09XXXXXXXXX or +639XXXXXXXXX).", 400)
    contact_email = (data.get('contact_email') or user.get('email') or '').strip() or None
    selected_addons = data.get('addons', [])  # list of { "addon_id": 1, "quantity": 1 }

    if not studio_id or not package_id or not event_date_str or not event_time_str or not event_location:
        return error_response("studio_id, package_id, event_date, event_time, and event_location are required.", 400)

    try:
        event_date = datetime.strptime(event_date_str, '%Y-%m-%d').date()
    except ValueError:
        return error_response("Invalid event_date format. Use YYYY-MM-DD.", 400)

    if event_date < date.today():
        return error_response("Event date cannot be in the past.", 400)

    # Normalize 12-hour time strings like "6:00 PM" into 24-hour HH:MM for PostgreSQL TIME
    parsed_time = None
    start_dt = None
    for fmt in ('%H:%M', '%H:%M:%S', '%I:%M %p'):
        try:
            start_dt = datetime.strptime(event_time_str, fmt)
            parsed_time = start_dt.strftime('%H:%M')
            break
        except ValueError:
            continue
    if not parsed_time or not start_dt:
        return error_response("Invalid event_time format. Use HH:MM or HH:MM AM/PM.", 400)
    event_time_str = parsed_time

    extra_hours_fee = Decimal('0.00')
    if event_end_time_str:
        end_dt = None
        for fmt in ('%H:%M', '%H:%M:%S', '%I:%M %p'):
            try:
                end_dt = datetime.strptime(event_end_time_str, fmt)
                break
            except ValueError:
                continue
        if not end_dt:
            return error_response("Invalid event_end_time format. Use HH:MM or HH:MM AM/PM.", 400)
        if end_dt <= start_dt:
            return error_response("Event end time must be later than start time.", 400)
        duration_hours = (end_dt - start_dt).total_seconds() / 3600.0
        if duration_hours > 6.0:
            extra_hours = Decimal(str(round(duration_hours - 6.0, 2)))
            extra_hours_fee = (extra_hours * Decimal('1500.00')).quantize(Decimal('0.01'))

    if not isinstance(selected_addons, list):
        return error_response("addons must be a list.", 400)

    normalized_addons = {}
    for item in selected_addons:
        if not isinstance(item, dict):
            return error_response("Each addon entry must be an object with addon_id and quantity.", 400)
        raw_aid = item.get('addon_id')
        raw_qty = item.get('quantity', 1)
        try:
            aid = int(raw_aid)
            qty = int(raw_qty)
        except (TypeError, ValueError):
            return error_response("Each addon must have a valid integer addon_id and quantity.", 400)
        if aid <= 0 or qty < 1:
            return error_response("addon_id must be positive and quantity must be at least 1.", 400)
        normalized_addons[aid] = normalized_addons.get(aid, 0) + qty

    try:
        with get_db_cursor(commit=True) as cur:
            # 1. Verify studio is active & lock row to serialize concurrent capacity checks
            cur.execute("SELECT studio_id, vendor_id, travel_fee, max_bookings_per_day, status FROM studios WHERE studio_id = %s FOR UPDATE;", (studio_id,))
            studio = cur.fetchone()
            if not studio or studio['status'] != 'active':
                return error_response("Selected studio is not available or does not exist.", 404)

            # 2. Check calendar availability (manual blackout)
            cur.execute("""
                SELECT availability_id FROM studio_availability 
                WHERE studio_id = %s AND date = %s AND is_available = FALSE AND booking_id IS NULL;
            """, (studio_id, event_date))
            if cur.fetchone():
                return error_response("The studio is unavailable on the selected date (manual blackout).", 409)

            # 3. Check capacity limit
            cur.execute("""
                SELECT COUNT(*) AS active_count FROM bookings
                WHERE studio_id = %s AND event_date = %s AND status NOT IN ('cancelled', 'rejected');
            """, (studio_id, event_date))
            active_count = cur.fetchone()['active_count']
            if active_count >= studio['max_bookings_per_day']:
                return error_response("The studio has reached its maximum booking capacity for this date.", 409)

            # 4. Verify package and snapshot base price
            cur.execute("SELECT package_id, price, is_active FROM packages WHERE package_id = %s AND studio_id = %s;", (package_id, studio_id))
            pkg = cur.fetchone()
            if not pkg or not pkg['is_active']:
                return error_response("Selected package is invalid or inactive.", 400)

            # 4b. Verify optional photostrip template belongs to this studio
            if template_id is not None:
                cur.execute(
                    "SELECT template_id FROM photostrip_templates WHERE template_id = %s AND studio_id = %s AND is_active = TRUE;",
                    (template_id, studio_id)
                )
                if not cur.fetchone():
                    return error_response("Selected photostrip template is invalid or does not belong to this studio.", 400)

            package_price_snapshot = Decimal(str(pkg['price']))
            travel_fee_snapshot = Decimal(str(studio['travel_fee'] or 0.00))
            total_amount = package_price_snapshot + travel_fee_snapshot + extra_hours_fee

            # 5. Insert primary booking record
            cur.execute("""
                INSERT INTO bookings (
                    client_id, studio_id, package_id, template_id, 
                    event_date, event_time, event_type, event_location, event_details,
                    contact_name, contact_phone, contact_email,
                    package_price_snapshot, travel_fee_snapshot, total_amount, 
                    status, created_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'pending', NOW())
                RETURNING *;
            """, (client_id, studio_id, package_id, template_id, event_date, event_time_str,
                  event_type, event_location, event_details,
                  contact_name, contact_phone, contact_email,
                  package_price_snapshot, travel_fee_snapshot, total_amount))
            new_booking = cur.fetchone()
            booking_id = new_booking['booking_id']

            # 6. Process and snapshot deduplicated add-ons
            addons_total = Decimal('0.00')
            saved_addons = []
            for aid, qty in normalized_addons.items():
                cur.execute("SELECT price, is_active, name FROM addons WHERE addon_id = %s AND studio_id = %s;", (aid, studio_id))
                addon_record = cur.fetchone()
                if addon_record and addon_record['is_active']:
                    price_snap = Decimal(str(addon_record['price']))
                    cur.execute("""
                        INSERT INTO booking_addons (booking_id, addon_id, quantity, price_snapshot)
                        VALUES (%s, %s, %s, %s);
                    """, (booking_id, aid, qty, price_snap))
                    addons_total += (price_snap * qty)
                    saved_addons.append({"addon_id": aid, "name": addon_record['name'], "quantity": qty, "price_snapshot": float(price_snap)})

            # Update total amount including addons
            if addons_total > 0:
                total_amount += addons_total
                cur.execute("UPDATE bookings SET total_amount = %s WHERE booking_id = %s RETURNING total_amount;", (total_amount, booking_id))
                new_booking['total_amount'] = cur.fetchone()['total_amount']

            # 7. Notify Studio Vendor of incoming request
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'booking', %s, %s, %s);
            """, (studio['vendor_id'], f"New booking reservation request from {user.get('full_name')} for {event_date_str}!", 
                  booking_id, f"/vendor/bookings/{booking_id}"))

        result_data = _format_row(new_booking)
        result_data['addons'] = saved_addons
        result_data['downpayment_due_upon_acceptance'] = round(float(total_amount) * float(Config.DOWNPAYMENT_PERCENTAGE), 2)

        return success_response(result_data, "Reservation request submitted successfully. Zero upfront charge. Awaiting studio review.", 201)

    except Exception as e:
        return error_response(f"Database error while creating booking: {str(e)}", 500)

# ------------------------------------------------------------
# 2. List Bookings (Role-Aware)
# ------------------------------------------------------------
@bookings_bp.route('', methods=['GET'])
@token_required
def list_bookings():
    user = request.current_user
    user_id = user['user_id']
    role = user['role']

    query = """
        SELECT 
            b.booking_id,
            b.client_id,
            u.full_name AS client_name,
            u.email AS client_email,
            b.studio_id,
            s.studio_name,
            s.logo_url AS studio_logo,
            b.package_id,
            p.name AS package_name,
            b.event_date,
            b.event_time,
            b.event_type,
            b.event_location,
            b.contact_name,
            b.contact_phone,
            b.contact_email,
            b.package_price_snapshot,
            b.travel_fee_snapshot,
            b.total_amount,
            b.status,
            b.created_at,
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM payments pay
                    WHERE pay.booking_id = b.booking_id
                      AND pay.status = 'completed'
                      AND pay.payment_type IN ('balance', 'full')
                ) THEN 'fully_paid'
                WHEN EXISTS (
                    SELECT 1 FROM payments pay
                    WHERE pay.booking_id = b.booking_id
                      AND pay.status = 'completed'
                      AND pay.payment_type = 'downpayment'
                ) THEN 'downpayment_paid'
                ELSE 'unpaid'
            END AS payment_status,
            COALESCE(
                (
                    SELECT SUM(pay.amount)
                    FROM payments pay
                    WHERE pay.booking_id = b.booking_id AND pay.status = 'completed'
                ),
                0
            ) AS amount_paid
        FROM bookings b
        JOIN users u ON b.client_id = u.user_id
        JOIN studios s ON b.studio_id = s.studio_id
        JOIN packages p ON b.package_id = p.package_id
    """
    params = []

    if role == 'client':
        query += " WHERE b.client_id = %s"
        params.append(user_id)
    elif role == 'vendor':
        query += " WHERE s.vendor_id = %s"
        params.append(user_id)
    # Admin sees all

    query += " ORDER BY b.created_at DESC;"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            bookings = _format_rows(cur.fetchall())
        return success_response(bookings, "Bookings retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Get Single Booking Detail
# ------------------------------------------------------------
@bookings_bp.route('/<int:booking_id>', methods=['GET'])
@token_required
def get_booking_detail(booking_id):
    user = request.current_user
    user_id = user['user_id']
    role = user['role']

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT 
                    b.*,
                    u.full_name AS client_name,
                    u.email AS client_email,
                    s.studio_name,
                    s.vendor_id,
                    s.location AS studio_location,
                    s.logo_url AS studio_logo,
                    s.cover_photo_url AS studio_cover_photo,
                    p.name AS package_name,
                    p.image_url AS package_image,
                    p.duration_hours,
                    pt.name AS template_name,
                    pt.preview_url AS template_preview
                FROM bookings b
                JOIN users u ON b.client_id = u.user_id
                JOIN studios s ON b.studio_id = s.studio_id
                JOIN packages p ON b.package_id = p.package_id
                LEFT JOIN photostrip_templates pt ON b.template_id = pt.template_id
                WHERE b.booking_id = %s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response(f"Booking #{booking_id} not found.", 404)

            # Permission check
            if role == 'client' and booking['client_id'] != user_id:
                return error_response("Unauthorized access to this booking.", 403)
            if role == 'vendor' and booking['vendor_id'] != user_id:
                return error_response("Unauthorized access to this booking.", 403)

            booking_data = _format_row(booking)

            # Fetch booking addons
            cur.execute("""
                SELECT ba.addon_id, a.name, ba.quantity, ba.price_snapshot
                FROM booking_addons ba
                JOIN addons a ON ba.addon_id = a.addon_id
                WHERE ba.booking_id = %s;
            """, (booking_id,))
            booking_data['addons'] = _format_rows(cur.fetchall())

            # Fetch payment record if exists
            cur.execute("""
                SELECT payment_id, amount, payment_type, payment_method, reference_number, status, paid_at
                FROM payments
                WHERE booking_id = %s;
            """, (booking_id,))
            booking_data['payments'] = _format_rows(cur.fetchall())

        return success_response(booking_data, "Booking details retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Vendor Accepts Booking (Locks Calendar Date)
# ------------------------------------------------------------
@bookings_bp.route('/<int:booking_id>/accept', methods=['PATCH'])
@require_role('vendor')
def accept_booking(booking_id):
    user_id = request.current_user['user_id']

    try:
        with get_db_cursor(commit=True) as cur:
            # Verify vendor owns the studio and booking is pending (lock studio row for capacity safety)
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.studio_id, b.event_date, b.status,
                       s.vendor_id, s.studio_name, s.max_bookings_per_day
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                WHERE b.booking_id = %s
                FOR UPDATE OF b, s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("Booking not found.", 404)
            if booking['vendor_id'] != user_id:
                return error_response("Unauthorized: You do not own this studio.", 403)
            if booking['status'] != 'pending':
                return error_response(f"Cannot accept booking in '{booking['status']}' status.", 400)

            # Re-verify no manual blackout was added after request submission
            cur.execute("""
                SELECT availability_id FROM studio_availability
                WHERE studio_id = %s AND date = %s AND is_available = FALSE AND booking_id IS NULL;
            """, (booking['studio_id'], booking['event_date']))
            if cur.fetchone():
                return error_response("Cannot accept booking: this date is manually blocked on your calendar.", 409)

            # Re-verify accepted/active capacity on that date
            cur.execute("""
                SELECT COUNT(*) AS locked_count FROM bookings
                WHERE studio_id = %s AND event_date = %s AND booking_id != %s
                  AND status IN ('approved', 'confirmed', 'dispatched', 'on_site', 'completed');
            """, (booking['studio_id'], booking['event_date'], booking_id))
            if cur.fetchone()['locked_count'] >= booking['max_bookings_per_day']:
                return error_response("Cannot accept booking: studio daily booking capacity is already full for this date.", 409)

            # Lock date in studio_availability
            cur.execute("""
                INSERT INTO studio_availability (studio_id, booking_id, date, is_available, reason)
                VALUES (%s, %s, %s, FALSE, %s);
            """, (booking['studio_id'], booking_id, booking['event_date'], f"Reserved for Booking #{booking_id}"))

            # Update status to approved (Waiting for Payment)
            cur.execute("UPDATE bookings SET status = 'approved' WHERE booking_id = %s RETURNING status;", (booking_id,))

            # Notify Client that payment button is unlocked
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'booking', %s, %s, %s);
            """, (booking['client_id'], f"Great news! {booking['studio_name']} accepted your reservation. You can now pay the downpayment.", 
                  booking_id, f"/client/bookings/{booking_id}"))

        return success_response({"booking_id": booking_id, "status": "approved"}, "Booking accepted. Date locked and client notified to proceed with downpayment.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 5. Vendor Declines Booking
# ------------------------------------------------------------
@bookings_bp.route('/<int:booking_id>/decline', methods=['PATCH'])
@require_role('vendor')
def decline_booking(booking_id):
    user_id = request.current_user['user_id']
    data = request.get_json(silent=True) or {}
    reason = data.get('reason', 'Schedule conflict / fully booked').strip()

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.status, s.vendor_id, s.studio_name
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                WHERE b.booking_id = %s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("Booking not found.", 404)
            if booking['vendor_id'] != user_id:
                return error_response("Unauthorized.", 403)
            if booking['status'] != 'pending':
                return error_response(f"Cannot decline booking in '{booking['status']}' status.", 400)

            cur.execute("UPDATE bookings SET status = 'rejected' WHERE booking_id = %s RETURNING status;", (booking_id,))

            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'booking', %s, %s, %s);
            """, (booking['client_id'], f"Your reservation request with {booking['studio_name']} was declined. Reason: {reason}", 
                  booking_id, f"/client/bookings/{booking_id}"))

        return success_response({"booking_id": booking_id, "status": "rejected"}, "Booking declined. Client has been notified.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 6. Advance 5-Step Operational Tracker (Vendor Only)
# ------------------------------------------------------------
@bookings_bp.route('/<int:booking_id>/tracker', methods=['PATCH'])
@require_role('vendor')
def advance_tracker(booking_id):
    user_id = request.current_user['user_id']
    data = request.get_json(silent=True) or {}
    next_stage = data.get('next_stage', '').strip().lower()

    valid_stages = {'dispatched', 'on_site', 'completed'}
    if next_stage not in valid_stages:
        return error_response(f"Invalid next_stage. Allowed operational stages: {list(valid_stages)}", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.status, s.vendor_id, s.studio_name
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                WHERE b.booking_id = %s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("Booking not found.", 404)
            if booking['vendor_id'] != user_id:
                return error_response("Unauthorized: You do not own this studio.", 403)

            # Operational lifecycle sequence enforcement
            current_status = booking['status']
            allowed = False
            if current_status == 'confirmed' and next_stage == 'dispatched':
                allowed = True
                msg = f"{booking['studio_name']} booth attendants and gear are now EN ROUTE to your event venue!"
            elif current_status == 'dispatched' and next_stage == 'on_site':
                allowed = True
                msg = f"{booking['studio_name']} has arrived ON-SITE and is setting up the photobooth!"
            elif current_status == 'on_site' and next_stage == 'completed':
                allowed = True
                msg = f"Your photobooth session with {booking['studio_name']} is COMPLETED! You can now leave a verified review."

            if not allowed:
                return error_response(f"Cannot transition from '{current_status}' to '{next_stage}'. Lifecycle must follow: confirmed -> dispatched -> on_site -> completed.", 400)

            cur.execute("UPDATE bookings SET status = %s WHERE booking_id = %s RETURNING status;", (next_stage, booking_id))

            # Send milestone notification to client
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'booking', %s, %s, %s);
            """, (booking['client_id'], msg, booking_id, f"/client/bookings/{booking_id}"))

        return success_response({"booking_id": booking_id, "status": next_stage}, f"Operational tracker updated to '{next_stage}'.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 7. Cancel Booking (Releases Locked Date from Calendar)
# ------------------------------------------------------------
@bookings_bp.route('/<int:booking_id>/cancel', methods=['PATCH'])
@token_required
def cancel_booking(booking_id):
    user = request.current_user
    user_id = user['user_id']
    role = user['role']
    data = request.get_json(silent=True) or {}
    reason = data.get('reason', 'User requested cancellation').strip()

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.studio_id, b.status, s.vendor_id, s.studio_name
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                WHERE b.booking_id = %s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("Booking not found.", 404)

            # Permission check: client who booked, studio vendor, or admin
            if role == 'client' and booking['client_id'] != user_id:
                return error_response("Unauthorized.", 403)
            if role == 'vendor' and booking['vendor_id'] != user_id:
                return error_response("Unauthorized.", 403)

            if booking['status'] in ('completed', 'cancelled', 'rejected'):
                return error_response(f"Cannot cancel a booking that is already '{booking['status']}'.", 400)

            # 1. Update booking status
            cur.execute("UPDATE bookings SET status = 'cancelled' WHERE booking_id = %s RETURNING status;", (booking_id,))

            # 2. Release date lock from studio_availability
            cur.execute("DELETE FROM studio_availability WHERE booking_id = %s;", (booking_id,))

            # 3. If booking was paid, reverse payment status
            cur.execute("UPDATE payments SET status = 'refunded' WHERE booking_id = %s AND status = 'completed';", (booking_id,))
            cur.execute("UPDATE commissions SET settlement_status = 'unpaid' WHERE booking_id = %s;", (booking_id,))

            # 4. Notify counterparty
            recipient_id = booking['vendor_id'] if role == 'client' else booking['client_id']
            canceller = "Client" if role == 'client' else "Studio"
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'cancellation', %s, %s, %s);
            """, (recipient_id, f"Booking #{booking_id} was cancelled by {canceller}. Reason: {reason}. Calendar date has been released.", 
                  booking_id, f"/bookings/{booking_id}"))

        return success_response({"booking_id": booking_id, "status": "cancelled"}, "Booking cancelled. Calendar date successfully released.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
