/* ==========================================================================
   Flicksy — Packages Page Interactions (Live Backend + Filtering + Cart)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
  const FILTER_STORAGE_KEY = "flicksy_saved_package_filters";
  const api = window.FlicksyAPI;

  function formatPeso(amount, { compact = false } = {}) {
    const num = Number(amount || 0);
    const hasCents = Math.round(num * 100) % 100 !== 0;
    const digits = compact && !hasCents ? 0 : 2;
    return `₱${num.toLocaleString("en-PH", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })}`;
  }

  function formatServiceAreas(rawAreas) {
    const parts = String(rawAreas || "Metro Manila")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length <= 1) return parts[0] || "Metro Manila";
    return `${parts[0]} +${parts.length - 1}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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
     2. Cart Persistence & Badge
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
    if (window.FlicksyLayout && typeof window.FlicksyLayout.updateCartBadge === "function") {
      window.FlicksyLayout.updateCartBadge();
    }
  }

  /* ------------------------------------------------------------------------
     3. Hydrate Packages Grid from Backend (/api/v1/marketplace/packages)
     ------------------------------------------------------------------------ */
  const gridEl = document.getElementById("packages-grid");
  const filterForm = document.getElementById("pkg-filter-form");
  const searchInput = document.getElementById("filter-search");
  const mobileSearchInput = document.getElementById("pkg-mobile-search");
  const studioSelect = document.getElementById("filter-studio");
  const occasionSelect = document.getElementById("filter-occasion");
  const locationSelect = document.getElementById("filter-location");
  const locationDatalist = document.getElementById("pkg-location-list");
  const priceSelect = document.getElementById("filter-price");
  const customPriceWrap = document.getElementById("pkg-custom-price-wrap");
  const priceMinInput = document.getElementById("filter-price-min");
  const priceMaxInput = document.getElementById("filter-price-max");
  const priceErrorEl = document.getElementById("filter-price-error");
  const resultsCountEl = document.getElementById("pkg-results-count");
  const loadingBarEl = document.getElementById("pkg-loading-bar");
  const resetBtn = document.getElementById("filter-reset-btn");
  const emptyResetBtn = document.getElementById("pkg-empty-reset-btn");
  const emptyStateEl = document.getElementById("pkg-empty-state");

  let packageCards = Array.from(document.querySelectorAll(".pkg-card"));
  let isFetching = false;
  let filterDebounceTimer = null;

  const FAV_PKG_STORAGE_KEY = "flicksy_favorite_packages";

  function getSavedPackageIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_PKG_STORAGE_KEY) || "[]");
      return Array.isArray(raw) ? raw.map((id) => Number(id)) : [];
    } catch {
      return [];
    }
  }

  function setSavedPackageIds(ids) {
    try {
      localStorage.setItem(FAV_PKG_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Ignore
    }
  }

  async function togglePackageFavorite(pkgId, btn) {
    if (!api || !api.isAuthenticated || !api.isAuthenticated()) {
      const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `../auth/login.html?next=${nextUrl}&reason=favorite`;
      return;
    }
    const id = Number(pkgId);
    const current = getSavedPackageIds();
    const isSaved = current.includes(id);
    const next = isSaved ? current.filter((x) => x !== id) : [...current, id];
    setSavedPackageIds(next);

    const willSave = !isSaved;
    if (btn) {
      btn.classList.toggle("is-saved", willSave);
      btn.setAttribute("aria-pressed", String(willSave));
      btn.setAttribute("aria-label", willSave ? "Remove from favorites" : "Add to favorites");
    }

    if (api && api.getToken && api.getToken()) {
      try {
        if (willSave) {
          await api.post(`/users/favorites/packages/${id}`);
        } else {
          await api.delete(`/users/favorites/packages/${id}`);
        }
      } catch {
        // Keep local state if offline/unauth
      }
    }
    showToast(willSave ? "Added to favorites!" : "Removed from favorites.");
  }

  if (gridEl) {
    gridEl.addEventListener("click", (e) => {
      const favBtn = e.target.closest("[data-pkg-fav]");
      if (!favBtn) return;
      e.preventDefault();
      e.stopPropagation();
      togglePackageFavorite(favBtn.dataset.pkgFav, favBtn);
    });
  }

  function renderPackageCard(pkg, studioMeta) {
    const categories = Array.isArray(studioMeta?.categories)
      ? studioMeta.categories.map((c) => c.name)
      : ["Birthday", "Wedding"];
    const reviewCount = Number(studioMeta?.total_reviews || 0);
    const ratingScore = reviewCount > 0 ? Number(studioMeta?.average_rating || 0).toFixed(1) : "0.0";
    const reviewLabel = reviewCount > 0 ? `(${reviewCount})` : "(New)";
    const serviceAreas = studioMeta?.service_areas || pkg.studio_location || "Metro Manila";
    const serviceAreasShort = formatServiceAreas(serviceAreas);
    const detailsHref = `package-details.html?id=${pkg.package_id}`;
    const imgUrl = api
      ? api.resolveAssetUrl(pkg.image_url || "assets/d0f7a.webp", "../../")
      : "../../assets/d0f7a.webp";
    const isAuthed = Boolean(api && api.isAuthenticated && api.isAuthenticated());
    const isSaved = isAuthed && getSavedPackageIds().includes(Number(pkg.package_id));

    return `
      <article
        class="pkg-card"
        data-package-id="${pkg.package_id}"
        data-name="${escapeHtml(pkg.package_name)}"
        data-studio="${escapeHtml(pkg.studio_name)}"
        data-price="${Number(pkg.price || 0)}"
        data-occasions="${escapeHtml(categories.join(","))}"
        data-locations="${escapeHtml(serviceAreas)}"
        data-keywords="${escapeHtml(`${pkg.package_name} ${pkg.studio_name} ${pkg.description || ""}`)}"
      >
        <button
          type="button"
          class="pkg-card-heart${isSaved ? " is-saved" : ""}"
          data-pkg-fav="${pkg.package_id}"
          aria-pressed="${isSaved}"
          aria-label="${isSaved ? "Remove from favorites" : "Add to favorites"}"
          title="${isSaved ? "Remove from favorites" : "Save to favorites"}"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
        <a href="${detailsHref}" class="pkg-card-link" data-package-id="${pkg.package_id}">
          <div class="pkg-card-media">
            <img
              src="${escapeHtml(imgUrl)}"
              alt="${escapeHtml(pkg.package_name)} photobooth"
              class="pkg-card-img"
              loading="lazy"
            />
          </div>

          <div class="pkg-card-body">
            <h3 class="pkg-card-title">${escapeHtml(pkg.package_name)}</h3>
            <p class="pkg-card-sub" title="${escapeHtml(`${pkg.studio_name} · ${serviceAreas}`)}">
              ${escapeHtml(pkg.studio_name)} · ${escapeHtml(serviceAreasShort)}
            </p>

            <div class="pkg-card-bottom">
              <p class="pkg-card-price">${formatPeso(pkg.price, { compact: true })}</p>
              <p class="pkg-rating" aria-label="${ratingScore} out of 5 stars">
                <span class="pkg-rating-star" aria-hidden="true">★</span>
                <span class="pkg-rating-score">${ratingScore}</span>
                <span class="pkg-rating-count">${reviewLabel}</span>
              </p>
            </div>
          </div>
        </a>
      </article>`;
  }

  function renderLoadingSkeletons() {
    if (!gridEl) return;
    gridEl.setAttribute("aria-busy", "true");
    const cardsHtml = Array.from({ length: 6 })
      .map(
        () => `
        <div class="pkg-skeleton-card" aria-hidden="true">
          <div class="flicksy-skeleton pkg-skeleton-media"></div>
          <div class="pkg-skeleton-body">
            <div class="flicksy-skeleton pkg-skeleton-title"></div>
            <div class="flicksy-skeleton pkg-skeleton-sub"></div>
            <div class="pkg-skeleton-bottom">
              <div class="flicksy-skeleton pkg-skeleton-price"></div>
              <div class="flicksy-skeleton pkg-skeleton-rating"></div>
            </div>
          </div>
        </div>`
      )
      .join("");
    gridEl.innerHTML = `<span class="flicksy-skeleton-sr" role="status">Loading photobooth packages...</span>${cardsHtml}`;
  }

  function renderErrorState(message) {
    if (!gridEl) return;
    gridEl.setAttribute("aria-busy", "false");
    gridEl.innerHTML = `
      <div class="flicksy-error-state" role="alert">
        <p><strong>Unable to load packages.</strong> ${escapeHtml(message)}</p>
        <button type="button" class="flicksy-retry-btn" id="pkg-retry-btn">Try Again</button>
      </div>`;
    const retryBtn = document.getElementById("pkg-retry-btn");
    if (retryBtn) retryBtn.addEventListener("click", loadPackagesFromBackend);
  }

  function populateOccasionOptions(categories) {
    if (!occasionSelect || !Array.isArray(categories) || categories.length === 0) return;
    const prevValue = occasionSelect.value;
    const sorted = [...categories]
      .filter((c) => c && c.name)
      .sort((a, b) => {
        const aOther = a.name.toLowerCase() === "others";
        const bOther = b.name.toLowerCase() === "others";
        if (aOther !== bOther) return aOther ? 1 : -1;
        return a.name.localeCompare(b.name);
      });

    occasionSelect.innerHTML =
      `<option value="">All Occasions</option>` +
      sorted
        .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`)
        .join("");

    if (prevValue) {
      const match = sorted.find((c) => c.name.toLowerCase() === prevValue.toLowerCase());
      if (match) occasionSelect.value = match.name;
    }
  }

  function setOccasionValue(rawValue) {
    if (!occasionSelect || !rawValue) return;
    const target = String(rawValue).trim().toLowerCase();
    const match = Array.from(occasionSelect.options).find(
      (opt) => opt.value.toLowerCase() === target
    );
    if (match) occasionSelect.value = match.value;
  }

  async function loadPackagesFromBackend() {
    if (!api || !gridEl || isFetching) return;
    isFetching = true;
    if (resultsCountEl) resultsCountEl.textContent = "Loading packages...";
    renderLoadingSkeletons();

    try {
      const [pkgRes, studioRes, catRes] = await Promise.all([
        api.get("/marketplace/packages"),
        api.get("/marketplace/studios"),
        api.get("/marketplace/categories").catch(() => null),
      ]);
      populateOccasionOptions(catRes?.data);
      const studiosList = Array.isArray(studioRes.data) ? studioRes.data : [];
      const studiosMap = {};
      const locationSet = new Set();
      studiosList.forEach((s) => {
        studiosMap[s.studio_id] = s;
        String(s.location || "").split(",").forEach((p) => { const v = p.trim(); if (v) locationSet.add(v); });
        String(s.service_areas || "").split(",").forEach((p) => { const v = p.trim(); if (v) locationSet.add(v); });
      });

      // QA-14: Populate Studio filter dropdown dynamically from active studios
      if (studioSelect) {
        const sortedStudios = [...studiosList].sort((a, b) =>
          String(a.studio_name || "").localeCompare(String(b.studio_name || ""))
        );
        studioSelect.innerHTML = `<option value="">All Studios</option>` +
          sortedStudios.map((s) => `<option value="${escapeHtml(s.studio_name)}">${escapeHtml(s.studio_name)}</option>`).join("");
      }

      // QA-17: Populate searchable Location datalist from active studio service areas
      if (locationDatalist) {
        locationDatalist.innerHTML = Array.from(locationSet)
          .sort((a, b) => a.localeCompare(b))
          .map((loc) => `<option value="${escapeHtml(loc)}"></option>`)
          .join("");
      }
      const packages = Array.isArray(pkgRes.data) ? pkgRes.data : [];
      gridEl.setAttribute("aria-busy", "false");

      if (packages.length === 0) {
        gridEl.innerHTML = "";
        packageCards = [];
        if (resultsCountEl) resultsCountEl.textContent = "0 packages available";
        if (emptyStateEl) emptyStateEl.hidden = false;
        return;
      }

      gridEl.innerHTML = packages
        .map((pkg) => renderPackageCard(pkg, studiosMap[pkg.studio_id]))
        .join("");
      packageCards = Array.from(gridEl.querySelectorAll(".pkg-card"));
      if (window.FlicksyMotion) {
        window.FlicksyMotion.staggerCards(gridEl, ".pkg-card", { stepMs: 45, maxStagger: 8 });
      }
      initFiltersFromUrl();
    } catch (err) {
      packageCards = [];
      if (resultsCountEl) resultsCountEl.textContent = "Unable to load packages";
      renderErrorState(err.message || "Make sure the Flicksy backend server is running.");
    } finally {
      isFetching = false;
    }
  }

  /* ------------------------------------------------------------------------
     4. Package Filtering (Search, Occasion, Location, Price Range)
     ------------------------------------------------------------------------ */
  function syncCustomPriceVisibility() {
    const isCustom = priceSelect?.value === "custom";
    if (customPriceWrap) customPriceWrap.hidden = !isCustom;
    if (!isCustom && priceErrorEl) priceErrorEl.hidden = true;
  }

  function parseCustomPriceRange() {
    if (priceSelect?.value !== "custom") {
      if (priceErrorEl) priceErrorEl.hidden = true;
      return { valid: true, min: null, max: null };
    }

    const rawMin = (priceMinInput?.value || "").trim();
    const rawMax = (priceMaxInput?.value || "").trim();
    const min = rawMin ? Number(rawMin) : null;
    const max = rawMax ? Number(rawMax) : null;

    if ((min !== null && (!Number.isFinite(min) || min < 0)) || (max !== null && (!Number.isFinite(max) || max < 0))) {
      if (priceErrorEl) {
        priceErrorEl.textContent = "Please enter valid non-negative prices.";
        priceErrorEl.hidden = false;
      }
      return { valid: false, min: null, max: null };
    }

    if (min !== null && max !== null && min > max) {
      if (priceErrorEl) {
        priceErrorEl.textContent = "Min price cannot exceed max price.";
        priceErrorEl.hidden = false;
      }
      return { valid: false, min: null, max: null };
    }

    if (priceErrorEl) priceErrorEl.hidden = true;
    return { valid: true, min, max };
  }

  function matchesPriceRange(price, rangeKey, customRange) {
    if (!rangeKey) return true;
    if (rangeKey === "under-19000") return price < 19000;
    if (rangeKey === "19000-20000") return price >= 19000 && price <= 20000;
    if (rangeKey === "above-20000") return price > 20000;
    if (rangeKey === "custom") {
      const aboveMin = customRange.min === null || price >= customRange.min;
      const belowMax = customRange.max === null || price <= customRange.max;
      return aboveMin && belowMax;
    }
    return true;
  }

  function applyFilters({ announce = false } = {}) {
    const customRange = parseCustomPriceRange();
    if (!customRange.valid) {
      if (announce) showToast("Please enter a valid custom price range.");
      return;
    }

    if (loadingBarEl) loadingBarEl.hidden = false;

    const query = (searchInput?.value || "").trim().toLowerCase();
    const selectedStudio = (studioSelect?.value || "").trim().toLowerCase();
    const occasion = occasionSelect?.value || "";
    const location = (locationSelect?.value || "").trim().toLowerCase();
    const priceRange = priceSelect?.value || "";

    let visibleCount = 0;

    packageCards.forEach((card) => {
      const name = (card.dataset.name || "").toLowerCase();
      const studio = (card.dataset.studio || "").toLowerCase();
      const keywords = (card.dataset.keywords || "").toLowerCase();
      const occasions = (card.dataset.occasions || "").split(",");
      const locationsBlob = (card.dataset.locations || "").toLowerCase();
      const price = Number(card.dataset.price || 0);

      const matchesSearch =
        !query || name.includes(query) || studio.includes(query) || keywords.includes(query);
      const matchesStudio = !selectedStudio || studio === selectedStudio;
      const matchesOccasion = !occasion || occasion === "Others" || occasions.includes(occasion);
      const matchesLocation = !location || locationsBlob.includes(location.replace(" city", ""));
      const matchesPrice = matchesPriceRange(price, priceRange, customRange);

      const isVisible = matchesSearch && matchesStudio && matchesOccasion && matchesLocation && matchesPrice;
      card.style.display = isVisible ? "" : "none";
      if (isVisible) visibleCount += 1;
    });

    if (resultsCountEl) {
      resultsCountEl.textContent = `Showing ${visibleCount} package${visibleCount === 1 ? "" : "s"}`;
    }
    if (emptyStateEl) {
      emptyStateEl.hidden = visibleCount > 0;
    }
    if (loadingBarEl) {
      setTimeout(() => {
        loadingBarEl.hidden = true;
      }, 150);
    }

    if (announce) {
      showToast(`Showing ${visibleCount} package${visibleCount === 1 ? "" : "s"}.`);
    }
  }

  function resetFilters() {
    if (searchInput) searchInput.value = "";
    if (mobileSearchInput) mobileSearchInput.value = "";
    if (studioSelect) studioSelect.value = "";
    if (occasionSelect) occasionSelect.value = "";
    if (locationSelect) locationSelect.value = "";
    if (priceSelect) priceSelect.value = "";
    if (priceMinInput) priceMinInput.value = "";
    if (priceMaxInput) priceMaxInput.value = "";
    if (priceErrorEl) priceErrorEl.hidden = true;
    syncCustomPriceVisibility();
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
      if (!parseCustomPriceRange().valid) return;
      try {
        localStorage.setItem(
          FILTER_STORAGE_KEY,
          JSON.stringify({
            search: searchInput?.value || "",
            studio: studioSelect?.value || "",
            occasion: occasionSelect?.value || "",
            location: locationSelect?.value || "",
            price: priceSelect?.value || "",
            priceMin: priceMinInput?.value || "",
            priceMax: priceMaxInput?.value || "",
          })
        );
      } catch {
        // Ignore
      }
      applyFilters({ announce: true });
    });
  }

  if (mobileSearchInput && searchInput) {
    mobileSearchInput.addEventListener("input", () => {
      searchInput.value = mobileSearchInput.value;
      clearTimeout(filterDebounceTimer);
      filterDebounceTimer = setTimeout(() => applyFilters(), 180);
    });
  }

  [searchInput, locationSelect, priceMinInput, priceMaxInput].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", () => {
      if (el === searchInput && mobileSearchInput && mobileSearchInput.value !== searchInput.value) {
        mobileSearchInput.value = searchInput.value;
      }
      clearTimeout(filterDebounceTimer);
      filterDebounceTimer = setTimeout(() => applyFilters(), 180);
    });
  });

  [studioSelect, occasionSelect, locationSelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("change", () => applyFilters());
  });

  if (priceSelect) {
    priceSelect.addEventListener("change", () => {
      syncCustomPriceVisibility();
      applyFilters();
    });
  }

  if (resetBtn) resetBtn.addEventListener("click", resetFilters);
  if (emptyResetBtn) emptyResetBtn.addEventListener("click", resetFilters);

  // Mobile Shopee-style Filter Drawer & Quick Occasion Chips
  const mobileFilterBtn = document.getElementById("pkg-mobile-filter-btn");
  const filterCard = document.getElementById("pkg-filter-card");
  const filterBackdrop = document.getElementById("pkg-filter-backdrop");
  const filterCloseBtn = document.getElementById("pkg-filter-close");
  const mobileChips = document.querySelectorAll(".pkg-mobile-chip");

  function setFilterDrawerOpen(open) {
    if (!filterCard || !filterBackdrop) return;
    filterCard.classList.toggle("is-open", open);
    filterBackdrop.hidden = !open;
    if (mobileFilterBtn) mobileFilterBtn.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  }

  function syncMobileChips() {
    const val = occasionSelect ? occasionSelect.value : "";
    mobileChips.forEach((chip) => {
      chip.classList.toggle("is-active", (chip.dataset.occasion || "") === val);
    });
  }

  if (mobileFilterBtn) {
    mobileFilterBtn.addEventListener("click", () => setFilterDrawerOpen(true));
  }
  if (filterCloseBtn) {
    filterCloseBtn.addEventListener("click", () => setFilterDrawerOpen(false));
  }
  if (filterBackdrop) {
    filterBackdrop.addEventListener("click", () => setFilterDrawerOpen(false));
  }
  if (filterForm) {
    filterForm.addEventListener("submit", () => {
      if (window.innerWidth <= 767) setFilterDrawerOpen(false);
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      syncMobileChips();
      if (window.innerWidth <= 767) setFilterDrawerOpen(false);
    });
  }
  if (occasionSelect) {
    occasionSelect.addEventListener("change", syncMobileChips);
  }
  mobileChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      if (occasionSelect) {
        occasionSelect.value = chip.dataset.occasion || "";
        syncMobileChips();
        applyFilters({ announce: true });
      }
    });
  });

  function initFiltersFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const urlOccasion = params.get("occasion");
    const urlSearch = params.get("search");
    const urlLocation = params.get("location");
    const urlBudget = params.get("budget");
    const urlPriceMin = params.get("priceMin");
    const urlPriceMax = params.get("priceMax");

    if (urlOccasion || urlSearch || urlLocation || urlBudget || urlPriceMin || urlPriceMax) {
      if (urlOccasion) setOccasionValue(urlOccasion);
      if (urlSearch && searchInput) searchInput.value = urlSearch;
      if (urlLocation && locationSelect) locationSelect.value = urlLocation;
      if (urlBudget || urlPriceMin || urlPriceMax) {
        if (priceSelect) priceSelect.value = "custom";
        if (urlPriceMin && priceMinInput) priceMinInput.value = urlPriceMin;
        if ((urlPriceMax || urlBudget) && priceMaxInput) priceMaxInput.value = urlPriceMax || urlBudget;
      }
      syncCustomPriceVisibility();
      applyFilters();
      return;
    }

    try {
      const saved = JSON.parse(localStorage.getItem(FILTER_STORAGE_KEY) || "null");
      if (saved) {
        if (searchInput && saved.search) searchInput.value = saved.search;
        if (saved.occasion) setOccasionValue(saved.occasion);
        if (locationSelect && saved.location) locationSelect.value = saved.location;
        if (priceSelect && saved.price) priceSelect.value = saved.price;
        if (priceMinInput && saved.priceMin) priceMinInput.value = saved.priceMin;
        if (priceMaxInput && saved.priceMax) priceMaxInput.value = saved.priceMax;
      }
    } catch {
      // Ignore
    }
    syncCustomPriceVisibility();
    applyFilters();
  }

  /* ------------------------------------------------------------------------
     5. Accessible Modal System & Navbar Cart Modal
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
    if (e.key === "Escape" && modalBackdrop && !modalBackdrop.hidden) closeModal();
  });

  function openCartModal() {
    const cart = getCart();
    if (cart.length === 0) {
      openModal({
        eyebrow: "BOOKING CART",
        title: "Your Cart is Empty",
        html: `<p>Select any package and click <strong>View More</strong> to customize your booth and submit a booking request.</p>`,
      });
      return;
    }

    const total = cart.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const itemsHtml = cart
      .map(
        (item) => `
          <div class="pkg-cart-item" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #eadfd5;">
            <div>
              <strong>${escapeHtml(item.name)}</strong>
              <div style="font-size:13px;color:#4a4e52;">${escapeHtml(item.studio)} · ${formatPeso(item.total)}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <a href="../booking/booking.html?id=${item.id}" style="color:#5c0d10;font-weight:700;text-decoration:underline;font-size:13px;">Book</a>
              <button type="button" data-remove-uid="${item.uid}" style="background:none;border:none;color:#666;cursor:pointer;font-size:13px;">Remove</button>
            </div>
          </div>`
      )
      .join("");

    openModal({
      eyebrow: `BOOKING CART · ${cart.length} ITEM${cart.length === 1 ? "" : "S"}`,
      title: "Selected Photobooth Packages",
      html: `
        <div>${itemsHtml}</div>
        <p style="margin-top:12px;font-weight:700;">Estimated Total: ${formatPeso(total)}</p>
        <p style="font-size:13px;color:#5c0d10;">30% Downpayment Upon Studio Acceptance: <strong>${formatPeso(total * 0.3)}</strong></p>
        <button type="button" class="modal-action-btn" id="pkg-clear-cart-btn">Clear Cart</button>
      `,
    });

    modalBody.querySelectorAll("[data-remove-uid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = Number(btn.dataset.removeUid);
        saveCart(getCart().filter((i) => i.uid !== uid));
        openCartModal();
      });
    });

    const clearBtn = document.getElementById("pkg-clear-cart-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        saveCart([]);
        closeModal();
        showToast("Booking cart cleared.");
      });
    }
  }

  loadPackagesFromBackend();
})();
