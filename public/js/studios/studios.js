/* ==========================================================================
   Flicksy — Studios Directory Interactions (Live Backend + Filtering & Favorites)
   ========================================================================== */

(function () {
  "use strict";

  const SAVED_STORAGE_KEY = "flicksy_saved_studios";
  const CART_STORAGE_KEY = "flicksy_package_cart";
  const api = window.FlicksyAPI;

  const occasionSelect = document.getElementById("st-occasion");
  const searchInput = document.getElementById("st-search");
  const locationSelect = document.getElementById("st-location");
  const dateSelect = document.getElementById("st-date");
  const priceSelect = document.getElementById("st-price");
  const emptyStateEl = document.getElementById("st-empty-state");
  const resetBtn = document.getElementById("st-reset-btn");
  const gridEl = document.getElementById("st-studios-grid");

  let studioCards = Array.from(document.querySelectorAll("#st-studios-grid .studio-card"));

  /* ------------------------------------------------------------------------
     1. Toast & Modal Helpers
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
    }, 2600);
  }

  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  function openModal({ eyebrow, title, html }) {
    if (!modalBackdrop) return;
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
     2. Save Studio Favorites (Synced via localStorage)
     ------------------------------------------------------------------------ */
  function getSavedStudios() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function setSavedStudios(list) {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore
    }
  }

  async function syncFavoritesFromBackend() {
    if (!api || !api.isAuthenticated()) return;
    try {
      const res = await api.get("/users/favorites");
      const dbIds = (res.data || []).map((f) => String(f.studio_id));
      setSavedStudios(dbIds);
    } catch {
      // Keep localStorage fallback
    }
  }

  function bindSaveButtons() {
    const initialSaved = new Set(getSavedStudios().map(String));
    document.querySelectorAll(".save-studio-btn").forEach((btn) => {
      const id = String(btn.dataset.studio || "");
      if (initialSaved.has(id)) {
        btn.classList.add("is-saved");
        btn.setAttribute("aria-pressed", "true");
      }

      btn.addEventListener("click", async () => {
        if (!api || !api.isAuthenticated()) {
          const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `../auth/login.html?next=${nextUrl}&reason=favorite`;
          return;
        }

        const saved = new Set(getSavedStudios().map(String));
        const willSave = !saved.has(id);
        if (willSave) {
          saved.add(id);
          btn.classList.add("is-saved");
          btn.setAttribute("aria-pressed", "true");
        } else {
          saved.delete(id);
          btn.classList.remove("is-saved");
          btn.setAttribute("aria-pressed", "false");
        }
        setSavedStudios(Array.from(saved));

        if (api && api.isAuthenticated() && Number(id) > 0) {
          try {
            if (willSave) {
              await api.post(`/users/favorites/${Number(id)}`);
            } else {
              await api.delete(`/users/favorites/${Number(id)}`);
            }
          } catch {
            // Keep optimistic local state if offline
          }
        }
        showToast(willSave ? "Studio saved to your favorites!" : "Removed studio from saved list.");
      });
    });

    document.querySelectorAll("[data-studio-detail-link]").forEach((link) => {
      link.addEventListener("click", () => {
        try {
          sessionStorage.setItem("flicksy_studios_return_url", window.location.href);
        } catch {
          // Ignore storage errors
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. Hydrate Studios Grid from Flask Backend (/api/v1/marketplace/studios)
     ------------------------------------------------------------------------ */
  function mapBookAheadToLeadKey(bookAhead) {
    const val = (bookAhead || "").toLowerCase();
    if (val.includes("2 week")) return "2-weeks";
    if (val.includes("1 month")) return "1-month";
    return "3-months";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderStudioCard(studio) {
    const categories = Array.isArray(studio.categories) ? studio.categories.map((c) => c.name) : [];
    const coverImg = api
      ? api.resolveAssetUrl(studio.cover_photo_url || studio.logo_url || "assets/placeholder-image.webp", "../../")
      : "../../assets/placeholder-image.webp";
    const ratingVal = Number(studio.average_rating || 0);
    const reviewCount = Number(studio.total_reviews || 0);
    const ratingText = reviewCount > 0 ? `${ratingVal.toFixed(1)} (${reviewCount})` : "5.0 (New)";
    const leadKey = mapBookAheadToLeadKey(studio.book_ahead);
    const locationBlob = [studio.location, studio.service_areas].filter(Boolean).join(",");
    const tagsHtml = categories.map((t) => `<span class="studio-tag">${escapeHtml(t)}</span>`).join("");

    return `
      <article
        class="studio-card"
        data-studio-id="${studio.studio_id}"
        data-name="${escapeHtml(studio.studio_name)}"
        data-categories="${escapeHtml(categories.join(","))}"
        data-location="${escapeHtml(locationBlob)}"
        data-lead="${leadKey}"
        data-price="${Number(studio.starting_price || 0)}"
        data-keywords="${escapeHtml(`${studio.studio_name} ${studio.description || ""} ${studio.service_areas || ""}`)}"
      >
        <div class="studio-card-bg">
          <img src="${escapeHtml(coverImg)}" alt="${escapeHtml(studio.studio_name)}" loading="lazy" decoding="async" />
          <div class="studio-bg-tint"></div>
        </div>
        <div class="studio-scrim" aria-hidden="true"></div>

        <div class="studio-card-top">
          <div class="rating-pill">
            <img src="../../assets/57da6.svg" alt="" width="17" height="17" />
            <span>${ratingText}</span>
          </div>
          <button
            type="button"
            class="save-studio-btn"
            data-studio="${studio.studio_id}"
            aria-label="Save ${escapeHtml(studio.studio_name)}"
            aria-pressed="false"
          >
            <svg class="flicksy-heart-icon" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
        </div>

        <div class="studio-card-body">
          <div class="studio-card-info">
            <h2 class="studio-name">${escapeHtml(studio.studio_name)}</h2>
            <div class="studio-tags">${tagsHtml}</div>
            <p class="studio-desc">${escapeHtml(studio.description || "")}</p>
            <p class="studio-location">
              <img src="../../assets/e0323.svg" alt="" width="19" height="19" />
              <span>${escapeHtml(studio.location || "Metro Manila")}</span>
            </p>
          </div>
          <a href="studio-details.html?id=${studio.studio_id}" class="studio-cta-btn" data-studio-detail-link>View Full Studio</a>
        </div>
      </article>`;
  }

  function renderLoadingSkeletons() {
    if (!gridEl) return;
    gridEl.setAttribute("aria-busy", "true");
    gridEl.innerHTML = window.FlicksySkeleton
      ? window.FlicksySkeleton.cards(6, { label: "Loading vetted photo booth studios..." })
      : Array.from({ length: 6 })
          .map(
            () => `
        <div class="flicksy-skeleton--card" aria-hidden="true">
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:45%;"></div>
          <div class="flicksy-skeleton flicksy-skeleton--media"></div>
          <div class="flicksy-skeleton flicksy-skeleton--title"></div>
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:40%;"></div>
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:85%;"></div>
        </div>`
          )
          .join("");
  }

  function renderErrorState(message) {
    if (!gridEl) return;
    gridEl.setAttribute("aria-busy", "false");
    gridEl.innerHTML = `
      <div class="flicksy-error-state" role="alert">
        <p><strong>Unable to load studios.</strong> ${escapeHtml(message)}</p>
        <button type="button" class="flicksy-retry-btn" id="st-retry-btn">Try Again</button>
      </div>`;
    const retryBtn = document.getElementById("st-retry-btn");
    if (retryBtn) retryBtn.addEventListener("click", loadStudiosFromBackend);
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
      `<option value="">Pick an occasion</option>` +
      sorted
        .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`)
        .join("");

    const params = new URLSearchParams(window.location.search);
    const desired = prevValue || params.get("occasion") || "";
    if (desired) {
      const match = sorted.find((c) => c.name.toLowerCase() === desired.trim().toLowerCase());
      if (match) occasionSelect.value = match.name;
    }
  }

  async function loadStudiosFromBackend() {
    if (!api || !gridEl) return;
    renderLoadingSkeletons();

    try {
      const [res, , catRes] = await Promise.all([
        api.get("/marketplace/studios?sort_by=rating"),
        syncFavoritesFromBackend(),
        api.get("/marketplace/categories").catch(() => null),
      ]);
      populateOccasionOptions(catRes?.data);
      const studios = Array.isArray(res.data) ? res.data : [];
      gridEl.setAttribute("aria-busy", "false");

      if (studios.length === 0) {
        gridEl.innerHTML = "";
        studioCards = [];
        if (emptyStateEl) emptyStateEl.hidden = false;
        return;
      }

      gridEl.innerHTML = studios.map(renderStudioCard).join("");
      studioCards = Array.from(gridEl.querySelectorAll(".studio-card"));
      bindSaveButtons();
      applyFilters();
    } catch (err) {
      studioCards = [];
      renderErrorState(err.message || "Make sure the Flicksy backend server is running.");
    }
  }

  /* ------------------------------------------------------------------------
     4. Live Filtering
     ------------------------------------------------------------------------ */
  function matchesPrice(price, key) {
    if (!key) return true;
    if (key === "under-5000") return price < 5000;
    if (key === "5000-15000") return price >= 5000 && price <= 15000;
    if (key === "above-15000") return price > 15000;
    return true;
  }

  function matchesLead(lead, key) {
    if (!key) return true;
    if (key === "2-weeks") return lead === "2-weeks";
    if (key === "1-month") return lead === "2-weeks" || lead === "1-month";
    return true;
  }

  function applyFilters() {
    const occasion = occasionSelect?.value || "";
    const query = (searchInput?.value || "").trim().toLowerCase();
    const location = (locationSelect?.value || "").toLowerCase();
    const lead = dateSelect?.value || "";
    const priceKey = priceSelect?.value || "";

    [occasionSelect, locationSelect, dateSelect, priceSelect].forEach((sel) => {
      if (sel) sel.classList.toggle("has-value", Boolean(sel.value));
    });

    let visible = 0;
    studioCards.forEach((card) => {
      const name = (card.dataset.name || "").toLowerCase();
      const keywords = (card.dataset.keywords || "").toLowerCase();
      const categories = (card.dataset.categories || "").split(",");
      const locationsBlob = (card.dataset.location || "").toLowerCase();
      const cardLead = card.dataset.lead || "";
      const cardPrice = Number(card.dataset.price || 0);

      const okOccasion =
        !occasion ||
        categories.some((c) => c.trim().toLowerCase() === occasion.toLowerCase());
      const okSearch = !query || name.includes(query) || keywords.includes(query);
      const okLocation =
        !location ||
        locationsBlob.includes(location) ||
        (location.includes("bgc") && (locationsBlob.includes("bgc") || locationsBlob.includes("taguig")));
      const okLead = matchesLead(cardLead, lead);
      const okPrice = matchesPrice(cardPrice, priceKey);

      const show = okOccasion && okSearch && okLocation && okLead && okPrice;
      card.style.display = show ? "" : "none";
      if (show) visible += 1;
    });

    if (emptyStateEl) emptyStateEl.hidden = visible > 0;
  }

  [occasionSelect, searchInput, locationSelect, dateSelect, priceSelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", applyFilters);
    el.addEventListener("change", applyFilters);
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (occasionSelect) occasionSelect.value = "";
      if (searchInput) searchInput.value = "";
      if (locationSelect) locationSelect.value = "";
      if (dateSelect) dateSelect.value = "";
      if (priceSelect) priceSelect.value = "";
      applyFilters();
      showToast("Filters reset.");
    });
  }

  /* ------------------------------------------------------------------------
     5. Shared Navbar Cart Action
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
      const savedCount = getSavedStudios().length;
      openModal({
        eyebrow: "SAVED & BOOKING CART",
        title: "Your Flicksy Picks",
        html: `
          <p>You have <strong>${savedCount}</strong> saved studio(s) and <strong>${cart.length}</strong> package(s) in your cart.</p>
          <a href="../packages/packages.html" class="modal-action-btn">Browse Packages</a>
        `,
      });
    });
  }

  loadStudiosFromBackend();
})();
