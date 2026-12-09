/* ==========================================================================
   Flicksy — Client Portal: 01 / My Bookings
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const greetingEl = document.getElementById("cp-bookings-greeting");
  const tabsContainerEl = document.getElementById("cp-bookings-tabs");
  const panelEl = document.getElementById("cp-bookings-panel");
  const toastEl = document.getElementById("flicksy-toast");
  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  const VALID_TABS = ["pending", "to_pay", "in_preparation", "completed", "to_review", "cancelled"];
  const rawUrlTab = new URLSearchParams(window.location.search).get("tab");
  const normalizedUrlTab = rawUrlTab === "rejected" ? "cancelled" : rawUrlTab;
  let activeTab = VALID_TABS.includes(normalizedUrlTab) ? normalizedUrlTab : "pending";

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
        return { label: "Pending Studio Approval", cls: "" };
      case "approved":
        return { label: "Approved – Payment Required", cls: "" };
      case "payment_pending":
        return { label: "Payment Pending", cls: "" };
      case "confirmed":
        return { label: "In Preparation · Confirmed & Paid", cls: "cp-status-eyebrow--green" };
      case "dispatched":
        return { label: "In Preparation · Crew En Route", cls: "cp-status-eyebrow--green" };
      case "on_site":
        return { label: "In Preparation · On-Site Setup", cls: "cp-status-eyebrow--green" };
      case "completed":
        return { label: "Completed", cls: "cp-status-eyebrow--green" };
      case "rejected":
        return { label: "Rejected", cls: "cp-status-eyebrow--muted" };
      case "cancelled":
        return { label: "Cancelled", cls: "cp-status-eyebrow--muted" };
      default:
        return { label: String(status || "Booking"), cls: "" };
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
    let selectedRating = isEdit ? Number(existingReview.rating || 5) : 0;
    let hoverRating = 0;
    const labels = ["Select a rating", "1 / 5 — Poor", "2 / 5 — Fair", "3 / 5 — Good", "4 / 5 — Great", "5 / 5 — Excellent"];

    openModal({
      eyebrow: isEdit ? "EDIT VERIFIED REVIEW" : "VERIFIED EVENT REVIEW",
      title: isEdit ? `Edit Review for ${booking.studio_name}` : `Rate ${booking.studio_name}`,
      html: `
        <p style="margin-top:0;">${isEdit ? "Update" : "Share"} your experience with <strong>${escapeHtml(booking.package_name)}</strong> on ${escapeHtml(formatShortDate(booking.event_date))}.</p>
        <div class="cp-star-picker-wrap">
          <div class="cp-star-picker" id="cp-review-stars" role="radiogroup" aria-label="Star rating">
            ${[1, 2, 3, 4, 5]
              .map(
                (n) =>
                  `<button type="button" class="cp-star-btn ${n <= selectedRating ? "is-active" : ""}" data-star="${n}" role="radio" aria-checked="${n === selectedRating}" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`
              )
              .join("")}
          </div>
          <span class="cp-star-label" id="cp-star-label">${labels[selectedRating] || labels[0]}</span>
        </div>
        <textarea id="cp-review-comment" class="cp-input" style="height:110px;resize:vertical;padding-top:12px;" placeholder="How were the booth quality, prints, and attendants?">${escapeHtml(existingReview?.comment || "")}</textarea>
        <p id="cp-review-err" style="color:#a61b1b;font-size:13px;font-weight:700;margin:8px 0 0;" hidden></p>
        <div class="flicksy-modal-actions">
          <button type="button" class="cp-btn cp-btn--ghost" id="cp-review-cancel">Cancel</button>
          <button type="button" class="cp-btn cp-btn--primary" id="cp-review-submit">${isEdit ? "Save Changes" : "Submit Review"}</button>
        </div>
      `,
    });

    const starBtns = Array.from(document.querySelectorAll("#cp-review-stars .cp-star-btn"));
    const starLabelEl = document.getElementById("cp-star-label");

    function paintStars() {
      const active = hoverRating || selectedRating;
      starBtns.forEach((b) => {
        const n = Number(b.dataset.star);
        b.classList.toggle("is-active", n <= active);
        b.setAttribute("aria-checked", String(n === selectedRating));
      });
      if (starLabelEl) starLabelEl.textContent = labels[active] || labels[0];
    }

    starBtns.forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        hoverRating = Number(btn.dataset.star);
        paintStars();
      });
      btn.addEventListener("mouseleave", () => {
        hoverRating = 0;
        paintStars();
      });
      btn.addEventListener("click", () => {
        selectedRating = Number(btn.dataset.star);
        paintStars();
      });
    });

    document.getElementById("cp-review-cancel")?.addEventListener("click", closeModal);
    document.getElementById("cp-review-submit")?.addEventListener("click", async () => {
      const submitBtn = document.getElementById("cp-review-submit");
      const errEl = document.getElementById("cp-review-err");
      const comment = (document.getElementById("cp-review-comment")?.value || "").trim();
      if (selectedRating < 1 || selectedRating > 5) {
        if (errEl) {
          errEl.textContent = "Please select a star rating from 1 to 5 before submitting.";
          errEl.hidden = false;
        }
        return;
      }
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

  const TAB_EMPTY_STATES = {
    pending: {
      title: "No pending bookings",
      desc: "Reservation requests waiting for studio approval will appear here. Browse our verified photobooth packages to book with zero upfront charge.",
      cta: true,
    },
    to_pay: {
      title: "Nothing to pay right now",
      desc: "Once a studio accepts your booking request, it will appear here so you can settle the 30% downpayment.",
      cta: false,
    },
    in_preparation: {
      title: "No bookings in preparation",
      desc: "Confirmed and paid bookings that the studio is preparing, dispatching, or setting up on-site will appear here.",
      cta: false,
    },
    completed: {
      title: "No completed bookings yet",
      desc: "Your finished photobooth events and past reviews will be collected here.",
      cta: true,
    },
    to_review: {
      title: "All caught up on reviews",
      desc: "Completed events that haven't been rated yet will show up here so you can share your experience.",
      cta: false,
    },
    cancelled: {
      title: "No cancelled or declined bookings",
      desc: "Reservations you cancel or requests declined by a studio will appear here for your records.",
      cta: false,
    },
  };

  function filterBookingsByTab(bookings, tab) {
    return bookings.filter((b) => {
      const status = String(b.status || "").toLowerCase();
      switch (tab) {
        case "pending":
          return status === "pending";
        case "to_pay":
          return status === "approved" || status === "payment_pending";
        case "in_preparation":
          return ["confirmed", "dispatched", "on_site"].includes(status);
        case "completed":
          return status === "completed";
        case "to_review":
          return status === "completed" && !reviewsByBookingId[Number(b.booking_id)];
        case "cancelled":
          return status === "cancelled" || status === "rejected";
        default:
          return false;
      }
    });
  }

  function syncTabUI(bookings) {
    if (!tabsContainerEl) return;
    tabsContainerEl.querySelectorAll(".cp-bookings-tab").forEach((btn) => {
      const tabKey = btn.dataset.tab;
      const isActive = tabKey === activeTab;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");

      const countEl = btn.querySelector(`[data-tab-count="${tabKey}"]`);
      if (countEl && Array.isArray(bookings)) {
        const count = filterBookingsByTab(bookings, tabKey).length;
        countEl.textContent = String(count);
        countEl.hidden = count === 0;
      }
    });

    if (panelEl) {
      panelEl.setAttribute("aria-labelledby", `tab-${activeTab}`);
    }
  }

  function setActiveTab(tabKey, updateUrl = true) {
    if (!VALID_TABS.includes(tabKey)) return;
    activeTab = tabKey;
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tabKey);
      window.history.replaceState({}, "", url.toString());
    }
    renderBookings(cachedBookings);
  }

  if (tabsContainerEl) {
    const tabBtns = Array.from(tabsContainerEl.querySelectorAll(".cp-bookings-tab"));
    tabBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        setActiveTab(btn.dataset.tab);
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          const next = tabBtns[(idx + 1) % tabBtns.length];
          next.focus();
          setActiveTab(next.dataset.tab);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          const prev = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
          prev.focus();
          setActiveTab(prev.dataset.tab);
        }
      });
    });
  }

  function renderBookingCard(b) {
    const status = String(b.status || "").toLowerCase();
    const isCompleted = status === "completed";
    const existingReview = reviewsByBookingId[Number(b.booking_id)] || null;
    const meta = statusMeta(b.status);

    let eyebrowText = meta.label;
    let eyebrowCls = meta.cls;
    if (isCompleted) {
      if (existingReview) {
        eyebrowText = `REVIEWED · ${"★".repeat(Number(existingReview.rating || 5))}`;
        eyebrowCls = "cp-status-eyebrow--green";
      } else {
        eyebrowText = "COMPLETED · REVIEW NEEDED";
        eyebrowCls = "";
      }
    }

    const subLine = [b.studio_name, b.event_type].filter(Boolean).join(" · ");
    const thumbSrc = api.resolveAssetUrl(
      packageImagesById[b.package_id] || b.studio_logo || "assets/e31f4.webp",
      "../../"
    );
    const downpaymentDue = Math.round(Number(b.total_amount || 0) * 0.3 * 100) / 100;

    const isFullyPaid = b.payment_status === "fully_paid" || (Number(b.amount_paid || 0) >= Number(b.total_amount || 0) && Number(b.total_amount || 0) > 0);
    let paymentStatusLine = "No payment collected";
    if (status === "pending") {
      paymentStatusLine = `Payment: Pending · 30% Downpayment upon approval: ${formatPeso(downpaymentDue)}`;
    } else if (status === "approved" || status === "payment_pending") {
      paymentStatusLine = `30% Downpayment Required: ${formatPeso(downpaymentDue)}`;
    } else if (["confirmed", "dispatched", "on_site"].includes(status)) {
      paymentStatusLine = isFullyPaid
        ? `Paid in Full (${formatPeso(b.total_amount)})`
        : `30% Downpayment Paid (${formatPeso(downpaymentDue)})`;
    } else if (isCompleted) {
      paymentStatusLine = isFullyPaid
        ? `Event Completed · Paid in Full (${formatPeso(b.total_amount)})`
        : `Event Completed · 30% Downpayment Paid (${formatPeso(downpaymentDue)})`;
    } else if (status === "rejected") {
      paymentStatusLine = b.cancellation_reason
        ? `Declined: ${b.cancellation_reason}`
        : "Booking declined by studio · No payment collected";
    } else if (status === "cancelled") {
      paymentStatusLine = b.cancellation_reason
        ? `Cancelled: ${b.cancellation_reason}`
        : "Booking cancelled";
    }

    const needsPayment = status === "approved" || status === "payment_pending";
    const needsReview = isCompleted && !existingReview;

    const payBtn = needsPayment
      ? `<a href="../booking/checkout.html?booking_id=${b.booking_id}" class="cp-btn cp-btn--primary">Pay Now (${formatPeso(downpaymentDue)})</a>`
      : "";

    const reviewBtn = isCompleted
      ? `<button type="button" class="cp-btn ${needsReview ? "cp-btn--primary" : "cp-btn--outline"}" data-review-booking="${b.booking_id}">${existingReview ? "Edit Review" : "Leave Review"}</button>`
      : "";

    const viewBtnCls = needsPayment || needsReview ? "cp-btn--outline" : "cp-btn--primary";

    const countdownText = isCompleted
      ? "Event completed"
      : status === "rejected"
        ? "Declined"
        : status === "cancelled"
          ? "Cancelled"
          : getDaysLeftText(b.event_date);

    return `
      <article class="cp-booking-card">
        <div class="cp-booking-card__thumb">
          <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(b.package_name)}" loading="lazy" decoding="async" />
        </div>
        <div class="cp-booking-card__body">
          <div class="cp-booking-card__top">
            <div>
              <p class="cp-status-eyebrow ${eyebrowCls}">${escapeHtml(eyebrowText)}</p>
              <h2 class="cp-booking-card__title">${escapeHtml(b.package_name)}</h2>
              <p class="cp-booking-card__meta">${escapeHtml(subLine)}</p>
              <p class="cp-booking-card__meta" style="margin-top:4px;font-size:12.5px;">${escapeHtml(paymentStatusLine)}</p>
            </div>
            <div class="cp-booking-card__date">
              <span>${escapeHtml(formatShortDate(b.event_date))}${b.event_time ? ` · ${escapeHtml(String(b.event_time).slice(0, 5))}` : ""}</span>
              <span class="cp-booking-card__countdown">${escapeHtml(countdownText)}</span>
            </div>
          </div>
          <div class="cp-booking-card__bottom">
            <p class="cp-booking-card__price">${formatPeso(b.total_amount)}</p>
            <div class="cp-booking-card__actions">
              <a href="messages.html?studio_id=${b.studio_id}&booking_id=${b.booking_id}" class="cp-btn cp-btn--outline">Message</a>
              <a href="booking-detail.html?id=${b.booking_id}" class="cp-btn ${viewBtnCls}">View</a>
              ${payBtn}
              ${reviewBtn}
            </div>
          </div>
        </div>
      </article>`;
  }

  function renderBookings(bookings) {
    syncTabUI(bookings);
    if (!panelEl) return;

    const filtered = filterBookingsByTab(bookings, activeTab);

    if (filtered.length === 0) {
      const empty = TAB_EMPTY_STATES[activeTab] || TAB_EMPTY_STATES.pending;
      panelEl.innerHTML = `
        <div class="cp-empty-card">
          <h3>${escapeHtml(empty.title)}</h3>
          <p>${escapeHtml(empty.desc)}</p>
          ${empty.cta ? `<a href="../packages/packages.html" class="cp-btn cp-btn--primary">Browse Packages</a>` : ""}
        </div>`;
      return;
    }

    panelEl.innerHTML = filtered.map(renderBookingCard).join("");

    panelEl.querySelectorAll("[data-review-booking]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bid = Number(btn.dataset.reviewBooking);
        const target = cachedBookings.find((x) => Number(x.booking_id) === bid);
        if (target) openReviewModal(target, reviewsByBookingId[bid] || null);
      });
    });
  }

  async function init() {
    syncTabUI([]);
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
      syncTabUI([]);
      if (panelEl) {
        panelEl.innerHTML = `
          <div class="cp-empty-card">
            <h3>Unable to load bookings</h3>
            <p>${escapeHtml(err.message || "Please make sure the backend server is running.")}</p>
            <button type="button" class="cp-btn cp-btn--primary" id="cp-retry-btn">Try Again</button>
          </div>`;
        document.getElementById("cp-retry-btn")?.addEventListener("click", init);
      }
    }
  }

  init();
})();
