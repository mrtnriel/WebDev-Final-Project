/* ==========================================================================
   Flicksy — Package Details Page Interactions
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";

  const PACKAGES = {
    "pbj-og": {
      id: "pbj-og",
      category: "Birthday / Wedding",
      name: "PB&J OG",
      studio: "Photo Booth by PB & J",
      price: 18000,
      rating: "4.7",
      reviewsCount: 61,
      serviceArea: "Service Area: Metro Manila",
      description:
        "Our PB&J OG booth offers a cozy and private photo experience, perfect for capturing intimate, candid moments with your loved ones. Step inside this charming vintage-inspired booth for a timeless touch to your event.",
      images: ["assets/d0f7a.png", "assets/e31f4.png", "assets/a4360.png", "assets/4e3e8.png"],
      inclusions: [
        'Unlimited photo sessions <strong>for 3 hours</strong>',
        "High-quality photo strips in matte finish",
        "Physical copies",
        "Digital copies of photos &amp; GIFs",
        "Online photo gallery of the event",
        "Customizable photo strips",
        "Customizable curtain options",
        "On-site support",
      ],
    },
    "pbj-og-max": {
      id: "pbj-og-max",
      category: "Birthday / Wedding",
      name: "PB&J OG Max",
      studio: "Photo Booth by PB & J",
      price: 20000,
      rating: "4.7",
      reviewsCount: 61,
      serviceArea: "Service Area: Metro Manila",
      description:
        "Slightly larger than our OG booth, the PB&J OG Max offers a more spacious set up for bigger group shots. Enjoy the same timeless, vintage-inspired booth with added room to capture unforgettable moments.",
      images: ["assets/e31f4.png", "assets/d0f7a.png", "assets/a4360.png", "assets/4e3e8.png"],
      inclusions: [
        'Unlimited photo sessions <strong>for 3 hours</strong>',
        "High-quality photo strips in matte finish",
        "Physical copies",
        "Digital copies of photos &amp; GIFs",
        "Online photo gallery of the event",
        "Customizable photo strips",
        "Customizable curtain options",
        "On-site support",
      ],
    },
    "pbj-05": {
      id: "pbj-05",
      category: "Birthday / Wedding",
      name: "PB&J 0.5",
      studio: "Photo Booth by PB & J",
      price: 20000,
      rating: "4.7",
      reviewsCount: 61,
      serviceArea: "Service Area: Metro Manila",
      description:
        "Capture your guests from a whole new perspective with PB&J 0.5. Using a fisheye lens for that fun, wide-angle effect, this booth takes photos from above, giving each shot a unique and playful twist.",
      images: ["assets/4e3e8.png", "assets/e31f4.png", "assets/d0f7a.png", "assets/a4360.png"],
      inclusions: [
        'Unlimited overhead 0.5x fisheye sessions <strong>for 3 hours</strong>',
        "High-quality photo strips in matte finish",
        "Physical copies",
        "Digital copies of photos &amp; GIFs",
        "Online photo gallery of the event",
        "Customizable photo strips",
        "Sleek matte-black enclosed booth",
        "On-site support",
      ],
    },
    "pbj-20": {
      id: "pbj-20",
      category: "Birthday / Wedding",
      name: "PB&J 2.0",
      studio: "Photo Booth by PB & J",
      price: 20000,
      rating: "4.7",
      reviewsCount: 61,
      serviceArea: "Service Area: Metro Manila",
      description:
        "Slightly larger than our OG booth, the PB&J 2.0 provides just a bit more space, allowing guests to stand comfortably while still maintaining the intimate, personal feel. Ideal for group photos or those who want a little extra room.",
      images: ["assets/a4360.png", "assets/e31f4.png", "assets/d0f7a.png", "assets/4e3e8.png"],
      inclusions: [
        'Unlimited standing-room sessions <strong>for 3 hours</strong>',
        "High-quality photo strips in matte finish",
        "Physical copies",
        "Digital copies of photos &amp; GIFs",
        "Online photo gallery of the event",
        "Customizable photo strips",
        "Curved blue canopy &amp; velvet curtain",
        "On-site support",
      ],
    },
  };

  function formatPeso(amount) {
    return `₱${Number(amount).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  /* ------------------------------------------------------------------------
     1. Resolve Selected Package from URL (?id=...)
     ------------------------------------------------------------------------ */
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get("id") || "pbj-og-max";
  const currentPkg = PACKAGES[requestedId] || PACKAGES["pbj-og-max"];

  document.title = `${currentPkg.name} — Flicksy Photobooth Rentals`;

  const categoryEl = document.getElementById("pd-category");
  const titleEl = document.getElementById("pd-title");
  const studioEl = document.getElementById("pd-studio");
  const priceEl = document.getElementById("pd-price");
  const descEl = document.getElementById("pd-description");
  const inclusionsEl = document.getElementById("pd-inclusions-list");
  const serviceAreaEl = document.getElementById("pd-service-area");
  const relatedGridEl = document.getElementById("pd-related-grid");

  if (categoryEl) categoryEl.textContent = currentPkg.category;
  if (titleEl) titleEl.textContent = currentPkg.name;
  if (studioEl) studioEl.textContent = currentPkg.studio;
  if (priceEl) priceEl.textContent = formatPeso(currentPkg.price);
  if (descEl) descEl.textContent = currentPkg.description;
  if (serviceAreaEl) serviceAreaEl.textContent = currentPkg.serviceArea;
  if (inclusionsEl) {
    inclusionsEl.innerHTML = currentPkg.inclusions.map((item) => `<li>${item}</li>`).join("");
  }

  // Render "You may also like" with the other 3 packages
  if (relatedGridEl) {
    const others = Object.values(PACKAGES).filter((p) => p.id !== currentPkg.id);
    relatedGridEl.innerHTML = others
      .map(
        (pkg) => `
        <a href="package-details.html?id=${pkg.id}" class="pd-related-card">
          <div class="pd-related-thumb">
            <img src="${pkg.images[0]}" alt="${pkg.name} photobooth" />
          </div>
          <div class="pd-related-meta">
            <p class="pd-related-name">${pkg.name}</p>
            <p class="pd-related-price">${formatPeso(pkg.price)}</p>
          </div>
        </a>`
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     2. Photo Carousel
     ------------------------------------------------------------------------ */
  const carouselImg = document.getElementById("pd-carousel-img");
  const prevBtn = document.getElementById("pd-carousel-prev");
  const nextBtn = document.getElementById("pd-carousel-next");
  const dots = Array.from(document.querySelectorAll("#pd-carousel-dots .pd-dot"));
  let slideIndex = 0;

  function setSlide(index) {
    const total = currentPkg.images.length;
    slideIndex = ((index % total) + total) % total;
    if (carouselImg) {
      carouselImg.src = currentPkg.images[slideIndex];
      carouselImg.alt = `${currentPkg.name} photobooth view ${slideIndex + 1}`;
    }
    dots.forEach((dot, i) => {
      const active = i === slideIndex;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", String(active));
    });
  }

  setSlide(0);

  if (prevBtn) prevBtn.addEventListener("click", () => setSlide(slideIndex - 1));
  if (nextBtn) nextBtn.addEventListener("click", () => setSlide(slideIndex + 1));
  dots.forEach((dot) => {
    dot.addEventListener("click", () => setSlide(Number(dot.dataset.slide || 0)));
  });

  /* ------------------------------------------------------------------------
     3. Reviews / Additional Services Tabs
     ------------------------------------------------------------------------ */
  const tabReviews = document.getElementById("tab-reviews");
  const tabServices = document.getElementById("tab-services");
  const panelReviews = document.getElementById("panel-reviews");
  const panelServices = document.getElementById("panel-services");

  function activateTab(tab) {
    const isReviews = tab === "reviews";
    if (tabReviews) {
      tabReviews.classList.toggle("is-active", isReviews);
      tabReviews.setAttribute("aria-selected", String(isReviews));
    }
    if (tabServices) {
      tabServices.classList.toggle("is-active", !isReviews);
      tabServices.setAttribute("aria-selected", String(!isReviews));
    }
    if (panelReviews) panelReviews.hidden = !isReviews;
    if (panelServices) panelServices.hidden = isReviews;
  }

  if (tabReviews) tabReviews.addEventListener("click", () => activateTab("reviews"));
  if (tabServices) tabServices.addEventListener("click", () => activateTab("services"));

  function getSelectedAddons() {
    return Array.from(document.querySelectorAll(".pd-addon-checkbox:checked")).map((cb) => ({
      id: cb.value,
      label: cb.dataset.label || cb.value,
      price: Number(cb.dataset.price || 0),
    }));
  }

  /* ------------------------------------------------------------------------
     4. Toast & Cart Helpers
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
    if (window.FlicksyLayout && typeof window.FlicksyLayout.updateCartBadge === "function") {
      window.FlicksyLayout.updateCartBadge();
    }
  }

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
     6. Add to Cart & Book Now Actions
     ------------------------------------------------------------------------ */
  const addToCartBtn = document.getElementById("pd-add-to-cart-btn");
  const bookNowBtn = document.getElementById("pd-book-now-btn");

  if (addToCartBtn) {
    addToCartBtn.addEventListener("click", () => {
      const addons = getSelectedAddons();
      const addonsTotal = addons.reduce((sum, a) => sum + a.price, 0);
      const total = currentPkg.price + addonsTotal;

      const cart = getCart();
      cart.push({
        uid: Date.now(),
        id: currentPkg.id,
        name: currentPkg.name,
        studio: currentPkg.studio,
        eventDate: "TBD",
        addons: addons.map((a) => a.label),
        total,
      });
      saveCart(cart);
      showToast(`${currentPkg.name} added to your booking cart!`);
    });
  }

  if (bookNowBtn) {
    bookNowBtn.addEventListener("click", () => {
      const addons = getSelectedAddons();
      const addonsTotal = addons.reduce((sum, a) => sum + a.price, 0);
      const grandTotal = currentPkg.price + addonsTotal;

      openModal({
        eyebrow: `${currentPkg.studio} · ZERO UPFRONT CHARGE`,
        title: `Book ${currentPkg.name}`,
        html: `
          <p>Select your event date to request a date hold. You only pay the 30% downpayment once the studio confirms availability.</p>
          <div class="pd-modal-field">
            <label for="pd-event-date">Preferred Event Date</label>
            <input type="date" id="pd-event-date" />
          </div>
          <div class="pd-modal-field">
            <label for="pd-venue-location">Event Venue / City</label>
            <input type="text" id="pd-venue-location" placeholder="e.g. Rockwell, Makati City" />
          </div>
          <div class="pd-modal-summary">
            <div class="pd-modal-row">
              <span>Base Package</span>
              <span>${formatPeso(currentPkg.price)}</span>
            </div>
            <div class="pd-modal-row">
              <span>Additional Services (${addons.length})</span>
              <span>${formatPeso(addonsTotal)}</span>
            </div>
            <div class="pd-modal-row pd-modal-row--total">
              <span>Estimated Total</span>
              <span>${formatPeso(grandTotal)}</span>
            </div>
            <div class="pd-modal-row" style="font-size: 13px; color: #5c0d10;">
              <span>30% Downpayment Upon Acceptance</span>
              <strong>${formatPeso(grandTotal * 0.3)}</strong>
            </div>
          </div>
          <div class="pd-modal-actions">
            <button type="button" class="modal-action-btn" id="pd-confirm-hold-btn">Confirm Hold Request</button>
          </div>
        `,
      });

      const confirmBtn = document.getElementById("pd-confirm-hold-btn");
      if (confirmBtn) {
        confirmBtn.addEventListener("click", () => {
          closeModal();
          showToast(`Date hold requested for ${currentPkg.name}!`);
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Shared Navbar Cart & Account Modals
     ------------------------------------------------------------------------ */
  function openCartModal() {
    const cart = getCart();
    if (cart.length === 0) {
      openModal({
        eyebrow: "BOOKING CART",
        title: "Your Cart is Empty",
        html: `<p>Click <strong>Add to Cart</strong> on this package or browse <a href="packages.html" style="text-decoration: underline; color: #5c0d10;">all packages</a> to build your event quote.</p>`,
      });
      return;
    }

    const total = cart.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const itemsHtml = cart
      .map(
        (item) => `
          <div class="pd-cart-item">
            <div>
              <strong>${item.name}</strong>
              <div style="font-size: 13px; color: #4a4e52;">
                ${item.studio} · Date: ${item.eventDate}
                ${item.addons?.length ? `<br />Add-ons: ${item.addons.join(", ")}` : ""}
              </div>
              <div style="font-weight: 700; color: #5c0d10; margin-top: 2px;">${formatPeso(item.total)}</div>
            </div>
            <button type="button" class="pd-cart-remove" data-remove-uid="${item.uid}">Remove</button>
          </div>`
      )
      .join("");

    openModal({
      eyebrow: `BOOKING CART · ${cart.length} ITEM${cart.length === 1 ? "" : "S"}`,
      title: "Selected Photobooth Packages",
      html: `
        <div class="pd-cart-list">${itemsHtml}</div>
        <div class="pd-modal-summary">
          <div class="pd-modal-row pd-modal-row--total">
            <span>Total Package Estimate</span>
            <span>${formatPeso(total)}</span>
          </div>
          <div class="pd-modal-row" style="font-size: 13px; color: #5c0d10;">
            <span>30% Downpayment Upon Acceptance</span>
            <strong>${formatPeso(total * 0.3)}</strong>
          </div>
        </div>
        <div class="pd-modal-actions">
          <button type="button" class="modal-action-btn" id="pd-checkout-cart-btn">Submit Hold Request</button>
          <button type="button" class="modal-action-btn modal-action-btn--secondary" id="pd-clear-cart-btn">Clear Cart</button>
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

    const checkoutBtn = document.getElementById("pd-checkout-cart-btn");
    if (checkoutBtn) {
      checkoutBtn.addEventListener("click", () => {
        saveCart([]);
        closeModal();
        showToast("Booking hold request submitted! Zero upfront charge.");
      });
    }

    const clearBtn = document.getElementById("pd-clear-cart-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        saveCart([]);
        closeModal();
        showToast("Booking cart cleared.");
      });
    }
  }

  const navCartBtn = document.getElementById("nav-search-bag-btn");
  if (navCartBtn) navCartBtn.addEventListener("click", openCartModal);

  const navAccountBtn = document.getElementById("nav-account-btn");
  if (navAccountBtn) {
    navAccountBtn.addEventListener("click", () => {
      openModal({
        eyebrow: "FLICKSY PORTAL",
        title: "Account & Persona Access",
        html: `
          <p>Sign in as a <strong>Client</strong>, <strong>Studio Vendor</strong>, or <strong>Platform Admin</strong> to manage bookings, calendars, and split-payment receipts.</p>
          <button type="button" class="modal-action-btn" id="pd-demo-client-btn">
            Continue as Demo Client (Sarah)
          </button>
        `,
      });

      const demoBtn = document.getElementById("pd-demo-client-btn");
      if (demoBtn) {
        demoBtn.addEventListener("click", () => {
          closeModal();
          showToast("Signed in as Sarah Jenkins (Demo Client).");
        });
      }
    });
  }
})();
