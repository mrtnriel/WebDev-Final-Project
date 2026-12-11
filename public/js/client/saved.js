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

  function formatPeso(amount, { compact = true } = {}) {
    const num = Number(amount || 0);
    const hasCents = Math.round(num * 100) % 100 !== 0;
    const digits = compact && !hasCents ? 0 : 2;
    return `₱${num.toLocaleString("en-PH", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })}`;
  }

  function formatCompactArea(rawAreas) {
    const parts = String(rawAreas || "Metro Manila")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length <= 1) return parts[0] || "Metro Manila";
    return `${parts[0]} +${parts.length - 1}`;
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
        const ratingScore = Number(studioMeta?.average_rating || 5).toFixed(1);
        const reviewCount = Number(studioMeta?.total_reviews || 0);
        const reviewLabel = reviewCount > 0 ? `(${reviewCount})` : "(New)";
        const serviceAreas = studioMeta?.service_areas || pkg.studio_location || "Metro Manila";
        const areaShort = formatCompactArea(serviceAreas);
        const imgSrc = api.resolveAssetUrl(pkg.image_url || "assets/d0f7a.webp", "../../");
        const pkgName = pkg.package_name || pkg.name || "Photobooth Package";
        const studioName = pkg.studio_name || "Verified Studio";

        return `
          <article class="cp-fav-card" data-package-card="${pkg.package_id}">
            <button
              type="button"
              class="cp-fav-card__heart"
              data-unsave-package-id="${pkg.package_id}"
              aria-label="Remove ${escapeHtml(pkgName)} from favorites"
              title="Remove from favorites"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="var(--maroon-deep)" stroke="var(--maroon-deep)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
            </button>

            <a href="../packages/package-details.html?id=${pkg.package_id}" class="cp-fav-card__link">
              <div class="cp-fav-card__media">
                <img
                  src="${escapeHtml(imgSrc)}"
                  alt="${escapeHtml(pkgName)}"
                  class="cp-fav-card__img"
                  loading="lazy"
                />
              </div>

              <div class="cp-fav-card__body">
                <h2 class="cp-fav-card__title">${escapeHtml(pkgName)}</h2>
                <p class="cp-fav-card__sub" title="${escapeHtml(`${studioName} · ${serviceAreas}`)}">
                  ${escapeHtml(studioName)} · ${escapeHtml(areaShort)}
                </p>

                <div class="cp-fav-card__bottom">
                  <p class="cp-fav-card__price">${formatPeso(pkg.price)}</p>
                  <p class="cp-fav-card__rating" aria-label="${ratingScore} out of 5 stars">
                    <span class="cp-fav-card__star" aria-hidden="true">★</span>
                    <span class="cp-fav-card__score">${ratingScore}</span>
                    <span class="cp-fav-card__reviews">${reviewLabel}</span>
                  </p>
                </div>
              </div>
            </a>
          </article>`;
      })
      .join("");

    gridEl.querySelectorAll("[data-unsave-package-id]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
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
        const bgSrc = api.resolveAssetUrl(s.cover_photo_url || s.logo_url || "assets/placeholder-image.webp", "../../");
        const rating = Number(s.average_rating || 5).toFixed(1);

        return `
          <article class="cp-saved-card" data-studio-card="${s.studio_id}" role="link" tabindex="0">
            <img src="${escapeHtml(bgSrc)}" alt="${escapeHtml(s.studio_name)}" class="cp-saved-card__bg" loading="lazy" decoding="async" />
            <div class="cp-saved-card__scrim" aria-hidden="true"></div>

            <div class="cp-saved-card__top">
              <span class="cp-rating-badge">
                <img src="../../assets/57da6.svg" alt="" width="14" height="14" />
                <span>${rating}</span>
              </span>
              <button
                type="button"
                class="cp-heart-btn"
                data-unsave-id="${s.studio_id}"
                aria-label="Remove ${escapeHtml(s.studio_name)} from favorites"
                title="Remove from favorites"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="var(--maroon-deep)" stroke="var(--maroon-deep)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </button>
            </div>

            <div class="cp-saved-card__bottom">
              <span class="cp-saved-card__loc">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                </svg>
                <span>${escapeHtml(s.location || "Metro Manila")}</span>
              </span>
              <h2 class="cp-saved-card__name">${escapeHtml(s.studio_name)}</h2>
            </div>
          </article>`;
      })
      .join("");

    gridEl.querySelectorAll("[data-studio-card]").forEach((card) => {
      const sid = card.dataset.studioCard;
      const navigate = () => {
        window.location.href = `../studios/studio-details.html?id=${sid}`;
      };
      card.addEventListener("click", (e) => {
        if (e.target.closest("[data-unsave-id]")) return;
        navigate();
      });
      card.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.target.closest("[data-unsave-id]")) {
          e.preventDefault();
          navigate();
        }
      });
    });

    gridEl.querySelectorAll("[data-unsave-id]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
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

    if (user.role === "vendor") {
      window.location.replace("../vendor/dashboard.html");
      return;
    }

    if (user.role === "admin") {
      window.location.replace("../admin/dashboard.html");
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
