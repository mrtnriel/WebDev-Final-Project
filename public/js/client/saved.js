/* ==========================================================================
   Flicksy — Client Portal: 04 / Favorites (Packages & Studios)
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const LOCAL_SAVED_STUDIOS_KEY = "flicksy_saved_studios";
  const LOCAL_SAVED_PACKAGES_KEY = "flicksy_favorite_packages";

  const subtitleEl = document.getElementById("cs-subtitle");
  const tabsContainerEl = document.getElementById("cs-tabs");
  const gridEl = document.getElementById("cs-grid");
  const toastEl = document.getElementById("flicksy-toast");

  const VALID_TABS = ["packages", "studios"];
  const urlTab = new URLSearchParams(window.location.search).get("tab");
  let activeTab = VALID_TABS.includes(urlTab) ? urlTab : "packages";

  let toastTimer = null;
  let savedStudios = [];
  let savedPackages = [];
  let studiosById = {};

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3000);
  }

  function getLocalIds(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  function removeLocalId(key, id) {
    try {
      const next = getLocalIds(key).filter((item) => item !== String(id));
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function syncTabUI() {
    if (!tabsContainerEl) return;
    const counts = {
      packages: savedPackages.length,
      studios: savedStudios.length,
    };

    tabsContainerEl.querySelectorAll(".cp-bookings-tab").forEach((btn) => {
      const tabKey = btn.dataset.tab;
      const isActive = tabKey === activeTab;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");

      const countEl = btn.querySelector(`[data-tab-count="${tabKey}"]`);
      if (countEl) {
        const count = counts[tabKey] || 0;
        countEl.textContent = String(count);
        countEl.hidden = count === 0;
      }
    });

    if (gridEl) {
      gridEl.setAttribute("aria-labelledby", `tab-${activeTab}`);
    }
  }

  function setActiveTab(tabKey, updateUrl = true) {
    if (!VALID_TABS.includes(tabKey)) return;
    activeTab = tabKey;
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tabKey);
      window.history.replaceState({}, "", url.toString());
    }
    render();
  }

  if (tabsContainerEl) {
    const tabBtns = Array.from(tabsContainerEl.querySelectorAll(".cp-bookings-tab"));
    tabBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        setActiveTab(btn.dataset.tab);
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          const next = tabBtns[(idx + 1) % tabBtns.length];
          next.focus();
          setActiveTab(next.dataset.tab);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          const prev = tabBtns[(idx - 1 + tabBtns.length) % tabBtns.length];
          prev.focus();
          setActiveTab(prev.dataset.tab);
        }
      });
    });
  }

  function renderPackagesTab() {
    if (savedPackages.length === 0) {
      gridEl.innerHTML = `
        <div class="cp-empty-card" style="grid-column:1/-1;">
          <h3>No favorite packages yet</h3>
          <p>Tap <strong>Add to Favorites</strong> on any photobooth package to save it to your shortlist.</p>
          <a href="../packages/packages.html" class="cp-btn cp-btn--primary">Explore Packages</a>
        </div>`;
      return;
    }

    gridEl.innerHTML = savedPackages
      .map((pkg) => {
        const studioMeta = studiosById[pkg.studio_id] || null;
        const categories = Array.isArray(studioMeta?.categories)
          ? studioMeta.categories.map((c) => c.name || c)
          : ["Events"];
        const badgeText = categories.slice(0, 2).join(" / ") || "Events";
        const ratingScore = Number(studioMeta?.average_rating || 5).toFixed(1);
        const reviewCount = Number(studioMeta?.total_reviews || 0);
        const reviewLabel = reviewCount > 0 ? `(${reviewCount} Review${reviewCount === 1 ? "" : "s"})` : "(New)";
        const serviceAreas = studioMeta?.service_areas || pkg.studio_location || "Metro Manila";
        const imgSrc = api.resolveAssetUrl(pkg.image_url || "assets/d0f7a.png", "../../");
        const pkgName = pkg.package_name || pkg.name || "Photobooth Package";

        return `
          <article class="cp-saved-pkg-card" data-package-card="${pkg.package_id}">
            <div class="cp-saved-pkg-card__top">
              <span class="cp-saved-pkg-card__badge">${escapeHtml(badgeText)}</span>
              <p class="cp-saved-pkg-card__rating" aria-label="${ratingScore} out of 5 stars">
                <span class="cp-saved-pkg-card__star" aria-hidden="true">★</span>
                <span class="cp-saved-pkg-card__score">${ratingScore}</span>
                <span class="cp-saved-pkg-card__reviews">${reviewLabel}</span>
              </p>
            </div>

            <div class="cp-saved-pkg-card__media">
              <img
                src="${escapeHtml(imgSrc)}"
                alt="${escapeHtml(pkgName)}"
                class="cp-saved-pkg-card__img"
              />
              <button
                type="button"
                class="cp-heart-btn cp-saved-pkg-card__heart"
                data-unsave-package-id="${pkg.package_id}"
                aria-label="Remove ${escapeHtml(pkgName)} from favorites"
                title="Remove from favorites"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--gold)" stroke="var(--gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </button>
            </div>

            <h2 class="cp-saved-pkg-card__title">${escapeHtml(pkgName)}</h2>
            <p class="cp-saved-pkg-card__studio">${escapeHtml(pkg.studio_name || "Verified Studio")}</p>
            <p class="cp-saved-pkg-card__price">${formatPeso(pkg.price)}</p>
            <p class="cp-saved-pkg-card__desc">${escapeHtml(pkg.description || "Verified photobooth package on Flicksy.")}</p>
            <p class="cp-saved-pkg-card__area">Service Area: ${escapeHtml(serviceAreas)}</p>

            <div class="cp-saved-pkg-card__footer">
              <a href="../packages/package-details.html?id=${pkg.package_id}" class="cp-saved-pkg-card__cta">
                <span>Configure &amp; Book</span>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <path d="M3.75 9H14.25M14.25 9L9.75 4.5M14.25 9L9.75 13.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </a>
            </div>
          </article>`;
      })
      .join("");

    gridEl.querySelectorAll("[data-unsave-package-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pid = Number(btn.dataset.unsavePackageId);
        btn.disabled = true;
        try {
          await api.delete(`/users/favorites/packages/${pid}`).catch(() => {});
          removeLocalId(LOCAL_SAVED_PACKAGES_KEY, pid);
          savedPackages = savedPackages.filter((p) => Number(p.package_id) !== pid);
          render();
          showToast("Removed package from favorites.");
        } catch (err) {
          showToast(err.message || "Could not remove package.");
          btn.disabled = false;
        }
      });
    });
  }

  function renderStudiosTab() {
    if (savedStudios.length === 0) {
      gridEl.innerHTML = `
        <div class="cp-empty-card" style="grid-column:1/-1;">
          <h3>No favorite studios yet</h3>
          <p>Tap the heart icon on any studio in the directory to add it to your favorites.</p>
          <a href="../studios/studios.html" class="cp-btn cp-btn--primary">Explore Studios</a>
        </div>`;
      return;
    }

    gridEl.innerHTML = savedStudios
      .map((s) => {
        const bgSrc = api.resolveAssetUrl(s.cover_photo_url || s.logo_url || "assets/29cc6.png", "../../");
        const rating = Number(s.average_rating || 5).toFixed(1);
        const reviews = Number(s.total_reviews || 0);
        const tags = (s.categories || [])
          .slice(0, 4)
          .map((c) => `<span class="cp-saved-tag">${escapeHtml(c.name || c)}</span>`)
          .join("");

        return `
          <article class="cp-saved-card" data-studio-card="${s.studio_id}">
            <img src="${escapeHtml(bgSrc)}" alt="${escapeHtml(s.studio_name)}" class="cp-saved-card__bg" />
            <div class="cp-saved-card__scrim" aria-hidden="true"></div>

            <div class="cp-saved-card__top">
              <span class="cp-rating-badge">
                <span aria-hidden="true">★</span>
                <span>${rating} (${reviews})</span>
              </span>
              <button
                type="button"
                class="cp-heart-btn"
                data-unsave-id="${s.studio_id}"
                aria-label="Remove ${escapeHtml(s.studio_name)} from favorites"
                title="Remove from favorites"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--gold)" stroke="var(--gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </button>
            </div>

            <div class="cp-saved-card__bottom">
              <h2 class="cp-saved-card__name">${escapeHtml(s.studio_name)}</h2>
              ${tags ? `<div class="cp-saved-tags">${tags}</div>` : ""}
              <p class="cp-saved-card__desc">${escapeHtml(s.description || "Verified photobooth studio on Flicksy.")}</p>
              <span class="cp-saved-card__loc">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                </svg>
                <span>${escapeHtml(s.location || "Metro Manila")}</span>
              </span>
              <a href="../studios/studio-details.html?id=${s.studio_id}" class="cp-saved-card__cta">View Full Studio</a>
            </div>
          </article>`;
      })
      .join("");

    gridEl.querySelectorAll("[data-unsave-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sid = Number(btn.dataset.unsaveId);
        btn.disabled = true;
        try {
          await api.delete(`/users/favorites/${sid}`).catch(() => {});
          removeLocalId(LOCAL_SAVED_STUDIOS_KEY, sid);
          savedStudios = savedStudios.filter((s) => Number(s.studio_id) !== sid);
          render();
          showToast("Removed studio from favorites.");
        } catch (err) {
          showToast(err.message || "Could not remove studio.");
          btn.disabled = false;
        }
      });
    });
  }

  function render() {
    syncTabUI();

    const totalSaved = savedPackages.length + savedStudios.length;
    if (subtitleEl) {
      subtitleEl.textContent = `Your shortlist for the next big celebration · ${totalSaved} saved`;
    }

    if (activeTab === "studios") {
      renderStudiosTab();
    } else {
      renderPackagesTab();
    }
  }

  async function init() {
    if (!api || !api.isAuthenticated()) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`../auth/login.html?next=${next}`);
      return;
    }

    const user = await api.fetchMe();
    if (!user) {
      window.location.replace("../auth/login.html");
      return;
    }

    try {
      const [favStudiosRes, favPackagesRes, studiosRes, packagesRes] = await Promise.all([
        api.get("/users/favorites").catch(() => ({ data: [] })),
        api.get("/users/favorites/packages").catch(() => ({ data: [] })),
        api.get("/marketplace/studios?sort_by=rating"),
        api.get("/marketplace/packages").catch(() => ({ data: [] })),
      ]);

      const allStudios = Array.isArray(studiosRes.data) ? studiosRes.data : [];
      studiosById = {};
      allStudios.forEach((s) => {
        studiosById[s.studio_id] = s;
      });

      const dbStudioIds = new Set((favStudiosRes.data || []).map((f) => String(f.studio_id)));
      const localStudioIds = new Set(getLocalIds(LOCAL_SAVED_STUDIOS_KEY));
      savedStudios = allStudios.filter(
        (s) => dbStudioIds.has(String(s.studio_id)) || localStudioIds.has(String(s.studio_id))
      );

      const allPackages = Array.isArray(packagesRes.data) ? packagesRes.data : [];
      const dbPackageIds = new Set((favPackagesRes.data || []).map((f) => String(f.package_id)));
      const localPackageIds = new Set(getLocalIds(LOCAL_SAVED_PACKAGES_KEY));
      savedPackages = allPackages.filter(
        (p) => dbPackageIds.has(String(p.package_id)) || localPackageIds.has(String(p.package_id))
      );

      render();
    } catch (err) {
      gridEl.innerHTML = `
        <div class="cp-empty-card" style="grid-column:1/-1;">
          <h3>Unable to load favorites</h3>
          <p>${escapeHtml(err.message || "Please try again later.")}</p>
        </div>`;
    }
  }

  init();
})();
