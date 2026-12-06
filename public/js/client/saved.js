/* ==========================================================================
   Flicksy — Client Portal: 04 / Saved Studios
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const LOCAL_SAVED_KEY = "flicksy_saved_studios";
  const subtitleEl = document.getElementById("cs-subtitle");
  const gridEl = document.getElementById("cs-grid");
  const toastEl = document.getElementById("flicksy-toast");

  let toastTimer = null;
  let savedStudios = [];

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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

  function getLocalSavedIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_SAVED_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  function removeLocalSavedId(studioId) {
    try {
      const next = getLocalSavedIds().filter((id) => id !== String(studioId));
      localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }

  function render() {
    if (subtitleEl) {
      subtitleEl.textContent = `Your shortlist for the next big celebration · ${savedStudios.length} saved`;
    }

    if (savedStudios.length === 0) {
      gridEl.innerHTML = `
        <div class="cp-empty-card" style="grid-column:1/-1;">
          <h3>No saved studios yet</h3>
          <p>Tap the heart icon on any studio in the directory to build your shortlist.</p>
          <a href="../studios/studios.html" class="cp-btn cp-btn--primary cp-btn--pill">Explore Studios</a>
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
                aria-label="Remove ${escapeHtml(s.studio_name)} from saved studios"
                title="Remove from saved"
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
          removeLocalSavedId(sid);
          savedStudios = savedStudios.filter((s) => Number(s.studio_id) !== sid);
          render();
          showToast("Removed from saved studios.");
        } catch (err) {
          showToast(err.message || "Could not remove studio.");
          btn.disabled = false;
        }
      });
    });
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
      const [favRes, studiosRes] = await Promise.all([
        api.get("/users/favorites").catch(() => ({ data: [] })),
        api.get("/marketplace/studios?sort_by=rating"),
      ]);

      const allStudios = Array.isArray(studiosRes.data) ? studiosRes.data : [];
      const dbFavIds = new Set((favRes.data || []).map((f) => String(f.studio_id)));
      const localIds = new Set(getLocalSavedIds());

      savedStudios = allStudios.filter(
        (s) => dbFavIds.has(String(s.studio_id)) || localIds.has(String(s.studio_id))
      );

      render();
    } catch (err) {
      gridEl.innerHTML = `
        <div class="cp-empty-card" style="grid-column:1/-1;">
          <h3>Unable to load saved studios</h3>
          <p>${escapeHtml(err.message || "Please try again later.")}</p>
        </div>`;
    }
  }

  init();
})();
