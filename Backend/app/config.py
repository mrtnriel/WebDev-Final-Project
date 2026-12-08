import os
from pathlib import Path
from datetime import timedelta

try:
    from dotenv import load_dotenv
    # Automatically locate .env whether run from root or inside Backend/
    backend_env = Path(__file__).resolve().parent.parent / '.env'
    root_env = Path(__file__).resolve().parent.parent.parent / '.env'
    if backend_env.exists():
        load_dotenv(backend_env)
    elif root_env.exists():
        load_dotenv(root_env)
    else:
        load_dotenv()
except ImportError:
    pass

class Config:
    SECRET_KEY = os.getenv('SECRET_KEY', 'default-dev-secret-key-flicksy-2026')
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'default-dev-jwt-secret-key-flicksy')
    JWT_EXPIRATION_HOURS = int(os.getenv('JWT_EXPIRATION_HOURS', 24))
    
    # Neon PostgreSQL Connection URL
    DATABASE_URL = os.getenv('DATABASE_URL')
    
    # Cloudinary Config
    CLOUDINARY_CLOUD_NAME = os.getenv('CLOUDINARY_CLOUD_NAME')
    CLOUDINARY_API_KEY = os.getenv('CLOUDINARY_API_KEY')
    CLOUDINARY_API_SECRET = os.getenv('CLOUDINARY_API_SECRET')
    
    # Server & Demo Mode
    HOST = os.getenv('HOST', '127.0.0.1')
    PORT = int(os.getenv('PORT', 5000))
    DEBUG = os.getenv('DEBUG', 'False').lower() in ('true', '1', 'yes')
    ALLOW_DEMO_SWITCH = os.getenv('ALLOW_DEMO_SWITCH', 'False').lower() in ('true', '1', 'yes')

    # Request & CORS Security
    MAX_CONTENT_LENGTH = int(os.getenv('MAX_CONTENT_LENGTH', 16 * 1024 * 1024))  # 16MB hard cap
    CORS_ORIGINS = os.getenv('CORS_ORIGINS', '').strip()
    RATE_LIMIT_ENABLED = os.getenv('RATE_LIMIT_ENABLED', 'True').lower() in ('true', '1', 'yes')

    # Platform Business Rules
    PLATFORM_COMMISSION_RATE = float(os.getenv('PLATFORM_COMMISSION_RATE', 0.10))
    DOWNPAYMENT_PERCENTAGE = float(os.getenv('DOWNPAYMENT_PERCENTAGE', 0.30))

    # Email Notifications (SMTP)
    SMTP_HOST = os.getenv('SMTP_HOST', 'smtp.gmail.com')
    SMTP_PORT = int(os.getenv('SMTP_PORT', 587))
    SMTP_USER = os.getenv('SMTP_USER', '')
    SMTP_PASSWORD = os.getenv('SMTP_PASSWORD', '')
    SMTP_FROM_NAME = os.getenv('SMTP_FROM_NAME', 'Flicksy Studio Portal')
    FRONTEND_BASE_URL = os.getenv('FRONTEND_BASE_URL', 'https://flicksy-photobooth-rentals.vercel.app').rstrip('/')
