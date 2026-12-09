import uuid
from decimal import Decimal
from datetime import datetime
from flask import request
from app.blueprints.payments import payments_bp
from app.config import Config
from app.db import get_db_cursor
from app.utils.auth import token_required
from app.utils.email_helper import send_booking_notification_email
from app.utils.responses import success_response, error_response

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
# 1. Process Simulated Online Payment — 30% Downpayment or 100% Full Payment (Client Only)
# ------------------------------------------------------------
@payments_bp.route('/downpayment', methods=['POST'])
@token_required
def pay_downpayment():
    user = request.current_user
    if user['role'] != 'client':
        return error_response("Only clients can pay booking payments.", 403)

    client_id = user['user_id']
    data = request.get_json() or {}

    booking_id = data.get('booking_id')
    payment_method = data.get('payment_method', 'simulated_card').strip()
    payment_type = (data.get('payment_type') or 'downpayment').strip().lower()

    if not booking_id:
        return error_response("booking_id is required.", 400)
    if payment_type not in ('downpayment', 'full'):
        return error_response("payment_type must be either 'downpayment' or 'full'.", 400)

    email_payload = None
    try:
        with get_db_cursor(commit=True) as cur:
            # 1. Fetch booking & lock row to prevent concurrent duplicate payments
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.studio_id, b.event_date, b.total_amount, b.status, 
                       s.vendor_id, s.studio_name, p.name AS package_name,
                       cu.email AS client_email, cu.full_name AS client_name,
                       vu.email AS vendor_email, vu.full_name AS vendor_name
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                JOIN packages p ON b.package_id = p.package_id
                JOIN users cu ON b.client_id = cu.user_id
                JOIN users vu ON s.vendor_id = vu.user_id
                WHERE b.booking_id = %s
                FOR UPDATE OF b;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("Booking not found.", 404)

            if booking['client_id'] != client_id:
                return error_response("Unauthorized: You did not place this booking.", 403)

            if booking['status'] != 'approved':
                return error_response(
                    f"Online payment can only be processed for 'approved' bookings (Studio Accepted). Current status is '{booking['status']}'.",
                    400
                )

            # Check if payment already exists
            cur.execute("SELECT payment_id FROM payments WHERE booking_id = %s AND status = 'completed';", (booking_id,))
            if cur.fetchone():
                return error_response("Payment has already been completed for this booking.", 409)

            # 2. Direct Split-Payment Math (Configured Downpayment % or 100% Full, Configured Platform Take %)
            is_full = payment_type == 'full'
            total_amount = Decimal(str(booking['total_amount']))
            dp_ratio = Decimal(str(Config.DOWNPAYMENT_PERCENTAGE))
            comm_ratio = Decimal(str(Config.PLATFORM_COMMISSION_RATE))
            charge_amount = total_amount if is_full else round(total_amount * dp_ratio, 2)
            remaining_balance = Decimal('0.00') if is_full else (total_amount - charge_amount)
            commission_rate = round(comm_ratio * Decimal('100'), 2)
            commission_amount = round(charge_amount * comm_ratio, 2)
            net_vendor_earnings = charge_amount - commission_amount

            ref_prefix = "FLK-FULL" if is_full else "FLK-PAY"
            ref_code = f"{ref_prefix}-{uuid.uuid4().hex[:8].upper()}"
            receipt_url = f"/api/v1/payments/receipt/{booking_id}"

            # 3. Insert Payment Record
            cur.execute("""
                INSERT INTO payments (booking_id, amount, payment_type, payment_method, reference_number, status, paid_at)
                VALUES (%s, %s, %s, %s, %s, 'completed', NOW())
                RETURNING *;
            """, (booking_id, charge_amount, payment_type, payment_method, ref_code))
            payment_record = cur.fetchone()

            # 4. Insert Commission Split Ledger Record
            cur.execute("""
                INSERT INTO commissions (
                    booking_id, vendor_id, commission_rate, commission_amount, 
                    net_vendor_earnings, settlement_status, settlement_receipt_url, settled_at
                )
                VALUES (%s, %s, %s, %s, %s, 'settled', %s, NOW())
                RETURNING *;
            """, (booking_id, booking['vendor_id'], commission_rate, commission_amount, 
                  net_vendor_earnings, receipt_url))
            commission_record = cur.fetchone()

            # 5. Advance booking to 'confirmed'
            cur.execute("UPDATE bookings SET status = 'confirmed' WHERE booking_id = %s RETURNING status;", (booking_id,))

            # 6. Notifications
            vendor_msg = (
                f"Full payment received! 100% (₱{float(charge_amount):,.2f}) paid online for Booking #{booking_id}. Your net allocation: ₱{float(net_vendor_earnings):,.2f}."
                if is_full
                else f"Payment received! 30% Downpayment (₱{float(charge_amount):,.2f}) paid for Booking #{booking_id}. Your net allocation: ₱{float(net_vendor_earnings):,.2f}."
            )
            client_msg = (
                f"Your full payment of ₱{float(charge_amount):,.2f} has been confirmed! Booking #{booking_id} is paid in full and locked in."
                if is_full
                else f"Your 30% downpayment of ₱{float(charge_amount):,.2f} has been confirmed! Booking #{booking_id} is officially locked in."
            )

            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'payment', %s, %s, %s);
            """, (booking['vendor_id'], vendor_msg, booking_id, f"/vendor/bookings/{booking_id}"))

            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'payment', %s, %s, %s);
            """, (client_id, client_msg, booking_id, f"/client/bookings/{booking_id}"))

            email_payload = {
                'client_email': booking['client_email'],
                'client_name': booking['client_name'],
                'vendor_email': booking['vendor_email'],
                'vendor_name': booking['vendor_name'],
                'studio_name': booking['studio_name'],
                'package_name': booking['package_name'],
                'event_date': str(booking['event_date']),
                'total_amount': float(total_amount),
                'client_msg': client_msg,
                'vendor_msg': vendor_msg,
            }

        # QA-09: Dispatch async payment confirmation emails to client & vendor
        if email_payload:
            send_booking_notification_email(
                to_email=email_payload['client_email'],
                recipient_name=email_payload['client_name'],
                event_type='payment_confirmed',
                booking_id=booking_id,
                studio_name=email_payload['studio_name'],
                package_name=email_payload['package_name'],
                event_date=email_payload['event_date'],
                total_amount=email_payload['total_amount'],
                custom_message=email_payload['client_msg'],
                portal='client',
            )
            send_booking_notification_email(
                to_email=email_payload['vendor_email'],
                recipient_name=email_payload['vendor_name'],
                event_type='payment_confirmed',
                booking_id=booking_id,
                studio_name=email_payload['studio_name'],
                package_name=email_payload['package_name'],
                event_date=email_payload['event_date'],
                total_amount=email_payload['total_amount'],
                custom_message=email_payload['vendor_msg'],
                portal='vendor',
            )

        success_msg = (
            "Full payment completed successfully. Booking is now confirmed and paid in full!"
            if is_full
            else "30% Downpayment completed successfully. Booking is now confirmed!"
        )
        return success_response({
            "booking_id": booking_id,
            "status": "confirmed",
            "payment_type": payment_type,
            "payment": _format_row(payment_record),
            "split_breakdown": {
                "contract_total": float(total_amount),
                "amount_paid": float(charge_amount),
                "downpayment_paid_30_percent": float(charge_amount),
                "remaining_balance": float(remaining_balance),
                "remaining_balance_70_percent": float(remaining_balance),
                "platform_commission_10_percent": float(commission_amount),
                "net_vendor_allocation_90_percent": float(net_vendor_earnings)
            },
            "settlement_receipt": {
                "receipt_url": receipt_url,
                "reference_number": ref_code,
                "settlement_status": "settled"
            }
        }, success_msg, 200)

    except Exception as e:
        return error_response(f"Database error during payment: {str(e)}", 500)

# ------------------------------------------------------------
# 1b. Mark Remaining 70% Balance as Paid (Vendor Only)
# ------------------------------------------------------------
@payments_bp.route('/balance', methods=['POST'])
@token_required
def mark_balance_paid():
    user = request.current_user
    if user['role'] != 'vendor':
        return error_response("Only studio vendors can mark remaining balances as paid.", 403)

    vendor_id = user['user_id']
    data = request.get_json() or {}

    booking_id = data.get('booking_id')
    payment_method = (data.get('payment_method') or 'cash').strip()

    if not booking_id:
        return error_response("booking_id is required.", 400)

    email_payload = None
    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.studio_id, b.event_date, b.total_amount, b.status,
                       s.vendor_id, s.studio_name, p.name AS package_name,
                       cu.email AS client_email, cu.full_name AS client_name
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                JOIN packages p ON b.package_id = p.package_id
                JOIN users cu ON b.client_id = cu.user_id
                WHERE b.booking_id = %s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("Booking not found.", 404)
            if booking['vendor_id'] != vendor_id:
                return error_response("Unauthorized: You do not own this studio booking.", 403)
            if booking['status'] not in ('confirmed', 'dispatched', 'on_site', 'completed'):
                return error_response(
                    f"Remaining balance can only be recorded after the 30% downpayment is confirmed. Current status: '{booking['status']}'.",
                    400
                )

            # Check existing completed payments for this booking
            cur.execute("""
                SELECT payment_type, amount
                FROM payments
                WHERE booking_id = %s AND status = 'completed';
            """, (booking_id,))
            existing_payments = cur.fetchall()

            paid_types = {p['payment_type'] for p in existing_payments}
            if 'balance' in paid_types or 'full' in paid_types:
                return error_response("The remaining balance has already been marked as paid for this booking.", 409)

            total_amount = Decimal(str(booking['total_amount']))
            already_paid = sum((Decimal(str(p['amount'])) for p in existing_payments), Decimal('0.00'))
            if already_paid <= Decimal('0.00'):
                return error_response("Cannot mark balance paid before the 30% downpayment is recorded.", 400)

            balance_amount = round(total_amount - already_paid, 2)
            if balance_amount <= Decimal('0.00'):
                return error_response("Booking is already fully paid.", 409)

            # Direct Split on the remaining balance using configured platform commission rate
            comm_ratio = Decimal(str(Config.PLATFORM_COMMISSION_RATE))
            commission_rate = round(comm_ratio * Decimal('100'), 2)
            balance_commission = round(balance_amount * comm_ratio, 2)
            balance_net = balance_amount - balance_commission

            ref_code = f"FLK-BAL-{uuid.uuid4().hex[:8].upper()}"
            receipt_url = f"/api/v1/payments/receipt/{booking_id}"

            cur.execute("""
                INSERT INTO payments (booking_id, amount, payment_type, payment_method, reference_number, status, paid_at)
                VALUES (%s, %s, 'balance', %s, %s, 'completed', NOW())
                RETURNING *;
            """, (booking_id, balance_amount, payment_method, ref_code))
            payment_record = cur.fetchone()

            # Update cumulative commission record for the whole booking (90/10 split across 100%)
            cur.execute("SELECT commission_id FROM commissions WHERE booking_id = %s;", (booking_id,))
            if cur.fetchone():
                cur.execute("""
                    UPDATE commissions
                    SET commission_amount = commission_amount + %s,
                        net_vendor_earnings = net_vendor_earnings + %s,
                        settlement_status = 'settled',
                        settled_at = NOW()
                    WHERE booking_id = %s;
                """, (balance_commission, balance_net, booking_id))
            else:
                cur.execute("""
                    INSERT INTO commissions (
                        booking_id, vendor_id, commission_rate, commission_amount,
                        net_vendor_earnings, settlement_status, settlement_receipt_url, settled_at
                    )
                    VALUES (%s, %s, %s, %s, %s, 'settled', %s, NOW());
                """, (booking_id, vendor_id, commission_rate, balance_commission, balance_net, receipt_url))

            # Notify client
            balance_msg = f"Your remaining 70% balance (₱{float(balance_amount):,.2f}) for Booking #{booking_id} has been marked as paid by {booking['studio_name']}."
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'payment', %s, %s, %s);
            """, (
                booking['client_id'],
                balance_msg,
                booking_id,
                f"/client/bookings/{booking_id}"
            ))

            email_payload = {
                'email': booking['client_email'],
                'name': booking['client_name'],
                'studio_name': booking['studio_name'],
                'package_name': booking['package_name'],
                'event_date': str(booking['event_date']),
                'total_amount': float(total_amount),
                'msg': balance_msg,
            }

        if email_payload:
            send_booking_notification_email(
                to_email=email_payload['email'],
                recipient_name=email_payload['name'],
                event_type='balance_paid',
                booking_id=booking_id,
                studio_name=email_payload['studio_name'],
                package_name=email_payload['package_name'],
                event_date=email_payload['event_date'],
                total_amount=email_payload['total_amount'],
                custom_message=email_payload['msg'],
                portal='client',
            )

        return success_response({
            "booking_id": booking_id,
            "payment_status": "fully_paid",
            "payment": _format_row(payment_record),
            "split_breakdown": {
                "contract_total": float(total_amount),
                "balance_paid_70_percent": float(balance_amount),
                "platform_commission_10_percent": float(balance_commission),
                "net_vendor_allocation_90_percent": float(balance_net)
            }
        }, "Remaining 70% balance marked as paid!", 200)

    except Exception as e:
        return error_response(f"Database error recording balance payment: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Payment & Commission History (Role-Aware)
# ------------------------------------------------------------
@payments_bp.route('/history', methods=['GET'])
@token_required
def get_payment_history():
    user = request.current_user
    user_id = user['user_id']
    role = user['role']

    query = """
        SELECT 
            p.payment_id,
            p.booking_id,
            p.amount,
            p.payment_type,
            p.payment_method,
            p.reference_number,
            p.status AS payment_status,
            p.paid_at,
            b.total_amount AS booking_total,
            b.event_date,
            s.studio_name,
            COALESCE(c.commission_rate, 10.00) AS commission_rate,
            ROUND(p.amount * (COALESCE(c.commission_rate, 10.00) / 100.0), 2) AS commission_amount,
            ROUND(p.amount - ROUND(p.amount * (COALESCE(c.commission_rate, 10.00) / 100.0), 2), 2) AS net_vendor_earnings,
            COALESCE(c.settlement_status, 'settled') AS settlement_status,
            c.settlement_receipt_url
        FROM payments p
        JOIN bookings b ON p.booking_id = b.booking_id
        JOIN studios s ON b.studio_id = s.studio_id
        LEFT JOIN commissions c ON b.booking_id = c.booking_id
    """
    params = []

    if role == 'client':
        query += " WHERE b.client_id = %s"
        params.append(user_id)
    elif role == 'vendor':
        query += " WHERE s.vendor_id = %s"
        params.append(user_id)

    query += " ORDER BY p.paid_at DESC;"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            records = _format_rows(cur.fetchall())
        return success_response(records, "Payment ledger retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. View Settlement Receipt
# ------------------------------------------------------------
@payments_bp.route('/receipt/<int:booking_id>', methods=['GET'])
@token_required
def get_receipt(booking_id):
    user = request.current_user
    user_id = user['user_id']
    role = user['role']

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT 
                    b.booking_id,
                    b.client_id,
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
                    p.name AS package_name,
                    u.full_name AS client_name,
                    u.email AS client_email,
                    s.studio_name,
                    s.location AS studio_location,
                    s.logo_url AS studio_logo,
                    s.vendor_id,
                    c.commission_rate,
                    c.commission_amount,
                    c.net_vendor_earnings,
                    c.settlement_status
                FROM bookings b
                JOIN users u ON b.client_id = u.user_id
                JOIN studios s ON b.studio_id = s.studio_id
                JOIN packages p ON b.package_id = p.package_id
                LEFT JOIN commissions c ON b.booking_id = c.booking_id
                WHERE b.booking_id = %s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("No completed payment receipt found for this booking.", 404)

            # Access check
            if role == 'client' and booking['client_id'] != user_id:
                return error_response("Unauthorized.", 403)
            if role == 'vendor' and booking['vendor_id'] != user_id:
                return error_response("Unauthorized.", 403)

            # Fetch all completed payments chronologically so downpayment + 70% balance aggregate accurately
            cur.execute("""
                SELECT
                    payment_id,
                    amount,
                    payment_type,
                    payment_method,
                    reference_number,
                    status,
                    paid_at
                FROM payments
                WHERE booking_id = %s AND status = 'completed'
                ORDER BY paid_at ASC, payment_id ASC;
            """, (booking_id,))
            completed_payments = cur.fetchall()

            if not completed_payments:
                return error_response("No completed payment receipt found for this booking.", 404)

            total_amount = Decimal(str(booking['total_amount']))
            amount_paid = sum((Decimal(str(p['amount'])) for p in completed_payments), Decimal('0.00'))
            remaining_balance = max(Decimal('0.00'), total_amount - amount_paid)
            latest_payment = completed_payments[-1]

            methods = []
            for p in completed_payments:
                m = p.get('payment_method')
                if m and m not in methods:
                    methods.append(m)

            # Fetch itemized booking addons for receipt breakdown (QA-06)
            cur.execute("""
                SELECT ba.addon_id, a.name, ba.quantity, ba.price_snapshot
                FROM booking_addons ba
                JOIN addons a ON ba.addon_id = a.addon_id
                WHERE ba.booking_id = %s
                ORDER BY a.name ASC;
            """, (booking_id,))
            addons_rows = _format_rows(cur.fetchall())

            receipt = _format_row(booking)
            receipt.pop('client_id', None)
            receipt.update({
                'addons': addons_rows,
                'amount_paid': float(amount_paid),
                'remaining_balance': float(remaining_balance),
                'is_fully_paid': remaining_balance <= Decimal('0.00'),
                'payment_method': ' + '.join(methods) if methods else None,
                'reference_number': latest_payment['reference_number'],
                'paid_at': latest_payment['paid_at'].isoformat() if hasattr(latest_payment['paid_at'], 'isoformat') else latest_payment['paid_at'],
                'payment_count': len(completed_payments),
                'payments': _format_rows(completed_payments),
            })

        return success_response(receipt, "Settlement receipt retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
