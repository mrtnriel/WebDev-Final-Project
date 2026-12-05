/* ==========================================================================
   Flicksy — Studios Directory Interactions (Filtering & Save Favorites)
   ========================================================================== */

(function () {
  "use strict";

  const SAVED_STORAGE_KEY = "flicksy_saved_studios";
  const CART_STORAGE_KEY = "flicksy_package_cart";

  const occasionSelect = document.getElementById("st-occasion");
  const searchInput = document.getElementById("st-search");
  const locationSelect = document.getElementById("st-location");
  const dateSelect = document.getElementById("st-date");
  const priceSelect = document.getElementById("st-price");
  const emptyStateEl = document.getElementById("st-empty-state");
  const resetBtn = document.getElementById("st-reset-btn");
  const studioCards = Array.from(document.querySelectorAll("#st-studios-grid .studio-card"));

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
     2. Save Studio Favorites (Synced with index.html via localStorage)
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

  const initialSaved = new Set(getSavedStudios());
  document.querySelectorAll(".save-studio-btn").forEach((btn) => {
    const id = btn.dataset.studio;
    if (initialSaved.has(id)) {
      btn.classList.add("is-saved");
      btn.setAttribute("aria-pressed", "true");
    }

    btn.addEventListener("click", () => {
      const saved = new Set(getSavedStudios());
      if (saved.has(id)) {
        saved.delete(id);
        btn.classList.remove("is-saved");
        btn.setAttribute("aria-pressed", "false");
        showToast("Removed studio from saved list.");
      } else {
        saved.add(id);
        btn.classList.add("is-saved");
        btn.setAttribute("aria-pressed", "true");
        showToast("Studio saved to your favorites!");
      }
      setSavedStudios(Array.from(saved));
    });
  });

  /* ------------------------------------------------------------------------
     3. Live Filtering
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
    const location = locationSelect?.value || "";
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
      const locations = (card.dataset.location || "").split(",");
      const cardLead = card.dataset.lead || "";
      const cardPrice = Number(card.dataset.price || 0);

      const okOccasion = !occasion || categories.includes(occasion);
      const okSearch = !query || name.includes(query) || keywords.includes(query);
      const okLocation = !location || locations.includes(location);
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
     4. Shared Navbar Cart & Account Actions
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

  const navAccountBtn = document.getElementById("nav-account-btn");
  if (navAccountBtn) {
    navAccountBtn.addEventListener("click", () => {
      openModal({
        eyebrow: "FLICKSY PORTAL",
        title: "Account & Persona Access",
        html: `
          <p>Sign in as a <strong>Client</strong>, <strong>Studio Vendor</strong>, or <strong>Platform Admin</strong>.</p>
          <button type="button" class="modal-action-btn" id="st-demo-client-btn">Continue as Demo Client (Sarah)</button>
        `,
      });
      const demoBtn = document.getElementById("st-demo-client-btn");
      if (demoBtn) {
        demoBtn.addEventListener("click", () => {
          closeModal();
          showToast("Signed in as Sarah Jenkins (Demo Client).");
        });
      }
    });
  }
})();
