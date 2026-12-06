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
    const heroHeightScale = Math.max(0.42, (viewportHeight - headerHeight) / 1114);
    const heroScale = Math.min(widthScale, heroHeightScale);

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
      { src: "assets/95654.png", width: "199.71%", objectFit: "fill" },
      { src: "assets/5daf8.png", width: "192.85%", objectFit: "fill" },
      { src: "assets/f49fb.png", width: "100%", objectFit: "cover" },
      { src: "assets/c67a0.png", width: "200.56%", objectFit: "fill" },
      { src: "assets/af27d.png", width: "100%", objectFit: "cover" },
      { src: "assets/14bb3.png", width: "200%", objectFit: "fill" },
      { src: "assets/b6e8a.png", width: "100%", objectFit: "cover" },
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

  function syncHomeSaveButtons(savedSet) {
    saveButtons.forEach((btn) => {
      const studioId = String(btn.dataset.studio || "");
      const isSaved = savedSet.has(studioId);
      btn.classList.toggle("is-saved", isSaved);
      btn.setAttribute("aria-pressed", String(isSaved));
    });
  }

  syncHomeSaveButtons(new Set(getSavedStudios().map(String)));

  async function hydrateFavoritesFromBackend() {
    if (!window.FlicksyAPI || !window.FlicksyAPI.isAuthenticated()) return;
    try {
      const res = await window.FlicksyAPI.get("/users/favorites");
      const dbIds = (res.data || []).map((f) => String(f.studio_id));
      setSavedStudios(dbIds);
      syncHomeSaveButtons(new Set(dbIds));
    } catch {
      // Keep localStorage fallback
    }
  }

  hydrateFavoritesFromBackend();

  saveButtons.forEach((btn) => {
    const studioId = String(btn.dataset.studio || "");
    btn.addEventListener("click", async () => {
      if (!window.FlicksyAPI || !window.FlicksyAPI.isAuthenticated()) {
        const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `pages/auth/login.html?next=${nextUrl}&reason=favorite`;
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

      if (window.FlicksyAPI && window.FlicksyAPI.isAuthenticated() && Number(studioId) > 0) {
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

  const OCCASION_MEDIA = {
    Birthday: {
      src: "assets/be3a4.png",
      alt: "Friends celebrating at a birthday photobooth",
    },
    Corporate: {
      src: "assets/25114.png",
      alt: "Team posing at a corporate event photobooth",
    },
    Debut: {
      src: "assets/50754.png",
      alt: "Guests celebrating at a debut photobooth",
    },
    Graduation: {
      src: "assets/54200.png",
      alt: "Graduates celebrating at a graduation event",
    },
    Wedding: {
      src: "assets/0f8b4.png",
      alt: "Couple celebrating at a wedding reception photobooth",
    },
    Others: {
      src: "assets/f6ef9.png",
      alt: "Guests enjoying a private party photobooth",
    },
  };

  occasionPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const occasion = pill.dataset.occasion;
      const media = OCCASION_MEDIA[occasion];
      if (!occasion || !media) return;

      occasionPills.forEach((btn) => {
        const isSelected = btn === pill;
        btn.classList.toggle("is-active", isSelected);
        btn.setAttribute("aria-selected", String(isSelected));
      });

      if (occasionFeatureCard) {
        occasionFeatureCard.href = `pages/packages/packages.html?occasion=${encodeURIComponent(occasion)}`;
        occasionFeatureCard.setAttribute("aria-label", `Browse ${occasion} photobooth packages`);
      }

      if (occasionFeatureImg && occasionFeatureImg.getAttribute("src") !== media.src) {
        occasionFeatureImg.classList.add("is-swapping");
        setTimeout(() => {
          occasionFeatureImg.src = media.src;
          occasionFeatureImg.alt = media.alt;
          occasionFeatureImg.classList.remove("is-swapping");
        }, 140);
      }
    });
  });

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
        const card = document.querySelector(`.studio-card [data-studio="${s.studio_id}"]`)?.closest(".studio-card");
        if (card) {
          const ratingSpan = card.querySelector(".rating-pill span");
          if (ratingSpan) {
            const count = Number(s.total_reviews || 0);
            ratingSpan.textContent = count > 0 ? `${Number(s.average_rating || 5).toFixed(1)} (${count})` : "5.0 (New)";
          }
        }
      });
    } catch {
      // Keep static fallback data if backend is offline
    }
  }

  hydrateLandingStudios();

  document.querySelectorAll(".studio-cta-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const name = btn.dataset.studioName;

      openModal({
        eyebrow: "LOADING STUDIO",
        title: name,
        html: `
          <div class="flicksy-loading-state" role="status" aria-live="polite" style="padding:24px;border:none;background:transparent;">
            <div class="flicksy-loading-spinner" aria-hidden="true"></div>
            <p>Loading studio details and packages...</p>
          </div>
        `,
      });

      try {
        if (!liveStudiosByName[name] && window.FlicksyAPI) {
          await hydrateLandingStudios();
        }
        const liveStudio = liveStudiosByName[name];
        if (!liveStudio) {
          throw new Error("Unable to load studio details. Make sure the backend server is running.");
        }

        const detailRes = await window.FlicksyAPI.get(`/marketplace/studios/${liveStudio.studio_id}`);
        const detail = detailRes.data;

        const ratingText = `${Number(liveStudio.average_rating || 5).toFixed(1)} (${liveStudio.total_reviews || 0})`;
        const locationText = liveStudio.location || "Metro Manila";
        const priceText = `₱${Number(liveStudio.starting_price || 0).toLocaleString("en-PH")}`;
        const descriptionText = detail?.description || liveStudio.description || "";
        const packagesHtml = (detail?.packages || [])
          .map(
            (p) =>
              `<li><strong>${escapeHtml(p.name)}</strong> — ₱${Number(p.price).toLocaleString("en-PH")} (${Number(p.duration_hours || 0)} hrs)</li>`
          )
          .join("");

        openModal({
          eyebrow: `${locationText} · ★ ${ratingText} · Starting at ${priceText}`,
          title: liveStudio.studio_name,
          html: `
            <p>${escapeHtml(descriptionText)}</p>
            <div>
              <strong>Available Packages:</strong>
              <ul style="margin-top: 8px; padding-left: 20px; display: grid; gap: 6px;">
                ${packagesHtml || "<li>View studio page for package details.</li>"}
              </ul>
            </div>
            <p style="font-size: 14px; color: #5c0d10;">
              Zero upfront charge to request a date hold. Pay the 30% downpayment only after the studio accepts.
            </p>
            <a href="pages/studios/studio-details.html?id=${liveStudio.studio_id}" class="modal-action-btn" style="text-align:center;">
              View Full Studio &amp; Packages
            </a>
          `,
        });
      } catch (err) {
        openModal({
          eyebrow: "CONNECTION ERROR",
          title: name,
          html: `<p>${escapeHtml(err.message || "Could not fetch studio details from server.")}</p>`,
        });
      }
    });
  });

  // Become a Vendor CTA
  const becomeVendorBtn = document.getElementById("become-vendor-btn");
  if (becomeVendorBtn) {
    becomeVendorBtn.addEventListener("click", () => {
      openModal({
        eyebrow: "VENDOR ONBOARDING",
        title: "List Your Studio on Flicksy",
        html: `
          <p>
            Join vetted photobooth studios across Metro Manila. Publish standardized packages, manage blackout dates, and receive secured 30% split downpayments.
          </p>
          <button type="button" class="modal-action-btn" id="modal-vendor-apply-btn">
            Start Vendor Application
          </button>
        `,
      });

      const applyBtn = document.getElementById("modal-vendor-apply-btn");
      if (applyBtn) {
        applyBtn.addEventListener("click", () => {
          closeModal();
          showToast("Vendor portal onboarding initialized.");
        });
      }
    });
  }

  // Navbar Search & Bag button
  const searchBagBtn = document.getElementById("nav-search-bag-btn");
  if (searchBagBtn) {
    searchBagBtn.addEventListener("click", () => {
      const saved = getSavedStudios();
      openModal({
        eyebrow: "QUICK SEARCH & SAVED",
        title: "Browse & Saved Studios",
        html: `
          <p>You currently have <strong>${saved.length}</strong> saved studio(s).</p>
          <p>Jump to an occasion strip above or explore our featured Metro Manila photobooth crew.</p>
          <button type="button" class="modal-action-btn" id="modal-browse-studios-btn">
            Explore Featured Studios
          </button>
        `,
      });

      const browseBtn = document.getElementById("modal-browse-studios-btn");
      if (browseBtn) {
        browseBtn.addEventListener("click", () => {
          closeModal();
          document.getElementById("studios")?.scrollIntoView({ behavior: "smooth" });
        });
      }
    });
  }

  // Navbar Account button navigates to pages/auth/login.html via layout.js
})();
