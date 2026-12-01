/**
 * GreenLedger ESG Notification Types
 * Aligned with backend FastAPI Pydantic v2 schemas and notification models.
 */

export type NotificationRecipientType = "user" | "administrator";

export type NotificationCategory =
    | "activity"
    | "approval"
    | "security"
    | "user_rbac"
    | "reporting_period"
    | "facility"
    | "climate_risk"
    | "lwg"
    | "cbam"
    | "brsr"
    | "eia"
    | "scope_3"
    | "system"
    | "digest";

export type NotificationSeverity =
    | "info"
    | "success"
    | "warning"
    | "action_required"
    | "critical";

export type NotificationChannel = "in_app" | "email";

export type NotificationDigestFrequency =
    | "immediate"
    | "hourly"
    | "daily"
    | "weekly"
    | "none";

export type NotificationDeliveryStatus =
    | "pending"
    | "processing"
    | "sent"
    | "failed"
    | "skipped"
    | "dead_letter";

export type UserRole =
    | "TENANT_OWNER"
    | "TENANT_ADMIN"
    | "ESG_TEAM"
    | "FACILITY_HEAD"
    | "AUDITOR";

export type NotificationEventType =
    // Scope 1 & Scope 2 Activities
    | "activity_submitted"
    | "activity_created_approved"
    | "activity_approved"
    | "activity_rejected"
    | "activity_amended"
    | "activity_deleted"
    | "activity_document_uploaded"
    | "activity_document_deleted"
    | "bulk_import_completed"
    // Scope 3 Activities & Travel
    | "scope3_activity_submitted"
    | "scope3_activity_created_approved"
    | "scope3_activity_verified"
    | "scope3_activity_rejected"
    | "scope3_activity_amended"
    | "scope3_activity_deleted"
    | "scope3_document_uploaded"
    | "scope3_document_deleted"
    // User Management & RBAC
    | "user_created"
    | "user_invited"
    | "user_verified"
    | "user_role_changed"
    | "user_permissions_modified"
    | "user_facility_assigned"
    | "user_activated"
    | "user_deactivated"
    | "user_deleted"
    // Account Security
    | "user_mfa_enabled"
    | "user_mfa_disabled"
    | "user_password_changed"
    | "user_security_alert"
    // Reporting Periods
    | "reporting_period_created"
    | "reporting_period_updated"
    | "reporting_period_locked"
    | "reporting_period_archived"
    | "reporting_period_deleted"
    // Facilities, Sub-Units, Meters & Contacts
    | "facility_created"
    | "facility_updated"
    | "facility_decommissioned"
    | "meter_created"
    | "meter_decommissioned"
    | "sub_unit_decommissioned"
    | "contact_updated"
    // Climate Risk
    | "climate_risk_run_completed"
    | "climate_risk_submitted"
    | "climate_risk_reopened"
    | "climate_risk_approved"
    | "climate_risk_rating_overridden"
    | "climate_risk_rating_override_cleared"
    | "climate_risk_version_created"
    // LWG, CBAM, BRSR, EIA, Custom Fuels
    | "lwg_audit_result_saved"
    | "lwg_excel_imported"
    | "lwg_evidence_uploaded"
    | "cbam_installation_saved"
    | "cbam_source_stream_updated"
    | "brsr_report_generated"
    | "eia_disclosure_saved"
    | "custom_fuel_changed"
    // Tenant Lifecycle & Platform Administration
    | "tenant_registration_submitted"
    | "tenant_registration_approved"
    | "tenant_esg_config_updated"
    | "platform_ruleset_published"
    | "emission_factor_deprecated"
    | "platform_announcement"
    | "digest_summary";

export interface NotificationActorSummary {
    type: "user" | "administrator" | "system" | string;
    user_id: string | null;
    admin_id: string | null;
    name: string | null;
    email: string | null;
}

export interface NotificationResponse {
    id: string;
    sequence_id: number;
    tenant_id: string | null;
    recipient_type: NotificationRecipientType;
    recipient_user_id: string | null;
    recipient_admin_id: string | null;
    actor: NotificationActorSummary;
    event_type: NotificationEventType;
    category: NotificationCategory;
    severity: NotificationSeverity;
    module: string | null;
    title: string;
    message: string;
    resource_type: string | null;
    resource_id: string | null;
    resource_identifier: string | null;
    facility_id: string | null;
    reporting_period_id: string | null;
    action_url: string | null;
    metadata_json: Record<string, unknown> | null;
    group_key: string | null;
    is_read: boolean;
    read_at: string | null;
    is_archived: boolean;
    archived_at: string | null;
    created_at: string;
}

export interface NotificationPaginationMeta {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
}

export interface NotificationListResponse {
    items: NotificationResponse[];
    pagination: NotificationPaginationMeta;
    unread_count: number;
}

export interface NotificationUnreadCountResponse {
    total_unread: number;
    by_category: Record<string, number>;
    by_severity: Record<string, number>;
}

export interface NotificationStreamTicketResponse {
    ticket: string;
    expires_in_seconds: number;
    stream_path: string;
}

export interface NotificationStreamPayload {
    notification?: NotificationResponse;
    sync_required?: boolean;
    notification_id?: string;
    unread_count: number | null;
}

export interface NotificationPreferenceUpsertItem {
    category?: NotificationCategory | null;
    event_type?: NotificationEventType | null;
    in_app_enabled: boolean;
    email_enabled: boolean;
    digest_frequency: NotificationDigestFrequency;
    muted_until?: string | null;
    quiet_hours_start?: string | null;
    quiet_hours_end?: string | null;
    timezone?: string | null;
}

export interface NotificationPreferenceBulkUpdateRequest {
    preferences: NotificationPreferenceUpsertItem[];
}

export interface NotificationPreferenceResponse {
    id: string;
    owner_type: NotificationRecipientType;
    category: NotificationCategory | null;
    event_type: NotificationEventType | null;
    in_app_enabled: boolean;
    email_enabled: boolean;
    digest_frequency: NotificationDigestFrequency;
    muted_until: string | null;
    quiet_hours_start: string | null;
    quiet_hours_end: string | null;
    timezone: string | null;
    updated_at: string;
}

export interface NotificationEffectivePreferenceItem {
    event_type: NotificationEventType;
    category: NotificationCategory;
    in_app_enabled: boolean;
    email_enabled: boolean;
    digest_frequency: NotificationDigestFrequency;
    muted_until: string | null;
    source_scope: "event" | "category" | "global" | "catalog_default";
}

export interface NotificationEffectivePreferencesResponse {
    stored_rules: NotificationPreferenceResponse[];
    effective_by_event: NotificationEffectivePreferenceItem[];
}

export interface NotificationDeliveryResponse {
    id: string;
    notification_id: string;
    tenant_id: string | null;
    channel: NotificationChannel;
    recipient_address: string | null;
    status: NotificationDeliveryStatus;
    digest_frequency: NotificationDigestFrequency;
    digest_sent_at: string | null;
    attempt_count: number;
    max_attempts: number;
    next_retry_at: string | null;
    last_attempted_at: string | null;
    delivered_at: string | null;
    last_error: string | null;
    provider_response: Record<string, unknown> | null;
    created_at: string;
    updated_at: string;
}

export interface NotificationMarkAllReadRequest {
    category?: NotificationCategory | null;
    before?: string | null;
}

export interface NotificationFilterParams {
    is_read?: boolean;
    is_archived?: boolean;
    category?: NotificationCategory;
    severity?: NotificationSeverity;
    event_type?: NotificationEventType;
    facility_id?: string;
    search?: string;
    from_date?: string;
    to_date?: string;
    page?: number;
    page_size?: number;
}
