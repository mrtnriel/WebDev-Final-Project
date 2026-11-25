from flask import request
from werkzeug.security import generate_password_hash, check_password_hash
from app.blueprints.users import users_bp
from app.db import get_db_cursor
from app.utils.auth import token_required
from app.utils.responses import success_response, error_response

def _sanitize_user(user_row):
    """Helper to convert user record into safe client response without password_hash."""
    user = dict(user_row)
    user.pop('password_hash', None)
    if 'created_at' in user and hasattr(user['created_at'], 'isoformat'):
        user['created_at'] = user['created_at'].isoformat()
    if 'deleted_at' in user and hasattr(user['deleted_at'], 'isoformat'):
        user['deleted_at'] = user['deleted_at'].isoformat()
    return user

# ------------------------------------------------------------
# 1. Get User Profile
# ------------------------------------------------------------
@users_bp.route('/profile', methods=['GET'])
@token_required
def get_profile():
    user_id = request.current_user['user_id']
    
    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT user_id, full_name, email, role, email_verified, 
                       profile_pic_url, account_status, created_at
                FROM users 
                WHERE user_id = %s;
            """, (user_id,))
            user = cur.fetchone()

            if not user or user['account_status'] != 'active':
                return error_response("User profile not found or inactive.", 404)

            user_data = _sanitize_user(user)

            # If user is a vendor, attach their studio summary
            if user['role'] == 'vendor':
                cur.execute("""
                    SELECT studio_id, studio_name, status, location, logo_url, cover_photo_url
                    FROM studios 
                    WHERE vendor_id = %s;
                """, (user_id,))
                user_data['studio'] = cur.fetchone()

        return success_response(user_data, "User profile fetched successfully.")

    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Update Profile Information (Name, Avatar URL)
# ------------------------------------------------------------
@users_bp.route('/profile', methods=['PATCH'])
@token_required
def update_profile():
    user_id = request.current_user['user_id']
    data = request.get_json() or {}

    full_name = data.get('full_name')
    profile_pic_url = data.get('profile_pic_url')

    if full_name is None and profile_pic_url is None:
        return error_response("Please provide at least one field to update ('full_name' or 'profile_pic_url').", 400)

    updates = []
    params = []

    if full_name is not None:
        clean_name = full_name.strip()
        if not clean_name:
            return error_response("Full name cannot be blank.", 400)
        updates.append("full_name = %s")
        params.append(clean_name)

    if profile_pic_url is not None:
        updates.append("profile_pic_url = %s")
        params.append(profile_pic_url.strip() if profile_pic_url else None)

    params.append(user_id)
    query = f"""
        UPDATE users 
        SET {', '.join(updates)}
        WHERE user_id = %s AND account_status = 'active'
        RETURNING user_id, full_name, email, role, email_verified, profile_pic_url, account_status, created_at;
    """

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute(query, tuple(params))
            updated_user = cur.fetchone()

            if not updated_user:
                return error_response("User not found or account is not active.", 404)

        return success_response(_sanitize_user(updated_user), "Profile updated successfully.")

    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Change Account Password
# ------------------------------------------------------------
@users_bp.route('/change-password', methods=['PATCH'])
@token_required
def change_password():
    user_id = request.current_user['user_id']
    data = request.get_json() or {}

    current_password = data.get('current_password', '')
    new_password = data.get('new_password', '')

    if not current_password or not new_password:
        return error_response("Both 'current_password' and 'new_password' are required.", 400)

    if len(new_password) < 6:
        return error_response("New password must be at least 6 characters long.", 400)

    if current_password == new_password:
        return error_response("New password cannot be identical to your current password.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            # Fetch current password hash
            cur.execute("SELECT password_hash FROM users WHERE user_id = %s AND account_status = 'active';", (user_id,))
            user = cur.fetchone()

            if not user:
                return error_response("User account not found.", 404)

            # Verify current password
            if not check_password_hash(user['password_hash'], current_password):
                return error_response("Current password is incorrect.", 401)

            # Hash new password and save
            new_hash = generate_password_hash(new_password)
            cur.execute("UPDATE users SET password_hash = %s WHERE user_id = %s;", (new_hash, user_id))

        return success_response(None, "Password changed successfully. Please use your new password next time you log in.")

    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Self-Deactivate Account (Soft-Delete)
# ------------------------------------------------------------
@users_bp.route('/account', methods=['DELETE'])
@token_required
def deactivate_account():
    user_id = request.current_user['user_id']
    data = request.get_json() or {}
    password = data.get('password', '')

    if not password:
        return error_response("Password is required to confirm account deactivation.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            # Fetch user password and role
            cur.execute("SELECT password_hash, role FROM users WHERE user_id = %s AND account_status = 'active';", (user_id,))
            user = cur.fetchone()

            if not user:
                return error_response("User account not found or already deactivated.", 404)

            # Prevent accidental admin self-deactivation via public API
            if user['role'] == 'admin':
                return error_response("Admin accounts cannot be deactivated via this endpoint.", 403)

            # Verify password
            if not check_password_hash(user['password_hash'], password):
                return error_response("Incorrect password. Deactivation cancelled.", 401)

            # Soft-delete user account (preserves financial/booking audit trail)
            cur.execute("""
                UPDATE users 
                SET account_status = 'deleted', deleted_at = NOW() 
                WHERE user_id = %s;
            """, (user_id,))

            # If user is vendor, also suspend their studio
            if user['role'] == 'vendor':
                cur.execute("UPDATE studios SET status = 'suspended' WHERE vendor_id = %s;", (user_id,))

        return success_response(None, "Your account has been deactivated successfully. All past booking and financial records are preserved for audit purposes.")

    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
