/* ==========================================================================
   Flicksy — Package Details Page (Live Backend + Add-ons + Reviews + Cart)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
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

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const params = new URLSearchParams(window.location.search);
  const rawId = params.get("id") || "2";
  const resolvedPkgId = SLUG_TO_ID[rawId.toLowerCase()] || Number(rawId) || 2;

  let currentPkg = null;
  let galleryImages = [];
  let slideIndex = 0;

  /* ------------------------------------------------------------------------
     1. Photo Carousel
     ------------------------------------------------------------------------ */
  const carouselImg = document.getElementById("pd-carousel-img");
  const prevBtn = document.getElementById("pd-carousel-prev");
  const nextBtn = document.getElementById("pd-carousel-next");
  const dotsContainer = document.getElementById("pd-carousel-dots");

  function renderCarouselControls() {
    const showControls = galleryImages.length > 1;
    if (prevBtn) {
      prevBtn.hidden = !showControls;
      prevBtn.style.display = showControls ? "" : "none";
    }
    if (nextBtn) {
      nextBtn.hidden = !showControls;
      nextBtn.style.display = showControls ? "" : "none";
    }
    if (dotsContainer) {
      dotsContainer.hidden = !showControls;
      dotsContainer.style.display = showControls ? "" : "none";
      if (!showControls) {
        dotsContainer.innerHTML = "";
      } else {
        dotsContainer.innerHTML = galleryImages
          .map(
            (_, i) =>
              `<button type="button" class="pd-dot${i === slideIndex ? " is-active" : ""}" data-slide="${i}" role="tab" aria-label="Slide ${i + 1}" aria-selected="${i === slideIndex}"></button>`
          )
          .join("");
        dotsContainer.querySelectorAll(".pd-dot").forEach((dot) => {
          dot.addEventListener("click", () => setSlide(Number(dot.dataset.slide || 0)));
        });
      }
    }
  }

  function setSlide(index) {
    const total = galleryImages.length || 1;
    slideIndex = ((index % total) + total) % total;
    if (carouselImg && galleryImages[slideIndex]) {
      carouselImg.classList.remove("flicksy-skeleton");
      carouselImg.src = galleryImages[slideIndex];
      carouselImg.alt = `${currentPkg?.name || "Package"} photobooth view ${slideIndex + 1}`;
    }
    if (dotsContainer) {
      const dots = Array.from(dotsContainer.querySelectorAll(".pd-dot"));
      dots.forEach((dot, i) => {
        const active = i === slideIndex;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-selected", String(active));
      });
    }
  }

  if (prevBtn) prevBtn.addEventListener("click", () => setSlide(slideIndex - 1));
  if (nextBtn) nextBtn.addEventListener("click", () => setSlide(slideIndex + 1));
  renderCarouselControls();

  /* ------------------------------------------------------------------------
     2. Reviews / Additional Services Tabs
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
     3. Hydrate Package Details from Backend
     ------------------------------------------------------------------------ */
  function parseInclusions(raw) {
    if (!raw) return [];
    return String(raw)
      .replace(/\\n/g, "\n")
      .split(/\r?\n/)
      .map((line) => line.replace(/^[•\-*]\s*/, "").trim())
      .filter(Boolean);
  }

  async function loadPackageDetails() {
    if (!api) return;
    const titleEl = document.getElementById("pd-title");
    const studioEl = document.getElementById("pd-studio");
    const priceEl = document.getElementById("pd-price");
    try {
      const pkgRes = await api.get(`/marketplace/packages/${resolvedPkgId}`);
      const pkg = pkgRes.data;
      if (!pkg) return;

      currentPkg = pkg;
      document.title = `${pkg.name} — Flicksy Photobooth Rentals`;

      // Fetch parent studio for categories, portfolio gallery, sibling packages, and reviews
      let studio = null;
      try {
        const studioRes = await api.get(`/marketplace/studios/${pkg.studio_id}`);
        studio = studioRes.data;
      } catch {
        // Optional enrichment
      }

      const categoryEl = document.getElementById("pd-category");
      const descEl = document.getElementById("pd-description");
      const inclusionsEl = document.getElementById("pd-inclusions-list");
      const serviceAreaEl = document.getElementById("pd-service-area");
      const relatedGridEl = document.getElementById("pd-related-grid");

      const categoryLabel = studio?.categories?.length
        ? studio.categories
            .slice(0, 2)
            .map((c) => c.name)
            .join(" / ")
        : "Events";

      if (categoryEl) categoryEl.textContent = categoryLabel;
      if (titleEl) titleEl.textContent = pkg.name;
      if (studioEl) studioEl.textContent = pkg.studio_name;
      if (priceEl) priceEl.textContent = formatPeso(pkg.price);
      if (descEl) descEl.textContent = pkg.description || "";
      if (serviceAreaEl) {
        serviceAreaEl.textContent = `Service Area: ${studio?.service_areas || pkg.studio_location || "Metro Manila"}`;
      }

      if (inclusionsEl) {
        const lines = parseInclusions(pkg.inclusions);
        inclusionsEl.innerHTML = lines.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
      }

      // Build carousel images from package gallery_images (fallback to image_url / studio portfolio if empty)
      const imgs = [];
      if (Array.isArray(pkg.gallery_images)) {
        pkg.gallery_images.forEach((url) => {
          const resolved = api.resolveAssetUrl(url, "../../");
          if (resolved && !imgs.includes(resolved)) imgs.push(resolved);
        });
      }
      if (pkg.image_url) {
        const primary = api.resolveAssetUrl(pkg.image_url, "../../");
        if (primary && !imgs.includes(primary)) imgs.unshift(primary);
      }
      if (imgs.length === 0 && studio && Array.isArray(studio.portfolio_images)) {
        studio.portfolio_images.forEach((pImg) => {
          const resolved = api.resolveAssetUrl(pImg.image_url, "../../");
          if (resolved && !imgs.includes(resolved)) imgs.push(resolved);
        });
      }
      galleryImages = imgs;
      slideIndex = 0;
      renderCarouselControls();
      if (imgs.length > 0) {
        setSlide(0);
      } else if (carouselImg) {
        carouselImg.classList.remove("flicksy-skeleton");
      }

      // Update rating score & render verified reviews from DB
      const ratingScoreEl = document.getElementById("pd-rating-score");
      const ratingCountEl = document.getElementById("pd-rating-count");
      const reviewsList = document.getElementById("pd-reviews-list");
      const reviews = Array.isArray(studio?.reviews) ? studio.reviews : [];
      const avgRating = Number(studio?.average_rating || 0);
      const totalReviews = Number(studio?.total_reviews || reviews.length || 0);

      if (ratingScoreEl) ratingScoreEl.textContent = totalReviews > 0 ? avgRating.toFixed(1) : "0.0";
      if (ratingCountEl) {
        ratingCountEl.textContent =
          totalReviews > 0
            ? `Based on ${totalReviews} Review${totalReviews === 1 ? "" : "s"}`
            : "No reviews yet";
      }

      // Hydrate 5-star to 1-star percentage bars dynamically from real studio reviews (QA-03)
      const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      if (studio?.rating_breakdown) {
        [1, 2, 3, 4, 5].forEach((s) => {
          starCounts[s] = Number(studio.rating_breakdown[String(s)] || 0);
        });
      } else {
        reviews.forEach((r) => {
          const star = Math.min(5, Math.max(1, Math.round(Number(r.rating || 5))));
          starCounts[star] += 1;
        });
      }
      let activeStarFilter = null;

      function renderReviewsList() {
        if (!reviewsList) return;
        const shown = activeStarFilter
          ? reviews.filter((r) => Math.round(Number(r.rating || 0)) === activeStarFilter)
          : reviews;

        if (reviews.length === 0) {
          reviewsList.innerHTML = `<p style="color:#4a4e52;padding:12px 0;">No verified client reviews yet for this studio.</p>`;
          return;
        }
        if (shown.length === 0) {
          reviewsList.innerHTML = `<p style="color:#4a4e52;padding:12px 0;">No ${activeStarFilter}-star reviews yet. <button type="button" id="pd-clear-star-filter" style="background:none;border:none;color:#5c0d10;font-weight:700;cursor:pointer;text-decoration:underline;">Show all reviews</button></p>`;
          document.getElementById("pd-clear-star-filter")?.addEventListener("click", () => {
            activeStarFilter = null;
            updateBarSelection();
            renderReviewsList();
          });
          return;
        }
        reviewsList.innerHTML = shown
          .map(
            (r) => `
            <article class="pd-review-item" style="padding:14px 0;border-bottom:1px solid #eadfd5;">
              <p class="pd-review-user">${escapeHtml(r.client_name || "Verified Client")}</p>
              <p class="pd-review-stars">
                <span class="pd-star">${"★".repeat(Number(r.rating || 0))}${"☆".repeat(Math.max(0, 5 - Number(r.rating || 0)))}</span>
                <span class="pd-review-num">${Number(r.rating || 0).toFixed(1)}</span>
              </p>
              <p class="pd-review-text">${escapeHtml(r.comment || "")}</p>
              ${
                r.vendor_reply
                  ? `<p style="margin:8px 0 0;padding-left:12px;border-left:3px solid #5c0d10;font-size:14px;color:#4a4e52;"><strong>Studio Reply:</strong> ${escapeHtml(r.vendor_reply)}</p>`
                  : ""
              }
            </article>`
          )
          .join("");
      }

      function updateBarSelection() {
        [5, 4, 3, 2, 1].forEach((star) => {
          const row = document.querySelector(`[data-star-bar="${star}"]`);
          if (!row) return;
          row.classList.toggle("is-selected", activeStarFilter === star);
          row.setAttribute("aria-pressed", String(activeStarFilter === star));
        });
      }

      const denom = totalReviews > 0 ? totalReviews : reviews.length;
      [5, 4, 3, 2, 1].forEach((star) => {
        const row = document.querySelector(`[data-star-bar="${star}"]`);
        if (!row) return;
        const pct = denom > 0 ? Math.round((starCounts[star] / denom) * 100) : 0;
        const fill = row.querySelector(".pd-bar-fill");
        const pctEl = row.querySelector(".pd-bar-pct");
        if (fill) fill.style.width = `${pct}%`;
        if (pctEl) pctEl.textContent = `${pct}%`;
        row.style.cursor = "pointer";
        row.setAttribute("role", "button");
        row.setAttribute("tabindex", "0");
        row.setAttribute("aria-pressed", "false");
        const toggleStar = () => {
          activeStarFilter = activeStarFilter === star ? null : star;
          updateBarSelection();
          renderReviewsList();
        };
        row.addEventListener("click", toggleStar);
        row.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleStar();
          }
        });
      });

      renderReviewsList();

      // Render "You may also like" with sibling packages (or other marketplace packages)
      if (relatedGridEl) {
        let others = (studio?.packages || []).filter((p) => Number(p.package_id) !== Number(pkg.package_id));
        if (others.length < 4) {
          try {
            const allRes = await api.get("/marketplace/packages");
            const extra = (allRes.data || [])
              .filter(
                (p) =>
                  Number(p.package_id) !== Number(pkg.package_id) &&
                  !others.some((o) => Number(o.package_id) === Number(p.package_id))
              )
              .map((p) => ({
                package_id: p.package_id,
                name: p.package_name,
                price: p.price,
                image_url: p.image_url,
              }));
            others = [...others, ...extra].slice(0, 4);
          } catch {
            // Keep sibling packages
          }
        } else {
          others = others.slice(0, 4);
        }

        relatedGridEl.innerHTML = others
          .map((item) => {
            const img = api.resolveAssetUrl(item.image_url || "assets/d0f7a.webp", "../../");
            return `
              <a href="package-details.html?id=${item.package_id}" class="pd-related-card">
                <div class="pd-related-thumb">
                  <img src="${escapeHtml(img)}" alt="${escapeHtml(item.name)} photobooth" loading="lazy" decoding="async" />
                </div>
                <div class="pd-related-meta">
                  <p class="pd-related-name">${escapeHtml(item.name)}</p>
                  <p class="pd-related-price">${formatPeso(item.price)}</p>
                </div>
              </a>`;
          })
          .join("");
      }
    } catch (err) {
      const msg = err.message || "Could not load package details from server.";
      if (titleEl) titleEl.textContent = "Unable to load package";
      if (studioEl) studioEl.textContent = msg;
      if (priceEl) priceEl.textContent = "—";
      const ratingCountEl = document.getElementById("pd-rating-count");
      if (ratingCountEl) ratingCountEl.textContent = "Unavailable";
      const relatedEl = document.getElementById("pd-related-grid");
      if (relatedEl) relatedEl.innerHTML = `<p style="color:#4a4e52;">${escapeHtml(msg)}</p>`;
      showToast(msg);
    }
  }

  /* ------------------------------------------------------------------------
     4. Toast, Cart & Modal Helpers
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
     5. Add to Favorites & Book Now Actions
     ------------------------------------------------------------------------ */
  const FAV_PKG_STORAGE_KEY = "flicksy_favorite_packages";
  const addToFavBtn = document.getElementById("pd-add-to-fav-btn");
  const favLabelEl = document.getElementById("pd-fav-label");
  const bookNowBtn = document.getElementById("pd-book-now-btn");

  function getFavPackages() {
    try {
      return JSON.parse(localStorage.getItem(FAV_PKG_STORAGE_KEY) || "[]").map(String);
    } catch {
      return [];
    }
  }

  function setFavPackages(list) {
    try {
      localStorage.setItem(FAV_PKG_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  function isVendorAccount() {
    return Boolean(api && api.isAuthenticated() && api.getUser()?.role === "vendor");
  }

  function syncFavPkgBtnVisibility() {
    if (!addToFavBtn) return;
    const hide = isVendorAccount();
    addToFavBtn.hidden = hide;
    if (hide) {
      addToFavBtn.classList.remove("is-saved");
      addToFavBtn.setAttribute("aria-pressed", "false");
    }
  }

  function updateFavPkgBtn(isSaved) {
    if (!addToFavBtn) return;
    addToFavBtn.classList.toggle("is-saved", isSaved);
    addToFavBtn.setAttribute("aria-pressed", String(isSaved));
    if (favLabelEl) {
      favLabelEl.textContent = isSaved ? "Saved to Favorites" : "Add to Favorites";
    }
  }

  async function syncFavPackagesFromBackend() {
    if (!api || !api.isAuthenticated() || isVendorAccount()) return;
    try {
      const res = await api.get("/users/favorites/packages");
      const dbIds = (res.data || []).map((f) => String(f.package_id));
      const merged = Array.from(new Set([...dbIds, ...getFavPackages()]));
      setFavPackages(merged);
      const targetId = String(currentPkg ? currentPkg.package_id : resolvedPkgId);
      updateFavPkgBtn(merged.includes(targetId));
    } catch {
      // Keep localStorage fallback
    }
  }

  syncFavPkgBtnVisibility();
  window.addEventListener("flicksy:auth-changed", syncFavPkgBtnVisibility);
  if (!isVendorAccount()) {
    updateFavPkgBtn(getFavPackages().includes(String(resolvedPkgId)));
    syncFavPackagesFromBackend();
  }

  if (addToFavBtn) {
    addToFavBtn.addEventListener("click", async () => {
      if (isVendorAccount()) {
        syncFavPkgBtnVisibility();
        return;
      }
      if (!api || !api.isAuthenticated()) {
        const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `../auth/login.html?next=${nextUrl}&reason=favorite`;
        return;
      }

      const targetId = String(currentPkg ? currentPkg.package_id : resolvedPkgId);
      const favs = new Set(getFavPackages());
      const willSave = !favs.has(targetId);
      if (willSave) favs.add(targetId);
      else favs.delete(targetId);
      setFavPackages(Array.from(favs));
      updateFavPkgBtn(willSave);

      if (Number(targetId) > 0) {
        try {
          if (willSave) {
            await api.post(`/users/favorites/packages/${Number(targetId)}`);
          } else {
            await api.delete(`/users/favorites/packages/${Number(targetId)}`);
          }
        } catch {
          // Keep optimistic local state if offline
        }
      }

      const pkgName = currentPkg?.name || "Package";
      showToast(willSave ? `${pkgName} added to your favorites!` : `${pkgName} removed from favorites.`);
    });
  }

  if (bookNowBtn) {
    bookNowBtn.addEventListener("click", () => {
      const targetId = currentPkg ? currentPkg.package_id : resolvedPkgId;
      const bookingTarget = `../booking/booking.html?id=${encodeURIComponent(String(targetId))}`;
      if (!api || !api.isAuthenticated()) {
        window.location.href = `../auth/login.html?next=${encodeURIComponent(bookingTarget)}&reason=book`;
        return;
      }
      window.location.href = bookingTarget;
    });
  }

  /* ------------------------------------------------------------------------
     6. Navbar Cart Modal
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
              <strong>${escapeHtml(item.name)}</strong>
              <div style="font-size: 13px; color: #4a4e52;">
                ${escapeHtml(item.studio)}
                ${item.addons?.length ? `<br />Add-ons: ${escapeHtml(item.addons.join(", "))}` : ""}
              </div>
              <div style="font-weight: 700; color: #5c0d10; margin-top: 2px;">${formatPeso(item.total)}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <a href="../booking/booking.html?id=${item.id}" style="color:#5c0d10;font-weight:700;text-decoration:underline;font-size:13px;">Book</a>
              <button type="button" class="pd-cart-remove" data-remove-uid="${item.uid}">Remove</button>
            </div>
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

    const clearBtn = document.getElementById("pd-clear-cart-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        saveCart([]);
        closeModal();
        showToast("Booking cart cleared.");
      });
    }
  }

  loadPackageDetails();
})();
