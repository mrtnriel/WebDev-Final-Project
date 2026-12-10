from datetime import datetime
from decimal import Decimal
from flask import request
from app.blueprints.marketplace import marketplace_bp
from app.db import get_db_cursor
from app.utils.responses import success_response, error_response

def _format_row(row):
    """Helper to convert decimals and dates to JSON-serializable types."""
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
# 1. List All Active Occasion Categories
# ------------------------------------------------------------
@marketplace_bp.route('/categories', methods=['GET'])
def get_categories():
    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT category_id, name 
                FROM categories 
                WHERE is_active = TRUE 
                ORDER BY name ASC;
            """)
            categories = _format_rows(cur.fetchall())
        return success_response(categories, "Categories fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Browse & Search Studios (with Filters & Rating Calculation)
# ------------------------------------------------------------
@marketplace_bp.route('/studios', methods=['GET'])
def get_studios():
    category_id = request.args.get('category_id', type=int)
    location = request.args.get('location', '').strip()
    search = request.args.get('search', '').strip()
    sort_by = request.args.get('sort_by', 'rating').strip().lower()
    min_price = request.args.get('min_price', type=float)
    max_price = request.args.get('max_price', type=float)
    event_date_str = (request.args.get('date') or request.args.get('event_date') or '').strip()
    event_date = None
    if event_date_str:
        try:
            event_date = datetime.strptime(event_date_str, '%Y-%m-%d').date()
        except ValueError:
            return error_response("Invalid date format. Use YYYY-MM-DD.", 400)

    query = """
        SELECT 
            s.studio_id,
            s.studio_name,
            s.description,
            s.logo_url,
            s.cover_photo_url,
            s.location,
            s.service_areas,
            s.operating_hours,
            s.travel_fee,
            s.max_bookings_per_day,
            s.book_ahead,
            s.space_needed,
            s.digital_delivery,
            s.print_formats,
            s.status,
            COALESCE(ROUND(AVG(r.rating), 1), 0.0) AS average_rating,
            COUNT(DISTINCT r.review_id) AS total_reviews,
            COALESCE(MIN(p.price), 0.00) AS starting_price,
            COALESCE(
                JSON_AGG(DISTINCT JSONB_BUILD_OBJECT('category_id', c.category_id, 'name', c.name)) 
                FILTER (WHERE c.category_id IS NOT NULL), '[]'
            ) AS categories
        FROM studios s
        JOIN users u ON s.vendor_id = u.user_id
        LEFT JOIN reviews r ON s.studio_id = r.studio_id
        LEFT JOIN packages p ON s.studio_id = p.studio_id AND p.is_active = TRUE
        LEFT JOIN studio_categories sc ON s.studio_id = sc.studio_id
        LEFT JOIN categories c ON sc.category_id = c.category_id AND c.is_active = TRUE
        WHERE s.status = 'active' AND u.account_status = 'active'
    """
    params = []

    if category_id:
        query += " AND s.studio_id IN (SELECT studio_id FROM studio_categories WHERE category_id = %s)"
        params.append(category_id)

    if location:
        query += " AND (s.location ILIKE %s OR s.service_areas ILIKE %s)"
        params.extend([f"%{location}%", f"%{location}%"])

    if search:
        query += " AND (s.studio_name ILIKE %s OR s.description ILIKE %s OR s.location ILIKE %s OR s.service_areas ILIKE %s)"
        params.extend([f"%{search}%", f"%{search}%", f"%{search}%", f"%{search}%"])

    # QA-16: Filter out studios blocked or at max capacity on selected event date
    if event_date:
        query += """
            AND NOT EXISTS (
                SELECT 1 FROM studio_availability sa
                WHERE sa.studio_id = s.studio_id
                  AND sa.date = %s
                  AND sa.is_available = FALSE
                  AND sa.booking_id IS NULL
            )
            AND (
                SELECT COUNT(*) FROM bookings b_cap
                WHERE b_cap.studio_id = s.studio_id
                  AND b_cap.event_date = %s
                  AND b_cap.status NOT IN ('cancelled', 'rejected')
            ) < s.max_bookings_per_day
        """
        params.extend([event_date, event_date])

    # QA-15: Custom min/max price filtering against active packages
    if min_price is not None and max_price is not None:
        query += " AND EXISTS (SELECT 1 FROM packages pf WHERE pf.studio_id = s.studio_id AND pf.is_active = TRUE AND pf.price >= %s AND pf.price <= %s)"
        params.extend([min_price, max_price])
    elif min_price is not None:
        query += " AND EXISTS (SELECT 1 FROM packages pf WHERE pf.studio_id = s.studio_id AND pf.is_active = TRUE AND pf.price >= %s)"
        params.append(min_price)
    elif max_price is not None:
        query += " AND EXISTS (SELECT 1 FROM packages pf WHERE pf.studio_id = s.studio_id AND pf.is_active = TRUE AND pf.price <= %s)"
        params.append(max_price)

    query += " GROUP BY s.studio_id"

    # Sorting
    if sort_by == 'price_low':
        query += " ORDER BY starting_price ASC, average_rating DESC"
    elif sort_by == 'price_high':
        query += " ORDER BY starting_price DESC, average_rating DESC"
    elif sort_by == 'name':
        query += " ORDER BY s.studio_name ASC"
    else:  # default by rating
        query += " ORDER BY average_rating DESC, total_reviews DESC"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            studios = _format_rows(cur.fetchall())
        return success_response(studios, "Studios fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Get Detailed Studio Storefront Profile
# ------------------------------------------------------------
@marketplace_bp.route('/studios/<int:studio_id>', methods=['GET'])
def get_studio_detail(studio_id):
    try:
        with get_db_cursor() as cur:
            # 1. Fetch main studio info
            cur.execute("""
                SELECT 
                    s.studio_id,
                    s.vendor_id,
                    s.studio_name,
                    s.description,
                    s.logo_url,
                    s.cover_photo_url,
                    s.location,
                    s.service_areas,
                    s.operating_hours,
                    s.travel_fee,
                    s.max_bookings_per_day,
                    s.contact_info,
                    s.book_ahead,
                    s.space_needed,
                    s.digital_delivery,
                    s.print_formats,
                    s.addons_summary,
                    s.booking_policy,
                    s.status,
                    COALESCE(ROUND(AVG(r.rating), 1), 0.0) AS average_rating,
                    COUNT(r.review_id) AS total_reviews
                FROM studios s
                LEFT JOIN reviews r ON s.studio_id = r.studio_id
                WHERE s.studio_id = %s AND s.status = 'active'
                GROUP BY s.studio_id;
            """, (studio_id,))
            studio = cur.fetchone()

            if not studio:
                return error_response(f"Studio with ID {studio_id} not found or inactive.", 404)

            studio_data = _format_row(studio)

            # 2. Fetch categories
            cur.execute("""
                SELECT c.category_id, c.name
                FROM studio_categories sc
                JOIN categories c ON sc.category_id = c.category_id
                WHERE sc.studio_id = %s AND c.is_active = TRUE
                ORDER BY c.name ASC;
            """, (studio_id,))
            studio_data['categories'] = _format_rows(cur.fetchall())

            # 3. Fetch portfolio images
            cur.execute("""
                SELECT image_id, image_url, public_id, uploaded_at
                FROM studio_images
                WHERE studio_id = %s
                ORDER BY uploaded_at DESC;
            """, (studio_id,))
            studio_data['portfolio_images'] = _format_rows(cur.fetchall())

            # 4. Fetch packages with their assigned add-ons
            cur.execute("""
                SELECT package_id, studio_id, name, description, inclusions, 
                       price, duration_hours, image_url, is_active
                FROM packages
                WHERE studio_id = %s AND is_active = TRUE
                ORDER BY price ASC;
            """, (studio_id,))
            packages = _format_rows(cur.fetchall())

            for pkg in packages:
                cur.execute("""
                    SELECT a.addon_id, a.name, a.price
                    FROM package_addons pa
                    JOIN addons a ON pa.addon_id = a.addon_id
                    WHERE pa.package_id = %s AND a.is_active = TRUE;
                """, (pkg['package_id'],))
                pkg['compatible_addons'] = _format_rows(cur.fetchall())

            studio_data['packages'] = packages

            # 5. Fetch photostrip templates
            cur.execute("""
                SELECT template_id, name, preview_url, is_active
                FROM photostrip_templates
                WHERE studio_id = %s AND is_active = TRUE
                ORDER BY name ASC;
            """, (studio_id,))
            studio_data['photostrip_templates'] = _format_rows(cur.fetchall())

            # 6. Fetch verified reviews
            cur.execute("""
                SELECT 
                    r.review_id,
                    r.rating,
                    r.comment,
                    r.vendor_reply,
                    r.created_at,
                    u.full_name AS client_name,
                    u.profile_pic_url AS client_avatar
                FROM reviews r
                JOIN users u ON r.client_id = u.user_id
                WHERE r.studio_id = %s
                ORDER BY r.created_at DESC;
            """, (studio_id,))
            reviews_rows = _format_rows(cur.fetchall())
            studio_data['reviews'] = reviews_rows

            # QA-03: Provide explicit 1-5 star breakdown counts for rating bars
            breakdown = {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0}
            for rev in reviews_rows:
                key = str(int(rev.get('rating') or 0))
                if key in breakdown:
                    breakdown[key] += 1
            studio_data['rating_breakdown'] = breakdown

        return success_response(studio_data, "Studio details fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Monthly Calendar Availability (Open vs Blocked Dates)
# ------------------------------------------------------------
@marketplace_bp.route('/studios/<int:studio_id>/calendar', methods=['GET'])
def get_studio_calendar(studio_id):
    now = datetime.now()
    year = request.args.get('year', default=now.year, type=int)
    month = request.args.get('month', default=now.month, type=int)

    if month < 1 or month > 12:
        return error_response("Month must be between 1 and 12.", 400)

    try:
        with get_db_cursor() as cur:
            # 1. Fetch studio max capacity
            cur.execute("SELECT max_bookings_per_day FROM studios WHERE studio_id = %s AND status = 'active';", (studio_id,))
            studio = cur.fetchone()
            if not studio:
                return error_response(f"Studio with ID {studio_id} not found.", 404)

            max_capacity = studio['max_bookings_per_day']

            # 2. Get manual vendor blackouts for that month
            cur.execute("""
                SELECT date, reason 
                FROM studio_availability 
                WHERE studio_id = %s 
                  AND is_available = FALSE 
                  AND booking_id IS NULL
                  AND EXTRACT(YEAR FROM date) = %s 
                  AND EXTRACT(MONTH FROM date) = %s;
            """, (studio_id, year, month))
            manual_blocks = {r['date'].isoformat(): r['reason'] for r in cur.fetchall()}

            # 3. Get active booking counts per date
            cur.execute("""
                SELECT event_date, COUNT(*) AS booking_count
                FROM bookings
                WHERE studio_id = %s 
                  AND status NOT IN ('cancelled', 'rejected')
                  AND EXTRACT(YEAR FROM event_date) = %s 
                  AND EXTRACT(MONTH FROM event_date) = %s
                GROUP BY event_date;
            """, (studio_id, year, month))
            bookings_by_date = {r['event_date'].isoformat(): r['booking_count'] for r in cur.fetchall()}

        # Classify dates into blocked (fully booked or manually blacked out)
        all_dates = set(manual_blocks.keys()).union(set(bookings_by_date.keys()))
        date_status = []

        for d_str in sorted(all_dates):
            is_manual = d_str in manual_blocks
            b_count = bookings_by_date.get(d_str, 0)
            is_fully_booked = b_count >= max_capacity
            
            status = 'blocked' if (is_manual or is_fully_booked) else 'available'
            reason = manual_blocks.get(d_str) if is_manual else ('Fully Booked' if is_fully_booked else 'Available')

            date_status.append({
                "date": d_str,
                "status": status,
                "active_bookings": b_count,
                "max_capacity": max_capacity,
                "reason": reason
            })

        return success_response({
            "studio_id": studio_id,
            "year": year,
            "month": month,
            "max_bookings_per_day": max_capacity,
            "dates": date_status
        }, "Calendar availability fetched successfully.")

    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 5. Browse Packages (Across All Studios)
# ------------------------------------------------------------
@marketplace_bp.route('/packages', methods=['GET'])
def get_packages():
    studio_id = request.args.get('studio_id', type=int)
    min_price = request.args.get('min_price', type=float)
    max_price = request.args.get('max_price', type=float)
    min_duration = request.args.get('min_duration', type=int)
    location = request.args.get('location', '').strip()
    search = request.args.get('search', '').strip()
    event_date_str = (request.args.get('date') or request.args.get('event_date') or '').strip()
    event_date = None
    if event_date_str:
        try:
            event_date = datetime.strptime(event_date_str, '%Y-%m-%d').date()
        except ValueError:
            return error_response("Invalid date format. Use YYYY-MM-DD.", 400)

    query = """
        SELECT 
            p.package_id,
            p.studio_id,
            s.studio_name,
            s.location AS studio_location,
            s.service_areas AS studio_service_areas,
            s.logo_url AS studio_logo,
            p.name AS package_name,
            p.description,
            p.inclusions,
            p.price,
            p.duration_hours,
            p.image_url
        FROM packages p
        JOIN studios s ON p.studio_id = s.studio_id
        JOIN users u ON s.vendor_id = u.user_id
        WHERE p.is_active = TRUE AND s.status = 'active' AND u.account_status = 'active'
    """
    params = []

    if studio_id:
        query += " AND p.studio_id = %s"
        params.append(studio_id)

    if min_price is not None:
        query += " AND p.price >= %s"
        params.append(min_price)

    if max_price is not None:
        query += " AND p.price <= %s"
        params.append(max_price)

    if min_duration:
        query += " AND p.duration_hours >= %s"
        params.append(min_duration)

    if location:
        query += " AND (s.location ILIKE %s OR s.service_areas ILIKE %s)"
        params.extend([f"%{location}%", f"%{location}%"])

    if event_date:
        query += """
            AND NOT EXISTS (
                SELECT 1 FROM studio_availability sa
                WHERE sa.studio_id = s.studio_id
                  AND sa.date = %s
                  AND sa.is_available = FALSE
                  AND sa.booking_id IS NULL
            )
            AND (
                SELECT COUNT(*) FROM bookings b_cap
                WHERE b_cap.studio_id = s.studio_id
                  AND b_cap.event_date = %s
                  AND b_cap.status NOT IN ('cancelled', 'rejected')
            ) < s.max_bookings_per_day
        """
        params.extend([event_date, event_date])

    if search:
        query += " AND (p.name ILIKE %s OR p.description ILIKE %s OR s.studio_name ILIKE %s OR s.location ILIKE %s OR s.service_areas ILIKE %s)"
        params.extend([f"%{search}%", f"%{search}%", f"%{search}%", f"%{search}%", f"%{search}%"])

    query += " ORDER BY p.price ASC;"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            packages = _format_rows(cur.fetchall())
        return success_response(packages, "Packages fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 6. Get Package Detail & Instant Quote Calculator
# ------------------------------------------------------------
@marketplace_bp.route('/packages/<int:package_id>', methods=['GET'])
def get_package_detail(package_id):
    try:
        with get_db_cursor() as cur:
            cur.execute("""
                SELECT 
                    p.package_id,
                    p.studio_id,
                    s.studio_name,
                    s.location AS studio_location,
                    s.service_areas AS studio_service_areas,
                    s.travel_fee,
                    s.operating_hours,
                    p.name,
                    p.description,
                    p.inclusions,
                    p.price,
                    p.duration_hours,
                    p.image_url,
                    p.is_active
                FROM packages p
                JOIN studios s ON p.studio_id = s.studio_id
                WHERE p.package_id = %s AND p.is_active = TRUE AND s.status = 'active';
            """, (package_id,))
            package = cur.fetchone()

            if not package:
                return error_response(f"Package with ID {package_id} not found or inactive.", 404)

            package_data = _format_row(package)

            # Fetch multi-photo gallery (preserving primary image_url)
            gallery_images = []
            cur.execute("SELECT to_regclass('public.package_images') AS tbl;")
            if (cur.fetchone() or {}).get('tbl'):
                cur.execute("""
                    SELECT image_url
                    FROM package_images
                    WHERE package_id = %s
                    ORDER BY sort_order ASC, image_id ASC;
                """, (package_id,))
                gallery_images = [r['image_url'] for r in cur.fetchall() if r.get('image_url')]
            if package_data.get('image_url') and package_data['image_url'] not in gallery_images:
                gallery_images.insert(0, package_data['image_url'])
            package_data['gallery_images'] = gallery_images

            # Fetch compatible add-ons
            cur.execute("""
                SELECT a.addon_id, a.name, a.price
                FROM package_addons pa
                JOIN addons a ON pa.addon_id = a.addon_id
                WHERE pa.package_id = %s AND a.is_active = TRUE
                ORDER BY a.price ASC;
            """, (package_id,))
            package_data['compatible_addons'] = _format_rows(cur.fetchall())

            # Calculate quote breakdown for client
            base_price = package_data['price']
            travel_fee = package_data['travel_fee']
            subtotal = base_price + travel_fee
            downpayment_30 = round(subtotal * 0.30, 2)
            balance_70 = round(subtotal - downpayment_30, 2)

            package_data['quote_preview'] = {
                "base_package_price": base_price,
                "travel_fee": travel_fee,
                "initial_total": subtotal,
                "downpayment_30_percent": downpayment_30,
                "remaining_balance_70_percent": balance_70
            }

        return success_response(package_data, "Package details fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 7. Visual Photostrip Template Gallery
# ------------------------------------------------------------
@marketplace_bp.route('/templates', methods=['GET'])
def get_templates():
    studio_id = request.args.get('studio_id', type=int)
    
    query = """
        SELECT 
            pt.template_id,
            pt.studio_id,
            s.studio_name,
            pt.name,
            pt.preview_url,
            pt.is_active
        FROM photostrip_templates pt
        JOIN studios s ON pt.studio_id = s.studio_id
        WHERE pt.is_active = TRUE AND s.status = 'active'
    """
    params = []

    if studio_id:
        query += " AND pt.studio_id = %s"
        params.append(studio_id)

    query += " ORDER BY s.studio_name ASC, pt.name ASC;"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            templates = _format_rows(cur.fetchall())
        return success_response(templates, "Photostrip templates fetched successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
