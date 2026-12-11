/* ==========================================================================
   Flicksy — Live Photostrip Template Gallery
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const gridEl = document.getElementById("gal-grid");
  const searchInput = document.getElementById("gal-search");
  const studioFilter = document.getElementById("gal-studio-filter");

  let allTemplates = [];

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderTemplates() {
    if (!gridEl) return;
    const q = (searchInput?.value || "").trim().toLowerCase();
    const sid = studioFilter?.value || "";

    const filtered = allTemplates.filter((t) => {
      if (sid && String(t.studio_id) !== sid) return false;
      if (q && !(t.name || "").toLowerCase().includes(q) && !(t.studio_name || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      gridEl.innerHTML = `<div class="gal-empty">No matching photostrip templates found.</div>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map((t) => {
        const imgSrc = api.resolveAssetUrl(t.preview_url || "assets/5daf8.webp", "../../");
        const targetHref = t.package_id
          ? `../packages/package-details.html?id=${t.package_id}`
          : `../studios/studio-details.html?id=${t.studio_id}#packages`;
        return `
          <a href="${targetHref}" class="gal-masonry-item" aria-label="${escapeHtml(t.name)} photostrip template">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(t.name)} photostrip template" loading="lazy" />
          </a>`;
      })
      .join("");

    if (window.FlicksyMotion) {
      window.FlicksyMotion.staggerCards(gridEl, ".gal-masonry-item", { stepMs: 40, maxStagger: 10 });
    }
  }

  if (searchInput) searchInput.addEventListener("input", renderTemplates);
  if (studioFilter) studioFilter.addEventListener("change", renderTemplates);

  async function init() {
    if (!api) return;
    if (gridEl && window.FlicksySkeleton) {
      gridEl.setAttribute("aria-busy", "true");
      gridEl.innerHTML = window.FlicksySkeleton.cards(6, { label: "Loading photostrip templates..." });
    }
    try {
      const res = await api.get("/marketplace/templates");
      allTemplates = Array.isArray(res.data) ? res.data : [];
      if (gridEl) gridEl.setAttribute("aria-busy", "false");

      if (studioFilter) {
        const seen = new Map();
        allTemplates.forEach((t) => {
          if (t.studio_id && !seen.has(String(t.studio_id))) {
            seen.set(String(t.studio_id), t.studio_name || `Studio #${t.studio_id}`);
          }
        });
        seen.forEach((name, id) => {
          const opt = document.createElement("option");
          opt.value = id;
          opt.textContent = name;
          studioFilter.appendChild(opt);
        });
      }

      renderTemplates();
    } catch (err) {
      if (gridEl) {
        gridEl.innerHTML = `<div class="gal-empty">${escapeHtml(err.message || "Unable to load photostrip templates.")}</div>`;
      }
    }
  }

  init();
})();
