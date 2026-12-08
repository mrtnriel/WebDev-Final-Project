/* ==========================================================================
   Flicksy — Checkout & Payment Page (Live Backend Bookings & 30% Downpayment)
   ========================================================================== */

(function () {
  "use strict";

  const PENDING_CHECKOUT_KEY = "flicksy_pending_checkout";
  const CART_STORAGE_KEY = "flicksy_package_cart";
  const api = window.FlicksyAPI;

  const EMPTY_BOOKING = {
    bookingId: null,
    bookingStatus: null,
    packageId: null,
    packageBadge: "Photobooth Package",
    packageName: "No booking selected",
    studio: "Select a package to start a booking",
    packageImage: "",
    packagePrice: 0,
    travelFee: 0,
    addonItems: [],
    fullName: "—",
    email: "—",
    phone: "—",
    eventTime: "—",
    eventDate: "",
    eventType: "—",
    eventVenue: "—",
    requests: "",
  };

  const DEFAULT_PKG_IMAGE = "assets/e31f4.webp";

  function formatPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatReadableDate(isoDate) {
    if (!isoDate) return "TBD";
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatReadableTime(rawTime) {
    if (!rawTime || rawTime === "—") return "—";
    const match = String(rawTime).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (!match) return rawTime;
    const hours24 = Number(match[1]);
    const minutes = match[2];
    if (Number.isNaN(hours24) || hours24 > 23) return rawTime;
    const suffix = hours24 >= 12 ? "PM" : "AM";
    const hours12 = hours24 % 12 || 12;
    return `${hours12}:${minutes} ${suffix}`;
  }

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  let booking = { ...EMPTY_BOOKING };
  let basePrice = 0;
  let addonsTotal = 0;
  let grandTotal = 0;
  let downpaymentAmount = 0;
  let remainingBalance = 0;

  function renderBookingSummary() {
    const addonItems = Array.isArray(booking.addonItems) ? booking.addonItems : [];
    basePrice = Number(booking.packagePrice || 0);
    addonsTotal = addonItems.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const travelFee = Number(booking.travelFee || 0);
    const computedBase = Math.round((basePrice + travelFee + addonsTotal) * 100) / 100;
    grandTotal = Number(booking.total || computedBase);
    const extraHoursFee = Math.max(0, Math.round((grandTotal - computedBase) * 100) / 100);
    downpaymentAmount = Math.round(grandTotal * 0.3 * 100) / 100;
    remainingBalance = Math.round((grandTotal - downpaymentAmount) * 100) / 100;

    const pkgImgEl = document.getElementById("co-pkg-img");
    if (pkgImgEl) {
      const fallbackSrc = api ? api.resolveAssetUrl(DEFAULT_PKG_IMAGE, "../../") : `../../${DEFAULT_PKG_IMAGE}`;
      const resolvedSrc = booking.packageImage
        ? api
          ? api.resolveAssetUrl(booking.packageImage, "../../")
          : booking.packageImage
        : fallbackSrc;

      pkgImgEl.classList.remove("flicksy-skeleton");
      pkgImgEl.onerror = () => {
        pkgImgEl.onerror = null;
        pkgImgEl.src = fallbackSrc;
      };
      pkgImgEl.src = resolvedSrc;
      pkgImgEl.alt = booking.packageName ? `${booking.packageName} photobooth` : "Selected photobooth package";
    }

    setText("co-pay-travel-fee", formatPeso(travelFee));

    const cleanBadge =
      booking.packageBadge && booking.packageBadge !== "—" ? booking.packageBadge : "Photobooth Package";
    setText("co-pkg-badge", cleanBadge);
    setText("co-pkg-name", booking.packageName);
    setText("co-pkg-studio", booking.studio);
    setText("co-pkg-price", formatPeso(basePrice));
    setText("co-summary-ref", booking.bookingId ? `#FLK-${booking.bookingId}` : "—");

    const summaryAddonsEl = document.getElementById("co-summary-addons");
    if (summaryAddonsEl) {
      summaryAddonsEl.innerHTML =
        addonItems.length > 0
          ? addonItems
              .map(
                (item) => `
                <div class="co-addon-line">
                  <span class="co-addon-label">${escapeHtml(item.label)}</span>
                  <span class="co-addon-val">${formatPeso(item.price)}</span>
                </div>`
              )
              .join("")
          : `<div class="co-addon-line"><span class="co-addon-label">No add-ons selected</span><span class="co-addon-val">₱0.00</span></div>`;
    }

    setText("co-cust-name", booking.fullName || "—");
    setText("co-cust-email", booking.email || "—");
    setText("co-cust-phone", booking.phone || "—");
    setText("co-event-time", formatReadableTime(booking.eventTime));
    setText("co-event-date", formatReadableDate(booking.eventDate));
    setText("co-event-type", booking.eventType || "—");
    setText("co-event-venue", booking.eventVenue || "—");

    setText("co-pay-base", formatPeso(basePrice));
    setText("co-pay-addons-total", formatPeso(addonsTotal));
    const extraHoursRowEl = document.getElementById("co-extra-hours-row");
    const extraHoursValEl = document.getElementById("co-pay-extra-hours");
    if (extraHoursRowEl && extraHoursValEl) {
      extraHoursRowEl.hidden = extraHoursFee <= 0;
      extraHoursValEl.textContent = formatPeso(extraHoursFee);
    }

    const paySubaddonsEl = document.getElementById("co-pay-subaddons");
    if (paySubaddonsEl) {
      if (addonItems.length > 0) {
        paySubaddonsEl.hidden = false;
        paySubaddonsEl.innerHTML = addonItems
          .map(
            (item) => `
            <div class="co-subaddon-line">
              <span>${escapeHtml(item.label)}</span>
              <span>${formatPeso(item.price)}</span>
            </div>`
          )
          .join("");
      } else {
        paySubaddonsEl.hidden = true;
      }
    }

    setText("co-pay-total", formatPeso(grandTotal));
    setText("co-pay-downpayment", formatPeso(downpaymentAmount));
    setText("co-pay-remaining", formatPeso(remainingBalance));
    setText("co-plan-full-amount", formatPeso(grandTotal));
    setText("co-plan-down-amount", formatPeso(downpaymentAmount));

    syncCheckoutStateUI();
  }

  function syncCheckoutStateUI() {
    const statusBanner = document.getElementById("co-status-banner");
    const methodBlock = document.getElementById("co-method-block");
    const planList = document.getElementById("co-plan-list");
    const btn = document.getElementById("co-place-order-btn");
    const status = booking.bookingStatus;

    if (!statusBanner || !btn) return;

    if (booking.bookingId && status === "pending") {
      statusBanner.hidden = false;
      statusBanner.innerHTML = `<strong>Pending Studio Approval (₱0.00 Collected):</strong> Reservation <strong>#${escapeHtml(booking.bookingId)}</strong> is awaiting studio approval. No payment is collected yet — once the studio approves, return here or to <strong>My Bookings</strong> to pay the 30% downpayment (${formatPeso(downpaymentAmount)}).`;
      if (methodBlock) methodBlock.hidden = true;
      if (planList) planList.hidden = true;
      btn.disabled = true;
      btn.textContent = "Awaiting Studio Approval (Payment Locked)";
    } else if (booking.bookingId && status === "approved") {
      const isFullPlan = selectedPlan === "full";
      const dueNow = isFullPlan ? grandTotal : downpaymentAmount;
      statusBanner.hidden = false;
      statusBanner.innerHTML = isFullPlan
        ? `<strong>Approved – Ready for Full Payment:</strong> Pay the full booking amount (<strong>${formatPeso(grandTotal)}</strong>) below to confirm your booking with ₱0.00 balance due on event day.`
        : `<strong>Approved – Payment Required:</strong> Complete your <strong>30% downpayment (${formatPeso(downpaymentAmount)})</strong> — or switch to <strong>Full Payment</strong> — below to confirm your booking.`;
      if (methodBlock) methodBlock.hidden = false;
      if (planList) planList.hidden = false;
      btn.disabled = false;
      btn.textContent = isFullPlan
        ? `Pay Full Amount (${formatPeso(dueNow)})`
        : `Pay 30% Downpayment (${formatPeso(dueNow)})`;
    } else if (booking.bookingId && ["confirmed", "dispatched", "on_site", "completed"].includes(status)) {
      statusBanner.hidden = false;
      statusBanner.innerHTML = `<strong>Confirmed / Paid:</strong> Booking <strong>#${escapeHtml(booking.bookingId)}</strong> is currently <strong>${escapeHtml(status.replace("_", " "))}</strong>.`;
      if (methodBlock) methodBlock.hidden = true;
      if (planList) planList.hidden = true;
      btn.disabled = true;
      btn.textContent = "Payment Completed";
    } else if (booking.bookingId && ["cancelled", "rejected"].includes(status)) {
      statusBanner.hidden = false;
      statusBanner.innerHTML = `<strong>Booking ${escapeHtml(status)}:</strong> This reservation is closed and no payment will be collected.`;
      if (methodBlock) methodBlock.hidden = true;
      if (planList) planList.hidden = true;
      btn.disabled = true;
      btn.textContent = "Booking Closed";
    } else {
      statusBanner.hidden = true;
      if (methodBlock) methodBlock.hidden = true;
      if (planList) planList.hidden = true;
      btn.disabled = true;
      btn.textContent = "No Approved Booking Selected";
    }
  }

  async function hydrateCheckout() {
    // 1. Load cached pending checkout from localStorage first
    try {
      const raw = localStorage.getItem(PENDING_CHECKOUT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.packageName) {
          booking = { ...booking, ...parsed };
        }
      }
    } catch {
      // Keep fallback
    }

    // 2. If ?booking_id= is provided and user is authenticated, fetch live booking from backend
    const urlBookingId = new URLSearchParams(window.location.search).get("booking_id");
    const targetBookingId = urlBookingId ? Number(urlBookingId) : booking.bookingId;

    if (targetBookingId && api && api.isAuthenticated()) {
      try {
        const res = await api.get(`/bookings/${targetBookingId}`);
        const b = res.data;
        if (b) {
          let resolvedImage = b.package_image || b.studio_cover_photo || b.studio_logo || booking.packageImage || "";
          if (!resolvedImage && b.package_id) {
            try {
              const pkgRes = await api.get(`/marketplace/packages/${b.package_id}`);
              if (pkgRes?.data?.image_url) {
                resolvedImage = pkgRes.data.image_url;
              }
            } catch {
              // Keep fallback image
            }
          }

          booking = {
            ...booking,
            bookingId: b.booking_id,
            bookingStatus: b.status,
            packageId: b.package_id,
            packageBadge: b.duration_hours
              ? `${b.duration_hours}-Hr Package`
              : booking.packageBadge && booking.packageBadge !== "—"
                ? booking.packageBadge
                : "Photobooth Package",
            packageName: b.package_name || booking.packageName,
            packageImage: resolvedImage,
            studio: b.studio_name || booking.studio,
            packagePrice: Number(b.package_price_snapshot ?? booking.packagePrice),
            travelFee: Number(b.travel_fee_snapshot ?? 0),
            total: Number(b.total_amount ?? booking.total),
            addonItems: (b.addons || []).map((a) => ({
              label: a.quantity > 1 ? `${a.name} ×${a.quantity}` : a.name,
              price: Number(a.price_snapshot) * Number(a.quantity || 1),
            })),
            fullName: b.contact_name || b.client_name || booking.fullName,
            email: b.contact_email || b.client_email || booking.email,
            phone: b.contact_phone || booking.phone,
            eventDate: b.event_date || booking.eventDate,
            eventTime: b.event_time || booking.eventTime,
            eventType: b.event_type || booking.eventType,
            eventVenue: b.event_location || booking.eventVenue,
          };
        }
      } catch (err) {
        console.warn("[Checkout] Could not refresh booking from backend:", err.message);
      }
    }

    renderBookingSummary();
  }

  /* ------------------------------------------------------------------------
     2. Payment Method: Credit/Debit Card Dropdown & GCash
     ------------------------------------------------------------------------ */
  let selectedMethod = ""; // "card" | "gcash"
  let selectedPlan = "downpayment"; // "full" | "downpayment"

  const cardToggleBtn = document.getElementById("co-card-toggle");
  const cardRadio = document.getElementById("co-card-radio");
  const cardPanel = document.getElementById("co-card-panel");
  const gcashRow = document.getElementById("co-gcash-row");
  const gcashRadio = document.getElementById("co-gcash-radio");

  const cardNumberInput = document.getElementById("co-card-number");
  const cardExpiryInput = document.getElementById("co-card-expiry");
  const cardCvvInput = document.getElementById("co-card-cvv");
  const cardNameInput = document.getElementById("co-card-name");

  function setPaymentMethod(method) {
    if (method === "card") {
      selectedMethod = "card";
      if (cardPanel) cardPanel.hidden = false;
      if (cardToggleBtn) {
        cardToggleBtn.setAttribute("aria-checked", "true");
        cardToggleBtn.classList.add("is-selected");
      }
      if (cardRadio) cardRadio.classList.add("is-selected");

      if (gcashRow) {
        gcashRow.classList.remove("is-selected");
        gcashRow.setAttribute("aria-checked", "false");
      }
      if (gcashRadio) gcashRadio.classList.remove("is-selected");
      if (cardNumberInput) cardNumberInput.focus();
    } else if (method === "gcash") {
      selectedMethod = "gcash";
      if (gcashRow) {
        gcashRow.classList.add("is-selected");
        gcashRow.setAttribute("aria-checked", "true");
      }
      if (gcashRadio) gcashRadio.classList.add("is-selected");

      if (cardPanel) cardPanel.hidden = true;
      if (cardToggleBtn) {
        cardToggleBtn.setAttribute("aria-checked", "false");
        cardToggleBtn.classList.remove("is-selected");
      }
      if (cardRadio) cardRadio.classList.remove("is-selected");
    }
  }

  if (cardToggleBtn) {
    cardToggleBtn.addEventListener("click", () => setPaymentMethod("card"));
  }
  if (gcashRow) {
    gcashRow.addEventListener("click", () => setPaymentMethod("gcash"));
  } else if (gcashRadio) {
    gcashRadio.addEventListener("click", () => setPaymentMethod("gcash"));
  }

  if (cardNumberInput) {
    cardNumberInput.addEventListener("input", () => {
      const digits = cardNumberInput.value.replace(/\D/g, "").slice(0, 16);
      cardNumberInput.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
      cardNumberInput.classList.remove("is-invalid");
    });
  }
  if (cardExpiryInput) {
    cardExpiryInput.addEventListener("input", () => {
      const digits = cardExpiryInput.value.replace(/\D/g, "").slice(0, 4);
      cardExpiryInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
      cardExpiryInput.classList.remove("is-invalid");
    });
  }
  if (cardCvvInput) {
    cardCvvInput.addEventListener("input", () => {
      cardCvvInput.value = cardCvvInput.value.replace(/\D/g, "").slice(0, 4);
      cardCvvInput.classList.remove("is-invalid");
    });
  }
  if (cardNameInput) {
    cardNameInput.addEventListener("input", () => cardNameInput.classList.remove("is-invalid"));
  }

  /* ------------------------------------------------------------------------
     3. Payment Plan Selection (30% Downpayment or 100% Full Payment)
     ------------------------------------------------------------------------ */
  const fullCard = document.getElementById("co-plan-full-card");
  const downCard = document.getElementById("co-plan-down-card");
  const fullRadio = document.getElementById("co-plan-full-radio");
  const downRadio = document.getElementById("co-plan-down-radio");

  function selectPlan(plan = "downpayment") {
    selectedPlan = plan === "full" ? "full" : "downpayment";
    const isFull = selectedPlan === "full";

    if (fullCard) fullCard.classList.toggle("is-selected", isFull);
    if (downCard) downCard.classList.toggle("is-selected", !isFull);
    if (fullRadio) {
      fullRadio.classList.toggle("is-selected", isFull);
      fullRadio.setAttribute("aria-checked", String(isFull));
    }
    if (downRadio) {
      downRadio.classList.toggle("is-selected", !isFull);
      downRadio.setAttribute("aria-checked", String(!isFull));
    }

    syncCheckoutStateUI();
  }

  if (fullCard) fullCard.addEventListener("click", () => selectPlan("full"));
  if (downCard) downCard.addEventListener("click", () => selectPlan("downpayment"));

  /* ------------------------------------------------------------------------
     4. Toast & Accessible Modal Helpers
     ------------------------------------------------------------------------ */
  const toastEl = document.getElementById("flicksy-toast");
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  let lastFocusedEl = null;

  function openModal({ eyebrow, title, html }) {
    if (!modalBackdrop) return;
    lastFocusedEl = document.activeElement;
    modalEyebrow.textContent = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    modalCloseBtn.focus();
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    modalBackdrop.setAttribute("aria-hidden", "true");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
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

  /* ------------------------------------------------------------------------
     5. Place Order -> Backend Payment (/api/v1/payments/downpayment)
     ------------------------------------------------------------------------ */
  const placeOrderBtn = document.getElementById("co-place-order-btn");

  if (placeOrderBtn) {
    placeOrderBtn.addEventListener("click", async () => {
      if (!api || !api.isAuthenticated()) {
        const nextPath = encodeURIComponent(window.location.pathname + window.location.search);
        openModal({
          eyebrow: "SIGN IN REQUIRED",
          title: "Sign In to Complete Checkout",
          html: `
            <p>Please sign in with your Flicksy client account to view or settle your reservation.</p>
            <a href="../auth/login.html?next=${nextPath}" class="modal-action-btn" style="text-align:center;">Sign In</a>
          `,
        });
        return;
      }

      // Pending bookings require zero upfront charge and no payment details yet
      if (booking.bookingId && booking.bookingStatus === "pending") {
        openModal({
          eyebrow: `RESERVATION REQUEST #${booking.bookingId} · ZERO UPFRONT CHARGE`,
          title: "Reservation Submitted — Awaiting Studio Acceptance",
          html: `
            <p>Your booking request for <strong>${escapeHtml(booking.packageName)}</strong> has been saved with <strong>${escapeHtml(booking.studio)}</strong>.</p>
            <div class="co-modal-box">
              <div class="co-modal-line"><span>Booking Reference</span><strong>#${escapeHtml(booking.bookingId)}</strong></div>
              <div class="co-modal-line"><span>Status</span><strong>Pending Studio Review</strong></div>
              <div class="co-modal-line"><span>Event</span><strong>${escapeHtml(booking.eventType)} · ${escapeHtml(formatReadableDate(booking.eventDate))} (${escapeHtml(booking.eventTime)})</strong></div>
              <div class="co-modal-line co-modal-line--bold"><span>Charged Today</span><span>₱0.00</span></div>
              <div class="co-modal-line"><span>30% Downpayment Upon Acceptance</span><span>${formatPeso(downpaymentAmount)}</span></div>
            </div>
            <p style="font-size:13px;color:#5c0d10;margin-top:8px;">
              Once the studio accepts your request, return to this link (<code>checkout.html?booking_id=${escapeHtml(booking.bookingId)}</code>) to settle the 30% downpayment.
            </p>
            <a href="../packages/packages.html" class="modal-action-btn" style="text-align:center;">Browse More Packages</a>
          `,
        });
        return;
      }

      if (booking.bookingStatus === "confirmed") {
        showToast(`Booking #${booking.bookingId} is already paid and confirmed.`);
        return;
      }

      if (!booking.bookingId || booking.bookingStatus !== "approved") {
        showToast("No approved booking ready for payment. Please select a package to book first.");
        return;
      }

      if (!selectedMethod) {
        showToast("Please select a payment method (Credit / Debit Card or GCash).");
        return;
      }

      if (selectedMethod === "card") {
        const cardFields = [
          { el: cardNumberInput, ok: (cardNumberInput?.value || "").replace(/\s/g, "").length >= 13 },
          { el: cardExpiryInput, ok: /^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiryInput?.value || "") },
          { el: cardCvvInput, ok: (cardCvvInput?.value || "").length >= 3 },
          { el: cardNameInput, ok: (cardNameInput?.value || "").trim().length >= 2 },
        ];

        let firstBad = null;
        cardFields.forEach(({ el, ok }) => {
          if (!el) return;
          el.classList.toggle("is-invalid", !ok);
          if (!ok && !firstBad) firstBad = el;
        });

        if (firstBad) {
          firstBad.focus();
          showToast("Please complete valid Credit / Debit Card details.");
          return;
        }
      }

      const methodCode = selectedMethod === "card" ? "simulated_card" : "gcash";
      const methodLabel =
        selectedMethod === "card"
          ? `Credit / Debit Card (•••• ${(cardNumberInput?.value || "").replace(/\s/g, "").slice(-4)})`
          : "GCash";

      const originalText = placeOrderBtn.textContent;
      placeOrderBtn.disabled = true;
      placeOrderBtn.textContent = "Processing...";

      try {
        const isFullPlan = selectedPlan === "full";
        const payRes = await api.post("/payments/downpayment", {
          booking_id: Number(booking.bookingId),
          payment_method: methodCode,
          payment_type: selectedPlan,
        });
        const payData = payRes.data;
        const refCode = payData.settlement_receipt?.reference_number || `FLK-${booking.bookingId}`;
        const paidNow =
          payData.split_breakdown?.amount_paid ??
          payData.split_breakdown?.downpayment_paid_30_percent ??
          (isFullPlan ? grandTotal : downpaymentAmount);
        const remBal =
          payData.split_breakdown?.remaining_balance ??
          payData.split_breakdown?.remaining_balance_70_percent ??
          (isFullPlan ? 0 : remainingBalance);
        booking.bookingStatus = "confirmed";
        syncCheckoutStateUI();

        openModal({
          eyebrow: `PAYMENT CONFIRMED · ${refCode}`,
          title: isFullPlan ? "Booking Paid in Full!" : "Booking Confirmed with Flicksy!",
          html: `
            <p>Your ${isFullPlan ? "full payment" : "30% downpayment"} for <strong>${escapeHtml(booking.packageName)}</strong> with <strong>${escapeHtml(booking.studio)}</strong> is confirmed.</p>
            <div class="co-modal-box">
              <div class="co-modal-line"><span>Booking ID</span><strong>#${escapeHtml(booking.bookingId)}</strong></div>
              <div class="co-modal-line"><span>Receipt Reference</span><strong>${escapeHtml(refCode)}</strong></div>
              <div class="co-modal-line"><span>Payment Method</span><strong>${escapeHtml(methodLabel)}</strong></div>
              <div class="co-modal-line co-modal-line--bold"><span>${isFullPlan ? "Full Amount Paid (100%)" : "30% Downpayment Paid"}</span><span>${formatPeso(paidNow)}</span></div>
              <div class="co-modal-line"><span>Remaining Balance</span><span>${formatPeso(remBal)}</span></div>
            </div>
            <a href="../client/booking-detail.html?id=${encodeURIComponent(booking.bookingId)}" class="modal-action-btn" style="text-align:center;">View Booking Details</a>
          `,
        });
      } catch (err) {
        showToast(err.message || "Unable to process checkout.");
        placeOrderBtn.disabled = false;
        placeOrderBtn.textContent = originalText;
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Shared Navbar Cart Action
     ------------------------------------------------------------------------ */
  const navCartBtn = document.getElementById("nav-search-bag-btn");
  if (navCartBtn) {
    navCartBtn.addEventListener("click", () => {
      let cart = [];
      try {
        cart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
      } catch {
        cart = [];
      }
      openModal({
        eyebrow: "BOOKING CART",
        title: `Saved Packages (${cart.length})`,
        html:
          cart.length === 0
            ? `<p>Your cart is empty.</p>`
            : `<p>You have <strong>${cart.length}</strong> package(s) saved in your cart.</p><a href="../packages/packages.html" class="modal-action-btn">Manage Cart in Packages</a>`,
      });
    });
  }

  hydrateCheckout();
})();
