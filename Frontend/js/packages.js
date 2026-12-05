/* ==========================================================================
   Flicksy — Packages Page Interactions (Filtering, Configure & Book, Cart)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
  const FILTER_STORAGE_KEY = "flicksy_saved_package_filters";

  const PACKAGE_CATALOG = {
    "pbj-og": {
      id: "pbj-og",
      name: "PB&J OG",
      studio: "Photo Booth by PB&J",
      price: 18000,
      rating: "4.7 (61 Reviews)",
      occasion: "Birthday / Wedding",
      serviceArea: "Makati City, Pasay City, Quezon City, Taguig, Manila",
      description:
        "Our PB&J OG booth offers a cozy and private photo experience, perfect for capturing intimate, candid moments with your loved ones. Step inside this charming vintage-inspired booth for a timeless touch to your event.",
      inclusions: [
        "3 hours unlimited vintage enclosed booth sessions",
        "Custom 2×6 matte photo strips for all guests",
        "Choice of velvet curtain backdrop",
        "On-site booth attendant & instant QR digital gallery",
      ],
    },
    "pbj-og-max": {
      id: "pbj-og-max",
      name: "PB&J OG MAX",
      studio: "Photo Booth by PB&J",
      price: 20000,
      rating: "4.7 (61 Reviews)",
      occasion: "Birthday / Wedding",
      serviceArea: "Makati City, Pasay City, Quezon City, Taguig, Manila",
      description:
        "Slightly larger than our OG booth, the PB&J OG Max offers a more spacious set up for bigger group shots. Enjoy the same timeless, vintage-inspired booth with added room to capture unforgettable moments.",
      inclusions: [
        "3 hours unlimited spacious enclosed booth sessions",
        "Extra-wide interior for 4–6 guests per shot",
        "Custom branded matte strips + digital copies",
        "Dedicated studio attendant & setup/teardown",
      ],
    },
    "pbj-05": {
      id: "pbj-05",
      name: "PB&J 0.5",
      studio: "Photo Booth by PB&J",
      price: 20000,
      rating: "4.7 (61 Reviews)",
      occasion: "Birthday / Wedding",
      serviceArea: "Makati City, Pasay City, Quezon City, Taguig, Manila",
      description:
        "Capture your guests from a whole new perspective with PB&J 0.5. Using a fisheye lens for that fun, wide-angle effect, this booth takes photos from above, giving each shot a unique and playful twist.",
      inclusions: [
        "3 hours unlimited overhead fisheye 0.5x booth",
        "Sleek modern matte-black booth enclosure",
        "Custom strip templates + instant QR download",
        "On-site lighting technician & attendant",
      ],
    },
    "pbj-20": {
      id: "pbj-20",
      name: "PB&J 2.0",
      studio: "Photo Booth by PB&J",
      price: 20000,
      rating: "4.7 (61 Reviews)",
      occasion: "Birthday / Wedding",
      serviceArea: "Makati City, Pasay City, Quezon City, Taguig, Manila",
      description:
        "Slightly larger than our OG booth, the PB&J 2.0 provides just a bit more space, allowing guests to stand comfortably while still maintaining the intimate, personal feel.",
      inclusions: [
        "3 hours unlimited standing-room vintage booth",
        "Curved blue canopy & plush velvet curtain",
        "Unlimited 2×6 strips + cloud event gallery",
        "On-site attendant & 2M COI liability coverage",
      ],
    },
  };

  const ADDONS = [
    { id: "extra-hour", label: "+1 Extra Hour Extension", price: 3500 },
    { id: "guestbook", label: "Hardcover Photo Strip Guestbook", price: 2000 },
    { id: "magnet-strips", label: "Magnetic Photo Strip Backing", price: 1500 },
  ];

  function formatPeso(amount) {
    return `₱${Number(amount).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  /* ------------------------------------------------------------------------
     1. Toast Notification Helper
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
    }, 2800);
  }

  /* ------------------------------------------------------------------------
     3. Cart Persistence & Badge
     ------------------------------------------------------------------------ */
  function getCart() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCart(items) {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
    renderCartBadge();
  }

  function renderCartBadge() {
    if (window.FlicksyLayout && typeof window.FlicksyLayout.updateCartBadge === "function") {
      window.FlicksyLayout.updateCartBadge();
    }
  }

  renderCartBadge();

  /* ------------------------------------------------------------------------
     4. Package Filtering (Search, Occasion, Location, Price Range)
     ------------------------------------------------------------------------ */
  const filterForm = document.getElementById("pkg-filter-form");
  const searchInput = document.getElementById("filter-search");
  const occasionSelect = document.getElementById("filter-occasion");
  const locationSelect = document.getElementById("filter-location");
  const priceSelect = document.getElementById("filter-price");
  const resetBtn = document.getElementById("filter-reset-btn");
  const emptyResetBtn = document.getElementById("pkg-empty-reset-btn");
  const emptyStateEl = document.getElementById("pkg-empty-state");
  const packageCards = Array.from(document.querySelectorAll(".pkg-card"));

  function matchesPriceRange(price, rangeKey) {
    if (!rangeKey) return true;
    if (rangeKey === "under-19000") return price < 19000;
    if (rangeKey === "19000-20000") return price >= 19000 && price <= 20000;
    if (rangeKey === "above-20000") return price > 20000;
    return true;
  }

  function applyFilters({ announce = false } = {}) {
    const query = (searchInput?.value || "").trim().toLowerCase();
    const occasion = occasionSelect?.value || "";
    const location = locationSelect?.value || "";
    const priceRange = priceSelect?.value || "";

    let visibleCount = 0;

    packageCards.forEach((card) => {
      const name = (card.dataset.name || "").toLowerCase();
      const studio = (card.dataset.studio || "").toLowerCase();
      const keywords = (card.dataset.keywords || "").toLowerCase();
      const occasions = (card.dataset.occasions || "").split(",");
      const locations = (card.dataset.locations || "").split(",");
      const price = Number(card.dataset.price || 0);

      const matchesSearch =
        !query || name.includes(query) || studio.includes(query) || keywords.includes(query);
      const matchesOccasion = !occasion || occasion === "Others" || occasions.includes(occasion);
      const matchesLocation = !location || locations.includes(location);
      const matchesPrice = matchesPriceRange(price, priceRange);

      const isVisible = matchesSearch && matchesOccasion && matchesLocation && matchesPrice;
      card.style.display = isVisible ? "" : "none";
      if (isVisible) visibleCount += 1;
    });

    if (emptyStateEl) {
      emptyStateEl.hidden = visibleCount > 0;
    }

    if (announce) {
      showToast(`Showing ${visibleCount} package${visibleCount === 1 ? "" : "s"}.`);
    }
  }

  function resetFilters() {
    if (searchInput) searchInput.value = "";
    if (occasionSelect) occasionSelect.value = "";
    if (locationSelect) locationSelect.value = "";
    if (priceSelect) priceSelect.value = "";
    try {
      localStorage.removeItem(FILTER_STORAGE_KEY);
    } catch {
      // Ignore
    }
    applyFilters({ announce: true });
  }

  if (filterForm) {
    filterForm.addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        localStorage.setItem(
          FILTER_STORAGE_KEY,
          JSON.stringify({
            search: searchInput?.value || "",
            occasion: occasionSelect?.value || "",
            location: locationSelect?.value || "",
            price: priceSelect?.value || "",
          })
        );
      } catch {
        // Ignore
      }
      applyFilters({ announce: true });
    });
  }

  [searchInput, occasionSelect, locationSelect, priceSelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", () => applyFilters());
    el.addEventListener("change", () => applyFilters());
  });

  if (resetBtn) resetBtn.addEventListener("click", resetFilters);
  if (emptyResetBtn) emptyResetBtn.addEventListener("click", resetFilters);

  // Initialize filters from URL query params (when coming from index.html) or saved state
  (function initFiltersFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const urlOccasion = params.get("occasion");
    const urlSearch = params.get("search");
    const urlLocation = params.get("location");

    if (urlOccasion || urlSearch || urlLocation) {
      if (urlOccasion && occasionSelect) occasionSelect.value = urlOccasion;
      if (urlSearch && searchInput) searchInput.value = urlSearch;
      if (urlLocation && locationSelect) locationSelect.value = urlLocation;
      applyFilters();
      return;
    }

    try {
      const saved = JSON.parse(localStorage.getItem(FILTER_STORAGE_KEY) || "null");
      if (saved) {
        if (searchInput && saved.search) searchInput.value = saved.search;
        if (occasionSelect && saved.occasion) occasionSelect.value = saved.occasion;
        if (locationSelect && saved.location) locationSelect.value = saved.location;
        if (priceSelect && saved.price) priceSelect.value = saved.price;
        applyFilters();
      }
    } catch {
      // Ignore
    }
  })();

  /* ------------------------------------------------------------------------
     5. Accessible Modal System
     ------------------------------------------------------------------------ */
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
     6. Configure & Book Modal
     ------------------------------------------------------------------------ */
  function openConfigureModal(packageId) {
    const pkg = PACKAGE_CATALOG[packageId];
    if (!pkg) return;

    const inclusionsHtml = pkg.inclusions.map((item) => `<li>${item}</li>`).join("");
    const addonsHtml = ADDONS.map(
      (addon) => `
        <label class="pkg-addon-option">
          <span>
            <input type="checkbox" class="pkg-addon-check" value="${addon.id}" data-price="${addon.price}" />
            ${addon.label}
          </span>
          <strong>+${formatPeso(addon.price)}</strong>
        </label>
      `
    ).join("");

    openModal({
      eyebrow: `${pkg.studio} · ★ ${pkg.rating}`,
      title: `Configure ${pkg.name}`,
      html: `
        <p>${pkg.description}</p>
        <div>
          <strong>Included in Base Package:</strong>
          <ul style="margin-top: 6px; padding-left: 20px; display: grid; gap: 4px; font-size: 14px;">
            ${inclusionsHtml}
          </ul>
        </div>
        <div class="pkg-modal-field">
          <label for="booking-event-date">Preferred Event Date</label>
          <input type="date" id="booking-event-date" />
        </div>
        <div>
          <strong style="display:block; margin-bottom: 6px; font-size: 14px; color: #5c0d10;">Optional Add-Ons:</strong>
          <div class="pkg-modal-addons">${addonsHtml}</div>
        </div>
        <div class="pkg-modal-summary">
          <div class="pkg-modal-row">
            <span>Base Package</span>
            <span>${formatPeso(pkg.price)}</span>
          </div>
          <div class="pkg-modal-row">
            <span>Selected Add-Ons</span>
            <span id="quote-addons-total">${formatPeso(0)}</span>
          </div>
          <div class="pkg-modal-row pkg-modal-row--total">
            <span>Estimated Total</span>
            <span id="quote-grand-total">${formatPeso(pkg.price)}</span>
          </div>
          <div class="pkg-modal-row" style="font-size: 13px; color: #5c0d10;">
            <span>30% Downpayment (only after vendor accepts)</span>
            <strong id="quote-downpayment">${formatPeso(pkg.price * 0.3)}</strong>
          </div>
        </div>
        <div class="pkg-modal-actions">
          <button type="button" class="modal-action-btn" id="modal-add-to-cart-btn">Add to Cart</button>
          <button type="button" class="modal-action-btn modal-action-btn--secondary" id="modal-book-now-btn">Request Date Hold</button>
        </div>
      `,
    });

    const checks = Array.from(modalBody.querySelectorAll(".pkg-addon-check"));
    const addonsTotalEl = document.getElementById("quote-addons-total");
    const grandTotalEl = document.getElementById("quote-grand-total");
    const downpaymentEl = document.getElementById("quote-downpayment");

    function computeTotals() {
      const addonsTotal = checks.reduce(
        (sum, cb) => sum + (cb.checked ? Number(cb.dataset.price || 0) : 0),
        0
      );
      const grandTotal = pkg.price + addonsTotal;
      if (addonsTotalEl) addonsTotalEl.textContent = formatPeso(addonsTotal);
      if (grandTotalEl) grandTotalEl.textContent = formatPeso(grandTotal);
      if (downpaymentEl) downpaymentEl.textContent = formatPeso(grandTotal * 0.3);
      return { addonsTotal, grandTotal };
    }

    checks.forEach((cb) => cb.addEventListener("change", computeTotals));

    const addCartBtn = document.getElementById("modal-add-to-cart-btn");
    if (addCartBtn) {
      addCartBtn.addEventListener("click", () => {
        const { grandTotal } = computeTotals();
        const eventDate = document.getElementById("booking-event-date")?.value || "TBD";
        const selectedAddons = checks
          .filter((cb) => cb.checked)
          .map((cb) => ADDONS.find((a) => a.id === cb.value)?.label)
          .filter(Boolean);

        const cart = getCart();
        cart.push({
          uid: Date.now(),
          id: pkg.id,
          name: pkg.name,
          studio: pkg.studio,
          eventDate,
          addons: selectedAddons,
          total: grandTotal,
        });
        saveCart(cart);
        closeModal();
        showToast(`${pkg.name} added to your booking cart!`);
      });
    }

    const bookNowBtn = document.getElementById("modal-book-now-btn");
    if (bookNowBtn) {
      bookNowBtn.addEventListener("click", () => {
        closeModal();
        showToast(`Zero-upfront date hold requested for ${pkg.name}!`);
      });
    }
  }

  document.querySelectorAll(".pkg-configure-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      openConfigureModal(btn.dataset.packageId);
    });
  });

  /* ------------------------------------------------------------------------
     7. Navbar Actions (Search & Booking Cart Modal, Account Modal)
     ------------------------------------------------------------------------ */
  const navProfileBtn = document.getElementById("nav-account-btn");
  if (navProfileBtn) {
    navProfileBtn.addEventListener("click", () => {
      openModal({
        eyebrow: "FLICKSY PORTAL",
        title: "Account & Persona Access",
        html: `
          <p>Sign in as a <strong>Client</strong>, <strong>Studio Vendor</strong>, or <strong>Platform Admin</strong> to manage bookings, blackout dates, and split-payment receipts.</p>
          <button type="button" class="modal-action-btn" id="modal-demo-client-btn">
            Continue as Demo Client (Sarah)
          </button>
        `,
      });

      const demoBtn = document.getElementById("modal-demo-client-btn");
      if (demoBtn) {
        demoBtn.addEventListener("click", () => {
          closeModal();
          showToast("Signed in as Sarah Jenkins (Demo Client).");
        });
      }
    });
  }

  function openCartModal() {
    const cart = getCart();
    if (cart.length === 0) {
      openModal({
        eyebrow: "BOOKING CART",
        title: "Your Cart is Empty",
        html: `
          <p>Select any photobooth package and click <strong>Configure &amp; Book</strong> to add it to your cart with custom add-ons.</p>
        `,
      });
      return;
    }

    const total = cart.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const itemsHtml = cart
      .map(
        (item) => `
          <div class="pkg-cart-item">
            <div>
              <strong>${item.name}</strong>
              <div style="font-size: 13px; color: #5f6557;">
                ${item.studio} · Date: ${item.eventDate}
                ${item.addons?.length ? `<br />Add-ons: ${item.addons.join(", ")}` : ""}
              </div>
              <div style="font-weight: 700; color: #5c0d10; margin-top: 2px;">${formatPeso(item.total)}</div>
            </div>
            <button type="button" class="pkg-cart-remove" data-remove-uid="${item.uid}">Remove</button>
          </div>
        `
      )
      .join("");

    openModal({
      eyebrow: `BOOKING CART · ${cart.length} ITEM${cart.length === 1 ? "" : "S"}`,
      title: "Selected Photobooth Packages",
      html: `
        <div class="pkg-cart-list">${itemsHtml}</div>
        <div class="pkg-modal-summary">
          <div class="pkg-modal-row pkg-modal-row--total">
            <span>Total Package Estimate</span>
            <span>${formatPeso(total)}</span>
          </div>
          <div class="pkg-modal-row" style="font-size: 13px; color: #5c0d10;">
            <span>30% Downpayment Upon Acceptance</span>
            <strong>${formatPeso(total * 0.3)}</strong>
          </div>
        </div>
        <div class="pkg-modal-actions">
          <button type="button" class="modal-action-btn" id="modal-checkout-cart-btn">Submit Hold Request</button>
          <button type="button" class="modal-action-btn modal-action-btn--secondary" id="modal-clear-cart-btn">Clear Cart</button>
        </div>
      `,
    });

    modalBody.querySelectorAll("[data-remove-uid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = Number(btn.dataset.removeUid);
        saveCart(getCart().filter((item) => item.uid !== uid));
        openCartModal();
      });
    });

    const checkoutBtn = document.getElementById("modal-checkout-cart-btn");
    if (checkoutBtn) {
      checkoutBtn.addEventListener("click", () => {
        saveCart([]);
        closeModal();
        showToast("Booking hold request submitted! Zero upfront charge.");
      });
    }

    const clearBtn = document.getElementById("modal-clear-cart-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        saveCart([]);
        closeModal();
        showToast("Booking cart cleared.");
      });
    }
  }

  const cartBtn = document.getElementById("nav-search-bag-btn");
  if (cartBtn) {
    cartBtn.addEventListener("click", openCartModal);
  }
})();
