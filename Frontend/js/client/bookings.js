/* ==========================================================================
   Flicksy — Client Portal: 01 / My Bookings
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const greetingEl = document.getElementById("cp-bookings-greeting");
  const activeListEl = document.getElementById("cp-active-bookings");
  const reviewCardsEl = document.getElementById("cp-review-cards");
  const toastEl = document.getElementById("flicksy-toast");
  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  let toastTimer = null;
  let packageImagesById = {};

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }

  function formatShortDate(iso) {
    if (!iso) return "TBD";
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function getDaysLeftText(iso) {
    if (!iso) return "";
    const target = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(target.getTime())) return "";
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) return `${diffDays} days left`;
    if (diffDays === 1) return "Tomorrow";
    if (diffDays === 0) return "Event day!";
    return "Past event";
  }

  function statusMeta(status) {
    switch (String(status || "").toLowerCase()) {
      case "pending":
        return { label: "PENDING STUDIO REVIEW", cls: "" };
      case "approved":
        return { label: "ACCEPTED · PAYMENT DUE", cls: "" };
      case "confirmed":
        return { label: "DESIGN IN REVIEW", cls: "" };
      case "dispatched":
        return { label: "CREW EN ROUTE", cls: "cp-status-eyebrow--green" };
      case "on_site":
        return { label: "ON-SITE NOW", cls: "cp-status-eyebrow--green" };
      case "completed":
        return { label: "COMPLETED", cls: "cp-status-eyebrow--green" };
      case "rejected":
        return { label: "DECLINED BY STUDIO", cls: "cp-status-eyebrow--muted" };
      case "cancelled":
        return { label: "CANCELLED", cls: "cp-status-eyebrow--muted" };
      default:
        return { label: String(status || "BOOKING").toUpperCase(), cls: "" };
    }
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function openModal({ eyebrow, title, html }) {
    if (!modalBackdrop) return;
    modalEyebrow.textContent = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    modalCloseBtn?.focus();
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    modalBackdrop.setAttribute("aria-hidden", "true");
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalBackdrop && !modalBackdrop.hidden) closeModal();
  });

  let cachedBookings = [];
  const reviewsByBookingId = {};

  function openReviewModal(booking, existingReview = null) {
    const isEdit = Boolean(existingReview && existingReview.review_id);
    let selectedRating = isEdit ? Number(existingReview.rating || 5) : 5;
    openModal({
      eyebrow: isEdit ? "EDIT VERIFIED REVIEW" : "VERIFIED EVENT REVIEW",
      title: isEdit ? `Edit Review for ${booking.studio_name}` : `Rate ${booking.studio_name}`,
      html: `
        <p style="margin-top:0;">${isEdit ? "Update" : "Share"} your experience with <strong>${escapeHtml(booking.package_name)}</strong> on ${escapeHtml(formatShortDate(booking.event_date))}.</p>
        <div class="cp-star-picker" id="cp-review-stars" role="radiogroup" aria-label="Star rating">
          ${[1, 2, 3, 4, 5]
            .map(
              (n) =>
                `<button type="button" class="cp-star-btn ${n <= selectedRating ? "is-active" : ""}" data-star="${n}" aria-label="${n} stars">★</button>`
            )
            .join("")}
        </div>
        <textarea id="cp-review-comment" class="cp-input" style="height:110px;resize:vertical;padding-top:12px;" placeholder="How were the booth quality, prints, and attendants?">${escapeHtml(existingReview?.comment || "")}</textarea>
        <p id="cp-review-err" style="color:#a61b1b;font-size:13px;font-weight:700;margin:8px 0 0;" hidden></p>
        <div style="margin-top:16px;display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="cp-btn cp-btn--ghost" id="cp-review-cancel">Cancel</button>
          <button type="button" class="cp-btn cp-btn--primary" id="cp-review-submit">${isEdit ? "Save Changes" : "Submit Review"}</button>
        </div>
      `,
    });

    const starBtns = Array.from(document.querySelectorAll("#cp-review-stars .cp-star-btn"));
    starBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedRating = Number(btn.dataset.star);
        starBtns.forEach((b) => b.classList.toggle("is-active", Number(b.dataset.star) <= selectedRating));
      });
    });

    document.getElementById("cp-review-cancel")?.addEventListener("click", closeModal);
    document.getElementById("cp-review-submit")?.addEventListener("click", async () => {
      const submitBtn = document.getElementById("cp-review-submit");
      const errEl = document.getElementById("cp-review-err");
      const comment = (document.getElementById("cp-review-comment")?.value || "").trim();
      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? "Saving..." : "Submitting...";
      if (errEl) errEl.hidden = true;
      try {
        let savedReview;
        if (isEdit) {
          const res = await api.patch(`/reviews/${existingReview.review_id}`, {
            rating: selectedRating,
            comment,
          });
          savedReview = res.data || { ...existingReview, rating: selectedRating, comment };
        } else {
          const res = await api.post("/reviews", {
            booking_id: Number(booking.booking_id),
            rating: selectedRating,
            comment,
          });
          savedReview = res.data;
        }
        if (savedReview) {
          reviewsByBookingId[Number(booking.booking_id)] = savedReview;
        }
        closeModal();
        renderBookings(cachedBookings);
        showToast(isEdit ? "Your review has been updated." : "Thank you! Your verified review has been published.");
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message || "Could not save review.";
          errEl.hidden = false;
        }
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? "Save Changes" : "Submit Review";
      }
    });
  }

  function renderBookings(bookings) {
    const active = bookings.filter((b) => !["completed"].includes(String(b.status || "").toLowerCase()));
    const completed = bookings.filter((b) => String(b.status || "").toLowerCase() === "completed");

    if (active.length === 0) {
      activeListEl.innerHTML = `
        <div class="cp-empty-card">
          <h3>No active bookings yet</h3>
          <p>Browse our verified photobooth studios and packages to reserve your event date with zero upfront charge.</p>
          <a href="../packages/packages.html" class="cp-btn cp-btn--primary cp-btn--pill">Browse Packages</a>
        </div>`;
    } else {
      activeListEl.innerHTML = active
        .map((b) => {
          const meta = statusMeta(b.status);
          const subLine = [b.studio_name, b.event_type].filter(Boolean).join(" · ");
          const thumbSrc = api.resolveAssetUrl(
            packageImagesById[b.package_id] || b.studio_logo || "assets/e31f4.png",
            "../../"
          );
          const payBtn =
            b.status === "approved"
              ? `<a href="../booking/checkout.html?booking_id=${b.booking_id}" class="cp-btn cp-btn--outline cp-btn--pill">Pay 30%</a>`
              : "";

          return `
            <article class="cp-booking-card">
              <div class="cp-booking-card__body">
                <div class="cp-booking-card__top">
                  <div>
                    <p class="cp-status-eyebrow ${meta.cls}">${escapeHtml(meta.label)}</p>
                    <h2 class="cp-booking-card__title">${escapeHtml(b.package_name)}</h2>
                    <p class="cp-booking-card__meta">${escapeHtml(subLine)}</p>
                  </div>
                  <div class="cp-booking-card__date">
                    <span>${escapeHtml(formatShortDate(b.event_date))}</span>
                    <span class="cp-booking-card__countdown">${escapeHtml(getDaysLeftText(b.event_date))}</span>
                  </div>
                </div>
                <div class="cp-booking-card__bottom">
                  <p class="cp-booking-card__price">${formatPeso(b.total_amount)}</p>
                  <div class="cp-booking-card__actions">
                    ${payBtn}
                    <a href="messages.html?studio_id=${b.studio_id}&booking_id=${b.booking_id}" class="cp-btn cp-btn--primary cp-btn--pill">Message</a>
                    <a href="booking-detail.html?id=${b.booking_id}" class="cp-btn cp-btn--primary cp-btn--pill">View</a>
                  </div>
                </div>
              </div>
              <div class="cp-booking-card__thumb">
                <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(b.package_name)}" />
              </div>
            </article>`;
        })
        .join("");
    }

    if (reviewCardsEl) {
      if (completed.length === 0) {
        reviewCardsEl.innerHTML = "";
      } else {
        reviewCardsEl.innerHTML = completed
          .map((b) => {
            const existing = reviewsByBookingId[Number(b.booking_id)] || null;
            const eyebrow = existing
              ? `REVIEWED · ${"★".repeat(Number(existing.rating || 5))}`
              : "REVIEW NEEDED";
            const btnLabel = existing ? "Edit Review" : "Leave Review";
            return `
            <article class="cp-review-card" style="margin-bottom:20px;">
              <div class="cp-review-card__top">
                <p class="cp-status-eyebrow" style="margin:0;">${escapeHtml(eyebrow)}</p>
                <span class="cp-review-card__date">${escapeHtml(formatShortDate(b.event_date))}</span>
              </div>
              <div>
                <h3 class="cp-review-card__title">${escapeHtml(b.package_name)}</h3>
                <p class="cp-review-card__sub">${escapeHtml(b.studio_name)} · ${formatPeso(b.total_amount)}</p>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <a href="booking-detail.html?id=${b.booking_id}" class="cp-btn cp-btn--primary">View</a>
                <button type="button" class="cp-btn cp-btn--outline" data-review-booking="${b.booking_id}">${btnLabel}</button>
              </div>
            </article>`;
          })
          .join("");

        reviewCardsEl.querySelectorAll("[data-review-booking]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const bid = Number(btn.dataset.reviewBooking);
            const target = completed.find((x) => Number(x.booking_id) === bid);
            if (target) openReviewModal(target, reviewsByBookingId[bid] || null);
          });
        });
      }
    }
  }

  async function init() {
    if (!api || !api.isAuthenticated()) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`../auth/login.html?next=${next}`);
      return;
    }

    const user = await api.fetchMe();
    if (!user) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`../auth/login.html?next=${next}`);
      return;
    }
    if (user.role === "vendor") {
      window.location.replace("../vendor/dashboard.html");
      return;
    }

    const firstName = (user.full_name || "there").split(/\s+/)[0];
    if (greetingEl) {
      greetingEl.textContent = `Thrilled to bring the fun to your big day, ${firstName}.`;
    }

    try {
      const [bookingsRes, packagesRes] = await Promise.all([
        api.get("/bookings"),
        api.get("/marketplace/packages").catch(() => ({ data: [] })),
      ]);

      (packagesRes.data || []).forEach((p) => {
        if (p.package_id && p.image_url) packageImagesById[p.package_id] = p.image_url;
      });

      cachedBookings = Array.isArray(bookingsRes.data) ? bookingsRes.data : [];

      const completedStudioIds = [
        ...new Set(
          cachedBookings
            .filter((b) => String(b.status || "").toLowerCase() === "completed" && b.studio_id)
            .map((b) => Number(b.studio_id))
        ),
      ];
      if (completedStudioIds.length > 0) {
        const reviewResponses = await Promise.all(
          completedStudioIds.map((sid) => api.get(`/reviews/studio/${sid}`).catch(() => ({ data: [] })))
        );
        reviewResponses.forEach((rRes) => {
          (rRes.data || []).forEach((rev) => {
            if (rev.booking_id) reviewsByBookingId[Number(rev.booking_id)] = rev;
          });
        });
      }

      renderBookings(cachedBookings);
    } catch (err) {
      activeListEl.innerHTML = `
        <div class="cp-empty-card">
          <h3>Unable to load bookings</h3>
          <p>${escapeHtml(err.message || "Please make sure the backend server is running.")}</p>
          <button type="button" class="cp-btn cp-btn--primary" id="cp-retry-btn">Try Again</button>
        </div>`;
      document.getElementById("cp-retry-btn")?.addEventListener("click", init);
    }
  }

  init();
})();
