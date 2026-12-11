/* ==========================================================================
   Flicksy — Landing Page Interactions & Responsive Stage Scaling
   ========================================================================== */

(function () {
  "use strict";

  const SAVED_STORAGE_KEY = "flicksy_saved_studios";

  /* ------------------------------------------------------------------------
     1. Responsive 1920px Stage Scaling (Hero & Occasions Rail)
     ------------------------------------------------------------------------ */
  function updateStageScale() {
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = window.innerHeight || 800;
    const headerHeight = document.querySelector(".site-header")?.offsetHeight || 56;
    const widthScale = Math.min(1, viewportWidth / 1920);
    const heroHeaderHeight = document.querySelector(".hero-header")?.offsetHeight || 240;
    const heroScale =
      viewportWidth <= 900
        ? widthScale
        : Math.min(widthScale, Math.max(0.45, (viewportHeight - headerHeight - heroHeaderHeight) / 809));

    document.documentElement.style.setProperty("--stage-scale", Math.min(0.78, widthScale).toFixed(4));
    document.documentElement.style.setProperty("--hero-scale", heroScale.toFixed(4));
  }

  updateStageScale();
  window.addEventListener("resize", updateStageScale);

  /* ------------------------------------------------------------------------
     1b. Photobooth Strip Printing Animation (Cycles Through Hanging Strips)
     ------------------------------------------------------------------------ */
  const boothPhotoEl = document.querySelector(".booth-side-photo");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (boothPhotoEl && !prefersReducedMotion) {
    const BOOTH_PRINT_STRIPS = [
      { src: "assets/95654.webp", width: "199.71%", objectFit: "fill" },
      { src: "assets/5daf8.webp", width: "192.85%", objectFit: "fill" },
      { src: "assets/f49fb.webp", width: "100%", objectFit: "cover" },
      { src: "assets/c67a0.webp", width: "200.56%", objectFit: "fill" },
      { src: "assets/af27d.webp", width: "100%", objectFit: "cover" },
      { src: "assets/14bb3.webp", width: "200%", objectFit: "fill" },
      { src: "assets/b6e8a.webp", width: "100%", objectFit: "cover" },
    ];

    let stripIndex = 0;

    function cycleBoothStrip() {
      // 1. Retract current strip back into the slot
      boothPhotoEl.classList.remove("is-printing");
      boothPhotoEl.classList.add("is-retracting");

      setTimeout(() => {
        // 2. Swap to the next hanging strip while hidden above the slot
        stripIndex = (stripIndex + 1) % BOOTH_PRINT_STRIPS.length;
        const nextStrip = BOOTH_PRINT_STRIPS[stripIndex];
        boothPhotoEl.src = nextStrip.src;
        boothPhotoEl.style.width = nextStrip.width;
        boothPhotoEl.style.objectFit = nextStrip.objectFit;

        // Force reflow before printing down
        void boothPhotoEl.offsetWidth;

        // 3. Print new strip out from the slot
        boothPhotoEl.classList.remove("is-retracting");
        boothPhotoEl.classList.add("is-printing");
      }, 580);
    }

    setInterval(cycleBoothStrip, 3400);
  }

  /* ------------------------------------------------------------------------
     2. Mobile Navigation Toggle (handled by js/layout.js)
     ------------------------------------------------------------------------ */

  /* ------------------------------------------------------------------------
     3. Toast Notification Helper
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
     4. Save Studio Heart Toggle (Persisted in localStorage)
     ------------------------------------------------------------------------ */
  function getSavedStudios() {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function setSavedStudios(list) {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const saveButtons = document.querySelectorAll(".save-studio-btn");

  function canUseFavorites() {
    if (!window.FlicksyAPI || !window.FlicksyAPI.isAuthenticated()) return false;
    const user = window.FlicksyAPI.getUser();
    return Boolean(user && user.role === "client");
  }

  function syncHomeSaveButtons(savedSet) {
    saveButtons.forEach((btn) => {
      const studioId = String(btn.dataset.studio || "");
      const isSaved = savedSet.has(studioId);
      btn.classList.toggle("is-saved", isSaved);
      btn.setAttribute("aria-pressed", String(isSaved));
    });
  }

  function syncSaveButtonsVisibility() {
    const allowed = canUseFavorites();
    saveButtons.forEach((btn) => {
      btn.hidden = !allowed;
      if (!allowed) {
        btn.classList.remove("is-saved");
        btn.setAttribute("aria-pressed", "false");
      }
    });
    return allowed;
  }

  async function hydrateFavoritesFromBackend() {
    if (!canUseFavorites()) return;
    try {
      const res = await window.FlicksyAPI.get("/users/favorites");
      const dbIds = (res.data || []).map((f) => String(f.studio_id));
      setSavedStudios(dbIds);
      if (canUseFavorites()) {
        syncHomeSaveButtons(new Set(dbIds));
      }
    } catch {
      // Keep localStorage fallback
    }
  }

  function refreshSaveButtonsForAuth() {
    if (syncSaveButtonsVisibility()) {
      syncHomeSaveButtons(new Set(getSavedStudios().map(String)));
      hydrateFavoritesFromBackend();
    }
  }

  refreshSaveButtonsForAuth();

  window.addEventListener("flicksy:auth-changed", refreshSaveButtonsForAuth);
  window.addEventListener("storage", (e) => {
    if (e.key === "flicksy_token" || e.key === "flicksy_user") {
      refreshSaveButtonsForAuth();
    }
  });

  saveButtons.forEach((btn) => {
    const studioId = String(btn.dataset.studio || "");
    btn.addEventListener("click", async () => {
      if (!canUseFavorites()) {
        syncSaveButtonsVisibility();
        return;
      }

      const current = new Set(getSavedStudios().map(String));
      const willSave = !current.has(studioId);

      if (willSave) {
        current.add(studioId);
      } else {
        current.delete(studioId);
      }
      setSavedStudios(Array.from(current));
      syncHomeSaveButtons(current);

      if (canUseFavorites() && Number(studioId) > 0) {
        try {
          if (willSave) {
            await window.FlicksyAPI.post(`/users/favorites/${Number(studioId)}`);
          } else {
            await window.FlicksyAPI.delete(`/users/favorites/${Number(studioId)}`);
          }
        } catch {
          // Keep optimistic local state if offline
        }
      }

      showToast(willSave ? "Studio saved to your favorites!" : "Removed studio from saved list.");
    });
  });

  /* ------------------------------------------------------------------------
     5. Occasion Pill Switcher (What are we celebrating?)
     ------------------------------------------------------------------------ */
  const occasionPills = document.querySelectorAll(".occasion-pill");
  const occasionFeatureCard = document.getElementById("occasion-feature-card");
  const occasionFeatureImg = document.getElementById("occasion-feature-img");
  const occasionFeatureLabel = document.getElementById("occasion-feature-label");

  const OCCASION_MEDIA = {
    Birthday: {
      src: "assets/be3a4.webp",
      alt: "Friends celebrating at a birthday photobooth",
    },
    Corporate: {
      src: "assets/25114.webp",
      alt: "Team posing at a corporate event photobooth",
    },
    Debut: {
      src: "assets/50754.webp",
      alt: "Guests celebrating at a debut photobooth",
    },
    Graduation: {
      src: "assets/54200.webp",
      alt: "Graduates celebrating at a graduation event",
    },
    Wedding: {
      src: "assets/0f8b4.webp",
      alt: "Couple celebrating at a wedding reception photobooth",
    },
    Others: {
      src: "assets/f6ef9.webp",
      alt: "Guests enjoying a private party photobooth",
    },
  };

  const OCCASION_KEYS = Object.keys(OCCASION_MEDIA).filter((k) => k !== "Others");
  let activeOccasionIndex = Math.max(0, OCCASION_KEYS.indexOf("Graduation"));
  let isOccasionSliding = false;

  function selectOccasion(occasion) {
    const media = OCCASION_MEDIA[occasion];
    if (!occasion || !media) return;

    const idx = OCCASION_KEYS.indexOf(occasion);
    if (idx !== -1) activeOccasionIndex = idx;

    occasionPills.forEach((btn) => {
      const isSelected = btn.dataset.occasion === occasion;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    });

    if (occasionFeatureCard) {
      occasionFeatureCard.href = `pages/packages/packages.html?occasion=${encodeURIComponent(occasion)}`;
      occasionFeatureCard.setAttribute("aria-label", `Browse ${occasion} photobooth packages`);
    }

    if (occasionFeatureCard && occasionFeatureImg && occasionFeatureLabel) {
      if (isOccasionSliding || occasionFeatureImg.getAttribute("src") === media.src) return;
      isOccasionSliding = true;

      const incomingImg = document.createElement("img");
      incomingImg.src = media.src;
      incomingImg.alt = media.alt;
      incomingImg.className = "occasion-feature-img is-slide-in";

      const incomingLabel = document.createElement("span");
      incomingLabel.className = "occasion-feature-label is-slide-in";
      incomingLabel.textContent = occasion;

      occasionFeatureCard.appendChild(incomingImg);
      occasionFeatureCard.appendChild(incomingLabel);

      // Force reflow before triggering the left-slide transition
      void incomingImg.offsetWidth;

      occasionFeatureImg.classList.add("is-sliding-out");
      occasionFeatureLabel.classList.add("is-sliding-out");
      incomingImg.classList.add("is-active");
      incomingLabel.classList.add("is-active");

      setTimeout(() => {
        occasionFeatureImg.style.transition = "none";
        occasionFeatureLabel.style.transition = "none";
        occasionFeatureImg.src = media.src;
        occasionFeatureImg.alt = media.alt;
        occasionFeatureLabel.textContent = occasion;
        occasionFeatureImg.classList.remove("is-sliding-out");
        occasionFeatureLabel.classList.remove("is-sliding-out");
        void occasionFeatureImg.offsetWidth;
        occasionFeatureImg.style.transition = "";
        occasionFeatureLabel.style.transition = "";
        incomingImg.remove();
        incomingLabel.remove();
        isOccasionSliding = false;
      }, 390);
      return;
    }

    if (occasionFeatureLabel) {
      occasionFeatureLabel.textContent = occasion;
    }

    if (occasionFeatureImg && occasionFeatureImg.getAttribute("src") !== media.src) {
      occasionFeatureImg.classList.add("is-swapping");
      setTimeout(() => {
        occasionFeatureImg.src = media.src;
        occasionFeatureImg.alt = media.alt;
        occasionFeatureImg.classList.remove("is-swapping");
      }, 140);
    }
  }

  occasionPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      selectOccasion(pill.dataset.occasion);
    });
  });

  // Auto-cycle occasion showcase
  if (occasionFeatureCard) {
    setInterval(() => {
      activeOccasionIndex = (activeOccasionIndex + 1) % OCCASION_KEYS.length;
      selectOccasion(OCCASION_KEYS[activeOccasionIndex]);
    }, 3000);
  }

  /* ------------------------------------------------------------------------
     6. Accessible Modal System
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

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", closeModal);
  }

  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) {
        closeModal();
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalBackdrop && !modalBackdrop.hidden) {
      closeModal();
    }
  });

  // Studio Quick View (hydrated live from /api/v1/marketplace/studios when backend is online)
  let liveStudiosByName = {};

  async function hydrateLandingStudios() {
    if (!window.FlicksyAPI) return;
    try {
      const res = await window.FlicksyAPI.get("/marketplace/studios?sort_by=rating");
      const list = Array.isArray(res.data) ? res.data : [];
      list.forEach((s) => {
        liveStudiosByName[s.studio_name] = s;
        const card =
          document.querySelector(`.studio-card [data-studio="${s.studio_id}"]`)?.closest(".studio-card") ||
          Array.from(document.querySelectorAll(".studio-card")).find(
            (el) => el.querySelector(".studio-name")?.textContent.trim() === s.studio_name
          );
        if (card) {
          const ratingSpan = card.querySelector(".rating-pill span");
          if (ratingSpan) {
            const count = Number(s.total_reviews || 0);
            ratingSpan.textContent = count > 0 ? Number(s.average_rating || 5).toFixed(1) : "5.0";
          }

          const rawCover = s.cover_photo_url || s.logo_url || "assets/placeholder-image.webp";
          const coverImg = card.querySelector(".studio-card-bg img");
          if (coverImg && rawCover) {
            const resolvedUrl = window.FlicksyAPI.resolveAssetUrl(rawCover, "");
            if (resolvedUrl) {
              coverImg.src = resolvedUrl;
              coverImg.alt = s.studio_name || coverImg.alt;
            }
          }

          const ctaLink = card.querySelector(".studio-cta-btn");
          if (ctaLink && s.studio_id) {
            ctaLink.setAttribute("href", `pages/studios/studio-details.html?id=${encodeURIComponent(s.studio_id)}`);
          }
        }
      });
    } catch {
      // Keep static fallback data if backend is offline
    }
  }

  hydrateLandingStudios();

  document.querySelectorAll(".studio-cta-btn").forEach((link) => {
    link.addEventListener("click", () => {
      try {
        sessionStorage.setItem("flicksy_studios_return_url", window.location.href);
      } catch {
        // Ignore storage errors
      }
    });
  });

  const studiosGridEl = document.querySelector(".studios-grid");
  if (studiosGridEl) {
    studiosGridEl.addEventListener("click", (e) => {
      if (e.target.closest(".save-studio-btn") || e.target.closest("a")) return;
      const card = e.target.closest(".studio-card");
      const href = card?.querySelector(".studio-cta-btn")?.getAttribute("href");
      if (!href) return;
      try {
        sessionStorage.setItem("flicksy_studios_return_url", window.location.href);
      } catch {
        // Ignore storage errors
      }
      window.location.href = href;
    });
  }

  // Become a Vendor CTA — navigate directly to the dedicated 2-step Vendor Registration page
  const becomeVendorBtn = document.getElementById("become-vendor-btn");
  if (becomeVendorBtn) {
    becomeVendorBtn.addEventListener("click", () => {
      window.location.href = "pages/vendor/register.html";
    });
  }

  /* ------------------------------------------------------------------------
     7. Scroll-Triggered Playful Section & Card Reveals
     ------------------------------------------------------------------------ */
  function initLandingReveals() {
    const softSelectors = [
      ".occasions-header",
      ".occasion-pills",
      ".occasion-feature-card",
      ".studios-header-row",
      ".steps-header",
      ".vendor-content",
      ".reviews-header",
    ];

    softSelectors.forEach((sel) => {
      const el = document.querySelector(sel);
      if (el) el.classList.add("flicksy-reveal", "flicksy-reveal--soft");
    });

    const staggerGroups = [
      { selector: ".studios-grid .studio-card", step: 70 },
      { selector: ".steps-board .step-card", step: 65 },
      { selector: ".vendor-pills .vendor-pill", step: 55 },
      { selector: ".reviews-grid .review-card", step: 70 },
    ];

    staggerGroups.forEach(({ selector, step }) => {
      document.querySelectorAll(selector).forEach((el, idx) => {
        el.classList.add("flicksy-reveal");
        el.style.setProperty("--reveal-delay", `${idx * step}ms`);
      });
    });

    if (window.FlicksyMotion && typeof window.FlicksyMotion.observeReveals === "function") {
      window.FlicksyMotion.observeReveals(document);
    }
  }

  initLandingReveals();

  // Navbar Account button navigates to pages/auth/login.html via layout.js
})();
