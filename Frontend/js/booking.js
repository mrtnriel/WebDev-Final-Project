/* ==========================================================================
   Flicksy — Booking Details & Summary Interactions
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
  const BOOKINGS_STORAGE_KEY = "flicksy_submitted_bookings";

  const PACKAGES = {
    "pbj-og": {
      id: "pbj-og",
      badge: "Birthday / Wedding",
      name: "PB&J OG",
      studio: "Photobooth by PB&J",
      price: 18000,
      image: "assets/d0f7a.png",
    },
    "pbj-og-max": {
      id: "pbj-og-max",
      badge: "Birthday / Wedding",
      name: "PB&J OG MAX",
      studio: "Photobooth by PB&J",
      price: 20000,
      image: "assets/e31f4.png",
    },
    "pbj-05": {
      id: "pbj-05",
      badge: "Birthday / Wedding",
      name: "PB&J 0.5",
      studio: "Photobooth by PB&J",
      price: 20000,
      image: "assets/4e3e8.png",
    },
    "pbj-20": {
      id: "pbj-20",
      badge: "Birthday / Wedding",
      name: "PB&J 2.0",
      studio: "Photobooth by PB&J",
      price: 20000,
      image: "assets/a4360.png",
    },
  };

  function formatPeso(amount) {
    return `₱${Number(amount).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  /* ------------------------------------------------------------------------
     1. Load Selected Package from URL (?id=...)
     ------------------------------------------------------------------------ */
  const params = new URLSearchParams(window.location.search);
  const pkgId = params.get("id") || "pbj-og-max";
  const currentPkg = PACKAGES[pkgId] || PACKAGES["pbj-og-max"];

  document.title = `Book ${currentPkg.name} — Flicksy Photobooth Rentals`;

  const pkgImgEl = document.getElementById("bk-pkg-img");
  const pkgBadgeEl = document.getElementById("bk-pkg-badge");
  const pkgNameEl = document.getElementById("bk-pkg-name");
  const pkgStudioEl = document.getElementById("bk-pkg-studio");
  const pkgPriceEl = document.getElementById("bk-pkg-price");
  const amountBaseEl = document.getElementById("bk-amount-base");
  const amountAddonsEl = document.getElementById("bk-amount-addons");
  const amountTotalEl = document.getElementById("bk-amount-total");

  if (pkgImgEl) {
    pkgImgEl.src = currentPkg.image;
    pkgImgEl.alt = `${currentPkg.name} photobooth`;
  }
  if (pkgBadgeEl) pkgBadgeEl.textContent = currentPkg.badge;
  if (pkgNameEl) pkgNameEl.textContent = currentPkg.name;
  if (pkgStudioEl) pkgStudioEl.textContent = currentPkg.studio;
  if (pkgPriceEl) pkgPriceEl.textContent = formatPeso(currentPkg.price);

  /* ------------------------------------------------------------------------
     2. Add-Ons State (Hour Stepper + Circle Toggles) & Live Pricing
     ------------------------------------------------------------------------ */
  const HOUR_UNIT_PRICE = 2000;
  let extraHours = 0;

  const hourMinusBtn = document.getElementById("bk-hour-minus");
  const hourPlusBtn = document.getElementById("bk-hour-plus");
  const hourValEl = document.getElementById("bk-hour-val");
  const toggleBtns = Array.from(document.querySelectorAll(".bk-circle-toggle"));

  function calculateTotals() {
    let addonsTotal = extraHours * HOUR_UNIT_PRICE;
    const selectedAddons = [];

    if (extraHours > 0) {
      selectedAddons.push(`+${extraHours} Extra Hour${extraHours > 1 ? "s" : ""}`);
    }

    toggleBtns.forEach((btn) => {
      if (btn.classList.contains("is-checked")) {
        addonsTotal += Number(btn.dataset.addonPrice || 0);
        selectedAddons.push(btn.dataset.addonName || "Add-on");
      }
    });

    const grandTotal = currentPkg.price + addonsTotal;

    if (amountBaseEl) amountBaseEl.textContent = formatPeso(currentPkg.price);
    if (amountAddonsEl) amountAddonsEl.textContent = formatPeso(addonsTotal);
    if (amountTotalEl) amountTotalEl.textContent = formatPeso(grandTotal);

    return { addonsTotal, grandTotal, selectedAddons };
  }

  if (hourMinusBtn) {
    hourMinusBtn.addEventListener("click", () => {
      extraHours = Math.max(0, extraHours - 1);
      if (hourValEl) hourValEl.textContent = String(extraHours);
      calculateTotals();
    });
  }

  if (hourPlusBtn) {
    hourPlusBtn.addEventListener("click", () => {
      extraHours = Math.min(8, extraHours + 1);
      if (hourValEl) hourValEl.textContent = String(extraHours);
      calculateTotals();
    });
  }

  toggleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const checked = btn.classList.toggle("is-checked");
      btn.setAttribute("aria-pressed", String(checked));
      calculateTotals();
    });
  });

  // Pre-increment Hour if user came from package-details.html with extra-hour selected
  if ((params.get("addons") || "").includes("extra-hour")) {
    extraHours = 1;
    if (hourValEl) hourValEl.textContent = "1";
  }

  calculateTotals();

  /* ------------------------------------------------------------------------
     3. Additional Requests Live Character Counter
     ------------------------------------------------------------------------ */
  const requestsEl = document.getElementById("bk-requests");
  const charCountEl = document.getElementById("bk-char-count");

  if (requestsEl && charCountEl) {
    requestsEl.addEventListener("input", () => {
      charCountEl.textContent = `${requestsEl.value.length}/300`;
    });
  }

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
     5. Checkout Submission & Validation
     ------------------------------------------------------------------------ */
  const formEl = document.getElementById("bk-form");
  const checkoutBtn = document.getElementById("bk-checkout-btn");

  const requiredFields = [
    "bk-event-date",
    "bk-event-time",
    "bk-event-type",
    "bk-event-venue",
    "bk-name",
    "bk-phone",
    "bk-email",
  ];

  requiredFields.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => el.classList.remove("is-invalid"));
    el.addEventListener("change", () => el.classList.remove("is-invalid"));
  });

  if (checkoutBtn && formEl) {
    checkoutBtn.addEventListener("click", () => {
      let firstInvalid = null;

      requiredFields.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const val = (el.value || "").trim();
        const invalid = !val || (el.type === "email" && !val.includes("@"));
        el.classList.toggle("is-invalid", invalid);
        if (invalid && !firstInvalid) firstInvalid = el;
      });

      if (firstInvalid) {
        firstInvalid.focus();
        showToast("Please complete all required event and contact fields.");
        return;
      }

      const { addonsTotal, grandTotal, selectedAddons } = calculateTotals();
      const refCode = `FLK-${Math.floor(100000 + Math.random() * 900000)}`;
      const bookingRecord = {
        refCode,
        packageId: currentPkg.id,
        packageName: currentPkg.name,
        studio: currentPkg.studio,
        eventDate: document.getElementById("bk-event-date").value,
        eventTime: document.getElementById("bk-event-time").value,
        eventType: document.getElementById("bk-event-type").value,
        eventVenue: document.getElementById("bk-event-venue").value.trim(),
        fullName: document.getElementById("bk-name").value.trim(),
        phone: document.getElementById("bk-phone").value.trim(),
        email: document.getElementById("bk-email").value.trim(),
        requests: (requestsEl?.value || "").trim(),
        addons: selectedAddons,
        total: grandTotal,
        downpayment: grandTotal * 0.3,
        createdAt: new Date().toISOString(),
      };

      try {
        const existing = JSON.parse(localStorage.getItem(BOOKINGS_STORAGE_KEY) || "[]");
        existing.push(bookingRecord);
        localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(existing));
      } catch {
        // Ignore storage errors
      }

      openModal({
        eyebrow: `BOOKING REQUEST SUBMITTED · ${refCode}`,
        title: "Zero-Upfront Date Hold Confirmed",
        html: `
          <p>Thank you, <strong>${bookingRecord.fullName}</strong>! Your booking request for <strong>${bookingRecord.packageName}</strong> has been sent to <strong>${bookingRecord.studio}</strong>.</p>
          <div class="bk-modal-box">
            <div class="bk-modal-line"><span>Event</span><strong>${bookingRecord.eventType} · ${bookingRecord.eventDate} (${bookingRecord.eventTime})</strong></div>
            <div class="bk-modal-line"><span>Venue</span><strong>${bookingRecord.eventVenue}</strong></div>
            <div class="bk-modal-line"><span>Package Price</span><span>${formatPeso(currentPkg.price)}</span></div>
            <div class="bk-modal-line"><span>Add-ons (${selectedAddons.length})</span><span>${formatPeso(addonsTotal)}</span></div>
            <div class="bk-modal-line bk-modal-line--bold"><span>Total Amount</span><span>${formatPeso(grandTotal)}</span></div>
            <div class="bk-modal-line" style="color:#5c0d10;"><span>30% Downpayment (only after vendor accepts)</span><strong>${formatPeso(bookingRecord.downpayment)}</strong></div>
          </div>
          <a href="packages.html" class="modal-action-btn" style="text-align:center;">Back to Packages</a>
        `,
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Shared Navbar Cart & Account Buttons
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
            ? `<p>Your cart is currently empty. Complete your booking on this page or browse <a href="packages.html" style="text-decoration:underline;color:#5c0d10;">all packages</a>.</p>`
            : `<p>You have <strong>${cart.length}</strong> package(s) saved in your cart.</p><a href="packages.html" class="modal-action-btn">Manage Cart in Packages</a>`,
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
          <p>Sign in as a <strong>Client</strong>, <strong>Studio Vendor</strong>, or <strong>Platform Admin</strong> to manage bookings and split-payment receipts.</p>
          <button type="button" class="modal-action-btn" id="bk-demo-client-btn">Continue as Demo Client (Sarah)</button>
        `,
      });
      const demoBtn = document.getElementById("bk-demo-client-btn");
      if (demoBtn) {
        demoBtn.addEventListener("click", () => {
          closeModal();
          showToast("Signed in as Sarah Jenkins (Demo Client).");
        });
      }
    });
  }
})();
