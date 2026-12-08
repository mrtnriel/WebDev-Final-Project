import hashlib
from datetime import datetime, timezone, timedelta
from functools import wraps
from flask import request, current_app
from app.db import get_db_cursor
from app.utils.responses import error_response

try:
    import jwt
    JWT_AVAILABLE = True
except ImportError:
    JWT_AVAILABLE = False

def generate_token(user):
    """
    Generate a JWT signed token for an authenticated user.
    user: dict containing 'user_id', 'email', 'role', 'full_name'
    """
    secret = current_app.config['JWT_SECRET_KEY']
    exp_hours = current_app.config.get('JWT_EXPIRATION_HOURS', 24)
    
    payload = {
        'user_id': user['user_id'],
        'email': user['email'],
        'role': user['role'],
        'full_name': user.get('full_name', ''),
        'exp': datetime.now(timezone.utc) + timedelta(hours=exp_hours),
        'iat': datetime.now(timezone.utc)
    }
    
    token = jwt.encode(payload, secret, algorithm='HS256')
    return token


def password_hash_fingerprint(password_hash):
    """Short SHA-256 fingerprint of a user's current password hash for single-use reset tokens."""
    return hashlib.sha256((password_hash or '').encode('utf-8')).hexdigest()[:16]


def generate_password_reset_token(user, expires_minutes=30):
    """Generate a short-lived, single-use JWT for resetting a user's password."""
    secret = current_app.config['JWT_SECRET_KEY']
    payload = {
        'purpose': 'password_reset',
        'user_id': user['user_id'],
        'email': user['email'],
        'pwd_fp': password_hash_fingerprint(user.get('password_hash', '')),
        'exp': datetime.now(timezone.utc) + timedelta(minutes=expires_minutes),
        'iat': datetime.now(timezone.utc)
    }
    return jwt.encode(payload, secret, algorithm='HS256')


def verify_password_reset_token(token):
    """Decode and validate a password reset JWT. Returns (payload, error_message)."""
    try:
        secret = current_app.config['JWT_SECRET_KEY']
        decoded = jwt.decode(token, secret, algorithms=['HS256'])
    except jwt.ExpiredSignatureError:
        return None, "This password reset link has expired. Please request a new one."
    except jwt.InvalidTokenError:
        return None, "Invalid password reset link. Please request a new one."

    if decoded.get('purpose') != 'password_reset' or not decoded.get('user_id'):
        return None, "Invalid password reset link. Please request a new one."

    return decoded, None

def token_required(f):
    """
    Decorator to protect endpoints. Validates Bearer token in Authorization header.
    Attaches decoded user info to request.current_user.
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        
        if not auth_header:
            return error_response("Authentication token is missing. Please log in.", 401)
        
        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != 'bearer':
            return error_response("Invalid Authorization header format. Expected 'Bearer <token>'.", 401)
        
        token = parts[1]
        
        try:
            secret = current_app.config['JWT_SECRET_KEY']
            decoded = jwt.decode(token, secret, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return error_response("Your session token has expired. Please log in again.", 401)
        except jwt.InvalidTokenError:
            return error_response("Invalid authentication token. Please log in again.", 401)

        if decoded.get('purpose') == 'password_reset':
            return error_response("Invalid authentication token. Please log in again.", 401)

        # Live account status verification against PostgreSQL
        try:
            with get_db_cursor() as cur:
                cur.execute(
                    "SELECT account_status, role FROM users WHERE user_id = %s;",
                    (decoded.get('user_id'),)
                )
                db_user = cur.fetchone()
            if not db_user or db_user['account_status'] != 'active':
                return error_response(
                    "This account is suspended or deactivated. Access denied.",
                    403
                )
            decoded['role'] = db_user['role']
            request.current_user = decoded
        except Exception:
            return error_response("Unable to verify account status.", 500)

        return f(*args, **kwargs)
    return decorated

def require_role(*allowed_roles):
    """
    Role-Based Access Control decorator.
    Usage:
        @require_role('vendor')
        @require_role('client', 'admin')
    """
    def decorator(f):
        @wraps(f)
        @token_required
        def decorated(*args, **kwargs):
            user_role = getattr(request, 'current_user', {}).get('role')
            if user_role not in allowed_roles:
                return error_response(
                    f"Forbidden: Access restricted to [{', '.join(allowed_roles)}]. Your role is '{user_role}'.",
                    403
                )
            return f(*args, **kwargs)
        return decorated
    return decorator
