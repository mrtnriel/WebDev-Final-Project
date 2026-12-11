import os
from flask import request
from werkzeug.utils import secure_filename
from app.blueprints.uploads import uploads_bp
from app.db import get_db_cursor
from app.utils.auth import token_required, require_role
from app.utils.cloudinary_helper import upload_image, delete_image, CLOUDINARY_AVAILABLE
from app.utils.responses import success_response, error_response

ALLOWED_IMAGE_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}
ALLOWED_DOC_EXTENSIONS = {'pdf', 'jpg', 'jpeg', 'png', 'webp'}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024       # 5 MB
MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024        # 10 MB

def _is_allowed(filename, allowed_set):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_set

# ------------------------------------------------------------
# 1. Single Image Upload (Avatars, Logos, Covers, Packages)
# ------------------------------------------------------------
@uploads_bp.route('/image', methods=['POST'])
@token_required
def upload_single_image():
    if not CLOUDINARY_AVAILABLE:
        return error_response("Cloudinary service is not configured on this server.", 503)

    if 'file' not in request.files:
        return error_response("No file provided. Please include a 'file' field in your form-data.", 400)

    file = request.files['file']
    if not file or file.filename == '':
        return error_response("No file selected.", 400)

    if not _is_allowed(file.filename, ALLOWED_IMAGE_EXTENSIONS):
        return error_response(
            f"Invalid file format '{file.filename.split('.')[-1]}'. Allowed formats: {list(ALLOWED_IMAGE_EXTENSIONS)}",
            400
        )

    # Check file size
    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)  # Reset pointer to start

    if file_size > MAX_IMAGE_SIZE_BYTES:
        return error_response("Image file size exceeds the 5MB limit.", 400)

    allowed_folders = {
        'flicksy/general',
        'flicksy/avatars',
        'flicksy/packages',
        'flicksy/templates',
        'flicksy/chat',
        'flicksy/studios',
    }
    requested_folder = request.form.get('folder', 'flicksy/general').strip()
    base_folder = requested_folder if requested_folder in allowed_folders else 'flicksy/general'
    user_id = request.current_user['user_id']
    folder = f"{base_folder}/user_{user_id}"

    try:
        result = upload_image(file, folder=folder, allowed_formats=list(ALLOWED_IMAGE_EXTENSIONS))
        return success_response({
            "image_url": result['secure_url'],
            "public_id": result['public_id'],
            "format": result['format'],
            "bytes": result['bytes']
        }, "Image uploaded to Cloudinary successfully.", 201)

    except Exception as e:
        return error_response(f"Cloudinary upload failed: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Bulk Studio Portfolio Upload (Vendor Only)
# ------------------------------------------------------------
@uploads_bp.route('/portfolio', methods=['POST'])
@require_role('vendor')
def upload_portfolio_images():
    if not CLOUDINARY_AVAILABLE:
        return error_response("Cloudinary service is not configured on this server.", 503)

    user_id = request.current_user['user_id']
    files = request.files.getlist('files')

    if not files or len(files) == 0 or (len(files) == 1 and files[0].filename == ''):
        return error_response("Please select at least one image file under the 'files' field.", 400)

    # Look up the vendor's studio
    try:
        with get_db_cursor() as cur:
            cur.execute("SELECT studio_id FROM studios WHERE vendor_id = %s;", (user_id,))
            studio = cur.fetchone()
            if not studio:
                return error_response("No studio found for this vendor account.", 404)
            studio_id = studio['studio_id']
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

    uploaded_records = []
    errors = []

    for file in files:
        if not file or file.filename == '':
            continue

        if not _is_allowed(file.filename, ALLOWED_IMAGE_EXTENSIONS):
            errors.append(f"Skipped '{file.filename}': Invalid file format.")
            continue

        file.seek(0, os.SEEK_END)
        file_size = file.tell()
        file.seek(0)

        if file_size > MAX_IMAGE_SIZE_BYTES:
            errors.append(f"Skipped '{file.filename}': Exceeds 5MB size limit.")
            continue

        try:
            # Upload to Cloudinary
            result = upload_image(file, folder="flicksy/studios/portfolio")
            
            # Save into studio_images database table
            with get_db_cursor(commit=True) as cur:
                cur.execute("""
                    INSERT INTO studio_images (studio_id, image_url, public_id)
                    VALUES (%s, %s, %s)
                    RETURNING image_id, studio_id, image_url, public_id, uploaded_at;
                """, (studio_id, result['secure_url'], result['public_id']))
                new_img = cur.fetchone()

            uploaded_records.append({
                "image_id": new_img['image_id'],
                "image_url": new_img['image_url'],
                "public_id": new_img['public_id'],
                "uploaded_at": new_img['uploaded_at'].isoformat()
            })

        except Exception as e:
            errors.append(f"Failed to upload '{file.filename}': {str(e)}")

    if not uploaded_records and errors:
        return error_response("No images could be uploaded.", 400, details=errors)

    return success_response({
        "uploaded_count": len(uploaded_records),
        "uploaded_images": uploaded_records,
        "warnings": errors if errors else None
    }, f"Successfully uploaded {len(uploaded_records)} image(s) to studio portfolio.", 201)

# ------------------------------------------------------------
# 3. KYC Document Upload (Vendor Only: Permits & Insurance)
# ------------------------------------------------------------
@uploads_bp.route('/document', methods=['POST'])
@require_role('vendor')
def upload_kyc_document():
    if not CLOUDINARY_AVAILABLE:
        return error_response("Cloudinary service is not configured on this server.", 503)

    if 'file' not in request.files:
        return error_response("No document file provided. Include 'file' in form-data.", 400)

    file = request.files['file']
    if not file or file.filename == '':
        return error_response("No document file selected.", 400)

    if not _is_allowed(file.filename, ALLOWED_DOC_EXTENSIONS):
        return error_response(
            f"Invalid document format. Allowed formats: {list(ALLOWED_DOC_EXTENSIONS)}",
            400
        )

    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)

    if file_size > MAX_DOC_SIZE_BYTES:
        return error_response("Document file size exceeds the 10MB limit.", 400)

    document_type = request.form.get('document_type', 'business_permit').strip()

    try:
        result = upload_image(
            file, 
            folder="flicksy/documents/kyc", 
            allowed_formats=list(ALLOWED_DOC_EXTENSIONS)
        )
        return success_response({
            "document_url": result['secure_url'],
            "public_id": result['public_id'],
            "document_type": document_type,
            "format": result['format'],
            "bytes": result['bytes']
        }, "Document uploaded successfully for KYC verification.", 201)

    except Exception as e:
        return error_response(f"Cloudinary upload failed: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Delete Cloud Asset by Public ID
# ------------------------------------------------------------
@uploads_bp.route('/image', methods=['DELETE'])
@token_required
def delete_cloud_image():
    if not CLOUDINARY_AVAILABLE:
        return error_response("Cloudinary service is not configured on this server.", 503)

    data = request.get_json(silent=True) or {}
    public_id = data.get('public_id', '').strip()

    if not public_id:
        return error_response("Please provide the 'public_id' of the image to delete.", 400)

    user = request.current_user
    role = user.get('role')
    user_id = user.get('user_id')

    try:
        # Ownership check: non-admins may only delete assets provably owned by them
        if role != 'admin':
            if public_id.startswith('flicksy/documents/'):
                return error_response("Forbidden: You cannot delete KYC verification documents.", 403)
            with get_db_cursor() as cur:
                # 1. Check studio_images table first
                cur.execute("""
                    SELECT s.vendor_id
                    FROM studio_images si
                    JOIN studios s ON si.studio_id = s.studio_id
                    WHERE si.public_id = %s;
                """, (public_id,))
                owner_row = cur.fetchone()
                if owner_row:
                    if owner_row['vendor_id'] != user_id:
                        return error_response("Forbidden: You do not own this studio image.", 403)
                else:
                    # 2. Allow deletion if the asset was uploaded under this user's namespace
                    is_owner = (
                        public_id.startswith('flicksy/')
                        and f"/user_{user_id}/" in public_id
                    )

                    # 3. Otherwise verify public_id is referenced in a resource owned by this user/vendor
                    like_pattern = f"%/{public_id}%"

                    if not is_owner:
                        cur.execute(
                            "SELECT 1 FROM users WHERE user_id = %s AND profile_pic_url LIKE %s;",
                            (user_id, like_pattern)
                        )
                        if cur.fetchone():
                            is_owner = True

                    if not is_owner and role == 'vendor':
                        cur.execute("""
                            SELECT 1 FROM studios
                            WHERE vendor_id = %s
                              AND (logo_url LIKE %s OR cover_photo_url LIKE %s)
                            UNION
                            SELECT 1 FROM packages p
                            JOIN studios s ON p.studio_id = s.studio_id
                            WHERE s.vendor_id = %s AND p.image_url LIKE %s
                            UNION
                            SELECT 1 FROM photostrip_templates t
                            JOIN studios s ON t.studio_id = s.studio_id
                            WHERE s.vendor_id = %s AND t.preview_url LIKE %s
                            LIMIT 1;
                        """, (
                            user_id, like_pattern, like_pattern,
                            user_id, like_pattern,
                            user_id, like_pattern,
                        ))
                        if cur.fetchone():
                            is_owner = True

                    if not is_owner:
                        return error_response(
                            "Forbidden: You can only delete cloud images that belong to your own account or studio.",
                            403
                        )

        # 1. Delete from Cloudinary
        deleted = delete_image(public_id)

        # 2. Also remove from studio_images if referenced
        with get_db_cursor(commit=True) as cur:
            cur.execute("DELETE FROM studio_images WHERE public_id = %s;", (public_id,))

        if not deleted:
            return error_response(f"Could not delete image '{public_id}' from Cloudinary (it may already be deleted).", 404)

        return success_response(None, f"Asset '{public_id}' deleted successfully from Cloudinary and database.")

    except Exception as e:
        return error_response(f"Error deleting cloud image: {str(e)}", 500)
