from decimal import Decimal
from flask import request
from app.blueprints.admin import admin_bp
from app.db import get_db_cursor
from app.utils.auth import token_required, require_role
from app.utils.email_helper import send_vendor_kyc_decision_email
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
# 1. Submit Content Moderation Report (Client & Vendor Public Action)
# Accessible via /api/v1/admin/reports (or routed from /api/v1/reports)
# ------------------------------------------------------------
@admin_bp.route('/reports/submit', methods=['POST'])
@token_required
def submit_report():
    reporter_id = request.current_user['user_id']
    data = request.get_json() or {}

    target_type = data.get('target_type', '').strip().lower()
    target_id = data.get('target_id')
    reason = data.get('reason', '').strip()
    evidence_url = data.get('evidence_url', '').strip()

    valid_types = {'studio', 'user', 'image', 'review', 'message'}
    if target_type not in valid_types or not target_id or not reason:
        return error_response(f"target_type ({list(valid_types)}), target_id, and reason are required.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                INSERT INTO moderation_reports (reporter_id, target_type, target_id, reason, evidence_url, status, created_at)
                VALUES (%s, %s, %s, %s, %s, 'open', NOW())
                RETURNING *;
            """, (reporter_id, target_type, target_id, reason, evidence_url if evidence_url else None))
            new_report = _format_row(cur.fetchone())

            # Notify active platform admins of the new moderation report
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                SELECT user_id, 'moderation', %s, %s, '/admin/moderation'
                FROM users
                WHERE role = 'admin' AND account_status = 'active';
            """, (f"New moderation report filed against {target_type} #{target_id}: {reason[:120]}", new_report['report_id']))

        return success_response(new_report, "Report submitted successfully. Platform administrators will review it.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Admin Dashboard & Marketplace KPIs
# ------------------------------------------------------------
@admin_bp.route('/analytics/kpis', methods=['GET'])
@require_role('admin')
def get_admin_kpis():
    try:
        with get_db_cursor() as cur:
            # Users counts
            cur.execute("SELECT COUNT(*) AS total_users FROM users WHERE account_status = 'active';")
            total_users = cur.fetchone()['total_users']

            cur.execute("SELECT COUNT(*) AS total_clients FROM users WHERE role = 'client' AND account_status = 'active';")
            total_clients = cur.fetchone()['total_clients']

            cur.execute("SELECT COUNT(*) AS total_studios FROM studios WHERE status = 'active';")
            verified_studios = cur.fetchone()['total_studios']

            cur.execute("SELECT COUNT(*) AS active_bookings FROM bookings WHERE status IN ('pending', 'approved', 'confirmed', 'dispatched', 'on_site');")
            active_bookings = cur.fetchone()['active_bookings']

            # Financial KPIs
            cur.execute("SELECT COALESCE(SUM(amount), 0.00) AS total_gmv FROM payments WHERE status = 'completed';")
            gmv = float(cur.fetchone()['total_gmv'])

            cur.execute("SELECT COALESCE(SUM(commission_amount), 0.00) AS platform_revenue FROM commissions WHERE settlement_status = 'settled';")
            platform_revenue = float(cur.fetchone()['platform_revenue'])

            cur.execute("SELECT COALESCE(SUM(net_vendor_earnings), 0.00) AS net_vendor_payouts FROM commissions WHERE settlement_status = 'settled';")
            net_vendor_payouts = float(cur.fetchone()['net_vendor_payouts'])

            # Pending queues count
            cur.execute("SELECT COUNT(*) AS pending_verifications FROM vendor_verifications WHERE status = 'pending';")
            pending_verifications = cur.fetchone()['pending_verifications']

            cur.execute("SELECT COUNT(*) AS open_reports FROM moderation_reports WHERE status = 'open';")
            open_reports = cur.fetchone()['open_reports']

        return success_response({
            "metrics": {
                "total_users": total_users,
                "total_clients": total_clients,
                "verified_studios": verified_studios,
                "active_reservations": active_bookings,
                "gross_merchandise_volume": gmv,
                "platform_take_rate_revenue_10_percent": platform_revenue,
                "net_vendor_allocations_90_percent": net_vendor_payouts
            },
            "action_queues": {
                "pending_vendor_verifications": pending_verifications,
                "open_moderation_reports": open_reports
            }
        }, "Admin KPIs fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Vendor Verification Queue & Actions
# ------------------------------------------------------------
@admin_bp.route('/verifications', methods=['GET'])
@require_role('admin')
def get_verification_queue():
    status = request.args.get('status', 'pending').strip()

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT 
                    vv.verification_id,
                    vv.vendor_id,
                    u.full_name AS vendor_name,
                    u.email AS vendor_email,
                    vv.business_name,
                    vv.business_info,
                    vv.status,
                    vv.admin_remarks,
                    vv.submitted_at,
                    COALESCE(
                        JSON_AGG(DISTINCT JSONB_BUILD_OBJECT('document_id', vd.document_id, 'document_type', vd.document_type, 'file_url', vd.file_url))
                        FILTER (WHERE vd.document_id IS NOT NULL), '[]'
                    ) AS documents
                FROM vendor_verifications vv
                JOIN users u ON vv.vendor_id = u.user_id
                LEFT JOIN vendor_documents vd ON vv.verification_id = vd.verification_id
                WHERE vv.status = %s
                GROUP BY vv.verification_id, u.full_name, u.email
                ORDER BY vv.submitted_at ASC;
            """, (status,))
            queue = _format_rows(cur.fetchall())
        return success_response(queue, f"Vendor verifications with status '{status}' fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@admin_bp.route('/verifications/<int:verification_id>', methods=['PATCH'])
@require_role('admin')
def review_verification(verification_id):
    admin_id = request.current_user['user_id']
    data = request.get_json() or {}

    new_status = data.get('status', '').strip().lower()
    admin_remarks = data.get('admin_remarks', '').strip()

    valid_statuses = {'approved', 'rejected', 'resubmit_required'}
    if new_status not in valid_statuses:
        return error_response(f"Invalid status. Choose from: {list(valid_statuses)}", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE vendor_verifications
                SET 
                    status = %s,
                    admin_remarks = %s,
                    reviewed_by = %s,
                    updated_at = NOW()
                WHERE verification_id = %s
                RETURNING *;
            """, (new_status, admin_remarks, admin_id, verification_id))
            sub = cur.fetchone()

            if not sub:
                return error_response("Verification record not found.", 404)

            # If approved, activate vendor's studio
            if new_status == 'approved':
                cur.execute("UPDATE studios SET status = 'active' WHERE vendor_id = %s;", (sub['vendor_id'],))

            # Fetch vendor contact + studio name for email notification
            cur.execute("""
                SELECT u.email, u.full_name, s.studio_name
                FROM users u
                LEFT JOIN studios s ON s.vendor_id = u.user_id
                WHERE u.user_id = %s;
            """, (sub['vendor_id'],))
            vendor_contact = cur.fetchone()

            # Notify vendor in-app
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'verification', %s, %s, %s);
            """, (sub['vendor_id'], f"Your studio verification was {new_status.upper()}. Admin Remarks: {admin_remarks}", 
                  verification_id, "/vendor/verification"))

        # Send email notification (non-blocking / fail-safe)
        email_sent = False
        if vendor_contact and vendor_contact.get('email'):
            email_sent = send_vendor_kyc_decision_email(
                to_email=vendor_contact['email'],
                vendor_name=vendor_contact.get('full_name') or 'Vendor',
                studio_name=vendor_contact.get('studio_name') or sub.get('business_name') or 'Your Studio',
                status=new_status,
                admin_remarks=admin_remarks,
            )

        result_payload = _format_row(sub)
        result_payload['email_notified'] = email_sent
        return success_response(result_payload, f"Verification {new_status} successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. User Directory Management (Soft-Delete & Suspension)
# ------------------------------------------------------------
@admin_bp.route('/users', methods=['GET'])
@require_role('admin')
def list_all_users():
    role = request.args.get('role')
    status = request.args.get('status')
    search = request.args.get('search', '').strip()

    query = "SELECT user_id, full_name, email, role, email_verified, profile_pic_url, account_status, created_at, deleted_at FROM users WHERE 1=1"
    params = []

    if role:
        query += " AND role = %s"
        params.append(role)
    if status:
        query += " AND account_status = %s"
        params.append(status)
    if search:
        query += " AND (full_name ILIKE %s OR email ILIKE %s)"
        params.extend([f"%{search}%", f"%{search}%"])

    query += " ORDER BY created_at DESC;"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            users = _format_rows(cur.fetchall())
        return success_response(users, "Users retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@admin_bp.route('/users/<int:user_id>/status', methods=['PATCH'])
@require_role('admin')
def update_user_status(user_id):
    data = request.get_json() or {}
    new_status = data.get('status', '').strip().lower()

    valid_statuses = {'active', 'suspended', 'deleted'}
    if new_status not in valid_statuses:
        return error_response(f"Invalid status. Choose from: {list(valid_statuses)}", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            if new_status == 'deleted':
                cur.execute("""
                    UPDATE users 
                    SET account_status = 'deleted', deleted_at = NOW() 
                    WHERE user_id = %s 
                    RETURNING user_id, full_name, email, account_status, deleted_at;
                """, (user_id,))
            else:
                cur.execute("""
                    UPDATE users 
                    SET account_status = %s, deleted_at = NULL 
                    WHERE user_id = %s 
                    RETURNING user_id, full_name, email, account_status;
                """, (new_status, user_id))
            
            user = cur.fetchone()
            if not user:
                return error_response("User not found.", 404)

            # Cascade studio visibility when a vendor account is suspended, deleted, or reactivated
            if new_status in ('suspended', 'deleted'):
                cur.execute("UPDATE studios SET status = 'suspended' WHERE vendor_id = %s;", (user_id,))
            elif new_status == 'active':
                cur.execute("UPDATE studios SET status = 'active' WHERE vendor_id = %s AND status = 'suspended';", (user_id,))

        return success_response(_format_row(user), f"User status updated to '{new_status}'.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)


@admin_bp.route('/users/<int:user_id>', methods=['DELETE'])
@require_role('admin')
def delete_user_permanently(user_id):
    current_admin_id = request.current_user['user_id']
    if int(user_id) == int(current_admin_id):
        return error_response("You cannot permanently delete your own admin account.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("SELECT user_id, full_name, email, role FROM users WHERE user_id = %s;", (user_id,))
            target = cur.fetchone()
            if not target:
                return error_response("User not found.", 404)

            cur.execute("SELECT studio_id FROM studios WHERE vendor_id = %s;", (user_id,))
            studio_ids = [row['studio_id'] for row in cur.fetchall()]

            # Collect all bookings tied to this user as a client or via their owned studios
            if studio_ids:
                cur.execute(
                    "SELECT booking_id FROM bookings WHERE client_id = %s OR studio_id = ANY(%s);",
                    (user_id, studio_ids),
                )
            else:
                cur.execute("SELECT booking_id FROM bookings WHERE client_id = %s;", (user_id,))
            booking_ids = [row['booking_id'] for row in cur.fetchall()]

            # Remove records referencing bookings, studios, or the user without ON DELETE CASCADE
            if booking_ids:
                cur.execute("DELETE FROM reviews WHERE booking_id = ANY(%s);", (booking_ids,))
                cur.execute("DELETE FROM commissions WHERE booking_id = ANY(%s);", (booking_ids,))
                cur.execute("DELETE FROM payments WHERE booking_id = ANY(%s);", (booking_ids,))
                cur.execute("DELETE FROM booking_addons WHERE booking_id = ANY(%s);", (booking_ids,))
                cur.execute("DELETE FROM bookings WHERE booking_id = ANY(%s);", (booking_ids,))

            if studio_ids:
                cur.execute("DELETE FROM reviews WHERE client_id = %s OR studio_id = ANY(%s);", (user_id, studio_ids))
            else:
                cur.execute("DELETE FROM reviews WHERE client_id = %s;", (user_id,))

            cur.execute("DELETE FROM commissions WHERE vendor_id = %s;", (user_id,))

            cur.execute("DELETE FROM messages WHERE sender_id = %s;", (user_id,))
            if studio_ids:
                cur.execute("DELETE FROM conversations WHERE client_id = %s OR studio_id = ANY(%s);", (user_id, studio_ids))
            else:
                cur.execute("DELETE FROM conversations WHERE client_id = %s;", (user_id,))

            cur.execute("UPDATE moderation_reports SET resolved_by = NULL WHERE resolved_by = %s;", (user_id,))
            if studio_ids:
                cur.execute(
                    "DELETE FROM moderation_reports WHERE reporter_id = %s OR (target_type = 'user' AND target_id = %s) OR (target_type = 'studio' AND target_id = ANY(%s));",
                    (user_id, user_id, studio_ids),
                )
            else:
                cur.execute(
                    "DELETE FROM moderation_reports WHERE reporter_id = %s OR (target_type = 'user' AND target_id = %s);",
                    (user_id, user_id),
                )

            cur.execute("UPDATE vendor_verifications SET reviewed_by = NULL WHERE reviewed_by = %s;", (user_id,))
            cur.execute("DELETE FROM vendor_verifications WHERE vendor_id = %s;", (user_id,))

            if studio_ids:
                cur.execute("DELETE FROM studios WHERE studio_id = ANY(%s);", (studio_ids,))

            cur.execute(
                "DELETE FROM users WHERE user_id = %s RETURNING user_id, full_name, email, role;",
                (user_id,),
            )
            deleted_user = _format_row(cur.fetchone())

        return success_response(deleted_user, f"User '{deleted_user['email']}' permanently deleted.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 5. Content Moderation Queue
# ------------------------------------------------------------
@admin_bp.route('/moderation-reports', methods=['GET'])
@require_role('admin')
def get_moderation_reports():
    status = request.args.get('status', 'open').strip()

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT 
                    mr.*,
                    u.full_name AS reporter_name,
                    u.email AS reporter_email
                FROM moderation_reports mr
                JOIN users u ON mr.reporter_id = u.user_id
                WHERE mr.status = %s
                ORDER BY mr.created_at ASC;
            """, (status,))
            reports = _format_rows(cur.fetchall())
        return success_response(reports, f"Moderation reports with status '{status}' fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@admin_bp.route('/moderation-reports/<int:report_id>', methods=['PATCH'])
@require_role('admin')
def resolve_moderation_report(report_id):
    admin_id = request.current_user['user_id']
    data = request.get_json() or {}
    new_status = data.get('status', 'resolved').strip().lower()

    if new_status not in ('resolved', 'dismissed'):
        return error_response("Status must be either 'resolved' or 'dismissed'.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE moderation_reports
                SET status = %s, resolved_by = %s
                WHERE report_id = %s
                RETURNING *;
            """, (new_status, admin_id, report_id))
            rep = cur.fetchone()
            if not rep:
                return error_response("Report not found.", 404)

        return success_response(_format_row(rep), f"Report has been marked as '{new_status}'.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 6. Global Occasion Categories Management
# ------------------------------------------------------------
@admin_bp.route('/categories', methods=['GET'])
@require_role('admin')
def list_all_categories():
    try:
        with get_db_cursor() as cur:
            cur.execute("SELECT category_id, name, is_active FROM categories ORDER BY category_id ASC;")
            cats = _format_rows(cur.fetchall())
        return success_response(cats, "All occasion categories retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@admin_bp.route('/categories', methods=['POST'])
@require_role('admin')
def create_category():
    data = request.get_json(silent=True) or {}
    name = data.get('name', '').strip()

    if not name:
        return error_response("Category name is required.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("SELECT category_id FROM categories WHERE LOWER(name) = LOWER(%s);", (name,))
            if cur.fetchone():
                return error_response(f"Category '{name}' already exists.", 409)
            cur.execute("INSERT INTO categories (name, is_active) VALUES (%s, TRUE) RETURNING *;", (name,))
            new_cat = _format_row(cur.fetchone())
        return success_response(new_cat, "Category created successfully.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@admin_bp.route('/categories/<int:category_id>', methods=['PATCH'])
@require_role('admin')
def update_category(category_id):
    data = request.get_json(silent=True) or {}
    name = data.get('name')
    is_active = data.get('is_active')

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE categories 
                SET name = COALESCE(%s, name), is_active = COALESCE(%s, is_active)
                WHERE category_id = %s
                RETURNING *;
            """, (name, is_active, category_id))
            cat = cur.fetchone()
            if not cat:
                return error_response("Category not found.", 404)
        return success_response(_format_row(cat), "Category updated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)


# ------------------------------------------------------------
# 7. Payments & Simulated Refunds (Admin Governance)
# ------------------------------------------------------------
@admin_bp.route('/payments', methods=['GET'])
@require_role('admin')
def list_admin_payments():
    status_filter = request.args.get('status', 'all').strip().lower()
    search = request.args.get('search', '').strip()

    if status_filter not in ('all', 'completed', 'refunded'):
        return error_response("Invalid status filter. Choose from: ['all', 'completed', 'refunded']", 400)

    try:
        with get_db_cursor() as cur:
            query = """
                SELECT * FROM (
                    SELECT
                        b.booking_id,
                        b.status AS booking_status,
                        b.event_date,
                        b.total_amount,
                        u.full_name AS client_name,
                        u.email AS client_email,
                        s.studio_name,
                        COALESCE(SUM(p.amount), 0.00) AS amount_paid,
                        COUNT(p.payment_id) AS payment_count,
                        CASE
                            WHEN BOOL_AND(p.status = 'refunded') THEN 'refunded'
                            ELSE 'completed'
                        END AS payment_status,
                        (ARRAY_AGG(p.reference_number ORDER BY p.paid_at DESC, p.payment_id DESC))[1] AS latest_reference,
                        MAX(p.paid_at) AS latest_paid_at,
                        STRING_AGG(DISTINCT p.payment_method, ' + ') AS payment_methods,
                        COALESCE(c.commission_amount, 0.00) AS commission_amount,
                        COALESCE(c.net_vendor_earnings, 0.00) AS net_vendor_earnings,
                        COALESCE(c.settlement_status, 'unpaid') AS settlement_status
                    FROM bookings b
                    JOIN users u ON b.client_id = u.user_id
                    JOIN studios s ON b.studio_id = s.studio_id
                    JOIN payments p ON p.booking_id = b.booking_id AND p.status IN ('completed', 'refunded')
                    LEFT JOIN commissions c ON c.booking_id = b.booking_id
                    GROUP BY b.booking_id, u.full_name, u.email, s.studio_name,
                             c.commission_amount, c.net_vendor_earnings, c.settlement_status
                ) ledger
                WHERE 1=1
            """
            params = []

            if status_filter in ('completed', 'refunded'):
                query += " AND ledger.payment_status = %s"
                params.append(status_filter)

            if search:
                query += """
                    AND (
                        ledger.client_name ILIKE %s
                        OR ledger.client_email ILIKE %s
                        OR ledger.studio_name ILIKE %s
                        OR ledger.latest_reference ILIKE %s
                        OR CAST(ledger.booking_id AS TEXT) = %s
                    )
                """
                like = f"%{search}%"
                params.extend([like, like, like, like, search])

            query += " ORDER BY ledger.latest_paid_at DESC NULLS LAST, ledger.booking_id DESC;"
            cur.execute(query, tuple(params))
            rows = _format_rows(cur.fetchall())

        return success_response(rows, "Payment ledger retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)


@admin_bp.route('/payments/<int:booking_id>/refund', methods=['PATCH'])
@require_role('admin')
def toggle_booking_refund(booking_id):
    data = request.get_json(silent=True) or {}
    reason = (data.get('reason') or '').strip()
    requested_refund = data.get('refunded')

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.studio_id, b.event_date, b.status,
                       s.vendor_id, s.studio_name
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                WHERE b.booking_id = %s
                FOR UPDATE OF b;
            """, (booking_id,))
            booking = cur.fetchone()
            if not booking:
                return error_response("Booking not found.", 404)

            cur.execute("""
                SELECT payment_id, amount, status
                FROM payments
                WHERE booking_id = %s AND status IN ('completed', 'refunded');
            """, (booking_id,))
            payments = cur.fetchall()
            if not payments:
                return error_response("No completed or refunded payments found for this booking.", 404)

            has_completed = any(p['status'] == 'completed' for p in payments)
            has_refunded = any(p['status'] == 'refunded' for p in payments)

            if isinstance(requested_refund, bool):
                issue_refund = requested_refund
            else:
                issue_refund = has_completed

            if issue_refund:
                if not has_completed:
                    return error_response("Payments for this booking are already refunded.", 409)

                cur.execute("""
                    UPDATE payments
                    SET status = 'refunded'
                    WHERE booking_id = %s AND status = 'completed'
                    RETURNING amount;
                """, (booking_id,))
                refunded_rows = cur.fetchall()
                refunded_total = sum((Decimal(str(r['amount'])) for r in refunded_rows), Decimal('0.00'))

                # Reverse platform/vendor commission settlement so KPIs reflect the refund
                cur.execute("""
                    UPDATE commissions
                    SET settlement_status = 'unpaid'
                    WHERE booking_id = %s;
                """, (booking_id,))

                # Cancel booking and release studio calendar date
                if booking['status'] not in ('cancelled', 'rejected'):
                    cur.execute(
                        "UPDATE bookings SET status = 'cancelled' WHERE booking_id = %s;",
                        (booking_id,),
                    )
                cur.execute(
                    "DELETE FROM studio_availability WHERE booking_id = %s AND studio_id = %s;",
                    (booking_id, booking['studio_id']),
                )

                reason_suffix = f" Reason: {reason}" if reason else ""
                cur.execute("""
                    INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                    VALUES (%s, 'payment', %s, %s, %s);
                """, (
                    booking['client_id'],
                    f"HQ Admin issued a simulated refund of ₱{float(refunded_total):,.2f} for Booking #{booking_id}. Your booking has been cancelled.{reason_suffix}",
                    booking_id,
                    f"/client/bookings/{booking_id}",
                ))
                cur.execute("""
                    INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                    VALUES (%s, 'payment', %s, %s, %s);
                """, (
                    booking['vendor_id'],
                    f"HQ Admin refunded ₱{float(refunded_total):,.2f} for Booking #{booking_id} and released {booking['event_date']} on your calendar.{reason_suffix}",
                    booking_id,
                    f"/vendor/bookings/{booking_id}",
                ))

                return success_response({
                    "booking_id": booking_id,
                    "payment_status": "refunded",
                    "booking_status": "cancelled",
                    "amount": float(refunded_total),
                }, f"Refund of ₱{float(refunded_total):,.2f} issued for Booking #{booking_id}.")

            # Revert refund -> restore completed payments, commission settlement, and booking confirmation
            if not has_refunded:
                return error_response("No refunded payments found to revert for this booking.", 409)

            cur.execute("""
                UPDATE payments
                SET status = 'completed'
                WHERE booking_id = %s AND status = 'refunded'
                RETURNING amount;
            """, (booking_id,))
            restored_rows = cur.fetchall()
            restored_total = sum((Decimal(str(r['amount'])) for r in restored_rows), Decimal('0.00'))

            cur.execute("""
                UPDATE commissions
                SET settlement_status = 'settled'
                WHERE booking_id = %s;
            """, (booking_id,))

            next_booking_status = booking['status']
            if booking['status'] == 'cancelled':
                next_booking_status = 'confirmed'
                cur.execute(
                    "UPDATE bookings SET status = 'confirmed' WHERE booking_id = %s;",
                    (booking_id,),
                )
                cur.execute(
                    "SELECT availability_id FROM studio_availability WHERE booking_id = %s AND studio_id = %s;",
                    (booking_id, booking['studio_id']),
                )
                if not cur.fetchone():
                    cur.execute("""
                        INSERT INTO studio_availability (studio_id, booking_id, date, is_available, reason)
                        VALUES (%s, %s, %s, FALSE, 'Booked (Refund Reverted)');
                    """, (booking['studio_id'], booking_id, booking['event_date']))

            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'payment', %s, %s, %s);
            """, (
                booking['client_id'],
                f"HQ Admin reverted the refund for Booking #{booking_id} (₱{float(restored_total):,.2f}). Booking status is now {next_booking_status}.",
                booking_id,
                f"/client/bookings/{booking_id}",
            ))
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'payment', %s, %s, %s);
            """, (
                booking['vendor_id'],
                f"HQ Admin reverted the refund for Booking #{booking_id} (₱{float(restored_total):,.2f}). Booking status is now {next_booking_status}.",
                booking_id,
                f"/vendor/bookings/{booking_id}",
            ))

            return success_response({
                "booking_id": booking_id,
                "payment_status": "completed",
                "booking_status": next_booking_status,
                "amount": float(restored_total),
            }, f"Refund reverted for Booking #{booking_id}.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
