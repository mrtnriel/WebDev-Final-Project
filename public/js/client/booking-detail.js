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

    // Map backend lifecycle to 4 visual milestones:
    // 0: Booking sent, 1: Payment verified, 2: Design & prep, 3: Event day
    let states = ["done", "upcoming", "upcoming", "upcoming"];
    let subs = ["Done", "Awaiting acceptance", "Upcoming", eventDayLabel];

    if (status === "pending") {
      states = ["done", "current", "upcoming", "upcoming"];
      subs = ["Done", "Pending", "Upcoming", eventDayLabel];
    } else if (status === "approved") {
      states = ["done", "current", "upcoming", "upcoming"];
      subs = ["Done", "Pay 30% downpayment", "Upcoming", eventDayLabel];
    } else if (status === "confirmed") {
      states = ["done", "done", "current", "upcoming"];
      subs = ["Done", "Done", "In progress", eventDayLabel];
    } else if (status === "dispatched") {
      states = ["done", "done", "done", "current"];
      subs = ["Done", "Done", "Dispatched", "En route"];
    } else if (status === "on_site") {
      states = ["done", "done", "done", "current"];
      subs = ["Done", "Done", "Done", "On-site now"];
    } else if (status === "completed") {
      states = ["done", "done", "done", "done"];
      subs = ["Done", "Done", "Done", "Completed"];
    } else if (status === "cancelled" || status === "rejected") {
      states = ["done", "upcoming", "upcoming", "upcoming"];
      subs = ["Done", status === "rejected" ? "Declined" : "Cancelled", "—", eventDayLabel];
    }

    steps.forEach((stepEl, idx) => {
      stepEl.classList.remove("is-done", "is-current");
      if (states[idx] === "done") stepEl.classList.add("is-done");
      if (states[idx] === "current") stepEl.classList.add("is-current");
      const subEl = document.getElementById(`bd-step-${idx}-sub`);
      if (subEl) subEl.textContent = subs[idx];
    });
  }

  function statusCopy(status) {
    switch (String(status || "").toLowerCase()) {
      case "pending":
        return {
          title: "Pending studio acceptance",
          desc: "Your reservation request has been sent with zero upfront charge. Once the studio accepts, your 30% downpayment option will unlock.",
        };
      case "approved":
        return {
          title: "Studio accepted — payment ready",
          desc: "The studio locked your date on their calendar! Settle the 30% downpayment now to confirm your booking.",
        };
      case "confirmed":
        return {
          title: "Design in review",
          desc: "Your 30% downpayment is verified! The studio is preparing your strip design and booth setup and will message you if anything needs changing.",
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

  function renderStars(avg) {
    const rounded = Math.round(Number(avg || 5));
    let html = "";
    for (let i = 1; i <= 5; i++) {
      const icon = i <= rounded ? "../../assets/09a90.svg" : "../../assets/c92a0.svg";
      html += `<img src="${icon}" alt="" width="18" height="18" />`;
    }
    return html;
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

      const copy = statusCopy(b.status);
      document.getElementById("bd-status-title").textContent = copy.title;
      document.getElementById("bd-status-desc").textContent = copy.desc;

      const actionsEl = document.getElementById("bd-status-actions");
      actionsEl.innerHTML = "";
      if (b.status === "approved") {
        actionsEl.innerHTML = `
          <a href="../booking/checkout.html?booking_id=${b.booking_id}" class="cp-btn cp-btn--primary">Pay Downpayment / Checkout</a>
          <button type="button" class="cp-btn cp-btn--outline" id="bd-cancel-btn">Cancel Request</button>
        `;
      } else if (b.status === "pending") {
        actionsEl.innerHTML = `<button type="button" class="cp-btn cp-btn--outline" id="bd-cancel-btn">Cancel Request</button>`;
      } else if (b.status === "completed") {
        actionsEl.innerHTML = `<a href="bookings.html" class="cp-btn cp-btn--primary">Leave Verified Review</a>`;
      }

      if (b.status === "pending" || b.status === "approved") {
        document.getElementById("bd-cancel-btn")?.addEventListener("click", async () => {
          const btn = document.getElementById("bd-cancel-btn");
          btn.disabled = true;
          btn.textContent = "Cancelling...";
          try {
            await api.patch(`/bookings/${b.booking_id}/cancel`, { reason: "Cancelled by client" });
            showToast("Booking request cancelled.");
            await loadDetail();
          } catch (err) {
            showToast(err.message || "Could not cancel booking.");
            btn.disabled = false;
            btn.textContent = "Cancel Request";
          }
        });
      }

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
      document.getElementById("bd-studio-stars").innerHTML = renderStars(studioInfo?.average_rating ?? 5);
      document.getElementById("bd-studio-rating").textContent = `${Number(studioInfo?.average_rating ?? 5).toFixed(1)} (${studioInfo?.total_reviews ?? 0})`;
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
      const total = Number(b.total_amount || 0);
      const extraHoursFee = Math.round((total - itemizedSubtotal) * 100) / 100;
      if (extraHoursFee > 0.01) {
        breakdownRows.push(
          `<div class="cp-breakdown-row"><span>Extra Hours / Overtime Fee</span><strong>${formatPeso(extraHoursFee)}</strong></div>`
        );
      }
      document.getElementById("bd-breakdown-list").innerHTML = breakdownRows.join("");

      const paid = (b.payments || [])
        .filter((p) => p.status === "completed")
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const balance = Math.max(0, total - paid);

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
        <div class="cp-back-row"><a href="bookings.html" class="cp-btn cp-btn--primary">Back to My Bookings</a></div>
        <div class="cp-empty-card">
          <h3>Could not load booking details</h3>
          <p>${escapeHtml(err.message || "Booking not found.")}</p>
        </div>`;
    }
  }

  loadDetail();
})();
