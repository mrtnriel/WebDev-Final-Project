/* ==========================================================================
   Flicksy — Client Portal: 02 / Booking Detail
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const toastEl = document.getElementById("flicksy-toast");
  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  let toastTimer = null;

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

  function formatDate(iso, shortMonth = true) {
    if (!iso) return "TBD";
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", {
      month: shortMonth ? "short" : "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatMonthDay(iso) {
    if (!iso) return "TBD";
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function formatTime(t) {
    if (!t) return "TBD";
    const [hStr, mStr] = String(t).split(":");
    const h = Number(hStr);
    if (Number.isNaN(h)) return t;
    const period = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12}:${(mStr || "00").slice(0, 2)} ${period}`;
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

  function updateStepper(booking) {
    const status = String(booking.status || "pending").toLowerCase();
    const steps = Array.from(document.querySelectorAll("#bd-stepper .cp-step"));
    const eventDayLabel = formatMonthDay(booking.event_date);

    // QA-12: Map backend lifecycle to 6 visual milestones matching Vendor Dashboard:
    // 0: Booking sent, 1: Payment verified, 2: Design & prep, 3: En Route, 4: Event day, 5: Completed
    let states = ["done", "upcoming", "upcoming", "upcoming", "upcoming", "upcoming"];
    let subs = ["Done", "Pending", "Upcoming", "Upcoming", eventDayLabel, "Upcoming"];

    if (status === "pending") {
      states = ["done", "current", "upcoming", "upcoming", "upcoming", "upcoming"];
      subs = ["Done", "Pending", "Upcoming", "Upcoming", eventDayLabel, "Upcoming"];
    } else if (status === "approved") {
      states = ["done", "current", "upcoming", "upcoming", "upcoming", "upcoming"];
      subs = ["Done", "Pay deposit", "Upcoming", "Upcoming", eventDayLabel, "Upcoming"];
    } else if (status === "confirmed") {
      states = ["done", "done", "current", "upcoming", "upcoming", "upcoming"];
      subs = ["Done", "Done", "In progress", "Upcoming", eventDayLabel, "Upcoming"];
    } else if (status === "dispatched") {
      states = ["done", "done", "done", "current", "upcoming", "upcoming"];
      subs = ["Done", "Done", "Done", "Ready for Event", eventDayLabel, "Upcoming"];
    } else if (status === "on_site") {
      states = ["done", "done", "done", "done", "current", "upcoming"];
      subs = ["Done", "Done", "Done", "Arrived", "On-site now", "Upcoming"];
    } else if (status === "completed") {
      states = ["done", "done", "done", "done", "done", "done"];
      subs = ["Done", "Done", "Done", "Done", eventDayLabel, "Completed"];
    } else if (status === "cancelled" || status === "rejected") {
      states = ["done", "upcoming", "upcoming", "upcoming", "upcoming", "upcoming"];
      subs = ["Done", status === "rejected" ? "Declined" : "Cancelled", "—", "—", eventDayLabel, "—"];
    }

    steps.forEach((stepEl, idx) => {
      stepEl.classList.remove("is-done", "is-current");
      if (states[idx] === "done") stepEl.classList.add("is-done");
      if (states[idx] === "current") stepEl.classList.add("is-current");
      const subEl = document.getElementById(`bd-step-${idx}-sub`);
      if (subEl) subEl.textContent = subs[idx] ?? "";
    });

    const activeStep = steps.find((el) => el.classList.contains("is-current")) || steps.filter((el) => el.classList.contains("is-done")).pop();
    if (activeStep && typeof activeStep.scrollIntoView === "function") {
      requestAnimationFrame(() => {
        activeStep.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      });
    }
  }

  function statusCopy(status, opts = {}) {
    const isFullyPaid = Boolean(opts.isFullyPaid);
    switch (String(status || "").toLowerCase()) {
      case "pending":
        return {
          title: "Pending studio acceptance",
          desc: "Your reservation request has been sent with zero upfront charge. Once the studio accepts, your 30% downpayment option will unlock.",
        };
      case "approved":
        return {
          title: "Studio accepted — payment ready",
          desc: "The studio locked your date on their calendar! Settle the 30% downpayment (or pay in full) to confirm your booking.",
        };
      case "confirmed":
        return {
          title: "Design in review",
          desc: isFullyPaid
            ? "Your full payment is verified! The studio is preparing your strip design and booth setup and will message you if anything needs changing."
            : "Your 30% downpayment is verified! The studio is preparing your strip design and booth setup and will message you if anything needs changing.",
        };
      case "dispatched":
        return {
          title: "Crew & booth dispatched",
          desc: "Your photobooth attendants and equipment are currently en route to your event venue.",
        };
      case "on_site":
        return {
          title: "Booth is on-site!",
          desc: "The studio crew has arrived at your venue and is setting up / operating the photobooth.",
        };
      case "completed":
        return {
          title: "Event completed",
          desc: "We hope your guests loved the photobooth! Leave a verified review to help other event hosts.",
        };
      case "rejected":
        return {
          title: "Request declined",
          desc: "The studio was unable to accommodate this date. No payment was charged — you can book another studio anytime.",
        };
      case "cancelled":
        return {
          title: "Booking cancelled",
          desc: "This reservation has been cancelled and the date has been released.",
        };
      default:
        return { title: status || "Booking", desc: "" };
    }
  }

  function renderStars(avg, totalReviews = 0) {
    const rounded = Number(totalReviews) > 0 ? Math.round(Number(avg || 0)) : 0;
    let html = "";
    for (let i = 1; i <= 5; i++) {
      const icon = i <= rounded ? "../../assets/09a90.svg" : "../../assets/c92a0.svg";
      html += `<img src="${icon}" alt="" width="18" height="18" />`;
    }
    return html;
  }

  function openReviewModal(booking) {
    let selectedRating = 0;
    let hoverRating = 0;
    const labels = ["Select a rating", "1 / 5 — Poor", "2 / 5 — Fair", "3 / 5 — Good", "4 / 5 — Great", "5 / 5 — Excellent"];

    openModal({
      eyebrow: "VERIFIED EVENT REVIEW",
      title: `Rate ${booking.studio_name}`,
      html: `
        <p style="margin-top:0;">Share your experience with <strong>${escapeHtml(booking.package_name)}</strong> on ${escapeHtml(formatDate(booking.event_date))}.</p>
        <div class="cp-star-picker-wrap">
          <div class="cp-star-picker" id="bd-review-stars" role="radiogroup" aria-label="Star rating">
            ${[1, 2, 3, 4, 5]
              .map(
                (n) =>
                  `<button type="button" class="cp-star-btn" data-star="${n}" role="radio" aria-checked="false" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`
              )
              .join("")}
          </div>
          <span class="cp-star-label" id="bd-star-label">${labels[0]}</span>
        </div>
        <textarea id="bd-review-comment" class="cp-input" style="height:110px;resize:vertical;padding-top:12px;" placeholder="How were the booth quality, prints, and attendants?"></textarea>
        <p id="bd-review-err" style="color:#a61b1b;font-size:13px;font-weight:700;margin:8px 0 0;" hidden></p>
        <div class="flicksy-modal-actions">
          <button type="button" class="cp-btn cp-btn--ghost" id="bd-review-cancel">Cancel</button>
          <button type="button" class="cp-btn cp-btn--primary" id="bd-review-submit">Submit Review</button>
        </div>
      `,
    });

    const starBtns = Array.from(document.querySelectorAll("#bd-review-stars .cp-star-btn"));
    const labelEl = document.getElementById("bd-star-label");

    function paintStars() {
      const active = hoverRating || selectedRating;
      starBtns.forEach((b) => {
        const n = Number(b.dataset.star);
        b.classList.toggle("is-active", n <= active);
        b.setAttribute("aria-checked", String(n === selectedRating));
      });
      if (labelEl) labelEl.textContent = labels[active] || labels[0];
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

    document.getElementById("bd-review-cancel")?.addEventListener("click", closeModal);
    document.getElementById("bd-review-submit")?.addEventListener("click", async () => {
      const errEl = document.getElementById("bd-review-err");
      const submitBtn = document.getElementById("bd-review-submit");
      const comment = (document.getElementById("bd-review-comment")?.value || "").trim();

      if (selectedRating < 1 || selectedRating > 5) {
        if (errEl) {
          errEl.textContent = "Please select a star rating from 1 to 5 before submitting.";
          errEl.hidden = false;
        }
        return;
      }

      if (errEl) errEl.hidden = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting...";
      try {
        await api.post("/reviews", {
          booking_id: Number(booking.booking_id),
          rating: selectedRating,
          comment,
        });
        closeModal();
        showToast("Thank you! Your verified review has been published.");
        await loadDetail();
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message || "Could not submit review.";
          errEl.hidden = false;
        }
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Review";
      }
    });
  }

  function openCancelConfirmModal(booking) {
    openModal({
      eyebrow: "CONFIRM CANCELLATION",
      title: "Cancel this reservation request?",
      html: `
        <p style="margin-top:0;">Are you sure you want to cancel your booking for <strong>${escapeHtml(booking.package_name)}</strong> with <strong>${escapeHtml(booking.studio_name)}</strong> on <strong>${escapeHtml(formatDate(booking.event_date))}</strong>?</p>
        <label for="bd-cancel-reason-input" style="display:block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--ink-muted);margin:14px 0 6px;">Reason (optional)</label>
        <textarea id="bd-cancel-reason-input" class="cp-input" style="height:88px;resize:vertical;padding-top:10px;" placeholder="e.g., Change of event date, venue updated..."></textarea>
        <div class="flicksy-modal-actions">
          <button type="button" class="cp-btn cp-btn--ghost" id="bd-cancel-keep">Keep Booking</button>
          <button type="button" class="cp-btn cp-btn--primary" id="bd-cancel-confirm">Yes, Cancel Request</button>
        </div>
      `,
    });

    document.getElementById("bd-cancel-keep")?.addEventListener("click", closeModal);
    document.getElementById("bd-cancel-confirm")?.addEventListener("click", async () => {
      const confirmBtn = document.getElementById("bd-cancel-confirm");
      const reason = (document.getElementById("bd-cancel-reason-input")?.value || "").trim() || "Cancelled by client";
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Cancelling...";
      try {
        await api.patch(`/bookings/${booking.booking_id}/cancel`, { reason });
        closeModal();
        showToast("Booking request cancelled.");
        await loadDetail();
      } catch (err) {
        showToast(err.message || "Could not cancel booking.");
        confirmBtn.disabled = false;
        confirmBtn.textContent = "Yes, Cancel Request";
      }
    });
  }

  async function loadDetail() {
    if (!api || !api.isAuthenticated()) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`../auth/login.html?next=${next}`);
      return;
    }

    const bookingId = new URLSearchParams(window.location.search).get("id");
    if (!bookingId) {
      window.location.replace("bookings.html");
      return;
    }

    try {
      const res = await api.get(`/bookings/${bookingId}`);
      const b = res.data;
      if (!b) throw new Error("Booking not found.");

      let studioInfo = null;
      try {
        const sRes = await api.get(`/marketplace/studios/${b.studio_id}`);
        studioInfo = sRes.data;
      } catch {
        // Optional enrichment
      }

      document.title = `${b.package_name} — Booking #${b.booking_id} | Flicksy`;
      document.getElementById("bd-title").textContent = b.package_name || `Booking #${b.booking_id}`;
      document.getElementById("bd-subtitle").textContent = [
        formatDate(b.event_date),
        formatTime(b.event_time),
        b.studio_name,
        b.event_type,
      ]
        .filter(Boolean)
        .join(" · ");

      updateStepper(b);

      const total = Number(b.total_amount || 0);
      const paid = (b.payments || [])
        .filter((p) => p.status === "completed")
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const balance = Math.max(0, total - paid);
      const isFullyPaid = b.payment_status === "fully_paid" || (paid > 0 && balance <= 0);

      const copy = statusCopy(b.status, { isFullyPaid });
      document.getElementById("bd-status-title").textContent = copy.title;
      document.getElementById("bd-status-desc").textContent = copy.desc;

      const actionsEl = document.getElementById("bd-status-actions");
      actionsEl.innerHTML = "";
      const actionButtons = [];
      if (b.status === "approved") {
        actionButtons.push(`<a href="../booking/checkout.html?booking_id=${b.booking_id}" class="cp-btn cp-btn--primary">Pay Downpayment / Checkout</a>`);
        actionButtons.push(`<button type="button" class="cp-btn cp-btn--outline" id="bd-cancel-btn">Cancel Request</button>`);
      } else if (b.status === "pending") {
        actionButtons.push(`<button type="button" class="cp-btn cp-btn--outline" id="bd-cancel-btn">Cancel Request</button>`);
      } else if (b.status === "completed") {
        if (b.has_review) {
          actionButtons.push(`<a href="bookings.html?tab=to_review" class="cp-btn cp-btn--outline">Verified Review Submitted</a>`);
        } else {
          actionButtons.push(`<button type="button" class="cp-btn cp-btn--primary" id="bd-review-btn">Leave Verified Review</button>`);
        }
      } else if (b.status === "cancelled" || b.status === "rejected") {
        actionButtons.push(`<button type="button" class="cp-btn cp-btn--outline" id="bd-reason-btn">View Cancellation Reason</button>`);
      }

      if (paid > 0) {
        actionButtons.push(`<button type="button" class="cp-btn cp-btn--outline" id="cp-view-receipt-btn" data-booking-id="${b.booking_id}">View Receipt</button>`);
      }
      actionsEl.innerHTML = actionButtons.join("");

      document.getElementById("cp-view-receipt-btn")?.addEventListener("click", () => {
        const remaining = Math.max(0, Number(b.total_amount || 0) - paid);
        const fmt = (n) => `₱${Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        openModal({
          eyebrow: `RECEIPT · #FLK-${escapeHtml(b.booking_id)}`,
          title: escapeHtml(b.studio_name || "Flicksy Studio"),
          html: `
            <p style="margin:0 0 12px;font-size:13px;font-weight:700;color:#065f46;">${remaining <= 0 ? "PAID IN FULL" : "PAYMENT VERIFIED"}</p>
            <div style="border-top:1px solid #eee6e3;border-bottom:1px solid #eee6e3;padding:12px 0;font-size:13.5px;display:grid;gap:8px;">
              <div style="display:flex;justify-content:space-between;"><span>Package</span><strong>${escapeHtml(b.package_name || "—")}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Event Date</span><strong>${escapeHtml(b.event_date || "—")}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Venue</span><strong>${escapeHtml(b.event_location || "—")}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Total Amount</span><strong>${fmt(b.total_amount)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Total Paid</span><strong>${fmt(paid)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Remaining Balance</span><strong>${fmt(remaining)}</strong></div>
            </div>
            <div class="flicksy-modal-actions" style="margin-top:16px;">
              <button type="button" class="cp-btn cp-btn--primary" id="bd-receipt-print">Download / Print Receipt</button>
            </div>
          `,
        });
        document.getElementById("bd-receipt-print")?.addEventListener("click", () => window.print());
      });

      if (b.status === "pending" || b.status === "approved") {
        document.getElementById("bd-cancel-btn")?.addEventListener("click", () => openCancelConfirmModal(b));
      }
      document.getElementById("bd-review-btn")?.addEventListener("click", () => openReviewModal(b));
      document.getElementById("bd-reason-btn")?.addEventListener("click", () => {
        const reasonText = b.cancellation_reason || (b.status === "rejected" ? "The studio was unable to accommodate this date." : "No specific cancellation reason was recorded.");
        openModal({
          eyebrow: b.status === "rejected" ? "REQUEST DECLINED" : "BOOKING CANCELLED",
          title: "Cancellation Reason",
          html: `
            <p style="margin-top:0;color:var(--ink-muted);">Booking <strong>#FLK-${escapeHtml(b.booking_id)}</strong> · ${escapeHtml(b.studio_name)}</p>
            <div style="padding:14px 16px;border-radius:10px;background:var(--bg-canvas);border:1px solid var(--border-subtle);font-size:14.5px;line-height:1.6;color:var(--ink-dark);">
              ${escapeHtml(reasonText)}
            </div>
            <div class="flicksy-modal-actions">
              <button type="button" class="cp-btn cp-btn--primary" id="bd-reason-close">Close</button>
            </div>
          `,
        });
        document.getElementById("bd-reason-close")?.addEventListener("click", closeModal);
      });

      document.getElementById("bd-event-type").textContent = b.event_type || "Private Event";
      document.getElementById("bd-event-datetime").textContent = `${formatDate(b.event_date)} · ${formatTime(b.event_time)}`;
      document.getElementById("bd-event-venue").textContent = b.event_location || "—";
      const templatesList =
        Array.isArray(b.templates) && b.templates.length > 0
          ? b.templates
          : b.template_name || b.template_preview
            ? [{ template_id: b.template_id, name: b.template_name, preview_url: b.template_preview }]
            : [];
      const stripDesignEl = document.getElementById("bd-strip-design");
      if (stripDesignEl) {
        if (templatesList.length === 0) {
          stripDesignEl.textContent = "Custom / Standard Studio Strip";
        } else {
          stripDesignEl.innerHTML = `<div class="cp-tpl-list">${templatesList
            .map((tpl) => {
              const imgUrl = tpl.preview_url ? api.resolveAssetUrl(tpl.preview_url, "../../") : "";
              const name = tpl.name || "Studio Strip Template";
              if (imgUrl) {
                return `
                  <button type="button" class="cp-tpl-chip" data-tpl-preview="${escapeHtml(imgUrl)}" data-tpl-name="${escapeHtml(name)}">
                    <img class="cp-tpl-chip__img" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(name)}" loading="lazy" />
                    <span class="cp-tpl-chip__name">${escapeHtml(name)}</span>
                  </button>`;
              }
              return `<span class="cp-tpl-chip cp-tpl-chip--text"><span class="cp-tpl-chip__name">${escapeHtml(name)}</span></span>`;
            })
            .join("")}</div>`;

          stripDesignEl.querySelectorAll("[data-tpl-preview]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const src = btn.dataset.tplPreview;
              const name = btn.dataset.tplName || "Photostrip Template";
              openModal({
                eyebrow: "PHOTOSTRIP TEMPLATE",
                title: name,
                html: `<div class="cp-tpl-modal-preview"><img src="${escapeHtml(src)}" alt="${escapeHtml(name)}" /></div>`,
              });
            });
            const img = btn.querySelector("img");
            if (img) img.addEventListener("error", () => img.remove());
          });
        }
      }
      document.getElementById("bd-request-notes").textContent = b.event_details || "No additional requests provided.";

      document.getElementById("bd-studio-name").textContent = b.studio_name || "Studio";
      const totalRevs = Number(studioInfo?.total_reviews ?? 0);
      const avgRat = totalRevs > 0 ? Number(studioInfo?.average_rating ?? 0) : 0;
      document.getElementById("bd-studio-stars").innerHTML = renderStars(avgRat, totalRevs);
      document.getElementById("bd-studio-rating").textContent = `${avgRat.toFixed(1)} (${totalRevs})`;
      document.getElementById("bd-studio-location").textContent = b.studio_location || studioInfo?.location || "Metro Manila";

      const pkgPrice = Number(b.package_price_snapshot || 0);
      const travelFee = Number(b.travel_fee_snapshot || 0);
      let itemizedSubtotal = pkgPrice + travelFee;

      const breakdownRows = [
        `<div class="cp-breakdown-row"><span>${escapeHtml(b.package_name)}</span><strong>${formatPeso(pkgPrice)}</strong></div>`,
      ];
      if (travelFee > 0) {
        breakdownRows.push(
          `<div class="cp-breakdown-row"><span>Travel Fee</span><strong>${formatPeso(travelFee)}</strong></div>`
        );
      }
      (b.addons || []).forEach((a) => {
        const lineTotal = Number(a.price_snapshot || 0) * Number(a.quantity || 1);
        itemizedSubtotal += lineTotal;
        const label = Number(a.quantity || 1) > 1 ? `${a.name} ×${a.quantity}` : a.name;
        breakdownRows.push(
          `<div class="cp-breakdown-row"><span>${escapeHtml(label)}</span><strong>${formatPeso(lineTotal)}</strong></div>`
        );
      });
      const extraHoursFee = Math.round((total - itemizedSubtotal) * 100) / 100;
      if (extraHoursFee > 0.01) {
        breakdownRows.push(
          `<div class="cp-breakdown-row"><span>Extra Hours / Overtime Fee</span><strong>${formatPeso(extraHoursFee)}</strong></div>`
        );
      }
      document.getElementById("bd-breakdown-list").innerHTML = breakdownRows.join("");

      document.getElementById("bd-total").textContent = formatPeso(total);
      document.getElementById("bd-paid").textContent = formatPeso(paid);
      document.getElementById("bd-balance").textContent = formatPeso(balance);
      document.getElementById("bd-payment-note").textContent =
        paid === 0
          ? "Zero upfront charge — awaiting payment"
          : balance === 0
          ? "Paid in full"
          : "30% downpayment settled · balance due on event day";

      const msgBtn = document.getElementById("bd-message-btn");
      if (msgBtn) msgBtn.href = `messages.html?studio_id=${b.studio_id}&booking_id=${b.booking_id}`;
    } catch (err) {
      document.getElementById("cp-detail-root").innerHTML = `
        <div class="cp-back-row"><a href="bookings.html" class="flicksy-back-btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg><span>Back to My Bookings</span></a></div>
        <div class="cp-empty-card">
          <h3>Could not load booking details</h3>
          <p>${escapeHtml(err.message || "Booking not found.")}</p>
        </div>`;
    }
  }

  loadDetail();
})();
