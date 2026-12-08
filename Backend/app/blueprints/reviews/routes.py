from datetime import datetime
from flask import request
from app.blueprints.reviews import reviews_bp
from app.db import get_db_cursor
from app.utils.auth import token_required, require_role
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
# 1. Get All Reviews for a Studio
# ------------------------------------------------------------
@reviews_bp.route('/studio/<int:studio_id>', methods=['GET'])
def get_studio_reviews(studio_id):
    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT 
                    r.review_id,
                    r.booking_id,
                    r.rating,
                    r.comment,
                    r.vendor_reply,
                    r.created_at,
                    r.updated_at,
                    u.full_name AS client_name,
                    u.profile_pic_url AS client_avatar
                FROM reviews r
                JOIN users u ON r.client_id = u.user_id
                WHERE r.studio_id = %s
                ORDER BY r.created_at DESC;
            """, (studio_id,))
            reviews = _format_rows(cur.fetchall())
        return success_response(reviews, "Reviews fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Submit Review for a Completed Booking (Client Only)
# ------------------------------------------------------------
@reviews_bp.route('', methods=['POST'])
@token_required
def create_review():
    user = request.current_user
    if user['role'] != 'client':
        return error_response("Only clients can submit reviews.", 403)

    client_id = user['user_id']
    data = request.get_json() or {}

    booking_id = data.get('booking_id')
    rating = data.get('rating')
    comment = data.get('comment', '').strip()

    if not booking_id or rating is None:
        return error_response("booking_id and rating (1-5) are required.", 400)

    try:
        rating_int = int(rating)
        if rating_int < 1 or rating_int > 5:
            return error_response("Rating must be an integer between 1 and 5.", 400)
    except (ValueError, TypeError):
        return error_response("Rating must be a valid integer between 1 and 5.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            # 1. Verify booking exists, belongs to client, and is 'completed'
            cur.execute("""
                SELECT b.booking_id, b.client_id, b.studio_id, b.status, s.vendor_id, s.studio_name
                FROM bookings b
                JOIN studios s ON b.studio_id = s.studio_id
                WHERE b.booking_id = %s;
            """, (booking_id,))
            booking = cur.fetchone()

            if not booking:
                return error_response("Booking not found.", 404)
            if booking['client_id'] != client_id:
                return error_response("Unauthorized: You did not place this booking.", 403)
            if booking['status'] != 'completed':
                return error_response(f"You can only review bookings that are 'completed'. Current status: '{booking['status']}'.", 400)

            # 2. Enforce strictly ONE review per booking
            cur.execute("SELECT review_id FROM reviews WHERE booking_id = %s;", (booking_id,))
            if cur.fetchone():
                return error_response("You have already submitted a review for this booking.", 409)

            # 3. Insert review
            cur.execute("""
                INSERT INTO reviews (booking_id, client_id, studio_id, rating, comment, created_at, updated_at)
                VALUES (%s, %s, %s, %s, %s, NOW(), NOW())
                RETURNING *;
            """, (booking_id, client_id, booking['studio_id'], rating_int, comment))
            new_review = _format_row(cur.fetchone())

            # 4. Notify studio vendor
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'booking', %s, %s, %s);
            """, (booking['vendor_id'], 
                  f"New {rating_int}-star customer review from {user.get('full_name')} for {booking['studio_name']}!", 
                  new_review['review_id'], f"/vendor/reviews"))

        return success_response(new_review, "Review submitted successfully.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Edit Existing Review (Client Only)
# ------------------------------------------------------------
@reviews_bp.route('/<int:review_id>', methods=['PATCH'])
@token_required
def edit_review(review_id):
    client_id = request.current_user['user_id']
    data = request.get_json() or {}

    rating = data.get('rating')
    comment = data.get('comment')

    if rating is None and comment is None:
        return error_response("Provide rating or comment to update.", 400)

    rating_int = None
    if rating is not None:
        try:
            rating_int = int(rating)
            if rating_int < 1 or rating_int > 5:
                raise ValueError
        except (ValueError, TypeError):
            return error_response("Rating must be an integer between 1 and 5.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("SELECT client_id FROM reviews WHERE review_id = %s;", (review_id,))
            rev = cur.fetchone()
            if not rev:
                return error_response("Review not found.", 404)
            if rev['client_id'] != client_id:
                return error_response("Unauthorized to edit this review.", 403)

            cur.execute("""
                UPDATE reviews
                SET 
                    rating = COALESCE(%s, rating),
                    comment = COALESCE(%s, comment),
                    updated_at = NOW()
                WHERE review_id = %s
                RETURNING *;
            """, (rating_int, comment, review_id))
            updated = _format_row(cur.fetchone())

        return success_response(updated, "Review updated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Vendor Reply to Review (Create or Edit)
# ------------------------------------------------------------
@reviews_bp.route('/<int:review_id>/reply', methods=['POST', 'PATCH', 'PUT'])
@require_role('vendor')
def reply_to_review(review_id):
    vendor_id = request.current_user['user_id']
    data = request.get_json() or {}
    reply = data.get('reply', '').strip()

    if not reply:
        return error_response("Reply text cannot be empty.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT r.review_id, r.client_id, r.vendor_reply, s.vendor_id 
                FROM reviews r
                JOIN studios s ON r.studio_id = s.studio_id
                WHERE r.review_id = %s;
            """, (review_id,))
            rev = cur.fetchone()

            if not rev:
                return error_response("Review not found.", 404)
            if rev['vendor_id'] != vendor_id:
                return error_response("Unauthorized: You do not own the reviewed studio.", 403)

            is_edit = bool(rev.get('vendor_reply'))

            cur.execute("""
                UPDATE reviews 
                SET vendor_reply = %s, updated_at = NOW() 
                WHERE review_id = %s 
                RETURNING *;
            """, (reply, review_id))
            updated = _format_row(cur.fetchone())

            # Notify client only on initial reply (not on subsequent edits)
            if not is_edit:
                cur.execute("""
                    INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                    VALUES (%s, 'booking', 'The studio operator replied to your review!', %s, '/client/reviews');
                """, (rev['client_id'], review_id))

        msg = "Vendor reply updated successfully." if is_edit else "Vendor reply posted successfully."
        return success_response(updated, msg)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
