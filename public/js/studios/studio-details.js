/* ==========================================================================
   Flicksy — Studio Storefront Page (Live Backend + In-Platform Messaging)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
  const api = window.FlicksyAPI;

  const SLUG_TO_ID = {
    pbj: 1,
    mvn: 2,
    flashbox: 3,
    selfiebooth: 4,
    goodtake: 5,
    fotografi: 6,
  };

  function formatPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString("en-PH")}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const params = new URLSearchParams(window.location.search);
  const rawId = params.get("id") || "1";
  const resolvedStudioId = SLUG_TO_ID[rawId.toLowerCase()] || Number(rawId) || 1;
  const SAVED_STORAGE_KEY = "flicksy_saved_studios";

  const backBtn = document.getElementById("sd-back-btn");
  function updateBackButton() {
    if (!backBtn) return;
    const labelEl = backBtn.querySelector("span");
    const isVendor = Boolean(api && api.isAuthenticated() && api.getUser()?.role === "vendor");
    if (isVendor) {
      backBtn.href = "../vendor/dashboard.html";
      if (labelEl) labelEl.textContent = "Back to Dashboard";
      return;
    }

    if (labelEl) labelEl.textContent = "Back to Studios";
    backBtn.href = "studios.html";
    try {
      const savedReturnUrl = sessionStorage.getItem("flicksy_studios_return_url");
      if (savedReturnUrl && savedReturnUrl.includes("studios.html")) {
        backBtn.href = savedReturnUrl;
      } else if (document.referrer && document.referrer.includes("studios.html")) {
        backBtn.href = document.referrer;
      }
    } catch {
      // Fallback to default studios.html
    }
  }
  updateBackButton();
  window.addEventListener("flicksy:auth-changed", updateBackButton);

  function getSavedStudios() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || "[]").map(String);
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

  const favBtns = [
    document.getElementById("sd-fav-btn"),
    document.getElementById("sd-mobile-fav-btn"),
  ].filter(Boolean);
  function isVendorAccount() {
    return Boolean(api && api.isAuthenticated() && api.getUser()?.role === "vendor");
  }

  function syncFavBtnVisibility() {
    const hide = isVendorAccount();
    favBtns.forEach((btn) => {
      btn.hidden = hide;
      if (hide) {
        btn.classList.remove("is-saved");
        btn.setAttribute("aria-pressed", "false");
      }
    });
  }

  function updateFavBtnState(isSaved) {
    favBtns.forEach((btn) => {
      btn.classList.toggle("is-saved", isSaved);
      btn.setAttribute("aria-pressed", String(isSaved));
      btn.setAttribute("aria-label", isSaved ? "Remove studio from favorites" : "Save studio to favorites");
    });
  }

  async function initStudioFavorite() {
    const idStr = String(resolvedStudioId);
    syncFavBtnVisibility();
    window.addEventListener("flicksy:auth-changed", syncFavBtnVisibility);

    if (!isVendorAccount()) {
      updateFavBtnState(getSavedStudios().includes(idStr));
      if (api && api.isAuthenticated()) {
        try {
          const res = await api.get("/users/favorites");
          const dbIds = (res.data || []).map((f) => String(f.studio_id));
          setSavedStudios(dbIds);
          updateFavBtnState(dbIds.includes(idStr));
        } catch {
          // Keep local state
        }
      }
    }

    favBtns.forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (isVendorAccount()) {
          syncFavBtnVisibility();
          return;
        }
        if (!api || !api.isAuthenticated()) {
          const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `../auth/login.html?next=${nextUrl}&reason=favorite`;
          return;
        }

        const saved = new Set(getSavedStudios());
        const willSave = !saved.has(idStr);
        if (willSave) saved.add(idStr);
        else saved.delete(idStr);
        setSavedStudios(Array.from(saved));
        updateFavBtnState(willSave);
        if (api && api.isAuthenticated() && resolvedStudioId > 0) {
          try {
            if (willSave) await api.post(`/users/favorites/${resolvedStudioId}`);
            else await api.delete(`/users/favorites/${resolvedStudioId}`);
          } catch {
            // Keep optimistic state
          }
        }
        showToast(willSave ? "Studio saved to your favorites!" : "Removed studio from saved list.");
      });
    });
  }
  initStudioFavorite();

  let currentStudio = null;
  let bannerImages = [];
  let bannerIndex = 0;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  /* ------------------------------------------------------------------------
     1. Banner Carousel & Packages Track Scroll
     ------------------------------------------------------------------------ */
  const bannerImg = document.getElementById("sd-banner-img");
  const bannerPrev = document.getElementById("sd-banner-prev");
  const bannerNext = document.getElementById("sd-banner-next");
  const packagesTrack = document.getElementById("sd-packages-track");

  function setBanner(index) {
    const total = bannerImages.length || 1;
    bannerIndex = ((index % total) + total) % total;
    if (bannerImg && bannerImages[bannerIndex]) {
      bannerImg.classList.remove("flicksy-skeleton");
      bannerImg.src = bannerImages[bannerIndex];
      bannerImg.alt = `${currentStudio?.studio_name || "Studio"} gallery photo ${bannerIndex + 1}`;
    }
  }

  if (bannerPrev) bannerPrev.addEventListener("click", () => setBanner(bannerIndex - 1));
  if (bannerNext) bannerNext.addEventListener("click", () => setBanner(bannerIndex + 1));

  const pkgPrev = document.getElementById("sd-pkg-prev");
  const pkgNext = document.getElementById("sd-pkg-next");
  const pkgNav = document.querySelector(".sd-pkg-nav");

  function getPkgScrollStep() {
    if (!packagesTrack) return 400;
    const firstCard = packagesTrack.querySelector(".sd-pkg-card");
    if (!firstCard) return Math.max(300, packagesTrack.clientWidth * 0.85);
    const gap = parseFloat(getComputedStyle(packagesTrack).gap) || 22;
    return firstCard.getBoundingClientRect().width + gap;
  }

  function updatePkgNavState() {
    if (!packagesTrack || !pkgPrev || !pkgNext) return;
    const maxScroll = Math.max(0, packagesTrack.scrollWidth - packagesTrack.clientWidth);
    const canScroll = maxScroll > 4;
    if (pkgNav) pkgNav.style.display = canScroll ? "inline-flex" : "none";
    pkgPrev.disabled = !canScroll || packagesTrack.scrollLeft <= 4;
    pkgNext.disabled = !canScroll || packagesTrack.scrollLeft >= maxScroll - 4;
  }

  if (pkgPrev && packagesTrack) {
    pkgPrev.addEventListener("click", () => {
      packagesTrack.scrollBy({ left: -getPkgScrollStep(), behavior: "smooth" });
    });
  }
  if (pkgNext && packagesTrack) {
    pkgNext.addEventListener("click", () => {
      packagesTrack.scrollBy({ left: getPkgScrollStep(), behavior: "smooth" });
    });
  }
  if (packagesTrack) {
    packagesTrack.addEventListener("scroll", updatePkgNavState, { passive: true });
    window.addEventListener("resize", updatePkgNavState);
  }

  /* ------------------------------------------------------------------------
     2. Hydrate Studio Storefront from Backend (/api/v1/marketplace/studios/:id)
     ------------------------------------------------------------------------ */
  function renderStudioDetail(studio) {
    currentStudio = studio;
    document.title = `${studio.studio_name} — Flicksy Photobooth Rentals`;

    const ratingVal = Number(studio.average_rating || 0);
    const reviewCount = Number(studio.total_reviews || 0);
    const ratingText = reviewCount > 0 ? `${ratingVal.toFixed(1)} (${reviewCount})` : "0.0 (0)";

    setText("sd-studio-name", studio.studio_name);
    setText("sd-rating-text", ratingText);
    const starsEl = document.getElementById("sd-stars");
    if (starsEl) {
      const filledCount = reviewCount > 0 ? Math.round(ratingVal) : 0;
      starsEl.innerHTML = [1, 2, 3, 4, 5]
        .map(
          (i) =>
            `<img src="${i <= filledCount ? "../../assets/09a90.svg" : "../../assets/c92a0.svg"}" alt="" width="22" height="22" />`
        )
        .join("");
    }
    setText("sd-location-text", studio.location || "Metro Manila");
    setText("sd-need-book", studio.book_ahead || "2 weeks");
    setText("sd-need-space", studio.space_needed || "8 x 8 ft");
    setText("sd-need-digital", studio.digital_delivery || "QR & online gallery");
    setText("sd-need-prints", studio.print_formats || "Photo strips");
    setText(
      "sd-addons-text",
      studio.addons_summary ||
        "Optional enhancements such as extra operating hours, custom decals, and guestbooks are available during package configuration."
    );
    setText(
      "sd-policy-text",
      studio.booking_policy ||
        "Zero upfront charge to submit a booking request. A 30% down payment is required only after the studio accepts your date."
    );

    const tagsEl = document.getElementById("sd-tags-row");
    if (tagsEl) {
      const cats = Array.isArray(studio.categories) ? studio.categories : [];
      tagsEl.innerHTML = cats.map((c) => `<span class="sd-tag">${escapeHtml(c.name)}</span>`).join("");
    }

    const portfolio = Array.isArray(studio.portfolio_images) ? studio.portfolio_images : [];
    if (portfolio.length > 0) {
      bannerImages = portfolio.map((img) => api.resolveAssetUrl(img.image_url, "../../"));
    } else if (studio.cover_photo_url || studio.logo_url) {
      bannerImages = [api.resolveAssetUrl(studio.cover_photo_url || studio.logo_url, "../../")];
    } else {
      bannerImages = ["../../assets/placeholder-image.webp"];
    }
    setBanner(0);

    if (packagesTrack) {
      const pkgs = Array.isArray(studio.packages) ? studio.packages : [];
      packagesTrack.innerHTML = pkgs
        .map((pkg) => {
          const imgUrl = api.resolveAssetUrl(pkg.image_url || "assets/d0f7a.webp", "../../");
          return `
            <a href="../packages/package-details.html?id=${pkg.package_id}" class="sd-pkg-card">
              <div class="sd-pkg-media">
                <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(pkg.name)}" loading="lazy" />
              </div>
              <div class="sd-pkg-body">
                <h3 class="sd-pkg-name">${escapeHtml(pkg.name)}</h3>
                <p class="sd-pkg-price">${formatPeso(pkg.price)}</p>
              </div>
            </a>`;
        })
        .join("");
      requestAnimationFrame(updatePkgNavState);
    }

    // QA-18 & QA-07: Render Photo Strips Showcase from studio.photostrip_templates
    const stripsGrid = document.getElementById("sd-strips-grid");
    const stripsSection = document.getElementById("sd-strips-section");
    if (stripsGrid) {
      const rawTemplates = Array.isArray(studio.photostrip_templates) ? studio.photostrip_templates : [];
      if (rawTemplates.length === 0) {
        stripsGrid.innerHTML = `<p class="sd-strips-empty">This studio has not uploaded sample photo strip templates yet. Message the studio for custom strip layouts.</p>`;
      } else {
        const isCustomTpl = (tpl) => /send.*direct.*message|custom\s*template/i.test(tpl.name || "");
        const customTemplates = rawTemplates.filter(isCustomTpl);
        const standardTemplates = rawTemplates.filter((tpl) => !isCustomTpl(tpl));
        const orderedTemplates = [...customTemplates, ...standardTemplates];

        stripsGrid.innerHTML = orderedTemplates
          .map((tpl) => {
            if (isCustomTpl(tpl)) {
              return `
                <button type="button" class="sd-strip-card sd-strip-card--custom" data-strip-custom="true">
                  <div class="sd-strip-media sd-strip-media--custom">
                    <span class="sd-strip-custom-cta">SEND DIRECT MESSAGE TO THE STUDIO</span>
                  </div>
                  <span class="sd-strip-name">Custom Template</span>
                </button>`;
            }
            const imgUrl = api.resolveAssetUrl(tpl.preview_url || "assets/placeholder-image.webp", "../../");
            return `
              <button type="button" class="sd-strip-card" data-strip-preview="${escapeHtml(imgUrl)}" data-strip-name="${escapeHtml(tpl.name)}">
                <div class="sd-strip-media">
                  <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(tpl.name)}" loading="lazy" />
                </div>
                <span class="sd-strip-name">${escapeHtml(tpl.name)}</span>
              </button>`;
          })
          .join("");

        stripsGrid.querySelectorAll("[data-strip-custom]").forEach((btn) => {
          btn.addEventListener("click", () => {
            if (msgStudioBtn) {
              msgStudioBtn.click();
            }
          });
        });

        stripsGrid.querySelectorAll("[data-strip-preview]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const src = btn.dataset.stripPreview;
            const name = btn.dataset.stripName || "Photo Strip Template";
            openModal({
              eyebrow: "PHOTO STRIP TEMPLATE",
              title: name,
              html: `<div class="sd-strip-lightbox"><img src="${escapeHtml(src)}" alt="${escapeHtml(name)}" /></div>`,
            });
          });
        });
      }
      if (stripsSection) stripsSection.hidden = false;
    }
  }

  async function loadStudioFromBackend() {
    if (!api) return;
    if (packagesTrack) {
      packagesTrack.setAttribute("aria-busy", "true");
      packagesTrack.innerHTML = window.FlicksySkeleton
        ? window.FlicksySkeleton.cards(3, { slide: true, label: "Loading studio packages..." })
        : "";
    }
    try {
      const res = await api.get(`/marketplace/studios/${resolvedStudioId}`);
      if (res.data) {
        if (packagesTrack) packagesTrack.setAttribute("aria-busy", "false");
        renderStudioDetail(res.data);
      }
    } catch (err) {
      setText("sd-studio-name", "Unable to load studio");
      if (packagesTrack) {
        packagesTrack.setAttribute("aria-busy", "false");
        packagesTrack.innerHTML = `
          <div class="flicksy-error-state" role="alert" style="width:100%;">
            <p>${escapeHtml(err.message || "Could not load studio details from server.")}</p>
            <button type="button" class="flicksy-retry-btn" id="sd-retry-btn">Try Again</button>
          </div>`;
        const retryBtn = document.getElementById("sd-retry-btn");
        if (retryBtn) retryBtn.addEventListener("click", loadStudioFromBackend);
      }
      showToast(err.message || "Could not load studio details from server.");
    }
  }

  /* ------------------------------------------------------------------------
     3. Toast, Modal & In-Platform Message Studio Action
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

  const messageBtn = document.getElementById("sd-message-btn");
  if (messageBtn) {
    messageBtn.addEventListener("click", () => {
      const studioId = Number(currentStudio?.studio_id || resolvedStudioId);
      const inboxTarget = `../client/messages.html?studio_id=${encodeURIComponent(String(studioId))}`;

      if (!api || !api.isAuthenticated()) {
        window.location.href = `../auth/login.html?next=${encodeURIComponent(inboxTarget)}&reason=message`;
        return;
      }

      const user = api.getUser ? api.getUser() : null;
      if (user && user.role === "vendor") {
        window.location.href = "../vendor/dashboard.html";
        return;
      }

      window.location.href = inboxTarget;
    });
  }

  const reportBtn = document.getElementById("sd-report-btn");
  if (reportBtn) {
    reportBtn.addEventListener("click", () => {
      const studioName = currentStudio?.studio_name || "this studio";
      const studioId = Number(currentStudio?.studio_id || resolvedStudioId);

      if (!api || !api.isAuthenticated()) {
        const nextPath = encodeURIComponent(window.location.pathname + window.location.search);
        openModal({
          eyebrow: "SIGN IN REQUIRED",
          title: `Report ${studioName}`,
          html: `
            <p>Please sign in to submit a moderation report for <strong>${escapeHtml(studioName)}</strong>.</p>
            <a href="../auth/login.html?next=${nextPath}" class="modal-action-btn" style="text-align:center;">Sign In to Report</a>
          `,
        });
        return;
      }

      openModal({
        eyebrow: "TRUST & SAFETY",
        title: `Report ${studioName}`,
        html: `
          <p>Let our HQ moderation team know if this listing violates Flicksy guidelines.</p>
          <textarea id="sd-report-reason" rows="4" style="width:100%;padding:12px;border:1px solid #5c0d10;border-radius:10px;font-family:inherit;font-size:15px;" placeholder="Describe the issue (e.g., misleading pricing, inappropriate images, unresponsive operator)..."></textarea>
          <input type="url" id="sd-report-evidence" style="width:100%;margin-top:10px;padding:10px 12px;border:1px solid rgba(92,13,16,0.35);border-radius:10px;font-family:inherit;font-size:14px;" placeholder="Optional screenshot or evidence URL (https://...)" />
          <button type="button" class="modal-action-btn" id="sd-submit-report-btn" style="margin-top:14px;">Submit Report</button>
        `,
      });

      const submitBtn = document.getElementById("sd-submit-report-btn");
      if (submitBtn) {
        submitBtn.addEventListener("click", async () => {
          const reasonInput = document.getElementById("sd-report-reason");
          const evidenceInput = document.getElementById("sd-report-evidence");
          const reason = (reasonInput?.value || "").trim();
          const evidence_url = (evidenceInput?.value || "").trim();

          if (!reason) {
            showToast("Please describe the reason for your report.");
            reasonInput?.focus();
            return;
          }

          submitBtn.disabled = true;
          submitBtn.textContent = "Submitting...";
          try {
            await api.post("/admin/reports/submit", {
              target_type: "studio",
              target_id: studioId,
              reason,
              evidence_url,
            });
            closeModal();
            showToast("Report submitted. Our moderation team will review it.");
          } catch (err) {
            showToast(err.message || "Failed to submit report.");
            submitBtn.disabled = false;
            submitBtn.textContent = "Submit Report";
          }
        });
      }
    });
  }

  loadStudioFromBackend();
})();
