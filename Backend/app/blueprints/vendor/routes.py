from decimal import Decimal
from datetime import datetime, date
from flask import request
from app.blueprints.vendor import vendor_bp
from app.db import get_db_cursor
from app.utils.auth import require_role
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

def _get_vendor_studio_id(user_id):
    """Helper to get studio_id for the current vendor."""
    with get_db_cursor() as cur:
        cur.execute("SELECT studio_id FROM studios WHERE vendor_id = %s;", (user_id,))
        studio = cur.fetchone()
        return studio['studio_id'] if studio else None

# ------------------------------------------------------------
# 1. Studio Profile Settings
# ------------------------------------------------------------
@vendor_bp.route('/studio', methods=['GET'])
@require_role('vendor')
def get_my_studio():
    user_id = request.current_user['user_id']
    try:
        with get_db_cursor() as cur:
            cur.execute("SELECT * FROM studios WHERE vendor_id = %s;", (user_id,))
            studio = cur.fetchone()
            if not studio:
                return error_response("Studio record not found for this vendor.", 404)
            
            studio_data = _format_row(studio)
            
            # Fetch assigned categories
            cur.execute("""
                SELECT c.category_id, c.name
                FROM studio_categories sc
                JOIN categories c ON sc.category_id = c.category_id
                WHERE sc.studio_id = %s;
            """, (studio['studio_id'],))
            studio_data['categories'] = _format_rows(cur.fetchall())

        return success_response(studio_data, "Studio profile fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/studio', methods=['PUT'])
@require_role('vendor')
def update_my_studio():
    user_id = request.current_user['user_id']
    data = request.get_json() or {}

    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio record not found.", 404)

    studio_name = data.get('studio_name')
    description = data.get('description')
    logo_url = data.get('logo_url')
    cover_photo_url = data.get('cover_photo_url')
    location = data.get('location')
    service_areas = data.get('service_areas')
    operating_hours = data.get('operating_hours')
    travel_fee = data.get('travel_fee')
    max_bookings = data.get('max_bookings_per_day')
    contact_info = data.get('contact_info')
    book_ahead = data.get('book_ahead')
    space_needed = data.get('space_needed')
    digital_delivery = data.get('digital_delivery')
    print_formats = data.get('print_formats')
    addons_summary = data.get('addons_summary')
    booking_policy = data.get('booking_policy')
    category_ids = data.get('category_ids')  # list of ints

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE studios
                SET 
                    studio_name = COALESCE(%s, studio_name),
                    description = COALESCE(%s, description),
                    logo_url = COALESCE(%s, logo_url),
                    cover_photo_url = COALESCE(%s, cover_photo_url),
                    location = COALESCE(%s, location),
                    service_areas = COALESCE(%s, service_areas),
                    operating_hours = COALESCE(%s, operating_hours),
                    travel_fee = COALESCE(%s, travel_fee),
                    max_bookings_per_day = COALESCE(%s, max_bookings_per_day),
                    contact_info = COALESCE(%s, contact_info),
                    book_ahead = COALESCE(%s, book_ahead),
                    space_needed = COALESCE(%s, space_needed),
                    digital_delivery = COALESCE(%s, digital_delivery),
                    print_formats = COALESCE(%s, print_formats),
                    addons_summary = COALESCE(%s, addons_summary),
                    booking_policy = COALESCE(%s, booking_policy)
                WHERE studio_id = %s
                RETURNING *;
            """, (studio_name, description, logo_url, cover_photo_url, location, 
                  service_areas, operating_hours, travel_fee, max_bookings, contact_info,
                  book_ahead, space_needed, digital_delivery, print_formats, addons_summary, booking_policy,
                  studio_id))
            updated_studio = _format_row(cur.fetchone())

            # Update categories if provided
            if category_ids is not None and isinstance(category_ids, list):
                cur.execute("DELETE FROM studio_categories WHERE studio_id = %s;", (studio_id,))
                for cid in category_ids:
                    cur.execute("INSERT INTO studio_categories (studio_id, category_id) VALUES (%s, %s) ON CONFLICT DO NOTHING;", (studio_id, cid))

        return success_response(updated_studio, "Studio profile updated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Availability Calendar Management
# ------------------------------------------------------------
@vendor_bp.route('/availability', methods=['GET'])
@require_role('vendor')
def get_vendor_availability():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio record not found.", 404)

    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT availability_id, studio_id, booking_id, date, is_available, reason
                FROM studio_availability
                WHERE studio_id = %s
                ORDER BY date ASC;
            """, (studio_id,))
            blocks = _format_rows(cur.fetchall())
        return success_response(blocks, "Availability blocks fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/availability/toggle-block', methods=['POST'])
@require_role('vendor')
def toggle_date_block():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)

    data = request.get_json() or {}
    date_str = data.get('date', '').strip()
    reason = data.get('reason', 'Manual vendor blackout').strip()

    if not date_str:
        return error_response("Date is required (YYYY-MM-DD).", 400)

    try:
        target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return error_response("Invalid date format. Use YYYY-MM-DD.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            # Check if there is an existing manual blackout
            cur.execute("""
                SELECT availability_id 
                FROM studio_availability 
                WHERE studio_id = %s AND date = %s AND booking_id IS NULL;
            """, (studio_id, target_date))
            existing = cur.fetchone()

            if existing:
                # Remove manual block (unblock)
                cur.execute("DELETE FROM studio_availability WHERE availability_id = %s;", (existing['availability_id'],))
                action = "unblocked"
            else:
                if target_date < datetime.now().date():
                    return error_response("Cannot block a date in the past.", 400)
                # Insert manual block
                cur.execute("""
                    INSERT INTO studio_availability (studio_id, date, is_available, reason)
                    VALUES (%s, %s, FALSE, %s);
                """, (studio_id, target_date, reason))
                action = "blocked"

        return success_response({"date": date_str, "action": action}, f"Date {date_str} successfully {action}.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Package Management (CRUD)
# ------------------------------------------------------------
def _ensure_package_images_table(cur):
    cur.execute("""
        CREATE TABLE IF NOT EXISTS package_images (
            image_id    BIGSERIAL PRIMARY KEY,
            package_id  BIGINT NOT NULL REFERENCES packages(package_id) ON DELETE CASCADE,
            image_url   TEXT NOT NULL,
            sort_order  INT NOT NULL DEFAULT 0,
            uploaded_at TIMESTAMP DEFAULT NOW()
        );
    """)


def _get_package_gallery(cur, package_id, primary_image_url=None):
    _ensure_package_images_table(cur)
    cur.execute("""
        SELECT image_url
        FROM package_images
        WHERE package_id = %s
        ORDER BY sort_order ASC, image_id ASC;
    """, (package_id,))
    urls = [r['image_url'] for r in cur.fetchall() if r.get('image_url')]
    if primary_image_url and primary_image_url not in urls:
        urls.insert(0, primary_image_url)
    return urls


@vendor_bp.route('/packages', methods=['GET'])
@require_role('vendor')
def get_vendor_packages():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)

    try:
        with get_db_cursor() as cur:
            _ensure_package_images_table(cur)
            cur.execute("SELECT * FROM packages WHERE studio_id = %s ORDER BY package_id ASC;", (studio_id,))
            packages = _format_rows(cur.fetchall())
            
            for p in packages:
                cur.execute("""
                    SELECT a.addon_id, a.name, a.price 
                    FROM package_addons pa
                    JOIN addons a ON pa.addon_id = a.addon_id
                    WHERE pa.package_id = %s;
                """, (p['package_id'],))
                p['compatible_addons'] = _format_rows(cur.fetchall())
                p['gallery_images'] = _get_package_gallery(cur, p['package_id'], p.get('image_url'))

        return success_response(packages, "Packages fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/packages', methods=['POST'])
@require_role('vendor')
def create_package():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)

    data = request.get_json() or {}
    name = data.get('name', '').strip()
    description = data.get('description', '').strip()
    inclusions = data.get('inclusions', '').strip()
    price = data.get('price')
    duration_hours = data.get('duration_hours')
    raw_gallery = data.get('gallery_images')
    gallery_images = []
    if isinstance(raw_gallery, list):
        for url in raw_gallery:
            u = str(url or '').strip()
            if u and u not in gallery_images:
                gallery_images.append(u)
    single_img = str(data.get('image_url') or '').strip() or None
    if single_img and single_img not in gallery_images:
        gallery_images.insert(0, single_img)
    image_url = gallery_images[0] if gallery_images else single_img
    addon_ids = data.get('addon_ids', [])

    if not name or not inclusions or price is None or duration_hours is None:
        return error_response("Name, inclusions, price, and duration_hours are required.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            _ensure_package_images_table(cur)
            cur.execute("""
                INSERT INTO packages (studio_id, name, description, inclusions, price, duration_hours, image_url, is_active)
                VALUES (%s, %s, %s, %s, %s, %s, %s, TRUE)
                RETURNING *;
            """, (studio_id, name, description, inclusions, price, duration_hours, image_url))
            new_pkg = _format_row(cur.fetchone())

            for idx, img_u in enumerate(gallery_images):
                cur.execute(
                    "INSERT INTO package_images (package_id, image_url, sort_order) VALUES (%s, %s, %s);",
                    (new_pkg['package_id'], img_u, idx)
                )
            new_pkg['gallery_images'] = gallery_images

            # Validate and associate add-ons (must belong to this vendor's studio)
            if addon_ids:
                if not isinstance(addon_ids, list):
                    return error_response("addon_ids must be a list of add-on IDs.", 400)
                unique_aids = list({int(a) for a in addon_ids})
                cur.execute(
                    "SELECT addon_id FROM addons WHERE studio_id = %s AND addon_id = ANY(%s);",
                    (studio_id, unique_aids)
                )
                owned_aids = {r['addon_id'] for r in cur.fetchall()}
                if len(owned_aids) != len(unique_aids):
                    return error_response("One or more selected add-ons do not belong to your studio.", 403)
                for aid in unique_aids:
                    cur.execute("INSERT INTO package_addons (package_id, addon_id) VALUES (%s, %s) ON CONFLICT DO NOTHING;", (new_pkg['package_id'], aid))

        return success_response(new_pkg, "Package created successfully.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/packages/<int:package_id>', methods=['PUT'])
@require_role('vendor')
def update_package(package_id):
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)
    data = request.get_json() or {}
    has_gallery_update = 'gallery_images' in data and isinstance(data.get('gallery_images'), list)

    try:
        with get_db_cursor(commit=True) as cur:
            _ensure_package_images_table(cur)
            if has_gallery_update:
                gallery_images = []
                for url in data['gallery_images']:
                    u = str(url or '').strip()
                    if u and u not in gallery_images:
                        gallery_images.append(u)
                primary_img = gallery_images[0] if gallery_images else None
                cur.execute("""
                    UPDATE packages
                    SET 
                        name = COALESCE(%s, name),
                        description = COALESCE(%s, description),
                        inclusions = COALESCE(%s, inclusions),
                        price = COALESCE(%s, price),
                        duration_hours = COALESCE(%s, duration_hours),
                        image_url = %s,
                        is_active = COALESCE(%s, is_active)
                    WHERE package_id = %s AND studio_id = %s
                    RETURNING *;
                """, (data.get('name'), data.get('description'), data.get('inclusions'),
                      data.get('price'), data.get('duration_hours'), primary_img,
                      data.get('is_active'), package_id, studio_id))
            else:
                cur.execute("""
                    UPDATE packages
                    SET 
                        name = COALESCE(%s, name),
                        description = COALESCE(%s, description),
                        inclusions = COALESCE(%s, inclusions),
                        price = COALESCE(%s, price),
                        duration_hours = COALESCE(%s, duration_hours),
                        image_url = COALESCE(%s, image_url),
                        is_active = COALESCE(%s, is_active)
                    WHERE package_id = %s AND studio_id = %s
                    RETURNING *;
                """, (data.get('name'), data.get('description'), data.get('inclusions'),
                      data.get('price'), data.get('duration_hours'), data.get('image_url'),
                      data.get('is_active'), package_id, studio_id))

            updated_pkg = cur.fetchone()
            if not updated_pkg:
                return error_response("Package not found or access denied.", 404)

            if has_gallery_update:
                cur.execute("DELETE FROM package_images WHERE package_id = %s;", (package_id,))
                for idx, img_u in enumerate(gallery_images):
                    cur.execute(
                        "INSERT INTO package_images (package_id, image_url, sort_order) VALUES (%s, %s, %s);",
                        (package_id, img_u, idx)
                    )
            elif data.get('image_url'):
                img_u = str(data['image_url']).strip()
                cur.execute("SELECT 1 FROM package_images WHERE package_id = %s AND image_url = %s;", (package_id, img_u))
                if not cur.fetchone():
                    cur.execute(
                        "INSERT INTO package_images (package_id, image_url, sort_order) VALUES (%s, %s, 0);",
                        (package_id, img_u)
                    )

            # Update addons mapping if provided (must belong to this vendor's studio)
            if 'addon_ids' in data and isinstance(data['addon_ids'], list):
                unique_aids = list({int(a) for a in data['addon_ids']})
                if unique_aids:
                    cur.execute(
                        "SELECT addon_id FROM addons WHERE studio_id = %s AND addon_id = ANY(%s);",
                        (studio_id, unique_aids)
                    )
                    owned_aids = {r['addon_id'] for r in cur.fetchall()}
                    if len(owned_aids) != len(unique_aids):
                        return error_response("One or more selected add-ons do not belong to your studio.", 403)
                cur.execute("DELETE FROM package_addons WHERE package_id = %s;", (package_id,))
                for aid in unique_aids:
                    cur.execute("INSERT INTO package_addons (package_id, addon_id) VALUES (%s, %s) ON CONFLICT DO NOTHING;", (package_id, aid))

            formatted = _format_row(updated_pkg)
            formatted['gallery_images'] = _get_package_gallery(cur, package_id, formatted.get('image_url'))

        return success_response(formatted, "Package updated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/packages/<int:package_id>', methods=['DELETE'])
@require_role('vendor')
def delete_package(package_id):
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    permanent = request.args.get('permanent', '').lower() in ('1', 'true', 'yes')

    try:
        with get_db_cursor(commit=True) as cur:
            if permanent:
                cur.execute("SELECT package_id FROM packages WHERE package_id = %s AND studio_id = %s;", (package_id, studio_id))
                if not cur.fetchone():
                    return error_response("Package not found.", 404)

                cur.execute("SELECT COUNT(*) AS cnt FROM bookings WHERE package_id = %s;", (package_id,))
                if cur.fetchone()['cnt'] > 0:
                    return error_response("Cannot permanently delete this package because it is linked to existing bookings. Deactivate it instead.", 409)

                cur.execute("DELETE FROM packages WHERE package_id = %s AND studio_id = %s RETURNING package_id;", (package_id, studio_id))
                return success_response(None, "Package deleted permanently.")

            # Soft deactivate package so historical bookings are unaffected
            cur.execute("UPDATE packages SET is_active = FALSE WHERE package_id = %s AND studio_id = %s RETURNING package_id;", (package_id, studio_id))
            deleted = cur.fetchone()
            if not deleted:
                return error_response("Package not found.", 404)

        return success_response(None, "Package deactivated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Add-on Management (CRUD)
# ------------------------------------------------------------
@vendor_bp.route('/addons', methods=['GET'])
@require_role('vendor')
def get_vendor_addons():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    try:
        with get_db_cursor() as cur:
            cur.execute("SELECT * FROM addons WHERE studio_id = %s ORDER BY price ASC;", (studio_id,))
            addons = _format_rows(cur.fetchall())
        return success_response(addons, "Add-ons fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/addons', methods=['POST'])
@require_role('vendor')
def create_addon():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)
    data = request.get_json() or {}

    name = data.get('name', '').strip()
    price = data.get('price')

    if not name or price is None:
        return error_response("Add-on name and price are required.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                INSERT INTO addons (studio_id, name, price, is_active)
                VALUES (%s, %s, %s, TRUE)
                RETURNING *;
            """, (studio_id, name, price))
            new_addon = _format_row(cur.fetchone())
        return success_response(new_addon, "Add-on created successfully.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/addons/<int:addon_id>', methods=['PUT'])
@require_role('vendor')
def update_addon(addon_id):
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)
    data = request.get_json() or {}

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE addons
                SET name = COALESCE(%s, name), price = COALESCE(%s, price), is_active = COALESCE(%s, is_active)
                WHERE addon_id = %s AND studio_id = %s
                RETURNING *;
            """, (data.get('name'), data.get('price'), data.get('is_active'), addon_id, studio_id))
            updated = cur.fetchone()
            if not updated:
                return error_response("Add-on not found.", 404)
        return success_response(_format_row(updated), "Add-on updated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/addons/<int:addon_id>', methods=['DELETE'])
@require_role('vendor')
def delete_addon(addon_id):
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    permanent = request.args.get('permanent', '').lower() in ('1', 'true', 'yes')
    try:
        with get_db_cursor(commit=True) as cur:
            if permanent:
                cur.execute("SELECT addon_id FROM addons WHERE addon_id = %s AND studio_id = %s;", (addon_id, studio_id))
                if not cur.fetchone():
                    return error_response("Add-on not found.", 404)

                cur.execute("SELECT COUNT(*) AS cnt FROM booking_addons WHERE addon_id = %s;", (addon_id,))
                if cur.fetchone()['cnt'] > 0:
                    return error_response("Cannot permanently delete this add-on because it is linked to existing bookings. Deactivate it instead.", 409)

                cur.execute("DELETE FROM addons WHERE addon_id = %s AND studio_id = %s RETURNING addon_id;", (addon_id, studio_id))
                return success_response(None, "Add-on deleted permanently.")

            cur.execute("UPDATE addons SET is_active = FALSE WHERE addon_id = %s AND studio_id = %s RETURNING addon_id;", (addon_id, studio_id))
            deleted = cur.fetchone()
            if not deleted:
                return error_response("Add-on not found.", 404)
        return success_response(None, "Add-on deactivated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 5. Photostrip Templates Management
# ------------------------------------------------------------
@vendor_bp.route('/templates', methods=['GET'])
@require_role('vendor')
def get_vendor_templates():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    try:
        with get_db_cursor() as cur:
            cur.execute("SELECT * FROM photostrip_templates WHERE studio_id = %s ORDER BY template_id ASC;", (studio_id,))
            templates = _format_rows(cur.fetchall())
        return success_response(templates, "Photostrip templates fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/templates', methods=['POST'])
@require_role('vendor')
def create_template():
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)
    data = request.get_json() or {}

    name = data.get('name', '').strip()
    preview_url = data.get('preview_url', '').strip()

    if not name or not preview_url:
        return error_response("Template name and preview_url are required.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                INSERT INTO photostrip_templates (studio_id, name, preview_url, is_active)
                VALUES (%s, %s, %s, TRUE)
                RETURNING *;
            """, (studio_id, name, preview_url))
            new_tpl = _format_row(cur.fetchone())
        return success_response(new_tpl, "Template created successfully.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/templates/<int:template_id>', methods=['PUT'])
@require_role('vendor')
def update_template(template_id):
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    if not studio_id:
        return error_response("Studio not found.", 404)
    data = request.get_json() or {}
    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                UPDATE photostrip_templates
                SET name = COALESCE(%s, name),
                    preview_url = COALESCE(%s, preview_url),
                    is_active = COALESCE(%s, is_active)
                WHERE template_id = %s AND studio_id = %s
                RETURNING *;
            """, (data.get('name'), data.get('preview_url'), data.get('is_active'), template_id, studio_id))
            updated = cur.fetchone()
            if not updated:
                return error_response("Template not found.", 404)
            tpl = _format_row(updated)
        return success_response(tpl, "Template updated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/templates/<int:template_id>', methods=['DELETE'])
@require_role('vendor')
def delete_template(template_id):
    user_id = request.current_user['user_id']
    studio_id = _get_vendor_studio_id(user_id)
    permanent = request.args.get('permanent', '').lower() in ('1', 'true', 'yes')
    try:
        with get_db_cursor(commit=True) as cur:
            if permanent:
                cur.execute("SELECT template_id FROM photostrip_templates WHERE template_id = %s AND studio_id = %s;", (template_id, studio_id))
                if not cur.fetchone():
                    return error_response("Template not found.", 404)

                cur.execute("SELECT COUNT(*) AS cnt FROM bookings WHERE template_id = %s;", (template_id,))
                in_bookings = cur.fetchone()['cnt'] > 0
                if not in_bookings:
                    cur.execute("SELECT to_regclass('public.booking_templates') AS tbl;")
                    if cur.fetchone()['tbl']:
                        cur.execute("SELECT COUNT(*) AS cnt FROM booking_templates WHERE template_id = %s;", (template_id,))
                        in_bookings = cur.fetchone()['cnt'] > 0
                if in_bookings:
                    return error_response("Cannot permanently delete this template because it is linked to existing bookings. Deactivate it instead.", 409)

                cur.execute("DELETE FROM photostrip_templates WHERE template_id = %s AND studio_id = %s RETURNING template_id;", (template_id, studio_id))
                return success_response(None, "Template deleted permanently.")

            cur.execute("UPDATE photostrip_templates SET is_active = FALSE WHERE template_id = %s AND studio_id = %s RETURNING template_id;", (template_id, studio_id))
            deleted = cur.fetchone()
            if not deleted:
                return error_response("Template not found.", 404)
        return success_response(None, "Template deactivated successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 6. Vendor Verification & KYC Submissions (1:N History)
# ------------------------------------------------------------
@vendor_bp.route('/verification', methods=['GET'])
@require_role('vendor')
def get_verification_status():
    user_id = request.current_user['user_id']
    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT verification_id, vendor_id, business_name, business_info, 
                       status, admin_remarks, reviewed_by, submitted_at, updated_at
                FROM vendor_verifications
                WHERE vendor_id = %s
                ORDER BY submitted_at DESC;
            """, (user_id,))
            submissions = _format_rows(cur.fetchall())

            for sub in submissions:
                cur.execute("""
                    SELECT document_id, document_type, file_url, uploaded_at
                    FROM vendor_documents
                    WHERE verification_id = %s;
                """, (sub['verification_id'],))
                sub['documents'] = _format_rows(cur.fetchall())

        return success_response(submissions, "Verification history fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

@vendor_bp.route('/verification', methods=['POST'])
@require_role('vendor')
def submit_verification():
    user_id = request.current_user['user_id']
    data = request.get_json() or {}

    business_name = data.get('business_name', '').strip()
    business_info = data.get('business_info', '').strip()
    documents = data.get('documents', [])  # list of { document_type: "...", file_url: "..." }

    if not business_name or not business_info:
        return error_response("business_name and business_info are required.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                INSERT INTO vendor_verifications (vendor_id, business_name, business_info, status, submitted_at, updated_at)
                VALUES (%s, %s, %s, 'pending', NOW(), NOW())
                RETURNING *;
            """, (user_id, business_name, business_info))
            new_sub = _format_row(cur.fetchone())

            # Insert document attachments
            for doc in documents:
                cur.execute("""
                    INSERT INTO vendor_documents (verification_id, document_type, file_url)
                    VALUES (%s, %s, %s);
                """, (new_sub['verification_id'], doc.get('document_type', 'business_permit'), doc.get('file_url', '')))

            # Notify active platform admins of the new KYC submission
            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                SELECT user_id, 'verification', %s, %s, '/admin/kyc'
                FROM users
                WHERE role = 'admin' AND account_status = 'active';
            """, (f"New vendor KYC submission from {business_name} is awaiting review.", new_sub['verification_id']))

        return success_response(new_sub, "Vendor verification submitted successfully. Awaiting platform admin review.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
