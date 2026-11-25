import os
from flask import current_app

try:
    import cloudinary
    import cloudinary.uploader
    CLOUDINARY_AVAILABLE = True
except ImportError:
    CLOUDINARY_AVAILABLE = False

def init_cloudinary(app):
    """Initialize Cloudinary SDK credentials."""
    if not CLOUDINARY_AVAILABLE:
        app.logger.warning("Cloudinary package not installed. Run 'pip install cloudinary' to enable media uploads.")
        return
    cloud_name = app.config.get('CLOUDINARY_CLOUD_NAME')
    api_key = app.config.get('CLOUDINARY_API_KEY')
    api_secret = app.config.get('CLOUDINARY_API_SECRET')
    
    if cloud_name and api_key and api_secret:
        cloudinary.config(
            cloud_name=cloud_name,
            api_key=api_key,
            api_secret=api_secret,
            secure=True
        )
        app.logger.info("Cloudinary SDK configured successfully.")
    else:
        app.logger.warning("Cloudinary credentials not fully set. Uploads will be disabled until configured.")

def upload_image(file_obj, folder="flicksy/general", allowed_formats=None):
    """
    Upload an image or document to Cloudinary.
    Returns dict: {'secure_url': ..., 'public_id': ..., 'format': ..., 'bytes': ...}
    """
    if allowed_formats is None:
        allowed_formats = ['jpg', 'jpeg', 'png', 'webp', 'pdf']
        
    response = cloudinary.uploader.upload(
        file_obj,
        folder=folder,
        allowed_formats=allowed_formats,
        resource_type="auto"
    )
    return {
        'secure_url': response.get('secure_url'),
        'public_id': response.get('public_id'),
        'format': response.get('format'),
        'bytes': response.get('bytes')
    }

def delete_image(public_id):
    """Delete an image or document from Cloudinary by its public_id."""
    if not public_id:
        return False
    response = cloudinary.uploader.destroy(public_id)
    return response.get('result') == 'ok'
