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
    packageBadge: "—",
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

  function formatPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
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
    grandTotal = Number(booking.total || basePrice + travelFee + addonsTotal);
    downpaymentAmount = Math.round(grandTotal * 0.3 * 100) / 100;
    remainingBalance = Math.round((grandTotal - downpaymentAmount) * 100) / 100;

    const pkgImgEl = document.getElementById("co-pkg-img");
    if (pkgImgEl) {
      if (booking.packageImage) {
        pkgImgEl.classList.remove("flicksy-skeleton");
        pkgImgEl.src = api ? api.resolveAssetUrl(booking.packageImage, "../../") : booking.packageImage;
        pkgImgEl.alt = `${booking.packageName} photobooth`;
      } else {
        pkgImgEl.classList.remove("flicksy-skeleton");
        pkgImgEl.alt = "No package selected";
      }
    }

    setText("co-pay-travel-fee", formatPeso(travelFee));

    setText("co-pkg-badge", booking.packageBadge || "Photobooth Package");
    setText("co-pkg-name", booking.packageName);
    setText("co-pkg-studio", booking.studio);
    setText("co-pkg-price", formatPeso(basePrice));

    const summaryAddonsEl = document.getElementById("co-summary-addons");
    if (summaryAddonsEl) {
      summaryAddonsEl.innerHTML =
        addonItems.length > 0
          ? addonItems
              .map(
                (item) => `
                <div class="co-addon-line">
                  <span class="co-addon-label">${item.label}</span>
                  <span class="co-addon-val">${formatPeso(item.price)}</span>
                </div>`
              )
              .join("")
          : `<div class="co-addon-line"><span class="co-addon-label">No add-ons selected</span><span class="co-addon-val">₱0.00</span></div>`;
    }

    setText("co-cust-name", booking.fullName || "—");
    setText("co-cust-email", booking.email || "—");
    setText("co-cust-phone", booking.phone || "—");
    setText("co-event-time", booking.eventTime || "—");
    setText("co-event-date", formatReadableDate(booking.eventDate));
    setText("co-event-type", booking.eventType || "—");
    setText("co-event-venue", booking.eventVenue || "—");

    setText("co-pay-base", formatPeso(basePrice));
    setText("co-pay-addons-total", formatPeso(addonsTotal));

    const paySubaddonsEl = document.getElementById("co-pay-subaddons");
    if (paySubaddonsEl) {
      if (addonItems.length > 0) {
        paySubaddonsEl.hidden = false;
        paySubaddonsEl.innerHTML = addonItems
          .map(
            (item) => `
            <div class="co-subaddon-line">
              <span>${item.label}</span>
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
          booking = {
            ...booking,
            bookingId: b.booking_id,
            bookingStatus: b.status,
            packageId: b.package_id,
            packageName: b.package_name || booking.packageName,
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
  const cardPanel = document.getElementById("co-card-panel");
  const gcashRadio = document.getElementById("co-gcash-radio");

  const cardNumberInput = document.getElementById("co-card-number");
  const cardExpiryInput = document.getElementById("co-card-expiry");
  const cardCvvInput = document.getElementById("co-card-cvv");
  const cardNameInput = document.getElementById("co-card-name");

  function setPaymentMethod(method, { toggleIfSame = false } = {}) {
    if (method === "card") {
      const willOpen = toggleIfSame ? cardPanel.hidden : true;
      cardPanel.hidden = !willOpen;
      cardToggleBtn.setAttribute("aria-expanded", String(willOpen));
      selectedMethod = willOpen ? "card" : "";

      if (willOpen && gcashRadio) {
        gcashRadio.classList.remove("is-selected");
        gcashRadio.setAttribute("aria-checked", "false");
      }
      if (willOpen && cardNumberInput) cardNumberInput.focus();
    } else if (method === "gcash") {
      selectedMethod = "gcash";
      if (gcashRadio) {
        gcashRadio.classList.add("is-selected");
        gcashRadio.setAttribute("aria-checked", "true");
      }
      if (cardPanel && cardToggleBtn) {
        cardPanel.hidden = true;
        cardToggleBtn.setAttribute("aria-expanded", "false");
      }
    }
  }

  if (cardToggleBtn) {
    cardToggleBtn.addEventListener("click", () => setPaymentMethod("card", { toggleIfSame: true }));
  }
  if (gcashRadio) {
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
     3. Payment Plan Selection (Full Payment vs Down Payment)
     ------------------------------------------------------------------------ */
  const fullCard = document.getElementById("co-plan-full-card");
  const downCard = document.getElementById("co-plan-down-card");
  const fullRadio = document.getElementById("co-plan-full-radio");
  const downRadio = document.getElementById("co-plan-down-radio");

  function selectPlan(plan) {
    selectedPlan = plan;
    const isFull = plan === "full";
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
      if (!selectedMethod) {
        showToast("Please select a payment method (Credit / Debit Card or GCash).");
        return;
      }

      if (selectedMethod === "card") {
        const cardFields = [
          { el: cardNumberInput, ok: (cardNumberInput?.value || "").replace(/\s/g, "").length >= 13 },
          { el: cardExpiryInput, ok: /^\d{2}\/\d{2}$/.test(cardExpiryInput?.value || "") },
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

      if (!api || !api.isAuthenticated()) {
        const nextPath = encodeURIComponent(window.location.pathname + window.location.search);
        openModal({
          eyebrow: "SIGN IN REQUIRED",
          title: "Sign In to Complete Checkout",
          html: `
            <p>Please sign in with your Flicksy client account to confirm your reservation and payment.</p>
            <a href="../auth/login.html?next=${nextPath}" class="modal-action-btn" style="text-align:center;">Sign In</a>
          `,
        });
        return;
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
        // If booking is pending studio acceptance (Zero Upfront Charge policy)
        if (booking.bookingId && booking.bookingStatus === "pending") {
          openModal({
            eyebrow: `RESERVATION REQUEST #${booking.bookingId} · ZERO UPFRONT CHARGE`,
            title: "Reservation Submitted — Awaiting Studio Acceptance",
            html: `
              <p>Your booking request for <strong>${booking.packageName}</strong> has been saved with <strong>${booking.studio}</strong>.</p>
              <div class="co-modal-box">
                <div class="co-modal-line"><span>Booking Reference</span><strong>#${booking.bookingId}</strong></div>
                <div class="co-modal-line"><span>Status</span><strong>Pending Studio Review</strong></div>
                <div class="co-modal-line"><span>Event</span><strong>${booking.eventType} · ${formatReadableDate(booking.eventDate)} (${booking.eventTime})</strong></div>
                <div class="co-modal-line"><span>Preferred Method</span><strong>${methodLabel}</strong></div>
                <div class="co-modal-line co-modal-line--bold"><span>Charged Today</span><span>₱0.00</span></div>
                <div class="co-modal-line"><span>30% Downpayment Upon Acceptance</span><span>${formatPeso(downpaymentAmount)}</span></div>
              </div>
              <p style="font-size:13px;color:#5c0d10;margin-top:8px;">
                Once the studio accepts your request, return to this link (<code>checkout.html?booking_id=${booking.bookingId}</code>) to settle the 30% downpayment.
              </p>
              <a href="../packages/packages.html" class="modal-action-btn" style="text-align:center;">Browse More Packages</a>
            `,
          });
          return;
        }

        // If booking is approved -> process live 30% downpayment via Flask API
        if (booking.bookingId && booking.bookingStatus === "approved") {
          const payRes = await api.post("/payments/downpayment", {
            booking_id: Number(booking.bookingId),
            payment_method: methodCode,
          });
          const payData = payRes.data;
          const refCode = payData.settlement_receipt?.reference_number || `FLK-${booking.bookingId}`;
          const paidNow = payData.split_breakdown?.downpayment_paid_30_percent ?? downpaymentAmount;
          const remBal = payData.split_breakdown?.remaining_balance_70_percent ?? remainingBalance;
          booking.bookingStatus = "confirmed";

          openModal({
            eyebrow: `PAYMENT CONFIRMED · ${refCode}`,
            title: "Booking Confirmed with Flicksy!",
            html: `
              <p>Your 30% downpayment for <strong>${booking.packageName}</strong> with <strong>${booking.studio}</strong> is confirmed.</p>
              <div class="co-modal-box">
                <div class="co-modal-line"><span>Booking ID</span><strong>#${booking.bookingId}</strong></div>
                <div class="co-modal-line"><span>Receipt Reference</span><strong>${refCode}</strong></div>
                <div class="co-modal-line"><span>Payment Method</span><strong>${methodLabel}</strong></div>
                <div class="co-modal-line co-modal-line--bold"><span>30% Downpayment Paid</span><span>${formatPeso(paidNow)}</span></div>
                <div class="co-modal-line"><span>Remaining 70% Balance</span><span>${formatPeso(remBal)}</span></div>
              </div>
              <a href="../packages/packages.html" class="modal-action-btn" style="text-align:center;">Browse More Packages</a>
            `,
          });
          return;
        }

        if (booking.bookingStatus === "confirmed") {
          showToast(`Booking #${booking.bookingId} is already paid and confirmed.`);
          return;
        }

        showToast("No active booking found. Please select a package to book first.");
      } catch (err) {
        showToast(err.message || "Unable to process checkout.");
      } finally {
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
