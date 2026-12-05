/* ==========================================================================
   Flicksy — Booking Details & Summary (Live Backend + Calendar Check)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
  const PENDING_CHECKOUT_KEY = "flicksy_pending_checkout";
  const api = window.FlicksyAPI;

  const SLUG_TO_ID = {
    "pbj-og": 1,
    "pbj-og-max": 2,
    "pbj-20": 3,
    "pbj-05": 4,
  };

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

  const params = new URLSearchParams(window.location.search);
  const rawId = params.get("id") || "2";
  const resolvedPkgId = SLUG_TO_ID[rawId.toLowerCase()] || Number(rawId) || 2;

  let currentPkg = null;

  const pkgImgEl = document.getElementById("bk-pkg-img");
  const pkgBadgeEl = document.getElementById("bk-pkg-badge");
  const pkgNameEl = document.getElementById("bk-pkg-name");
  const pkgStudioEl = document.getElementById("bk-pkg-studio");
  const pkgPriceEl = document.getElementById("bk-pkg-price");
  const amountBaseEl = document.getElementById("bk-amount-base");
  const amountTravelEl = document.getElementById("bk-amount-travel");
  const amountAddonsEl = document.getElementById("bk-amount-addons");
  const amountTotalEl = document.getElementById("bk-amount-total");
  const addonListEl = document.getElementById("bk-addon-list");

  /* ------------------------------------------------------------------------
     1. Dynamic Backend Add-Ons (Hour Stepper + Circle Toggles) & Live Pricing
     ------------------------------------------------------------------------ */
  let hourAddon = null;
  let extraHours = 0;
  let toggleBtns = [];

  function renderAddonsFromBackend(addons, preselected = []) {
    hourAddon = null;
    extraHours = 0;
    toggleBtns = [];

    if (!addonListEl) return;

    const validAddons = (addons || []).filter(
      (a) => a && Number.isInteger(Number(a.addon_id)) && Number(a.addon_id) > 0
    );
    if (validAddons.length === 0) {
      addonListEl.innerHTML = `<p class="bk-addon-empty" style="font-size: 13px; color: #7a6a66; margin: 6px 0;">No optional add-ons available for this package.</p>`;
      return;
    }

    const hourIdx = validAddons.findIndex((a) => (a.name || "").toLowerCase().includes("hour"));
    if (hourIdx !== -1) {
      hourAddon = validAddons[hourIdx];
      if (preselected.includes("extra-hour") || preselected.includes(String(hourAddon.addon_id))) {
        extraHours = 1;
      }
    }

    const otherAddons = validAddons.filter((_, idx) => idx !== hourIdx);
    const rowsHtml = [];

    if (hourAddon) {
      const unitPrice = Number(hourAddon.price || 0);
      rowsHtml.push(`
        <div class="bk-addon-row">
          <span class="bk-addon-name">${escapeHtml(hourAddon.name)}</span>
          <span class="bk-addon-price">${formatPeso(unitPrice)}</span>
          <div class="bk-stepper" aria-label="Additional hours">
            <button type="button" class="bk-step-btn" id="bk-hour-minus" aria-label="Decrease hours">−</button>
            <span class="bk-step-val" id="bk-hour-val">${extraHours}</span>
            <button type="button" class="bk-step-btn" id="bk-hour-plus" aria-label="Increase hours">+</button>
          </div>
        </div>
      `);
    }

    otherAddons.forEach((addon) => {
      const aid = Number(addon.addon_id);
      const price = Number(addon.price || 0);
      const isChecked = preselected.includes(String(aid));
      rowsHtml.push(`
        <div class="bk-addon-row">
          <span class="bk-addon-name">${escapeHtml(addon.name)}</span>
          <span class="bk-addon-price">${formatPeso(price)}</span>
          <button
            type="button"
            class="bk-circle-toggle${isChecked ? " is-checked" : ""}"
            data-addon-id="${aid}"
            data-addon-name="${escapeHtml(addon.name)}"
            data-addon-price="${price}"
            aria-pressed="${isChecked}"
            aria-label="Toggle ${escapeHtml(addon.name)} add-on"
          ></button>
        </div>
      `);
    });

    addonListEl.innerHTML = rowsHtml.join('<hr class="bk-divider" />');

    const hourMinusBtn = document.getElementById("bk-hour-minus");
    const hourPlusBtn = document.getElementById("bk-hour-plus");
    const hourValEl = document.getElementById("bk-hour-val");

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

    toggleBtns = Array.from(addonListEl.querySelectorAll(".bk-circle-toggle"));
    toggleBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const checked = btn.classList.toggle("is-checked");
        btn.setAttribute("aria-pressed", String(checked));
        calculateTotals();
      });
    });
  }

  function calculateTotals() {
    const hourUnitPrice = Number(hourAddon?.price || 0);
    let addonsTotal = hourAddon ? extraHours * hourUnitPrice : 0;
    const selectedAddons = [];
    const addonItems = [];
    const addonsPayload = [];

    if (hourAddon && extraHours > 0) {
      const hourLabel = `${hourAddon.name} ×${extraHours}`;
      const hourCost = extraHours * hourUnitPrice;
      selectedAddons.push(hourLabel);
      addonItems.push({ label: hourLabel, price: hourCost });
      addonsPayload.push({ addon_id: Number(hourAddon.addon_id), quantity: extraHours });
    }

    toggleBtns.forEach((btn) => {
      if (btn.classList.contains("is-checked")) {
        const price = Number(btn.dataset.addonPrice || 0);
        const label = btn.dataset.addonName || "Add-on";
        const aid = Number(btn.dataset.addonId);
        if (!Number.isInteger(aid) || aid <= 0) return;
        addonsTotal += price;
        selectedAddons.push(label);
        addonItems.push({ label, price });
        addonsPayload.push({ addon_id: aid, quantity: 1 });
      }
    });

    const basePrice = Number(currentPkg?.price || 0);
    const travelFee = Number(currentPkg?.travel_fee || 0);
    const grandTotal = basePrice + travelFee + addonsTotal;

    if (amountBaseEl) amountBaseEl.textContent = formatPeso(basePrice);
    if (amountTravelEl) amountTravelEl.textContent = formatPeso(travelFee);
    if (amountAddonsEl) amountAddonsEl.textContent = formatPeso(addonsTotal);
    if (amountTotalEl) amountTotalEl.textContent = formatPeso(grandTotal);

    return { addonsTotal, travelFee, grandTotal, selectedAddons, addonItems, addonsPayload };
  }

  /* ------------------------------------------------------------------------
     2. Hydrate Package from Backend & Pre-fill Signed-In User Info
     ------------------------------------------------------------------------ */
  function hydrateSummaryUI() {
    if (!currentPkg) return;
    document.title = `Book ${currentPkg.name} — Flicksy Photobooth Rentals`;
    const resolvedImg = api
      ? api.resolveAssetUrl(currentPkg.image_url || "", "../../")
      : currentPkg.image_url;

    if (pkgImgEl && resolvedImg) {
      pkgImgEl.classList.remove("flicksy-skeleton");
      pkgImgEl.src = resolvedImg;
      pkgImgEl.alt = `${currentPkg.name} photobooth`;
    }
    if (pkgBadgeEl) pkgBadgeEl.textContent = currentPkg.badge || "Photobooth Package";
    if (pkgNameEl) pkgNameEl.textContent = currentPkg.name;
    if (pkgStudioEl) pkgStudioEl.textContent = currentPkg.studio_name;
    if (pkgPriceEl) pkgPriceEl.textContent = formatPeso(currentPkg.price);
    calculateTotals();
  }

  async function loadPackageFromBackend() {
    if (!api) return;
    if (pkgImgEl) pkgImgEl.classList.add("flicksy-skeleton");

    try {
      const res = await api.get(`/marketplace/packages/${resolvedPkgId}`);
      if (res.data) {
        currentPkg = {
          ...res.data,
          badge: "Photobooth Package",
        };
        const preselected = (params.get("addons") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

        renderAddonsFromBackend(res.data.compatible_addons || [], preselected);
        hydrateSummaryUI();
        await loadStudioTemplates(res.data.studio_id);
      }
    } catch (err) {
      if (pkgNameEl) pkgNameEl.textContent = "Unable to load package";
      if (pkgStudioEl) pkgStudioEl.textContent = err.message || "Check backend connection";
      if (pkgPriceEl) pkgPriceEl.textContent = "—";
      showToast(err.message || "Failed to load package details from server.");
    }

    // Pre-fill contact details if signed in
    const user = api.getUser();
    if (user) {
      const nameInput = document.getElementById("bk-name");
      const emailInput = document.getElementById("bk-email");
      if (nameInput && !nameInput.value && user.full_name) nameInput.value = user.full_name;
      if (emailInput && !emailInput.value && user.email) emailInput.value = user.email;
    }
  }

  async function loadStudioTemplates(studioId) {
    const selectEl = document.getElementById("bk-template");
    if (!selectEl || !api || !studioId) return;
    try {
      const res = await api.get(`/marketplace/templates?studio_id=${Number(studioId)}`);
      const templates = Array.isArray(res.data) ? res.data : [];
      selectEl.innerHTML = `<option value="">Studio default / decide later</option>`;
      templates.forEach((tpl) => {
        const opt = document.createElement("option");
        opt.value = String(tpl.template_id);
        opt.textContent = tpl.name;
        selectEl.appendChild(opt);
      });
      const preTpl = params.get("template_id");
      if (preTpl && templates.some((t) => String(t.template_id) === preTpl)) {
        selectEl.value = preTpl;
      }
    } catch {
      // Optional field; keep default option
    }
  }

  /* ------------------------------------------------------------------------
     3. Live Studio Calendar Availability Check on Date Change
     ------------------------------------------------------------------------ */
  const dateInput = document.getElementById("bk-event-date");
  let isSelectedDateBlocked = false;

  if (dateInput) {
    const today = new Date();
    const localIsoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    dateInput.min = localIsoToday;

    dateInput.addEventListener("change", async () => {
      isSelectedDateBlocked = false;
      const val = dateInput.value;
      if (!val || !api || !currentPkg?.studio_id) return;

      const [yearStr, monthStr] = val.split("-");
      if (!yearStr || !monthStr) return;

      try {
        const res = await api.get(
          `/marketplace/studios/${currentPkg.studio_id}/calendar?year=${Number(yearStr)}&month=${Number(monthStr)}`
        );
        const dates = res.data?.dates || [];
        const match = dates.find((d) => d.date === val && d.status === "blocked");
        if (match) {
          isSelectedDateBlocked = true;
          dateInput.classList.add("is-invalid");
          showToast(`Selected date is unavailable (${match.reason || "Fully booked"}). Please choose another date.`);
        }
      } catch {
        // Non-blocking if calendar lookup fails
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Additional Requests Live Character Counter
     ------------------------------------------------------------------------ */
  const requestsEl = document.getElementById("bk-requests");
  const charCountEl = document.getElementById("bk-char-count");

  if (requestsEl && charCountEl) {
    requestsEl.addEventListener("input", () => {
      charCountEl.textContent = `${requestsEl.value.length}/300`;
    });
  }

  /* ------------------------------------------------------------------------
     5. Toast & Accessible Modal Helpers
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
     6. Booking Submission -> POST /api/v1/bookings -> Checkout Page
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

  async function submitBookingRequest() {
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

    if (isSelectedDateBlocked) {
      dateInput?.focus();
      showToast("That date is blocked on the studio calendar. Please pick another date.");
      return;
    }

    if (!currentPkg) {
      showToast("Package details are still loading. Please wait a moment.");
      return;
    }

    if (!api || !api.isAuthenticated()) {
      const nextPath = encodeURIComponent(window.location.pathname + window.location.search);
      openModal({
        eyebrow: "SIGN IN REQUIRED",
        title: "Sign In to Reserve Your Date",
        html: `
          <p>Please sign in with your Flicksy client account to submit a booking reservation to <strong>${escapeHtml(currentPkg.studio_name)}</strong>.</p>
          <a href="../auth/login.html?next=${nextPath}" class="modal-action-btn" style="text-align:center;">Sign In / Create Account</a>
        `,
      });
      return;
    }

    const { addonsTotal, travelFee, grandTotal, addonItems, addonsPayload } = calculateTotals();
    const eventDate = document.getElementById("bk-event-date").value;
    const eventTime = document.getElementById("bk-event-time").value;
    const eventType = document.getElementById("bk-event-type").value;
    const eventVenue = document.getElementById("bk-event-venue").value.trim();
    const fullName = document.getElementById("bk-name").value.trim();
    const phone = document.getElementById("bk-phone").value.trim();
    const email = document.getElementById("bk-email").value.trim();
    const requests = (requestsEl?.value || "").trim();
    const rawTemplateId = document.getElementById("bk-template")?.value || "";
    const templateId = rawTemplateId ? Number(rawTemplateId) : null;

    const originalBtnText = checkoutBtn.textContent;
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = "Submitting Reservation...";

    try {
      const bookingPayload = {
        studio_id: Number(currentPkg.studio_id),
        package_id: Number(currentPkg.package_id),
        event_date: eventDate,
        event_time: eventTime,
        event_type: eventType,
        event_location: eventVenue,
        event_details: requests,
        contact_name: fullName,
        contact_phone: phone,
        contact_email: email,
        addons: addonsPayload,
      };
      if (templateId && Number.isInteger(templateId)) {
        bookingPayload.template_id = templateId;
      }
      const bookingRes = await api.post("/bookings", bookingPayload);

      const created = bookingRes.data;
      const pendingCheckout = {
        bookingId: created.booking_id,
        bookingStatus: created.status || "pending",
        studioId: Number(currentPkg.studio_id),
        packageId: Number(currentPkg.package_id),
        packageBadge: currentPkg.badge,
        packageName: currentPkg.name,
        studio: currentPkg.studio_name,
        packageImage: api.resolveAssetUrl(currentPkg.image_url || "assets/e31f4.png", "../../"),
        packagePrice: Number(created.package_price_snapshot ?? currentPkg.price),
        travelFee: Number(created.travel_fee_snapshot ?? travelFee),
        addonItems,
        addonsPayload,
        addonsTotal,
        total: Number(created.total_amount ?? grandTotal),
        eventDate,
        eventTime,
        eventType,
        eventVenue,
        fullName,
        phone,
        email,
        requests,
      };

      try {
        localStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(pendingCheckout));
      } catch {
        // Ignore storage errors
      }

      window.location.href = `checkout.html?booking_id=${created.booking_id}`;
    } catch (err) {
      showToast(err.message || "Could not submit booking request.");
      checkoutBtn.disabled = false;
      checkoutBtn.textContent = originalBtnText;
    }
  }

  if (checkoutBtn && formEl) {
    checkoutBtn.addEventListener("click", submitBookingRequest);
    formEl.addEventListener("submit", (e) => {
      e.preventDefault();
      submitBookingRequest();
    });
  }

  /* ------------------------------------------------------------------------
     7. Shared Navbar Cart Action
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
            ? `<p>Your cart is currently empty. Complete your booking on this page or browse <a href="../packages/packages.html" style="text-decoration:underline;color:#5c0d10;">all packages</a>.</p>`
            : `<p>You have <strong>${cart.length}</strong> package(s) saved in your cart.</p><a href="../packages/packages.html" class="modal-action-btn">Manage Cart in Packages</a>`,
      });
    });
  }

  loadPackageFromBackend();
})();
