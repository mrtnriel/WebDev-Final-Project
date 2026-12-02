/* ==========================================================================
   Flicksy — Landing Page Interactions & Responsive Stage Scaling
   ========================================================================== */

(function () {
  "use strict";

  const SAVED_STORAGE_KEY = "flicksy_saved_studios";

  const STUDIO_DATA = {
    "Photo Booth by PB&J": {
      rating: "5.0 (67)",
      location: "Metro Manila",
      startingPrice: "₱5,500",
      tags: ["Birthday", "Corporate", "Debut", "Wedding"],
      description:
        "Vintage-style booths for events, with unlimited sessions, printed matte strips and customizable curtains and frames.",
      inclusions: [
        "3-hour unlimited photo booth sessions",
        "Custom matte 2×6 photo strip layout",
        "Choice of velvet backdrop curtain & props",
        "On-site booth attendant & instant QR gallery",
      ],
    },
    "MVN Photostudio Photobooth": {
      rating: "5.0 (49)",
      location: "Metro Manila",
      startingPrice: "₱7,200",
      tags: ["Birthday", "Corporate", "Wedding"],
      description:
        "Classic, interactive and 360° photobooths for events, with custom print layouts and digital photo galleries to keep every captured moment close.",
      inclusions: [
        "3-hour classic or 360° interactive booth",
        "Studio-grade strobe lighting & DSLR capture",
        "Custom branded print templates",
        "Cloud digital gallery + instant AirDrop/QR",
      ],
    },
    "The Flashbox": {
      rating: "5.0 (34)",
      location: "Metro Manila",
      startingPrice: "₱8,500",
      tags: ["Wedding"],
      description:
        "Open-air and enclosed retro booths with custom photo strips, GIFs, boomerangs and instant digital sharing.",
      inclusions: [
        "4-hour enclosed retro wooden booth",
        "Unlimited matte strips + animated GIFs",
        "2 dedicated studio attendants",
        "2M COI liability coverage included",
      ],
    },
  };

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
     2. Mobile Navigation Toggle
     ------------------------------------------------------------------------ */
  const menuBtn = document.querySelector(".mobile-menu-btn");
  const navLinks = document.getElementById("primary-nav-links");

  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("is-open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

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

  const saveButtons = document.querySelectorAll(".save-studio-btn");
  const initialSaved = new Set(getSavedStudios());

  saveButtons.forEach((btn) => {
    const studioId = btn.dataset.studio;
    if (initialSaved.has(studioId)) {
      btn.classList.add("is-saved");
      btn.setAttribute("aria-pressed", "true");
    }

    btn.addEventListener("click", () => {
      const current = new Set(getSavedStudios());
      if (current.has(studioId)) {
        current.delete(studioId);
        btn.classList.remove("is-saved");
        btn.setAttribute("aria-pressed", "false");
        showToast("Removed studio from saved list.");
      } else {
        current.add(studioId);
        btn.classList.add("is-saved");
        btn.setAttribute("aria-pressed", "true");
        showToast("Studio saved to your favorites!");
      }
      setSavedStudios(Array.from(current));
    });
  });

  /* ------------------------------------------------------------------------
     5. Occasion Strip Filtering -> Studios Section
     ------------------------------------------------------------------------ */
  const occasionStrips = document.querySelectorAll(".occasion-strip");
  const studioCards = document.querySelectorAll(".studio-card");
  const viewAllStudiosLink = document.getElementById("view-all-studios-link");

  function filterStudiosByOccasion(occasion) {
    let visibleCount = 0;
    studioCards.forEach((card) => {
      const categories = (card.dataset.categories || "").split(",");
      const matches = !occasion || occasion === "Others" || categories.includes(occasion);
      card.style.display = matches ? "" : "none";
      if (matches) visibleCount += 1;
    });

    if (occasion) {
      showToast(`Showing ${visibleCount} studio(s) for ${occasion}`);
    }
  }

  occasionStrips.forEach((strip) => {
    strip.addEventListener("click", () => {
      const occasion = strip.dataset.occasion;
      filterStudiosByOccasion(occasion);
    });
  });

  if (viewAllStudiosLink) {
    viewAllStudiosLink.addEventListener("click", (e) => {
      e.preventDefault();
      filterStudiosByOccasion(null);
      showToast("Showing all featured studios.");
    });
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

  // Studio Quick View
  document.querySelectorAll(".studio-cta-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.dataset.studioName;
      const studio = STUDIO_DATA[name];
      if (!studio) return;

      const inclusionsHtml = studio.inclusions
        .map((item) => `<li>${item}</li>`)
        .join("");

      openModal({
        eyebrow: `${studio.location} · ★ ${studio.rating} · Starting at ${studio.startingPrice}`,
        title: name,
        html: `
          <p>${studio.description}</p>
          <div>
            <strong>Standardized Package Inclusions:</strong>
            <ul style="margin-top: 8px; padding-left: 20px; display: grid; gap: 6px;">
              ${inclusionsHtml}
            </ul>
          </div>
          <p style="font-size: 14px; color: #5c0d10;">
            Zero upfront charge to request a date hold. Pay the 30% downpayment only after the studio accepts.
          </p>
          <button type="button" class="modal-action-btn" id="modal-request-hold-btn">
            Request Date Hold
          </button>
        `,
      });

      const holdBtn = document.getElementById("modal-request-hold-btn");
      if (holdBtn) {
        holdBtn.addEventListener("click", () => {
          closeModal();
          showToast(`Hold request started for ${name}!`);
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

  // Navbar Account button
  const accountBtn = document.getElementById("nav-account-btn");
  if (accountBtn) {
    accountBtn.addEventListener("click", () => {
      openModal({
        eyebrow: "FLICKSY PORTAL",
        title: "Account & Persona Access",
        html: `
          <p>Sign in as a <strong>Client</strong>, <strong>Studio Vendor</strong>, or <strong>Platform Admin</strong> to test bookings, calendars, and split-payment receipts.</p>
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
})();
