```mermaid
erDiagram
    direction TB

    users ||--o{ vendor_verifications : "submits"
    vendor_verifications ||--o{ vendor_documents : "includes"
    users ||--o{ studios : "owns"
    users ||--o{ saved_studios : "saves"
    users ||--o{ saved_packages : "saves"
    users ||--o{ bookings : "places"
    users ||--o{ notifications : "receives"
    users ||--o{ conversations : "participates"
    users ||--o{ messages : "sends"
    users ||--o{ reviews : "writes"
    users ||--o{ moderation_reports : "submits"

    studios ||--o{ saved_studios : "saved_by"
    studios ||--o{ studio_categories : "tagged_with"
    categories ||--o{ studio_categories : "categorizes"
    studios ||--o{ studio_images : "displays"
    studios ||--o{ studio_availability : "schedules"
    studios ||--o{ packages : "offers"
    studios ||--o{ addons : "offers"
    studios ||--o{ photostrip_templates : "provides"
    studios ||--o{ bookings : "receives"
    studios ||--o{ conversations : "has"
    studios ||--o{ reviews : "receives"

    packages ||--o{ saved_packages : "saved_by"
    packages ||--o{ package_images : "gallery"
    packages ||--o{ package_addons : "allows"
    addons ||--o{ package_addons : "assigned_to"
    packages ||--o{ bookings : "selected_in"
    photostrip_templates ||--o{ bookings : "chosen_for"

    bookings ||--o{ booking_addons : "includes"
    bookings ||--o{ booking_templates : "uses"
    photostrip_templates ||--o{ booking_templates : "selected_in"
    addons ||--o{ booking_addons : "added_to"
    bookings ||--o| studio_availability : "blocks_date"
    bookings ||--o{ payments : "paid_via"
    bookings ||--o| commissions : "generates"
    bookings ||--o| reviews : "reviewed_by"

    conversations ||--o{ messages : "contains"

    users {
        bigserial user_id PK
        varchar full_name
        varchar email UK
        text password_hash
        varchar role
        boolean email_verified
        varchar phone
        text profile_pic_url
        varchar account_status
        timestamp created_at
        timestamp deleted_at
    }

    vendor_verifications {
        bigserial verification_id PK
        bigint vendor_id FK
        varchar business_name
        text business_info
        varchar status
        text admin_remarks
        bigint reviewed_by FK
        timestamp submitted_at
        timestamp updated_at
    }

    vendor_documents {
        bigserial document_id PK
        bigint verification_id FK
        varchar document_type
        text file_url
        timestamp uploaded_at
    }

    categories {
        serial category_id PK
        varchar name UK
        boolean is_active
    }

    studios {
        bigserial studio_id PK
        bigint vendor_id FK
        varchar studio_name
        text description
        text logo_url
        text cover_photo_url
        varchar location
        text service_areas
        varchar operating_hours
        numeric travel_fee
        int max_bookings_per_day
        varchar contact_info
        varchar book_ahead
        varchar space_needed
        varchar digital_delivery
        varchar print_formats
        text addons_summary
        text booking_policy
        varchar status
    }

    saved_studios {
        bigint user_id PK,FK
        bigint studio_id PK,FK
        timestamp created_at
    }

    studio_categories {
        bigint studio_id PK,FK
        int category_id PK,FK
    }

    studio_images {
        bigserial image_id PK
        bigint studio_id FK
        text image_url
        varchar public_id
        timestamp uploaded_at
    }

    studio_availability {
        bigserial availability_id PK
        bigint studio_id FK
        bigint booking_id FK
        date date
        boolean is_available
        varchar reason
    }

    packages {
        bigserial package_id PK
        bigint studio_id FK
        varchar name
        text description
        text inclusions
        numeric price
        int duration_hours
        text image_url
        boolean is_active
    }

    saved_packages {
        bigint user_id PK,FK
        bigint package_id PK,FK
        timestamp created_at
    }

    package_images {
        bigserial image_id PK
        bigint package_id FK
        text image_url
        int sort_order
        timestamp uploaded_at
    }

    addons {
        bigserial addon_id PK
        bigint studio_id FK
        varchar name
        numeric price
        boolean is_active
    }

    package_addons {
        bigint package_id PK,FK
        bigint addon_id PK,FK
    }

    photostrip_templates {
        bigserial template_id PK
        bigint studio_id FK
        varchar name
        text preview_url
        boolean is_active
    }

    bookings {
        bigserial booking_id PK
        bigint client_id FK
        bigint studio_id FK
        bigint package_id FK
        bigint template_id FK
        date event_date
        time event_time
        varchar event_type
        varchar event_location
        text event_details
        varchar contact_name
        varchar contact_phone
        varchar contact_email
        numeric package_price_snapshot
        numeric travel_fee_snapshot
        numeric total_amount
        varchar status
        timestamp created_at
    }

    booking_addons {
        bigint booking_id PK,FK
        bigint addon_id PK,FK
        int quantity
        numeric price_snapshot
    }

    booking_templates {
        int booking_id PK,FK
        int template_id PK,FK
    }

    payments {
        bigserial payment_id PK
        bigint booking_id FK
        numeric amount
        varchar payment_type
        varchar payment_method
        varchar reference_number UK
        varchar status
        timestamp paid_at
    }

    commissions {
        bigserial commission_id PK
        bigint booking_id FK
        bigint vendor_id FK
        numeric commission_rate
        numeric commission_amount
        numeric net_vendor_earnings
        varchar settlement_status
        text settlement_receipt_url
        timestamp settled_at
    }

    conversations {
        bigserial conversation_id PK
        bigint client_id FK
        bigint studio_id FK
        timestamp created_at
    }

    messages {
        bigserial message_id PK
        bigint conversation_id FK
        bigint sender_id FK
        text body
        text attachment_url
        boolean is_read
        timestamp sent_at
    }

    reviews {
        bigserial review_id PK
        bigint booking_id FK
        bigint client_id FK
        bigint studio_id FK
        int rating
        text comment
        text vendor_reply
        timestamp created_at
        timestamp updated_at
    }

    notifications {
        bigserial notification_id PK
        bigint user_id FK
        varchar type
        text message
        bigint reference_id
        text action_url
        boolean is_read
        timestamp created_at
    }

    moderation_reports {
        bigserial report_id PK
        bigint reporter_id FK
        varchar target_type
        bigint target_id
        text reason
        text evidence_url
        varchar status
        bigint resolved_by FK
        timestamp created_at
    }
```
