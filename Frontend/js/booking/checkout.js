/* ==========================================================================
   Flicksy — Checkout & Payment Page Interactions (Figma 879:2183 & 879:2657)
   ========================================================================== */

(function () {
  "use strict";

  const PENDING_CHECKOUT_KEY = "flicksy_pending_checkout";
  const ORDERS_STORAGE_KEY = "flicksy_completed_orders";
  const CART_STORAGE_KEY = "flicksy_package_cart";

  const FALLBACK_BOOKING = {
    packageId: "pbj-og-max",
    packageBadge: "Birthday / Wedding",
    packageName: "PB&J OG MAX",
    studio: "Photobooth by PB&J",
    packageImage: "../../assets/e31f4.png",
    packagePrice: 20000,
    addonItems: [
      { label: "+3 Hours", price: 6000 },
      { label: "Decal", price: 2000 },
      { label: "Photo Strip", price: 2000 },
    ],
    fullName: "Harvey O. Noma",
    email: "harveynoma0889@gmail.com",
    phone: "09932342382",
    eventTime: "3:00 PM",
    eventDate: "2026-12-24",
    eventType: "Birthday",
    eventVenue: "Albina St., Sta. Mesa, Manila",
    requests: "",
  };

  function formatPeso(amount) {
    return `₱${Number(amount).toLocaleString("en-PH", {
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

  /* ------------------------------------------------------------------------
     1. Hydrate Booking Summary & Payment Amounts
     ------------------------------------------------------------------------ */
  let booking = FALLBACK_BOOKING;
  try {
    const raw = localStorage.getItem(PENDING_CHECKOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.packageName) {
        booking = parsed;
      }
    }
  } catch {
    // Use fallback
  }

  const addonItems = Array.isArray(booking.addonItems) ? booking.addonItems : [];
  const basePrice = Number(booking.packagePrice || 20000);
  const addonsTotal = addonItems.reduce((sum, item) => sum + Number(item.price || 0), 0);
  const grandTotal = basePrice + addonsTotal;
  const downpaymentAmount = grandTotal * 0.2;
  const remainingBalance = grandTotal - downpaymentAmount;

  // Populate Left Card (Booking Summary)
  const pkgImgEl = document.getElementById("co-pkg-img");
  if (pkgImgEl) {
    const rawImg = booking.packageImage || "../../assets/e31f4.png";
    pkgImgEl.src = rawImg.startsWith("assets/")
      ? `../../${rawImg}`
      : rawImg.startsWith("../assets/")
      ? `../${rawImg}`
      : rawImg;
    pkgImgEl.alt = `${booking.packageName} photobooth`;
  }
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText("co-pkg-badge", booking.packageBadge || "Birthday / Wedding");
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

  // Populate Right Card (Payment Amounts)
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

  /* ------------------------------------------------------------------------
     2. Payment Method: Credit/Debit Card Dropdown (Figma 879:2657) & GCash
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
      if (willOpen && cardNumberInput) {
        cardNumberInput.focus();
      }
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
    cardToggleBtn.addEventListener("click", () => {
      setPaymentMethod("card", { toggleIfSame: true });
    });
  }

  if (gcashRadio) {
    gcashRadio.addEventListener("click", () => {
      setPaymentMethod("gcash");
    });
  }

  // Helpful input formatting for Card Number & Expiry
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
    cardNameInput.addEventListener("input", () => {
      cardNameInput.classList.remove("is-invalid");
    });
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
    }, 3000);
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
    if (e.key === "Escape" && modalBackdrop && !modalBackdrop.hidden) {
      closeModal();
    }
  });

  /* ------------------------------------------------------------------------
     5. Place Order Validation & Confirmation
     ------------------------------------------------------------------------ */
  const placeOrderBtn = document.getElementById("co-place-order-btn");

  if (placeOrderBtn) {
    placeOrderBtn.addEventListener("click", () => {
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

      const amountDueNow = selectedPlan === "full" ? grandTotal : downpaymentAmount;
      const balanceAfter = selectedPlan === "full" ? 0 : remainingBalance;
      const orderRef = `FLK-${Math.floor(100000 + Math.random() * 900000)}`;
      const methodLabel =
        selectedMethod === "card"
          ? `Credit / Debit Card (•••• ${(cardNumberInput?.value || "").replace(/\s/g, "").slice(-4)})`
          : "GCash";

      try {
        const existing = JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || "[]");
        existing.push({
          orderRef,
          booking,
          paymentMethod: methodLabel,
          paymentPlan: selectedPlan,
          amountDueNow,
          balanceAfter,
          createdAt: new Date().toISOString(),
        });
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(existing));
      } catch {
        // Ignore storage errors
      }

      openModal({
        eyebrow: `ORDER CONFIRMED · ${orderRef}`,
        title: "Thank You for Booking with Flicksy!",
        html: `
          <p>Your order for <strong>${booking.packageName}</strong> has been placed with <strong>${booking.studio}</strong>.</p>
          <div class="co-modal-box">
            <div class="co-modal-line"><span>Customer</span><strong>${booking.fullName}</strong></div>
            <div class="co-modal-line"><span>Event</span><strong>${booking.eventType} · ${formatReadableDate(booking.eventDate)} (${booking.eventTime})</strong></div>
            <div class="co-modal-line"><span>Payment Method</span><strong>${methodLabel}</strong></div>
            <div class="co-modal-line"><span>Payment Plan</span><strong>${selectedPlan === "full" ? "Full Payment" : "Down Payment (20%)"}</strong></div>
            <div class="co-modal-line co-modal-line--bold"><span>Amount Paid Now</span><span>${formatPeso(amountDueNow)}</span></div>
            <div class="co-modal-line"><span>Remaining Balance</span><span>${formatPeso(balanceAfter)}</span></div>
          </div>
          <a href="../packages/packages.html" class="modal-action-btn" style="text-align:center;">Browse More Packages</a>
        `,
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Shared Navbar Cart & Account Actions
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

  const navAccountBtn = document.getElementById("nav-account-btn");
  if (navAccountBtn) {
    navAccountBtn.addEventListener("click", () => {
      openModal({
        eyebrow: "FLICKSY PORTAL",
        title: "Account & Persona Access",
        html: `
          <p>Sign in as a <strong>Client</strong>, <strong>Studio Vendor</strong>, or <strong>Platform Admin</strong> to manage bookings and receipts.</p>
          <button type="button" class="modal-action-btn" id="co-demo-client-btn">Continue as Demo Client (Sarah)</button>
        `,
      });
      const demoBtn = document.getElementById("co-demo-client-btn");
      if (demoBtn) {
        demoBtn.addEventListener("click", () => {
          closeModal();
          showToast("Signed in as Sarah Jenkins (Demo Client).");
        });
      }
    });
  }
})();
