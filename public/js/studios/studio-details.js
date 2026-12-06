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
  if (backBtn) {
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

  const favBtn = document.getElementById("sd-fav-btn");
  function updateFavBtnState(isSaved) {
    if (!favBtn) return;
    favBtn.classList.toggle("is-saved", isSaved);
    favBtn.setAttribute("aria-pressed", String(isSaved));
    favBtn.setAttribute("aria-label", isSaved ? "Remove studio from favorites" : "Save studio to favorites");
  }

  async function initStudioFavorite() {
    const idStr = String(resolvedStudioId);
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
    if (favBtn) {
      favBtn.addEventListener("click", async () => {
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
    }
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
  if (pkgPrev && packagesTrack) {
    pkgPrev.addEventListener("click", () => {
      packagesTrack.scrollBy({ left: -440, behavior: "smooth" });
    });
  }
  if (pkgNext && packagesTrack) {
    pkgNext.addEventListener("click", () => {
      packagesTrack.scrollBy({ left: 440, behavior: "smooth" });
    });
  }

  /* ------------------------------------------------------------------------
     2. Hydrate Studio Storefront from Backend (/api/v1/marketplace/studios/:id)
     ------------------------------------------------------------------------ */
  function renderStudioDetail(studio) {
    currentStudio = studio;
    document.title = `${studio.studio_name} — Flicksy Photobooth Rentals`;

    const ratingVal = Number(studio.average_rating || 0);
    const reviewCount = Number(studio.total_reviews || 0);
    const ratingText = reviewCount > 0 ? `${ratingVal.toFixed(1)} (${reviewCount})` : "5.0 (New)";

    setText("sd-studio-name", studio.studio_name);
    setText("sd-rating-text", ratingText);
    const starsEl = document.getElementById("sd-stars");
    if (starsEl) {
      const filledCount = reviewCount > 0 ? Math.round(ratingVal) : 5;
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
    } else if (studio.cover_photo_url) {
      bannerImages = [api.resolveAssetUrl(studio.cover_photo_url, "../../")];
    }
    setBanner(0);

    if (packagesTrack) {
      const pkgs = Array.isArray(studio.packages) ? studio.packages : [];
      packagesTrack.innerHTML = pkgs
        .map((pkg) => {
          const imgUrl = api.resolveAssetUrl(pkg.image_url || "assets/d0f7a.png", "../../");
          return `
            <a href="../packages/package-details.html?id=${pkg.package_id}" class="sd-pkg-card">
              <div class="sd-pkg-media">
                <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(pkg.name)}" />
              </div>
              <div class="sd-pkg-body">
                <div>
                  <h3 class="sd-pkg-name">${escapeHtml(pkg.name)}</h3>
                  <p class="sd-pkg-price">${formatPeso(pkg.price)}</p>
                </div>
                <p class="sd-pkg-desc">${escapeHtml(pkg.description || "")}</p>
              </div>
            </a>`;
        })
        .join("");
    }
  }

  async function loadStudioFromBackend() {
    if (!api) return;
    if (packagesTrack) {
      packagesTrack.setAttribute("aria-busy", "true");
      packagesTrack.innerHTML = `
        <div class="flicksy-loading-state" role="status" aria-live="polite" style="width:100%;">
          <div class="flicksy-loading-spinner" aria-hidden="true"></div>
          <p>Loading studio packages...</p>
        </div>`;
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
      const studioName = currentStudio?.studio_name || "this studio";
      const studioLocation = (currentStudio?.location || "METRO MANILA").toUpperCase();

      if (!api || !api.isAuthenticated()) {
        const nextPath = encodeURIComponent(window.location.pathname + window.location.search);
        openModal({
          eyebrow: "SIGN IN REQUIRED",
          title: `Message ${studioName}`,
          html: `
            <p>Please sign in as a client to send a direct message to <strong>${escapeHtml(studioName)}</strong>.</p>
            <a href="../auth/login.html?next=${nextPath}" class="modal-action-btn" style="text-align:center;">Sign In to Message</a>
          `,
        });
        return;
      }

      openModal({
        eyebrow: `DIRECT INQUIRY · ${studioLocation}`,
        title: `Message ${studioName}`,
        html: `
          <p>Ask about custom curtain colors, out-of-town transport fees, or date availability before booking.</p>
          <textarea id="sd-inquiry-msg" rows="4" style="width:100%;padding:12px;border:1px solid #5c0d10;border-radius:10px;font-family:inherit;font-size:15px;" placeholder="Hi ${escapeHtml(studioName)}, is our event date available?"></textarea>
          <button type="button" class="modal-action-btn" id="sd-send-msg-btn">Send Message</button>
        `,
      });

      const sendBtn = document.getElementById("sd-send-msg-btn");
      if (sendBtn) {
        sendBtn.addEventListener("click", async () => {
          const msgInput = document.getElementById("sd-inquiry-msg");
          const body = (msgInput?.value || "").trim();
          if (!body) {
            showToast("Please type a message first.");
            msgInput?.focus();
            return;
          }

          sendBtn.disabled = true;
          sendBtn.textContent = "Sending...";
          try {
            const convRes = await api.post("/conversations", {
              studio_id: currentStudio?.studio_id || resolvedStudioId,
            });
            const conversationId = convRes.data.conversation_id;
            await api.post(`/conversations/${conversationId}/messages`, { body });
            closeModal();
            showToast(`Message sent to ${studioName}!`);
          } catch (err) {
            showToast(err.message || "Failed to send message.");
            sendBtn.disabled = false;
            sendBtn.textContent = "Send Message";
          }
        });
      }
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

  const navCartBtn = document.getElementById("nav-search-bag-btn");
  if (navCartBtn) {
    navCartBtn.addEventListener("click", () => {
      let cart = [];
      try {
        cart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
      } catch {
        cart = [];
      }
      openModal({
        eyebrow: "BOOKING CART",
        title: `Saved Packages (${cart.length})`,
        html: `<p>You have <strong>${cart.length}</strong> package(s) in your booking cart.</p><a href="../packages/packages.html" class="modal-action-btn">Go to Packages</a>`,
      });
    });
  }

  loadStudioFromBackend();
})();
