import re
from urllib.parse import quote
from flask import request, current_app
from werkzeug.security import generate_password_hash, check_password_hash
from app.blueprints.auth import auth_bp
from app.config import Config
from app.db import get_db_cursor
from app.utils.auth import (
    generate_token,
    generate_password_reset_token,
    verify_password_reset_token,
    password_hash_fingerprint,
    token_required,
)
from app.utils.email_helper import send_password_reset_email
from app.utils.rate_limit import rate_limit
from app.utils.responses import success_response, error_response

EMAIL_REGEX = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$'

def _sanitize_user(user_row, studio_row=None):
    """Helper to remove sensitive fields and attach studio metadata if vendor."""
    user = dict(user_row)
    user.pop('password_hash', None)
    
    if studio_row:
        user['studio'] = {
            'studio_id': studio_row['studio_id'],
            'studio_name': studio_row['studio_name'],
            'status': studio_row['status'],
            'location': studio_row.get('location', '')
        }
    return user

# ------------------------------------------------------------
# 1. Register User (Client or Vendor)
# ------------------------------------------------------------
@auth_bp.route('/register', methods=['POST'])
@rate_limit(max_requests=5, window_seconds=900, scope='auth_register')
def register():
    data = request.get_json() or {}
    
    full_name = data.get('full_name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    role = data.get('role', 'client').strip().lower()
    
    # Input Validations
    if not full_name:
        return error_response("Full name is required.", 400)
    if not email or not re.match(EMAIL_REGEX, email):
        return error_response("A valid email address is required.", 400)
    if not password or len(password) < 6:
        return error_response("Password must be at least 6 characters long.", 400)
    if role not in ('client', 'vendor'):
        return error_response("Role must be either 'client' or 'vendor'.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            # Check if email is already registered
            cur.execute("SELECT user_id FROM users WHERE email = %s;", (email,))
            if cur.fetchone():
                return error_response("An account with this email already exists.", 409)
            
            # Hash password and insert user
            password_hash = generate_password_hash(password)
            cur.execute("""
                INSERT INTO users (full_name, email, password_hash, role, email_verified, account_status)
                VALUES (%s, %s, %s, %s, TRUE, 'active')
                RETURNING user_id, full_name, email, role, email_verified, profile_pic_url, account_status, created_at;
            """, (full_name, email, password_hash, role))
            new_user = cur.fetchone()
            
            studio = None
            # If vendor, create initial studio in 'pending' status until HQ Admin approves KYC
            if role == 'vendor':
                studio_name = data.get('studio_name', f"{full_name}'s Studio").strip()
                studio_location = data.get('location', 'Metro Manila').strip() or 'Metro Manila'
                cur.execute("""
                    INSERT INTO studios (vendor_id, studio_name, location, status)
                    VALUES (%s, %s, %s, 'pending')
                    RETURNING studio_id, studio_name, status, location;
                """, (new_user['user_id'], studio_name, studio_location))
                studio = cur.fetchone()

        safe_user = _sanitize_user(new_user, studio)

        return success_response({
            "user": safe_user
        }, "Registration successful. Please log in with your credentials.", 201)

    except Exception as e:
        return error_response(f"Database error during registration: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Login User
# ------------------------------------------------------------
@auth_bp.route('/login', methods=['POST'])
@rate_limit(max_requests=10, window_seconds=60, scope='auth_login')
def login():
    data = request.get_json() or {}
    
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    
    if not email or not password:
        return error_response("Email and password are required.", 400)

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT user_id, full_name, email, password_hash, role, email_verified, 
                       profile_pic_url, account_status, created_at, deleted_at
                FROM users 
                WHERE email = %s;
            """, (email,))
            user = cur.fetchone()
            
            if not user or user['account_status'] == 'deleted':
                return error_response("Invalid email or password.", 401)
            
            if user['account_status'] == 'suspended':
                return error_response("Your account has been suspended. Please contact platform support.", 403)
            
            if not check_password_hash(user['password_hash'], password):
                return error_response("Invalid email or password.", 401)
            
            studio = None
            if user['role'] == 'vendor':
                cur.execute("""
                    SELECT studio_id, studio_name, status, location 
                    FROM studios 
                    WHERE vendor_id = %s;
                """, (user['user_id'],))
                studio = cur.fetchone()

        # Generate JWT Token
        token = generate_token(user)
        safe_user = _sanitize_user(user, studio)

        return success_response({
            "user": safe_user,
            "token": token
        }, "Login successful.")

    except Exception as e:
        return error_response(f"Database error during login: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Get Current User Profile (/me)
# ------------------------------------------------------------
@auth_bp.route('/me', methods=['GET'])
@token_required
def get_current_user():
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
                return error_response("User account not found or inactive.", 404)
            
            studio = None
            if user['role'] == 'vendor':
                cur.execute("""
                    SELECT studio_id, studio_name, status, location, logo_url, cover_photo_url
                    FROM studios 
                    WHERE vendor_id = %s;
                """, (user_id,))
                studio = cur.fetchone()

        safe_user = _sanitize_user(user, studio)
        return success_response({"user": safe_user}, "User profile fetched successfully.")

    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Switch Demo Persona (Classroom Demo Helper)
# ------------------------------------------------------------
@auth_bp.route('/switch-demo', methods=['POST'])
@rate_limit(max_requests=20, window_seconds=60, scope='auth_switch_demo')
def switch_demo_persona():
    if not current_app.config.get('ALLOW_DEMO_SWITCH', False):
        return error_response("Demo persona switcher is disabled in this environment.", 403)
    data = request.get_json(silent=True) or {}
    persona = data.get('persona', 'client').strip().lower()
    
    # Mapping of demo persona nicknames to seeded emails
    persona_map = {
        'admin': 'admin@flicksy.com',
        'client': 'client@flicksy.com',
        'vendor': 'pbj@flicksy.com',
        'pbj': 'pbj@flicksy.com',
        'mvn': 'mvn@flicksy.com',
        'flashbox': 'flashbox@flicksy.com',
        'selfiebooth': 'selfiebooth@flicksy.com',
        'goodtake': 'goodtake@flicksy.com',
        'fotografi': 'fotografi@flicksy.com',
        # Legacy aliases kept for backwards compatibility
        'lumina': 'pbj@flicksy.com',
        'noir': 'mvn@flicksy.com',
        'retrosnap': 'flashbox@flicksy.com',
        'bloom': 'selfiebooth@flicksy.com',
        'neon': 'goodtake@flicksy.com',
        'vintage': 'fotografi@flicksy.com'
    }
    
    target_email = persona_map.get(persona)
    if not target_email:
        return error_response(
            f"Unknown demo persona '{persona}'. Choose from: {list(persona_map.keys())}",
            400
        )

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT user_id, full_name, email, role, email_verified, 
                       profile_pic_url, account_status, created_at
                FROM users 
                WHERE email = %s;
            """, (target_email,))
            user = cur.fetchone()
            
            if not user:
                return error_response(f"Demo account for persona '{persona}' ({target_email}) not found. Has seed.sql been run?", 404)
            
            studio = None
            if user['role'] == 'vendor':
                cur.execute("""
                    SELECT studio_id, studio_name, status, location, logo_url
                    FROM studios 
                    WHERE vendor_id = %s;
                """, (user['user_id'],))
                studio = cur.fetchone()

        token = generate_token(user)
        safe_user = _sanitize_user(user, studio)

        return success_response({
            "persona": persona,
            "user": safe_user,
            "token": token
        }, f"Switched to demo persona '{persona}' successfully.")

    except Exception as e:
        return error_response(f"Database error during persona switch: {str(e)}", 500)

# ------------------------------------------------------------
# 5. Logout
# ------------------------------------------------------------
@auth_bp.route('/logout', methods=['POST'])
@token_required
def logout():
    # Since JWT is stateless, client removes token from localStorage.
    return success_response(None, "Logged out successfully.")


# ------------------------------------------------------------
# 6. Forgot Password (Send Reset Email)
# ------------------------------------------------------------
@auth_bp.route('/forgot-password', methods=['POST'])
@rate_limit(max_requests=3, window_seconds=900, scope='auth_forgot_password')
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = data.get('email', '').strip().lower()

    if not email or not re.match(EMAIL_REGEX, email):
        return error_response("Please enter a valid email address.", 400)

    generic_msg = "If an active account exists for that email, we've sent a password reset link."

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT user_id, full_name, email, password_hash, role, account_status
                FROM users
                WHERE email = %s;
            """, (email,))
            user = cur.fetchone()

        if user and user['account_status'] == 'active':
            token = generate_password_reset_token(user, expires_minutes=30)
            base_url = (Config.FRONTEND_BASE_URL or "https://flicksy-photobooth-rentals.vercel.app").rstrip("/")
            reset_url = f"{base_url}/pages/auth/login.html?mode=reset&token={quote(token, safe='')}"
            send_password_reset_email(
                to_email=user['email'],
                full_name=user.get('full_name') or 'there',
                reset_url=reset_url,
                expires_minutes=30,
            )

        return success_response({"requested": True}, generic_msg)
    except Exception as e:
        return error_response(f"Database error while processing password reset: {str(e)}", 500)


# ------------------------------------------------------------
# 7. Reset Password (Verify Token & Update Password)
# ------------------------------------------------------------
@auth_bp.route('/reset-password', methods=['POST'])
@rate_limit(max_requests=5, window_seconds=900, scope='auth_reset_password')
def reset_password():
    data = request.get_json(silent=True) or {}
    token = (data.get('token') or '').strip()
    new_password = data.get('new_password') or ''

    if not token:
        return error_response("Password reset token is required.", 400)
    if len(new_password) < 6:
        return error_response("New password must be at least 6 characters long.", 400)

    payload, err_msg = verify_password_reset_token(token)
    if err_msg:
        return error_response(err_msg, 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT user_id, email, role, password_hash, account_status
                FROM users
                WHERE user_id = %s;
            """, (payload['user_id'],))
            user = cur.fetchone()

            if not user or user['account_status'] != 'active':
                return error_response("This account is no longer active.", 400)

            expected_fp = password_hash_fingerprint(user.get('password_hash', ''))
            if payload.get('pwd_fp') != expected_fp:
                return error_response(
                    "This password reset link has already been used or is no longer valid. Please request a new one.",
                    400,
                )

            new_hash = generate_password_hash(new_password)
            cur.execute(
                "UPDATE users SET password_hash = %s WHERE user_id = %s;",
                (new_hash, user['user_id']),
            )

        return success_response(
            {"email": user['email'], "role": user['role']},
            "Your password has been reset successfully. You can now sign in with your new password.",
        )
    except Exception as e:
        return error_response(f"Database error while resetting password: {str(e)}", 500)
