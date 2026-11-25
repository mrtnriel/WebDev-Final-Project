from flask import request
from app.blueprints.notifications import notifications_bp
from app.db import get_db_cursor
from app.utils.auth import token_required
from app.utils.responses import success_response, error_response

def _format_row(row):
    if not row:
        return row
    d = dict(row)
    for k, v in d.items():
        if hasattr(v, 'isoformat'):
            d[k] = v.isoformat()
    return d

def _format_rows(rows):
    return [_format_row(r) for r in rows]

# ------------------------------------------------------------
# 1. Get Notification Feed
# ------------------------------------------------------------
@notifications_bp.route('', methods=['GET'])
@token_required
def get_notifications():
    user_id = request.current_user['user_id']
    unread_only = request.args.get('unread_only', 'false').lower() == 'true'

    query = """
        SELECT notification_id, user_id, type, message, reference_id, action_url, is_read, created_at
        FROM notifications
        WHERE user_id = %s
    """
    params = [user_id]

    if unread_only:
        query += " AND is_read = FALSE"

    query += " ORDER BY created_at DESC LIMIT 50;"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            notifs = _format_rows(cur.fetchall())
        return success_response(notifs, "Notifications retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Mark Single Notification as Read
# ------------------------------------------------------------
@notifications_bp.route('/<int:notification_id>/read', methods=['PATCH'])
@token_required
def mark_read(notification_id):
    user_id = request.current_user['user_id']
    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE notifications 
                SET is_read = TRUE 
                WHERE notification_id = %s AND user_id = %s 
                RETURNING notification_id, is_read;
            """, (notification_id, user_id))
            updated = cur.fetchone()
            if not updated:
                return error_response("Notification not found.", 404)
        return success_response(_format_row(updated), "Notification marked as read.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Mark All Notifications as Read
# ------------------------------------------------------------
@notifications_bp.route('/mark-all-read', methods=['PATCH'])
@token_required
def mark_all_read():
    user_id = request.current_user['user_id']
    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE notifications 
                SET is_read = TRUE 
                WHERE user_id = %s AND is_read = FALSE;
            """, (user_id,))
        return success_response(None, "All notifications marked as read.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
