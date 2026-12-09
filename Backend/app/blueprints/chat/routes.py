from flask import request
from app.blueprints.chat import chat_bp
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
# 1. List User's Active Conversations
# ------------------------------------------------------------
@chat_bp.route('', methods=['GET'])
@token_required
def list_conversations():
    user = request.current_user
    user_id = user['user_id']
    role = user['role']

    archived_param = (request.args.get('archived') or 'all').strip().lower()
    archive_col = 'c.client_archived' if role == 'client' else ('c.vendor_archived' if role == 'vendor' else 'FALSE')

    query = f"""
        SELECT 
            c.conversation_id,
            c.client_id,
            u.full_name AS client_name,
            u.profile_pic_url AS client_avatar,
            c.studio_id,
            s.studio_name,
            s.logo_url AS studio_logo,
            s.vendor_id,
            c.created_at,
            {archive_col} AS is_archived,
            (
                SELECT body FROM messages m 
                WHERE m.conversation_id = c.conversation_id 
                ORDER BY sent_at DESC LIMIT 1
            ) AS last_message,
            (
                SELECT sent_at FROM messages m 
                WHERE m.conversation_id = c.conversation_id 
                ORDER BY sent_at DESC LIMIT 1
            ) AS last_message_time,
            (
                SELECT COUNT(*) FROM messages m 
                WHERE m.conversation_id = c.conversation_id 
                  AND m.sender_id != %s 
                  AND m.is_read = FALSE
            ) AS unread_count
        FROM conversations c
        JOIN users u ON c.client_id = u.user_id
        JOIN studios s ON c.studio_id = s.studio_id
    """
    params = [user_id]
    where_clauses = []

    if role == 'client':
        where_clauses.append("c.client_id = %s")
        params.append(user_id)
        if archived_param == 'true':
            where_clauses.append("c.client_archived = TRUE")
        elif archived_param == 'false':
            where_clauses.append("c.client_archived = FALSE")
    elif role == 'vendor':
        where_clauses.append("s.vendor_id = %s")
        params.append(user_id)
        if archived_param == 'true':
            where_clauses.append("c.vendor_archived = TRUE")
        elif archived_param == 'false':
            where_clauses.append("c.vendor_archived = FALSE")

    if where_clauses:
        query += " WHERE " + " AND ".join(where_clauses)

    query += " ORDER BY last_message_time DESC NULLS LAST, c.created_at DESC;"

    try:
        with get_db_cursor() as cur:
            cur.execute(query, tuple(params))
            threads = _format_rows(cur.fetchall())
        return success_response(threads, "Conversations retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 2. Get or Create Conversation with Studio (Client Only)
# ------------------------------------------------------------
@chat_bp.route('', methods=['POST'])
@token_required
def get_or_create_conversation():
    user = request.current_user
    if user['role'] != 'client':
        return error_response("Only clients can initiate conversations with studios.", 403)

    client_id = user['user_id']
    data = request.get_json() or {}
    studio_id = data.get('studio_id')

    if not studio_id:
        return error_response("studio_id is required.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            # Verify studio exists
            cur.execute("SELECT studio_id, studio_name FROM studios WHERE studio_id = %s AND status = 'active';", (studio_id,))
            studio = cur.fetchone()
            if not studio:
                return error_response("Studio not found or inactive.", 404)

            # Insert or fetch existing conversation
            cur.execute("""
                INSERT INTO conversations (client_id, studio_id, created_at)
                VALUES (%s, %s, NOW())
                ON CONFLICT (client_id, studio_id) DO NOTHING
                RETURNING conversation_id, client_id, studio_id, created_at;
            """, (client_id, studio_id))
            conv = cur.fetchone()

            if not conv:
                cur.execute("SELECT conversation_id, client_id, studio_id, created_at FROM conversations WHERE client_id = %s AND studio_id = %s;", (client_id, studio_id))
                conv = cur.fetchone()

        return success_response(_format_row(conv), "Conversation ready.", 200)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 3. Get Conversation Message History
# ------------------------------------------------------------
@chat_bp.route('/<int:conversation_id>/messages', methods=['GET'])
@token_required
def get_messages(conversation_id):
    user = request.current_user
    user_id = user['user_id']
    role = user['role']

    try:
        with get_db_cursor(commit=True) as cur:
            # Verify user has access to conversation
            cur.execute("""
                SELECT c.conversation_id, c.client_id, s.vendor_id
                FROM conversations c
                JOIN studios s ON c.studio_id = s.studio_id
                WHERE c.conversation_id = %s;
            """, (conversation_id,))
            conv = cur.fetchone()

            if not conv:
                return error_response("Conversation not found.", 404)

            if role == 'client' and conv['client_id'] != user_id:
                return error_response("Unauthorized.", 403)
            if role == 'vendor' and conv['vendor_id'] != user_id:
                return error_response("Unauthorized.", 403)

            # Automatically mark incoming unread messages as read
            cur.execute("""
                UPDATE messages 
                SET is_read = TRUE 
                WHERE conversation_id = %s AND sender_id != %s AND is_read = FALSE;
            """, (conversation_id, user_id))

            # Fetch messages
            cur.execute("""
                SELECT 
                    m.message_id,
                    m.conversation_id,
                    m.sender_id,
                    u.full_name AS sender_name,
                    u.profile_pic_url AS sender_avatar,
                    m.body,
                    m.attachment_url,
                    m.is_read,
                    m.sent_at
                FROM messages m
                JOIN users u ON m.sender_id = u.user_id
                WHERE m.conversation_id = %s
                ORDER BY m.sent_at ASC;
            """, (conversation_id,))
            messages = _format_rows(cur.fetchall())

        return success_response(messages, "Messages retrieved successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)

# ------------------------------------------------------------
# 4. Send Message (Text and/or Attachment)
# ------------------------------------------------------------
@chat_bp.route('/<int:conversation_id>/messages', methods=['POST'])
@token_required
def send_message(conversation_id):
    user = request.current_user
    user_id = user['user_id']
    role = user['role']
    data = request.get_json() or {}

    body = data.get('body', '').strip()
    attachment_url = data.get('attachment_url', '').strip()

    if not body and not attachment_url:
        return error_response("Message must contain either text body or an attachment_url.", 400)

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT c.conversation_id, c.client_id, s.vendor_id, s.studio_name
                FROM conversations c
                JOIN studios s ON c.studio_id = s.studio_id
                WHERE c.conversation_id = %s;
            """, (conversation_id,))
            conv = cur.fetchone()

            if not conv:
                return error_response("Conversation not found.", 404)

            if role == 'client' and conv['client_id'] != user_id:
                return error_response("Unauthorized.", 403)
            if role == 'vendor' and conv['vendor_id'] != user_id:
                return error_response("Unauthorized.", 403)

            # Insert message
            cur.execute("""
                INSERT INTO messages (conversation_id, sender_id, body, attachment_url, is_read, sent_at)
                VALUES (%s, %s, %s, %s, FALSE, NOW())
                RETURNING *;
            """, (conversation_id, user_id, body, attachment_url if attachment_url else None))
            new_msg = _format_row(cur.fetchone())

            # QA-07: Unarchive conversation for both participants when new activity arrives
            cur.execute("""
                UPDATE conversations
                SET client_archived = FALSE, vendor_archived = FALSE
                WHERE conversation_id = %s;
            """, (conversation_id,))

            # Notify the other participant
            recipient_id = conv['vendor_id'] if user_id == conv['client_id'] else conv['client_id']
            sender_title = user.get('full_name', 'Someone')
            snippet = body[:50] + '...' if len(body) > 50 else (body or '[Attachment]')

            cur.execute("""
                INSERT INTO notifications (user_id, type, message, reference_id, action_url)
                VALUES (%s, 'message', %s, %s, %s);
            """, (recipient_id, f"New message from {sender_title}: {snippet}", conversation_id, f"/inbox/{conversation_id}"))

        return success_response(new_msg, "Message sent successfully.", 201)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)


# ------------------------------------------------------------
# 5. Delete Own Message
# ------------------------------------------------------------
@chat_bp.route('/<int:conversation_id>/messages/<int:message_id>', methods=['DELETE'])
@token_required
def delete_message(conversation_id, message_id):
    user = request.current_user
    user_id = user['user_id']
    role = user['role']

    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT c.conversation_id, c.client_id, s.vendor_id
                FROM conversations c
                JOIN studios s ON c.studio_id = s.studio_id
                WHERE c.conversation_id = %s;
            """, (conversation_id,))
            conv = cur.fetchone()

            if not conv:
                return error_response("Conversation not found.", 404)

            if role == 'client' and conv['client_id'] != user_id:
                return error_response("Unauthorized.", 403)
            if role == 'vendor' and conv['vendor_id'] != user_id:
                return error_response("Unauthorized.", 403)

            cur.execute("""
                SELECT message_id, sender_id
                FROM messages
                WHERE message_id = %s AND conversation_id = %s;
            """, (message_id, conversation_id))
            msg = cur.fetchone()

            if not msg:
                return error_response("Message not found.", 404)
            if msg['sender_id'] != user_id:
                return error_response("You can only delete your own messages.", 403)

            cur.execute("""
                DELETE FROM messages
                WHERE message_id = %s AND conversation_id = %s AND sender_id = %s
                RETURNING message_id;
            """, (message_id, conversation_id, user_id))

        return success_response({"message_id": message_id}, "Message deleted successfully.")
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)


# ------------------------------------------------------------
# 6. Archive / Unarchive Conversation (QA-07)
# ------------------------------------------------------------
@chat_bp.route('/<int:conversation_id>/archive', methods=['PATCH'])
@token_required
def toggle_archive_conversation(conversation_id):
    user = request.current_user
    user_id = user['user_id']
    role = user['role']
    data = request.get_json(silent=True) or {}

    if role not in ('client', 'vendor'):
        return error_response("Only clients and studio vendors can archive conversations.", 403)

    archived = data.get('archived')
    try:
        with get_db_cursor(commit=True) as cur:
            cur.execute("""
                SELECT c.conversation_id, c.client_id, c.client_archived, c.vendor_archived, s.vendor_id
                FROM conversations c
                JOIN studios s ON c.studio_id = s.studio_id
                WHERE c.conversation_id = %s;
            """, (conversation_id,))
            conv = cur.fetchone()
            if not conv:
                return error_response("Conversation not found.", 404)

            if role == 'client':
                if conv['client_id'] != user_id:
                    return error_response("Unauthorized.", 403)
                new_val = (not bool(conv['client_archived'])) if archived is None else bool(archived)
                cur.execute(
                    "UPDATE conversations SET client_archived = %s WHERE conversation_id = %s;",
                    (new_val, conversation_id)
                )
            else:
                if conv['vendor_id'] != user_id:
                    return error_response("Unauthorized.", 403)
                new_val = (not bool(conv['vendor_archived'])) if archived is None else bool(archived)
                cur.execute(
                    "UPDATE conversations SET vendor_archived = %s WHERE conversation_id = %s;",
                    (new_val, conversation_id)
                )

        msg = "Conversation archived." if new_val else "Conversation restored to inbox."
        return success_response({"conversation_id": conversation_id, "is_archived": new_val}, msg)
    except Exception as e:
        return error_response(f"Database error: {str(e)}", 500)
