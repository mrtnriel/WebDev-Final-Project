import html
import logging
import os
import smtplib
import threading
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr

from app.config import Config

logger = logging.getLogger(__name__)


def send_email(to_email: str, subject: str, html_body: str, text_body: str = "") -> bool:
    """
    Send a transactional email via SMTP (e.g. Gmail SMTP with App Password).
    Fail-safe: logs errors and returns False instead of raising so core API
    operations never fail due to email delivery issues.
    """
    smtp_user = (Config.SMTP_USER or "").strip()
    smtp_password = (Config.SMTP_PASSWORD or "").replace(" ", "").strip()

    if not smtp_user or not smtp_password:
        logger.warning("Email skipped: SMTP_USER or SMTP_PASSWORD is not configured.")
        return False

    if not to_email or "@" not in to_email:
        logger.warning("Email skipped: invalid recipient '%s'.", to_email)
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = formataddr((Config.SMTP_FROM_NAME or "Flicksy Studio Portal", smtp_user))
    msg["To"] = to_email

    if text_body:
        msg.attach(MIMEText(text_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(Config.SMTP_HOST, Config.SMTP_PORT, timeout=12) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.sendmail(smtp_user, [to_email], msg.as_string())
        logger.info("Email sent to %s | Subject: %s", to_email, subject)
        return True
    except Exception as exc:
        logger.error("Failed to send email to %s: %s", to_email, exc)
        return False


def send_vendor_kyc_decision_email(
    to_email: str,
    vendor_name: str,
    studio_name: str,
    status: str,
    admin_remarks: str = "",
) -> bool:
    """Send a Flicksy-branded KYC review decision email to a vendor."""
    safe_name = html.escape(vendor_name or "Vendor")
    safe_studio = html.escape(studio_name or "your studio")
    safe_remarks = html.escape((admin_remarks or "").strip())
    portal_url = f"{Config.FRONTEND_BASE_URL}/pages/vendor/login.html"

    status_key = (status or "").strip().lower()
    if status_key == "approved":
        subject = f"Your Flicksy Studio ({studio_name}) Has Been Approved!"
        badge_bg = "#e8f5ee"
        badge_color = "#1b6b3a"
        badge_label = "APPROVED"
        headline = "You're live on Flicksy!"
        lead = (
            f"Great news, {safe_name} — HQ Admin has approved your KYC verification for "
            f"<strong>{safe_studio}</strong>. Your public storefront is now active, and all "
            f"Vendor Dashboard tools (bookings, packages, calendar, and messaging) are unlocked."
        )
        cta_label = "Open Vendor Portal"
    elif status_key == "resubmit_required":
        subject = f"Action Required: Resubmit KYC Documents for {studio_name}"
        badge_bg = "#fff4e5"
        badge_color = "#8a5300"
        badge_label = "RESUBMISSION REQUIRED"
        headline = "Updated KYC documents requested"
        lead = (
            f"Hi {safe_name}, HQ Admin reviewed your verification submission for "
            f"<strong>{safe_studio}</strong> and requested updated supporting documents before approval."
        )
        cta_label = "Sign In & Resubmit KYC"
    else:
        subject = f"Update on Your Flicksy Studio Application ({studio_name})"
        badge_bg = "#fdecea"
        badge_color = "#b3261e"
        badge_label = "NOT APPROVED"
        headline = "Your studio application was not approved"
        lead = (
            f"Hi {safe_name}, your recent KYC verification submission for "
            f"<strong>{safe_studio}</strong> was not approved at this time. You can sign in to review "
            f"the remarks below and submit updated business documentation."
        )
        cta_label = "Review in Vendor Portal"

    remarks_html = ""
    if safe_remarks:
        remarks_html = f"""
        <div style="margin:20px 0;padding:14px 16px;border-radius:10px;background:#f7f6f3;border:1px solid #e2dfd9;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6e6a63;">HQ Admin Remarks</p>
          <p style="margin:0;font-size:14px;line-height:1.5;color:#1d1d1f;">{safe_remarks}</p>
        </div>
        """

    html_body = f"""
    <!DOCTYPE html>
    <html lang="en">
    <body style="margin:0;padding:24px;background:#f7f6f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d1d1f;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2dfd9;border-radius:14px;overflow:hidden;">
        <tr>
          <td style="padding:20px 28px;background:#5c0d10;color:#fcffd4;">
            <strong style="font-size:20px;letter-spacing:-0.02em;">flicksy.</strong>
            <span style="float:right;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;margin-top:4px;">Vendor Portal</span>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;">
            <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:{badge_bg};color:{badge_color};font-size:11px;font-weight:700;letter-spacing:0.06em;">{badge_label}</span>
            <h1 style="margin:14px 0 10px;font-size:22px;line-height:1.25;color:#1d1d1f;">{headline}</h1>
            <p style="margin:0 0 18px;font-size:14.5px;line-height:1.6;color:#4a4742;">{lead}</p>
            {remarks_html}
            <p style="margin:24px 0 0;">
              <a href="{html.escape(portal_url)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#5c0d10;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;">{cta_label}</a>
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 28px;border-top:1px solid #ece8df;background:#faf9f6;font-size:12px;color:#6e6a63;">
            Sent by Flicksy Studio Portal · Please do not reply directly to this automated message.
          </td>
        </tr>
      </table>
    </body>
    </html>
    """

    text_body = (
        f"{headline}\n\n"
        f"Studio: {studio_name}\n"
        f"Status: {badge_label}\n"
        + (f"Admin Remarks: {admin_remarks}\n" if admin_remarks else "")
        + f"\nOpen your Vendor Portal: {portal_url}\n"
    )

    return send_email(to_email, subject, html_body, text_body)


def send_password_reset_email(
    to_email: str,
    full_name: str,
    reset_url: str,
    expires_minutes: int = 30,
) -> bool:
    """Send a Flicksy-branded password reset email with a time-limited single-use link."""
    safe_name = html.escape((full_name or "there").strip())
    safe_url = html.escape(reset_url)
    subject = "Reset Your Flicksy Password"

    html_body = f"""
    <!DOCTYPE html>
    <html lang="en">
    <body style="margin:0;padding:24px;background:#f7f6f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d1d1f;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2dfd9;border-radius:14px;overflow:hidden;">
        <tr>
          <td style="padding:20px 28px;background:#5c0d10;color:#fcffd4;">
            <strong style="font-size:20px;letter-spacing:-0.02em;">flicksy.</strong>
            <span style="float:right;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;margin-top:4px;">Account Security</span>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;">
            <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fff4db;color:#8a5300;font-size:11px;font-weight:700;letter-spacing:0.06em;">PASSWORD RESET</span>
            <h1 style="margin:14px 0 10px;font-size:22px;line-height:1.25;color:#1d1d1f;">Reset your password</h1>
            <p style="margin:0 0 16px;font-size:14.5px;line-height:1.6;color:#4a4742;">
              Hi {safe_name}, we received a request to reset the password for your Flicksy account. Click the button below to choose a new password.
            </p>
            <p style="margin:22px 0;">
              <a href="{safe_url}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#5c0d10;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;">Reset Password</a>
            </p>
            <p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:#6e6a63;">
              This link expires in <strong>{expires_minutes} minutes</strong> and can only be used once. If you did not request a password reset, you can safely ignore this email.
            </p>
            <p style="margin:0;font-size:12px;line-height:1.5;color:#8c877f;word-break:break-all;">
              Or copy and paste this link into your browser:<br />
              <a href="{safe_url}" style="color:#5c0d10;">{safe_url}</a>
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 28px;border-top:1px solid #ece8df;background:#faf9f6;font-size:12px;color:#6e6a63;">
            Sent by Flicksy · Please do not reply directly to this automated message.
          </td>
        </tr>
      </table>
    </body>
    </html>
    """

    text_body = (
        f"Hi {full_name or 'there'},\n\n"
        f"We received a request to reset the password for your Flicksy account.\n"
        f"Open the link below to set a new password (expires in {expires_minutes} minutes):\n\n"
        f"{reset_url}\n\n"
        f"If you did not request this, you can safely ignore this email.\n"
    )

    return send_email(to_email, subject, html_body, text_body)


def _is_serverless() -> bool:
    """True on serverless platforms (e.g. Vercel) where the process is frozen after the response."""
    return bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))


def send_email_async(to_email: str, subject: str, html_body: str, text_body: str = "") -> None:
    """
    Dispatch send_email on a daemon thread so SMTP latency never blocks API responses.
    On serverless runtimes (Vercel), background threads are killed once the response is
    returned, so the email is sent synchronously instead to guarantee delivery.
    """
    if not to_email or "@" not in to_email:
        return
    if _is_serverless():
        send_email(to_email, subject, html_body, text_body)
        return
    t = threading.Thread(
        target=send_email,
        args=(to_email, subject, html_body, text_body),
        daemon=True,
    )
    t.start()


def _render_flicksy_email(
    portal_label: str,
    badge_label: str,
    badge_bg: str,
    badge_color: str,
    headline: str,
    lead_html: str,
    details: list,
    cta_label: str = "",
    cta_url: str = "",
    note_html: str = "",
) -> str:
    rows_html = ""
    if details:
        cells = "".join(
            f"""
            <tr>
              <td style="padding:7px 0;font-size:13px;color:#6e6a63;border-bottom:1px solid #ece8df;">{html.escape(str(k))}</td>
              <td style="padding:7px 0;font-size:13px;font-weight:600;color:#1d1d1f;text-align:right;border-bottom:1px solid #ece8df;">{html.escape(str(v))}</td>
            </tr>
            """
            for k, v in details
        )
        rows_html = f"""
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;padding:12px 16px;background:#f7f6f3;border:1px solid #e2dfd9;border-radius:10px;">
          {cells}
        </table>
        """

    cta_html = ""
    if cta_label and cta_url:
        cta_html = f"""
        <p style="margin:22px 0 0;">
          <a href="{html.escape(cta_url)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#5c0d10;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;">{html.escape(cta_label)}</a>
        </p>
        """

    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <body style="margin:0;padding:24px;background:#f7f6f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d1d1f;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2dfd9;border-radius:14px;overflow:hidden;">
        <tr>
          <td style="padding:20px 28px;background:#5c0d10;color:#fcffd4;">
            <strong style="font-size:20px;letter-spacing:-0.02em;">flicksy.</strong>
            <span style="float:right;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;margin-top:4px;">{html.escape(portal_label)}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;">
            <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:{badge_bg};color:{badge_color};font-size:11px;font-weight:700;letter-spacing:0.06em;">{html.escape(badge_label)}</span>
            <h1 style="margin:14px 0 10px;font-size:22px;line-height:1.25;color:#1d1d1f;">{html.escape(headline)}</h1>
            <p style="margin:0 0 14px;font-size:14.5px;line-height:1.6;color:#4a4742;">{lead_html}</p>
            {rows_html}
            {note_html}
            {cta_html}
          </td>
        </tr>
        <tr>
          <td style="padding:16px 28px;border-top:1px solid #ece8df;background:#faf9f6;font-size:12px;color:#6e6a63;">
            Sent by Flicksy Photobooth Rentals · Automated booking notification.
          </td>
        </tr>
      </table>
    </body>
    </html>
    """


def send_booking_notification_email(
    to_email: str,
    recipient_name: str,
    event_type: str,
    booking_id: int,
    studio_name: str,
    package_name: str = "",
    event_date: str = "",
    total_amount: float = 0.0,
    reason: str = "",
    custom_message: str = "",
    portal: str = "client",
) -> None:
    """
    Send async Flicksy-branded booking/payment notification email for core lifecycle events:
    requested | approved | declined | cancelled | payment_confirmed | balance_paid | dispatched | on_site | completed
    """
    base = (Config.FRONTEND_BASE_URL or "http://localhost:5500").rstrip("/")
    safe_name = html.escape(recipient_name or "there")
    safe_studio = html.escape(studio_name or "Studio")
    safe_pkg = html.escape(package_name or "Photobooth Package")
    safe_reason = html.escape((reason or "").strip())

    detail_url = (
        f"{base}/pages/vendor/dashboard.html"
        if portal == "vendor"
        else f"{base}/pages/client/booking-detail.html?id={booking_id}"
    )
    checkout_url = f"{base}/pages/booking/checkout.html?booking_id={booking_id}"

    details = [("Booking Reference", f"#FLK-{booking_id}"), ("Studio", studio_name or "—")]
    if package_name:
        details.append(("Package", package_name))
    if event_date:
        details.append(("Event Date", str(event_date)))
    if total_amount:
        details.append(("Total Amount", f"₱{float(total_amount):,.2f}"))

    note_html = ""
    if safe_reason:
        note_html = f"""
        <div style="margin:16px 0;padding:12px 14px;border-radius:10px;background:#faf5f5;border:1px solid #ecd5d6;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#851d21;">Reason</p>
          <p style="margin:0;font-size:13.5px;line-height:1.5;color:#1d1d1f;">{safe_reason}</p>
        </div>
        """

    ev = (event_type or "").lower()
    if ev == "requested":
        subject = f"New Reservation Request (#FLK-{booking_id}) — {studio_name}"
        badge_label, badge_bg, badge_color = "NEW REQUEST", "#fff4db", "#8a5300"
        headline = "New booking request received" if portal == "vendor" else "Reservation request submitted"
        lead_html = (
            f"Hi {safe_name}, a new reservation request for <strong>{safe_pkg}</strong> has been submitted and is awaiting your review."
            if portal == "vendor"
            else f"Hi {safe_name}, your reservation request with <strong>{safe_studio}</strong> has been sent with zero upfront charge. We'll notify you once the studio responds."
        )
        cta_label, cta_url = ("Review Request", detail_url) if portal == "vendor" else ("View Booking", detail_url)
    elif ev == "approved":
        subject = f"Booking Approved! Complete Payment for #FLK-{booking_id}"
        badge_label, badge_bg, badge_color = "APPROVED", "#e8f5ee", "#1b6b3a"
        headline = f"{studio_name} accepted your booking!"
        lead_html = (
            f"Great news, {safe_name}! <strong>{safe_studio}</strong> approved your reservation for <strong>{safe_pkg}</strong>. "
            f"Proceed to checkout to pay your 30% downpayment (or full amount) and confirm your event date."
        )
        cta_label, cta_url = "Proceed to Payment", checkout_url
    elif ev == "declined":
        subject = f"Reservation Request Declined (#FLK-{booking_id})"
        badge_label, badge_bg, badge_color = "DECLINED", "#fdecea", "#b3261e"
        headline = "Reservation request declined"
        lead_html = f"Hi {safe_name}, unfortunately <strong>{safe_studio}</strong> could not accommodate your request for <strong>{safe_pkg}</strong>. No payment was charged."
        cta_label, cta_url = "View Booking Details", detail_url
    elif ev == "cancelled":
        subject = f"Booking Cancelled (#FLK-{booking_id})"
        badge_label, badge_bg, badge_color = "CANCELLED", "#fdecea", "#b3261e"
        headline = "Booking has been cancelled"
        lead_html = f"Hi {safe_name}, booking <strong>#FLK-{booking_id}</strong> ({safe_pkg} with {safe_studio}) has been cancelled and the calendar date has been released."
        cta_label, cta_url = "View Booking Details", detail_url
    elif ev in ("payment_confirmed", "balance_paid"):
        subject = f"Payment Confirmed for Booking #FLK-{booking_id}"
        badge_label, badge_bg, badge_color = "PAYMENT CONFIRMED", "#e8f5ee", "#1b6b3a"
        headline = "Remaining balance paid!" if ev == "balance_paid" else "Payment received!"
        lead_html = html.escape(custom_message) if custom_message else f"Hi {safe_name}, payment for booking <strong>#FLK-{booking_id}</strong> ({safe_pkg}) has been confirmed."
        cta_label, cta_url = "View Booking & Receipt", detail_url
    else:
        # dispatched / on_site / completed
        stage_labels = {
            "dispatched": ("EN ROUTE", "#f3e8ff", "#6b21a8", "Your photobooth team is on the way!"),
            "on_site": ("ON-SITE", "#f3e8ff", "#6b21a8", "Your photobooth team has arrived!"),
            "completed": ("COMPLETED", "#e8f5ee", "#1b6b3a", "Your event is completed!"),
        }
        badge_label, badge_bg, badge_color, headline = stage_labels.get(
            ev, ("BOOKING UPDATE", "#e8f0fe", "#1d4ed8", "Update on your Flicksy booking")
        )
        subject = f"{badge_label.title()}: Booking #FLK-{booking_id} ({studio_name})"
        lead_html = html.escape(custom_message) if custom_message else f"Hi {safe_name}, there is a status update for your booking with <strong>{safe_studio}</strong>."
        cta_label, cta_url = ("Leave a Verified Review" if ev == "completed" else "Track Booking"), detail_url

    html_body = _render_flicksy_email(
        portal_label="Vendor Portal" if portal == "vendor" else "Client Portal",
        badge_label=badge_label,
        badge_bg=badge_bg,
        badge_color=badge_color,
        headline=headline,
        lead_html=lead_html,
        details=details,
        cta_label=cta_label,
        cta_url=cta_url,
        note_html=note_html,
    )
    text_body = (
        f"{headline}\n\n"
        f"Booking: #FLK-{booking_id}\n"
        f"Studio: {studio_name}\n"
        + (f"Package: {package_name}\n" if package_name else "")
        + (f"Date: {event_date}\n" if event_date else "")
        + (f"Reason: {reason}\n" if reason else "")
        + (f"\n{custom_message}\n" if custom_message else "")
        + f"\nOpen in Flicksy: {cta_url}\n"
    )
    send_email_async(to_email, subject, html_body, text_body)
