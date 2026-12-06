/* ==========================================================================
   Flicksy — Vendor Dashboard (Live Backend Integration)
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;

  const workspaceEl = document.getElementById("vd-workspace");

  const toastEl = document.getElementById("flicksy-toast");
  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  let toastTimer = null;
  let currentUser = null;
  let currentStudioId = null;
  let allBookings = [];
  let allPayments = [];
  let allPackages = [];
  let allAddons = [];
  let availabilityBlocks = [];
  let activeBookingFilter = "all";
  let bookingSearchQuery = "";
  let activeConversationId = null;

  // Calendar state
  const nowDate = new Date();
  let calYear = nowDate.getFullYear();
  let calMonth = nowDate.getMonth(); // 0-indexed
  let selectedCalDate = null;

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function formatPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function openModal({ eyebrow = "FLICKSY VENDOR", title = "Action", html = "" }) {
    if (!modalBackdrop) return;
    modalEyebrow.textContent = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    modalCloseBtn?.focus();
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

  function setLoading(el, label, variant = "rows") {
    if (!el) return;
    el.setAttribute("aria-busy", "true");
    const sk = window.FlicksySkeleton;
    if (!sk) return;
    if (variant === "cards" || el.id === "vd-templates-grid") {
      el.innerHTML = sk.cards(3, { compact: true, label });
    } else if (variant === "threads" || el.id === "vd-chat-threads") {
      el.innerHTML = sk.threads(3, label);
    } else if (variant === "chat" || el.id === "vd-chat-messages") {
      el.innerHTML = sk.chat(label);
    } else {
      const withThumb = el.id === "vd-packages-list";
      const count = el.id === "vd-addons-list" ? 2 : 3;
      el.innerHTML = sk.rows(count, { withThumb, label });
    }
  }

  function setError(el, message, retryFn) {
    if (!el) return;
    el.setAttribute("aria-busy", "false");
    const retryId = `retry-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    el.innerHTML = `
      <div class="flicksy-error-state" role="alert">
        <p>${escapeHtml(message)}</p>
        ${retryFn ? `<button type="button" class="flicksy-retry-btn" id="${retryId}">Try Again</button>` : ""}
      </div>`;
    if (retryFn) {
      const btn = document.getElementById(retryId);
      if (btn) btn.addEventListener("click", retryFn);
    }
  }

  /* ------------------------------------------------------------------------
     Logout -> Redirect to Dedicated Vendor Login Page
     ------------------------------------------------------------------------ */
  const logoutBtn = document.getElementById("vd-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (api) await api.logout();
      window.location.replace("login.html");
    });
  }

  /* ------------------------------------------------------------------------
     Sidebar Navigation, Breadcrumbs, Search & Mobile Drawer
     ------------------------------------------------------------------------ */
  const sidebarEl = document.getElementById("vd-sidebar");
  const sidebarBackdropEl = document.getElementById("vd-sidebar-backdrop");
  const mobileMenuBtn = document.getElementById("vd-mobile-menu-btn");
  const breadcrumbCurrentEl = document.getElementById("vd-breadcrumb-current");
  const pageTitleEl = document.getElementById("vd-page-title");
  const globalSearchInput = document.getElementById("vd-global-search");
  const primaryCtaBtn = document.getElementById("vd-primary-cta-btn");

  const tabBtns = Array.from(document.querySelectorAll(".vd-side-link[data-tab]"));
  const panels = Array.from(document.querySelectorAll(".vd-surface[data-panel]"));

  function closeMobileSidebar() {
    if (sidebarEl) sidebarEl.classList.remove("is-open");
    if (sidebarBackdropEl) sidebarBackdropEl.hidden = true;
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener("click", () => {
      const opening = !sidebarEl?.classList.contains("is-open");
      if (sidebarEl) sidebarEl.classList.toggle("is-open", opening);
      if (sidebarBackdropEl) sidebarBackdropEl.hidden = !opening;
    });
  }
  if (sidebarBackdropEl) {
    sidebarBackdropEl.addEventListener("click", closeMobileSidebar);
  }

  function activateTab(tabName) {
    let activeTitle = "Dashboard";
    tabBtns.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
      if (active && btn.dataset.title) {
        activeTitle = btn.dataset.title;
      }
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== tabName;
    });
    const kpiStrip = document.getElementById("vd-kpi-strip");
    if (kpiStrip) kpiStrip.hidden = tabName !== "bookings";
    const searchWrap = document.getElementById("vd-search-wrap");
    if (searchWrap) searchWrap.hidden = tabName !== "bookings";
    if (breadcrumbCurrentEl) breadcrumbCurrentEl.textContent = activeTitle;
    if (pageTitleEl) pageTitleEl.textContent = activeTitle;
    closeMobileSidebar();
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab));
  });

  if (globalSearchInput) {
    globalSearchInput.addEventListener("input", () => {
      bookingSearchQuery = globalSearchInput.value.trim().toLowerCase();
      renderBookingsList();
    });
  }

  /* ------------------------------------------------------------------------
     1. Bookings & 5-Step Operational Tracker
     ------------------------------------------------------------------------ */
  const bookingsListEl = document.getElementById("vd-bookings-list");
  const bookingFilterBtns = Array.from(document.querySelectorAll("#vd-booking-filters .vd-subtab"));

  bookingFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeBookingFilter = btn.dataset.status || "all";
      bookingFilterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      renderBookingsList();
    });
  });

  function getNextTrackerAction(status) {
    if (status === "confirmed") return { nextStage: "dispatched", label: "Mark Dispatched" };
    if (status === "dispatched") return { nextStage: "on_site", label: "Mark On-Site" };
    if (status === "on_site") return { nextStage: "completed", label: "Mark Completed" };
    return null;
  }

  function renderBookingsList() {
    if (!bookingsListEl) return;
    bookingsListEl.setAttribute("aria-busy", "false");

    const filtered = allBookings.filter((b) => {
      let statusOk = true;
      if (activeBookingFilter === "in_progress") {
        statusOk = b.status === "dispatched" || b.status === "on_site";
      } else if (activeBookingFilter !== "all") {
        statusOk = b.status === activeBookingFilter;
      }
      if (!statusOk) return false;

      if (!bookingSearchQuery) return true;
      const haystack = [
        b.booking_id,
        b.package_name,
        b.contact_name,
        b.client_name,
        b.event_location,
        b.event_type,
        b.event_date,
        b.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(bookingSearchQuery);
    });

    if (filtered.length === 0) {
      bookingsListEl.innerHTML = `<p class="vd-muted">No bookings found for this filter.</p>`;
      return;
    }

    bookingsListEl.innerHTML = filtered
      .map((b) => {
        const tracker = getNextTrackerAction(b.status);
        let actionsHtml = "";

        if (b.status === "pending") {
          actionsHtml = `
            <button type="button" class="vd-btn vd-btn--primary vd-btn--sm" data-action="accept" data-id="${b.booking_id}">Accept</button>
            <button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-action="decline" data-id="${b.booking_id}">Decline</button>`;
        } else if (tracker) {
          actionsHtml = `
            <button type="button" class="vd-btn vd-btn--primary vd-btn--sm" data-action="tracker" data-stage="${tracker.nextStage}" data-id="${b.booking_id}">
              ${tracker.label}
            </button>`;
        } else if (b.status === "approved") {
          actionsHtml = `<span class="vd-muted">Waiting for client's 30% downpayment</span>`;
        }

        return `
          <article class="vd-item-card">
            <div class="vd-item-main">
              <h3 class="vd-item-title">
                #${b.booking_id} · ${escapeHtml(b.package_name)}
                <span class="vd-badge vd-badge--${escapeHtml(b.status)}">${escapeHtml(b.status)}</span>
              </h3>
              <p class="vd-item-meta">
                <strong>Client:</strong> ${escapeHtml(b.contact_name || b.client_name)} (${escapeHtml(b.contact_email || b.client_email)})
                ${b.contact_phone ? ` · ${escapeHtml(b.contact_phone)}` : ""}<br />
                <strong>Event:</strong> ${escapeHtml(b.event_date)} at ${escapeHtml(b.event_time)}
                ${b.event_type ? ` (${escapeHtml(b.event_type)})` : ""} — ${escapeHtml(b.event_location)}<br />
                <strong>Total:</strong> ${formatPeso(b.total_amount)} · <strong>Payment:</strong> ${escapeHtml(b.payment_status)}
              </p>
            </div>
            <div class="vd-item-actions">${actionsHtml}</div>
          </article>`;
      })
      .join("");

    bookingsListEl.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.action;
        const id = Number(btn.dataset.id);
        btn.disabled = true;

        try {
          if (action === "accept") {
            await api.patch(`/bookings/${id}/accept`);
            showToast(`Booking #${id} accepted! Date locked & client notified.`);
          } else if (action === "decline") {
            await api.patch(`/bookings/${id}/decline`, { reason: "Unavailable on selected date" });
            showToast(`Booking #${id} declined.`);
          } else if (action === "tracker") {
            const nextStage = btn.dataset.stage;
            await api.patch(`/bookings/${id}/tracker`, { next_stage: nextStage });
            showToast(`Booking #${id} updated to '${nextStage}'.`);
          }
          await Promise.all([loadBookingsAndKpis(), loadAvailability()]);
        } catch (err) {
          showToast(err.message || "Action failed.");
          btn.disabled = false;
        }
      });
    });
  }

  async function loadBookingsAndKpis() {
    setLoading(bookingsListEl, "Loading studio bookings...");
    try {
      const [bookRes, payRes] = await Promise.all([
        api.get("/bookings"),
        api.get("/payments/history"),
      ]);
      allBookings = Array.isArray(bookRes.data) ? bookRes.data : [];
      allPayments = Array.isArray(payRes.data) ? payRes.data : [];
      const payments = allPayments;

      const pendingCount = allBookings.filter((b) => b.status === "pending").length;
      const activeCount = allBookings.filter((b) =>
        ["approved", "confirmed", "dispatched", "on_site"].includes(b.status)
      ).length;
      const completedCount = allBookings.filter((b) => b.status === "completed").length;
      const netEarnings = payments.reduce(
        (sum, p) => sum + Number(p.net_vendor_earnings || 0),
        0
      );

      document.getElementById("vd-kpi-pending").textContent = String(pendingCount);
      document.getElementById("vd-kpi-active").textContent = String(activeCount);
      document.getElementById("vd-kpi-completed").textContent = String(completedCount);
      document.getElementById("vd-kpi-earnings").textContent = formatPeso(netEarnings);

      const pendingBadge = document.getElementById("vd-nav-pending-badge");
      if (pendingBadge) {
        pendingBadge.textContent = String(pendingCount);
        pendingBadge.hidden = pendingCount === 0;
      }

      renderBookingsList();
      renderEarningsLedger();
    } catch (err) {
      setError(bookingsListEl, err.message || "Failed to load bookings.", loadBookingsAndKpis);
    }
  }

  /* ------------------------------------------------------------------------
     2. Packages & Add-ons CRUD
     ------------------------------------------------------------------------ */
  const packagesListEl = document.getElementById("vd-packages-list");
  const addonsListEl = document.getElementById("vd-addons-list");

  async function loadPackages() {
    setLoading(packagesListEl, "Loading packages...");
    try {
      const res = await api.get("/vendor/packages");
      const pkgs = (res.data || []).filter((p) => p.is_active !== false);
      allPackages = pkgs;
      packagesListEl.setAttribute("aria-busy", "false");

      if (pkgs.length === 0) {
        packagesListEl.innerHTML = `<p class="vd-muted">No active packages yet. Click "+ Add Package" to create one.</p>`;
        return;
      }

      packagesListEl.innerHTML = pkgs
        .map((p) => {
          const thumbSrc = api.resolveAssetUrl(p.image_url || "assets/e31f4.png", "../../");
          return `
          <article class="vd-item-card vd-pkg-card">
            <div class="vd-pkg-thumb">
              <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(p.name)}" loading="lazy" />
            </div>
            <div class="vd-item-main">
              <div class="vd-pkg-card-head">
                <h3 class="vd-item-title">${escapeHtml(p.name)}</h3>
                <span class="vd-pkg-price-pill">${formatPeso(p.price)}</span>
              </div>
              <p class="vd-item-meta"><strong>${p.duration_hours} hrs</strong> · ${escapeHtml(p.description || "No description provided.")}</p>
            </div>
            <div class="vd-item-actions">
              <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" data-edit-pkg="${p.package_id}">Edit</button>
              <button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-pkg="${p.package_id}">Deactivate</button>
            </div>
          </article>`;
        })
        .join("");

      packagesListEl.querySelectorAll("[data-edit-pkg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pkg = allPackages.find((x) => Number(x.package_id) === Number(btn.dataset.editPkg));
          if (pkg) openEditPackageModal(pkg);
        });
      });

      packagesListEl.querySelectorAll("[data-del-pkg]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await api.delete(`/vendor/packages/${btn.dataset.delPkg}`);
            showToast("Package deactivated.");
            await loadPackages();
          } catch (err) {
            showToast(err.message || "Could not deactivate package.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      setError(packagesListEl, err.message || "Failed to load packages.", loadPackages);
    }
  }

  const openAddPkgBtn = document.getElementById("vd-open-add-pkg-btn");
  function openNewPackageModal() {
    openModal({
      eyebrow: "NEW PACKAGE",
      title: "Create Photobooth Package",
      html: `
        <form id="vd-new-pkg-form" style="display:grid;gap:12px;">
          <input type="text" id="np-name" class="vd-input" placeholder="Package Name" required />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <input type="number" id="np-price" class="vd-input" placeholder="Price (₱)" min="500" step="100" required />
            <input type="number" id="np-hours" class="vd-input" placeholder="Duration (hrs)" min="1" max="12" value="3" required />
          </div>
          <textarea id="np-desc" class="vd-input" rows="2" placeholder="Short description"></textarea>
          <textarea id="np-inclusions" class="vd-input" rows="3" placeholder="Inclusions (one per line)" required></textarea>
          <label class="vd-field">
            <span>Package Photo (Optional)</span>
            <input type="file" id="np-file" class="vd-input" accept="image/*" />
          </label>
          <button type="submit" class="modal-action-btn" id="np-submit">Create Package</button>
        </form>
      `,
    });

    const form = document.getElementById("vd-new-pkg-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById("np-submit");
        submitBtn.disabled = true;
        submitBtn.textContent = "Creating...";
        try {
          const payload = {
            name: document.getElementById("np-name").value.trim(),
            price: Number(document.getElementById("np-price").value),
            duration_hours: Number(document.getElementById("np-hours").value),
            description: document.getElementById("np-desc").value.trim(),
            inclusions: document.getElementById("np-inclusions").value.trim(),
          };
          const fileInput = document.getElementById("np-file");
          if (fileInput?.files?.[0]) {
            const fd = new FormData();
            fd.append("file", fileInput.files[0]);
            const up = await api.post("/uploads/image", fd, true);
            if (up.data?.image_url) payload.image_url = up.data.image_url;
          }
          await api.post("/vendor/packages", payload);
          closeModal();
          showToast("Package created!");
          await loadPackages();
        } catch (err) {
          showToast(err.message || "Failed to create package.");
          submitBtn.disabled = false;
          submitBtn.textContent = "Create Package";
        }
      });
    }
  }

  function openEditPackageModal(pkg) {
    openModal({
      eyebrow: `EDIT PACKAGE #${pkg.package_id}`,
      title: `Edit ${pkg.name}`,
      html: `
        <form id="vd-edit-pkg-form" style="display:grid;gap:12px;">
          <input type="text" id="ep-name" class="vd-input" value="${escapeHtml(pkg.name)}" placeholder="Package Name" required />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <input type="number" id="ep-price" class="vd-input" value="${Number(pkg.price || 0)}" placeholder="Price (₱)" min="500" step="100" required />
            <input type="number" id="ep-hours" class="vd-input" value="${Number(pkg.duration_hours || 3)}" placeholder="Duration (hrs)" min="1" max="12" required />
          </div>
          <textarea id="ep-desc" class="vd-input" rows="2" placeholder="Short description">${escapeHtml(pkg.description || "")}</textarea>
          <textarea id="ep-inclusions" class="vd-input" rows="3" placeholder="Inclusions (one per line)" required>${escapeHtml(pkg.inclusions || "")}</textarea>
          <label class="vd-field">
            <span>Replace Package Photo (Optional)</span>
            <input type="file" id="ep-file" class="vd-input" accept="image/*" />
          </label>
          <button type="submit" class="modal-action-btn" id="ep-submit">Save Changes</button>
        </form>
      `,
    });

    const form = document.getElementById("vd-edit-pkg-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById("ep-submit");
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
        try {
          const payload = {
            name: document.getElementById("ep-name").value.trim(),
            price: Number(document.getElementById("ep-price").value),
            duration_hours: Number(document.getElementById("ep-hours").value),
            description: document.getElementById("ep-desc").value.trim(),
            inclusions: document.getElementById("ep-inclusions").value.trim(),
          };
          const fileInput = document.getElementById("ep-file");
          if (fileInput?.files?.[0]) {
            const fd = new FormData();
            fd.append("file", fileInput.files[0]);
            const up = await api.post("/uploads/image", fd, true);
            if (up.data?.image_url) payload.image_url = up.data.image_url;
          }
          await api.put(`/vendor/packages/${pkg.package_id}`, payload);
          closeModal();
          showToast("Package updated!");
          await loadPackages();
        } catch (err) {
          showToast(err.message || "Failed to update package.");
          submitBtn.disabled = false;
          submitBtn.textContent = "Save Changes";
        }
      });
    }
  }

  function openEditAddonModal(addon) {
    openModal({
      eyebrow: `EDIT ADD-ON #${addon.addon_id}`,
      title: `Edit ${addon.name}`,
      html: `
        <form id="vd-edit-addon-form" style="display:grid;gap:12px;">
          <input type="text" id="ea-name" class="vd-input" value="${escapeHtml(addon.name)}" placeholder="Add-on Name" required />
          <input type="number" id="ea-price" class="vd-input" value="${Number(addon.price || 0)}" placeholder="Price (₱)" min="0" step="50" required />
          <button type="submit" class="modal-action-btn" id="ea-submit">Save Changes</button>
        </form>
      `,
    });

    const form = document.getElementById("vd-edit-addon-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById("ea-submit");
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
        try {
          await api.put(`/vendor/addons/${addon.addon_id}`, {
            name: document.getElementById("ea-name").value.trim(),
            price: Number(document.getElementById("ea-price").value),
          });
          closeModal();
          showToast("Add-on updated!");
          await loadAddons();
        } catch (err) {
          showToast(err.message || "Failed to update add-on.");
          submitBtn.disabled = false;
          submitBtn.textContent = "Save Changes";
        }
      });
    }
  }

  if (openAddPkgBtn) openAddPkgBtn.addEventListener("click", openNewPackageModal);
  if (primaryCtaBtn) primaryCtaBtn.addEventListener("click", openNewPackageModal);

  async function loadAddons() {
    setLoading(addonsListEl, "Loading add-ons...");
    try {
      const res = await api.get("/vendor/addons");
      const addons = (res.data || []).filter((a) => a.is_active !== false);
      allAddons = addons;
      addonsListEl.setAttribute("aria-busy", "false");

      if (addons.length === 0) {
        addonsListEl.innerHTML = `<p class="vd-muted">No active add-ons yet.</p>`;
        return;
      }

      addonsListEl.innerHTML = addons
        .map(
          (a) => `
          <article class="vd-item-card vd-addon-item">
            <div class="vd-item-main">
              <h3 class="vd-addon-title">${escapeHtml(a.name)}</h3>
              <p class="vd-item-meta">+${formatPeso(a.price)}</p>
            </div>
            <div class="vd-item-actions">
              <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" data-edit-addon="${a.addon_id}">Edit</button>
              <button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-addon="${a.addon_id}">×</button>
            </div>
          </article>`
        )
        .join("");

      addonsListEl.querySelectorAll("[data-edit-addon]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const addon = allAddons.find((x) => Number(x.addon_id) === Number(btn.dataset.editAddon));
          if (addon) openEditAddonModal(addon);
        });
      });

      addonsListEl.querySelectorAll("[data-del-addon]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await api.delete(`/vendor/addons/${btn.dataset.delAddon}`);
            showToast("Add-on deactivated.");
            await loadAddons();
          } catch (err) {
            showToast(err.message || "Failed to remove add-on.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      setError(addonsListEl, err.message || "Failed to load add-ons.", loadAddons);
    }
  }

  const addonForm = document.getElementById("vd-addon-form");
  if (addonForm) {
    addonForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nameEl = document.getElementById("vd-addon-name");
      const priceEl = document.getElementById("vd-addon-price");
      try {
        await api.post("/vendor/addons", {
          name: nameEl.value.trim(),
          price: Number(priceEl.value),
        });
        addonForm.reset();
        showToast("Add-on added!");
        await loadAddons();
      } catch (err) {
        showToast(err.message || "Could not add add-on.");
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. Interactive Monthly Calendar Availability & Blackouts
     ------------------------------------------------------------------------ */
  const calGridEl = document.getElementById("vd-calendar-grid");
  const calMonthLabelEl = document.getElementById("vd-cal-month-label");
  const calSelectedBarEl = document.getElementById("vd-cal-selected-bar");
  const calSelectedDateEl = document.getElementById("vd-cal-selected-date");
  const calSelectedInfoEl = document.getElementById("vd-cal-selected-info");
  const calToggleBtn = document.getElementById("vd-cal-toggle-btn");
  const calPrevBtn = document.getElementById("vd-cal-prev");
  const calNextBtn = document.getElementById("vd-cal-next");
  const calTodayBtn = document.getElementById("vd-cal-today");

  function toIsoDate(y, mZeroIndexed, d) {
    return `${y}-${String(mZeroIndexed + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function updateSelectedDateDrawer(iso) {
    selectedCalDate = iso;
    if (!calSelectedBarEl) return;
    const entries = availabilityBlocks.filter((b) => String(b.date).slice(0, 10) === iso);
    const manualBlock = entries.find((e) => !e.booking_id);
    const bookedEntries = entries.filter((e) => e.booking_id);

    calSelectedBarEl.hidden = false;
    if (calSelectedDateEl) calSelectedDateEl.textContent = iso;
    document.getElementById("vd-block-date").value = iso;

    const reasonInput = document.getElementById("vd-block-reason");
    if (manualBlock) {
      calSelectedInfoEl.textContent = `Manual Blackout: ${manualBlock.reason || "Blocked by studio"}`;
      if (reasonInput) {
        reasonInput.value = manualBlock.reason || "";
        reasonInput.hidden = true;
      }
      if (calToggleBtn) calToggleBtn.textContent = "Unblock Date";
    } else if (bookedEntries.length > 0) {
      calSelectedInfoEl.textContent = bookedEntries
        .map((e) => e.reason || `Reserved for Booking #${e.booking_id}`)
        .join(" · ");
      if (reasonInput) {
        reasonInput.value = "";
        reasonInput.hidden = false;
      }
      if (calToggleBtn) calToggleBtn.textContent = "Add Manual Blackout";
    } else {
      calSelectedInfoEl.textContent = "Open date — available for client bookings.";
      if (reasonInput) {
        reasonInput.value = "";
        reasonInput.hidden = false;
      }
      if (calToggleBtn) calToggleBtn.textContent = "Block Date";
    }

    renderCalendarGrid();
  }

  function renderCalendarGrid() {
    if (!calGridEl) return;
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    if (calMonthLabelEl) calMonthLabelEl.textContent = `${monthNames[calMonth]} ${calYear}`;

    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayIso = toIsoDate(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());

    const byDate = {};
    availabilityBlocks.forEach((b) => {
      const key = String(b.date).slice(0, 10);
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push(b);
    });

    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(`<div class="vd-cal-cell vd-cal-cell--empty" aria-hidden="true"></div>`);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toIsoDate(calYear, calMonth, day);
      const entries = byDate[iso] || [];
      const hasManual = entries.some((e) => !e.booking_id);
      const bookedEntries = entries.filter((e) => e.booking_id);

      const classes = ["vd-cal-cell"];
      if (iso === todayIso) classes.push("is-today");
      if (iso === selectedCalDate) classes.push("is-selected");
      if (hasManual) classes.push("is-blocked");
      else if (bookedEntries.length > 0) classes.push("is-booked");

      const chips = [];
      bookedEntries.slice(0, 2).forEach((e) => {
        chips.push(`<span class="vd-cal-chip vd-cal-chip--booked">Booked #${e.booking_id}</span>`);
      });
      if (hasManual) {
        chips.push(`<span class="vd-cal-chip vd-cal-chip--blocked">Blackout</span>`);
      }

      cells.push(`
        <button type="button" class="${classes.join(" ")}" data-cal-date="${iso}" aria-label="${iso}">
          <span class="vd-cal-day-num">${day}</span>
          ${chips.join("")}
        </button>
      `);
    }

    calGridEl.innerHTML = cells.join("");
    calGridEl.querySelectorAll("[data-cal-date]").forEach((btn) => {
      btn.addEventListener("click", () => updateSelectedDateDrawer(btn.dataset.calDate));
    });
  }

  if (calPrevBtn) {
    calPrevBtn.addEventListener("click", () => {
      calMonth -= 1;
      if (calMonth < 0) {
        calMonth = 11;
        calYear -= 1;
      }
      renderCalendarGrid();
    });
  }
  if (calNextBtn) {
    calNextBtn.addEventListener("click", () => {
      calMonth += 1;
      if (calMonth > 11) {
        calMonth = 0;
        calYear += 1;
      }
      renderCalendarGrid();
    });
  }
  if (calTodayBtn) {
    calTodayBtn.addEventListener("click", () => {
      calYear = nowDate.getFullYear();
      calMonth = nowDate.getMonth();
      renderCalendarGrid();
    });
  }

  async function loadAvailability() {
    try {
      const res = await api.get("/vendor/availability");
      availabilityBlocks = Array.isArray(res.data) ? res.data : [];
      renderCalendarGrid();
      if (selectedCalDate) {
        updateSelectedDateDrawer(selectedCalDate);
      }
    } catch (err) {
      showToast(err.message || "Failed to load availability.");
    }
  }

  const blockForm = document.getElementById("vd-block-date-form");
  if (blockForm) {
    blockForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const dateVal = document.getElementById("vd-block-date").value;
      const reasonVal = document.getElementById("vd-block-reason").value.trim() || "Manual vendor blackout";
      if (!dateVal) return;
      try {
        const res = await api.post("/vendor/availability/toggle-block", {
          date: dateVal,
          reason: reasonVal,
        });
        showToast(res.message || "Calendar updated.");
        await loadAvailability();
      } catch (err) {
        showToast(err.message || "Could not update calendar.");
      }
    });
  }

  /* ------------------------------------------------------------------------
     3b. Photostrip Templates CRUD
     ------------------------------------------------------------------------ */
  const templatesGridEl = document.getElementById("vd-templates-grid");
  const templateForm = document.getElementById("vd-template-form");

  async function loadTemplates() {
    if (!templatesGridEl) return;
    setLoading(templatesGridEl, "Loading templates...");
    try {
      const res = await api.get("/vendor/templates");
      const list = (res.data || []).filter((t) => t.is_active !== false);
      templatesGridEl.setAttribute("aria-busy", "false");

      if (list.length === 0) {
        templatesGridEl.innerHTML = `<p class="vd-muted">No active photostrip templates yet. Upload one above!</p>`;
        return;
      }

      templatesGridEl.innerHTML = list
        .map((t) => {
          const src = api.resolveAssetUrl(t.preview_url || "assets/5daf8.png", "../../");
          return `
            <article class="vd-tpl-card">
              <div class="vd-tpl-card__media">
                <img src="${escapeHtml(src)}" alt="${escapeHtml(t.name)}" />
              </div>
              <div class="vd-tpl-card__body">
                <strong style="font-size:14px;">${escapeHtml(t.name)}</strong>
                <button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-tpl="${t.template_id}">Remove</button>
              </div>
            </article>`;
        })
        .join("");

      templatesGridEl.querySelectorAll("[data-del-tpl]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await api.delete(`/vendor/templates/${btn.dataset.delTpl}`);
            showToast("Template removed.");
            await loadTemplates();
          } catch (err) {
            showToast(err.message || "Failed to remove template.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      setError(templatesGridEl, err.message || "Failed to load templates.", loadTemplates);
    }
  }

  if (templateForm) {
    templateForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nameVal = document.getElementById("vd-tpl-name").value.trim();
      const fileEl = document.getElementById("vd-tpl-file");
      const submitBtn = document.getElementById("vd-tpl-submit");
      if (!nameVal || !fileEl?.files?.[0]) {
        showToast("Please provide a template name and image file.");
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = "Uploading...";
      try {
        const fd = new FormData();
        fd.append("file", fileEl.files[0]);
        fd.append("folder", "flicksy/templates");
        const up = await api.post("/uploads/image", fd, true);
        await api.post("/vendor/templates", {
          name: nameVal,
          preview_url: up.data.image_url,
        });
        templateForm.reset();
        showToast("Photostrip template uploaded!");
        await loadTemplates();
      } catch (err) {
        showToast(err.message || "Failed to upload template.");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Upload Template";
      }
    });
  }

  /* ------------------------------------------------------------------------
     3c. 90/10 Direct Split Earnings Ledger & Verified Reviews
     ------------------------------------------------------------------------ */
  function renderEarningsLedger() {
    const grossEl = document.getElementById("vd-earn-gross");
    const feeEl = document.getElementById("vd-earn-fee");
    const netEl = document.getElementById("vd-earn-net");
    const tbody = document.getElementById("vd-ledger-tbody");
    if (!tbody) return;

    const settled = allPayments.filter((p) => p.payment_status === "completed");
    const totalGross = settled.reduce((s, p) => s + Number(p.amount || 0), 0);
    const totalFee = settled.reduce((s, p) => s + Number(p.commission_amount || 0), 0);
    const totalNet = settled.reduce((s, p) => s + Number(p.net_vendor_earnings || 0), 0);

    if (grossEl) grossEl.textContent = formatPeso(totalGross);
    if (feeEl) feeEl.textContent = formatPeso(totalFee);
    if (netEl) netEl.textContent = formatPeso(totalNet);

    if (allPayments.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="vd-muted">No settled payments yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = allPayments
      .map(
        (p) => `
        <tr>
          <td>
            <strong>Booking #${p.booking_id}</strong>
            <div class="vd-item-meta">${escapeHtml(p.reference_number || "—")}</div>
          </td>
          <td>${escapeHtml(p.event_date || "—")}</td>
          <td>${escapeHtml(p.payment_method || "—")}</td>
          <td>${formatPeso(p.amount)}</td>
          <td>-${formatPeso(p.commission_amount)}</td>
          <td><strong>${formatPeso(p.net_vendor_earnings)}</strong></td>
          <td><span class="vd-badge vd-badge--confirmed">${escapeHtml(p.settlement_status || p.payment_status || "settled")}</span></td>
        </tr>`
      )
      .join("");
  }

  async function loadStudioReviews() {
    const listEl = document.getElementById("vd-reviews-list");
    if (!listEl || !currentStudioId) return;
    try {
      const res = await api.get(`/reviews/studio/${currentStudioId}`);
      const reviews = Array.isArray(res.data) ? res.data : [];

      if (reviews.length === 0) {
        listEl.innerHTML = `<p class="vd-muted">No verified client reviews yet.</p>`;
        return;
      }

      listEl.innerHTML = reviews
        .map(
          (r) => `
          <article class="vd-item-card" style="flex-direction:column;align-items:stretch;">
            <div class="vd-item-main">
              <h3 class="vd-item-title">
                ${escapeHtml(r.client_name || "Verified Client")} · ${"★".repeat(Number(r.rating || 5))} (${Number(r.rating || 5).toFixed(1)})
              </h3>
              <p class="vd-item-meta">${escapeHtml(r.comment || "")}</p>
              ${
                r.vendor_reply
                  ? `<p class="vd-item-meta" style="margin-top:8px;padding-left:10px;border-left:3px solid var(--maroon-deep);"><strong>Your Reply:</strong> ${escapeHtml(r.vendor_reply)}</p>`
                  : `<form class="vd-inline-form" style="margin-top:10px;" data-reply-form="${r.review_id}">
                      <input type="text" class="vd-input" placeholder="Write a public reply to this review..." required />
                      <button type="submit" class="vd-btn vd-btn--primary vd-btn--sm">Post Reply</button>
                    </form>`
              }
            </div>
          </article>`
        )
        .join("");

      listEl.querySelectorAll("[data-reply-form]").forEach((form) => {
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const rid = Number(form.dataset.replyForm);
          const input = form.querySelector("input");
          const btn = form.querySelector("button");
          const reply = (input?.value || "").trim();
          if (!reply) return;
          btn.disabled = true;
          btn.textContent = "Posting...";
          try {
            await api.post(`/reviews/${rid}/reply`, { reply });
            showToast("Public reply posted!");
            await loadStudioReviews();
          } catch (err) {
            showToast(err.message || "Failed to post reply.");
            btn.disabled = false;
            btn.textContent = "Post Reply";
          }
        });
      });
    } catch (err) {
      listEl.innerHTML = `<p class="vd-muted">${escapeHtml(err.message || "Could not load reviews.")}</p>`;
    }
  }

  /* ------------------------------------------------------------------------
     4. Client Inbox (Conversations & Messages)
     ------------------------------------------------------------------------ */
  const chatThreadsEl = document.getElementById("vd-chat-threads");
  const chatHeaderEl = document.getElementById("vd-chat-header");
  const chatMessagesEl = document.getElementById("vd-chat-messages");
  const chatFormEl = document.getElementById("vd-chat-form");
  const chatInputEl = document.getElementById("vd-chat-input");

  async function loadConversationMessages(convId, clientName) {
    activeConversationId = convId;
    if (chatHeaderEl) chatHeaderEl.textContent = `Conversation with ${clientName}`;
    if (chatFormEl) chatFormEl.hidden = false;
    setLoading(chatMessagesEl, "Loading messages...");

    try {
      const res = await api.get(`/conversations/${convId}/messages`);
      const msgs = Array.isArray(res.data) ? res.data : [];
      chatMessagesEl.setAttribute("aria-busy", "false");

      if (msgs.length === 0) {
        chatMessagesEl.innerHTML = `<p class="vd-muted">No messages yet.</p>`;
        return;
      }

      chatMessagesEl.innerHTML = msgs
        .map((m) => {
          const isMine = Number(m.sender_id) === Number(currentUser?.user_id);
          return `<div class="vd-msg-bubble${isMine ? " vd-msg-bubble--mine" : ""}">${escapeHtml(m.body)}</div>`;
        })
        .join("");
      chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    } catch (err) {
      setError(chatMessagesEl, err.message || "Failed to load messages.");
    }
  }

  async function loadConversations() {
    setLoading(chatThreadsEl, "Loading inbox...");
    try {
      const res = await api.get("/conversations");
      const threads = Array.isArray(res.data) ? res.data : [];
      chatThreadsEl.setAttribute("aria-busy", "false");

      if (threads.length === 0) {
        chatThreadsEl.innerHTML = `<p class="vd-muted">No client messages yet.</p>`;
        return;
      }

      chatThreadsEl.innerHTML = threads
        .map(
          (t) => `
          <button type="button" class="vd-thread-btn${t.conversation_id === activeConversationId ? " is-active" : ""}" data-conv-id="${t.conversation_id}" data-client-name="${escapeHtml(t.client_name)}">
            <strong>${escapeHtml(t.client_name)}</strong>
            <div class="vd-item-meta">${escapeHtml(t.last_message || "New inquiry")}</div>
          </button>`
        )
        .join("");

      chatThreadsEl.querySelectorAll("[data-conv-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          chatThreadsEl.querySelectorAll(".vd-thread-btn").forEach((b) => b.classList.remove("is-active"));
          btn.classList.add("is-active");
          loadConversationMessages(Number(btn.dataset.convId), btn.dataset.clientName);
        });
      });
    } catch (err) {
      setError(chatThreadsEl, err.message || "Failed to load conversations.", loadConversations);
    }
  }

  if (chatFormEl) {
    chatFormEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = (chatInputEl?.value || "").trim();
      if (!body || !activeConversationId) return;
      try {
        await api.post(`/conversations/${activeConversationId}/messages`, { body });
        chatInputEl.value = "";
        await loadConversationMessages(activeConversationId, chatHeaderEl.textContent.replace("Conversation with ", ""));
      } catch (err) {
        showToast(err.message || "Failed to send reply.");
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Studio Profile Settings & KYC Status
     ------------------------------------------------------------------------ */
  const studioFormEl = document.getElementById("vd-studio-form");
  const kycListEl = document.getElementById("vd-kyc-list");

  async function loadStudioProfileAndKyc() {
    try {
      const [studioRes, kycRes] = await Promise.all([
        api.get("/vendor/studio"),
        api.get("/vendor/verification"),
      ]);
      const s = studioRes.data;
      if (s) {
        currentStudioId = s.studio_id;
        const headingEl = document.getElementById("vd-studio-heading");
        if (headingEl) headingEl.textContent = s.studio_name;
        const sideStudioName = document.getElementById("vd-sidebar-studio-name");
        if (sideStudioName) sideStudioName.textContent = s.studio_name;
        document.getElementById("vd-studio-meta").textContent = `${s.location || "Metro Manila"} · Status: ${s.status}`;
        const linkEl = document.getElementById("vd-view-storefront-link");
        if (linkEl) linkEl.href = `../studios/studio-details.html?id=${s.studio_id}`;

        document.getElementById("vd-set-name").value = s.studio_name || "";
        document.getElementById("vd-set-location").value = s.location || "";
        document.getElementById("vd-set-desc").value = s.description || "";
        document.getElementById("vd-set-areas").value = s.service_areas || "";
        document.getElementById("vd-set-hours").value = s.operating_hours || "";
        document.getElementById("vd-set-contact").value = s.contact_info || "";
        document.getElementById("vd-set-travel").value = Number(s.travel_fee || 0);
        document.getElementById("vd-set-capacity").value = Number(s.max_bookings_per_day || 1);
        loadPortfolioGallery(s.studio_id);
      }

      const kycItems = Array.isArray(kycRes.data) ? kycRes.data : [];
      if (kycItems.length === 0) {
        kycListEl.innerHTML = `<p class="vd-muted">No KYC submissions found yet.</p>`;
      } else {
        kycListEl.innerHTML = kycItems
          .map(
            (k) => `
            <article class="vd-item-card">
              <div class="vd-item-main">
                <h3 class="vd-item-title">
                  ${escapeHtml(k.business_name)}
                  <span class="vd-badge vd-badge--${escapeHtml(k.status)}">${escapeHtml(k.status)}</span>
                </h3>
                <p class="vd-item-meta">${escapeHtml(k.business_info || "")}</p>
                ${k.admin_remarks ? `<p class="vd-item-meta"><strong>Admin Remarks:</strong> ${escapeHtml(k.admin_remarks)}</p>` : ""}
              </div>
            </article>`
          )
          .join("");
      }
    } catch (err) {
      showToast(err.message || "Failed to load studio profile.");
    }
  }

  if (studioFormEl) {
    studioFormEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById("vd-save-studio-btn");
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
      try {
        await api.put("/vendor/studio", {
          studio_name: document.getElementById("vd-set-name").value.trim(),
          location: document.getElementById("vd-set-location").value.trim(),
          description: document.getElementById("vd-set-desc").value.trim(),
          service_areas: document.getElementById("vd-set-areas").value.trim(),
          operating_hours: document.getElementById("vd-set-hours").value.trim(),
          contact_info: document.getElementById("vd-set-contact").value.trim(),
          travel_fee: Number(document.getElementById("vd-set-travel").value || 0),
          max_bookings_per_day: Number(document.getElementById("vd-set-capacity").value || 1),
        });
        showToast("Studio profile saved!");
        await loadStudioProfileAndKyc();
      } catch (err) {
        showToast(err.message || "Failed to save studio settings.");
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Studio Settings";
      }
    });
  }

  // Cloudinary Media Uploads (Logo, Cover, Portfolio) & KYC Submission
  const uploadLogoBtn = document.getElementById("vd-upload-logo-btn");
  if (uploadLogoBtn) {
    uploadLogoBtn.addEventListener("click", async () => {
      const file = document.getElementById("vd-logo-file")?.files?.[0];
      if (!file) return showToast("Please choose a logo image first.");
      uploadLogoBtn.disabled = true;
      uploadLogoBtn.textContent = "Uploading...";
      try {
        const fd = new FormData();
        fd.append("file", file);
        const up = await api.post("/uploads/image", fd, true);
        await api.put("/vendor/studio", { logo_url: up.data.image_url });
        showToast("Studio logo updated!");
      } catch (err) {
        showToast(err.message || "Logo upload failed.");
      } finally {
        uploadLogoBtn.disabled = false;
        uploadLogoBtn.textContent = "Upload Logo";
      }
    });
  }

  const uploadCoverBtn = document.getElementById("vd-upload-cover-btn");
  if (uploadCoverBtn) {
    uploadCoverBtn.addEventListener("click", async () => {
      const file = document.getElementById("vd-cover-file")?.files?.[0];
      if (!file) return showToast("Please choose a cover photo first.");
      uploadCoverBtn.disabled = true;
      uploadCoverBtn.textContent = "Uploading...";
      try {
        const fd = new FormData();
        fd.append("file", file);
        const up = await api.post("/uploads/image", fd, true);
        await api.put("/vendor/studio", { cover_photo_url: up.data.image_url });
        showToast("Studio cover photo updated!");
      } catch (err) {
        showToast(err.message || "Cover upload failed.");
      } finally {
        uploadCoverBtn.disabled = false;
        uploadCoverBtn.textContent = "Upload Cover";
      }
    });
  }

  const portfolioGalleryEl = document.getElementById("vd-portfolio-gallery");

  async function loadPortfolioGallery(studioId) {
    if (!portfolioGalleryEl || !studioId) return;
    try {
      const detailRes = await api.get(`/marketplace/studios/${studioId}`);
      const items = Array.isArray(detailRes.data?.portfolio) ? detailRes.data.portfolio : [];
      if (items.length === 0) {
        portfolioGalleryEl.innerHTML = `<p class="vd-muted" style="grid-column:1/-1;margin:0;">No portfolio photos uploaded yet.</p>`;
        return;
      }
      portfolioGalleryEl.innerHTML = items
        .map((img) => {
          const src = api.resolveAssetUrl(img.image_url, "../../");
          const canDelete = Boolean(img.public_id);
          return `
            <div style="position:relative;border:1px solid rgba(92,13,16,0.14);border-radius:10px;overflow:hidden;background:#faf7f5;">
              <img src="${escapeHtml(src)}" alt="Portfolio photo" style="width:100%;height:84px;object-fit:cover;display:block;" />
              ${
                canDelete
                  ? `<button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-public-id="${escapeHtml(img.public_id)}" style="width:100%;border-radius:0;padding:4px 6px;font-size:11px;">Remove</button>`
                  : `<span style="display:block;text-align:center;font-size:11px;color:#7a5a5b;padding:4px;">Seeded</span>`
              }
            </div>`;
        })
        .join("");

      portfolioGalleryEl.querySelectorAll("[data-del-public-id]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const publicId = btn.dataset.delPublicId;
          if (!publicId || !window.confirm("Delete this photo from Cloudinary and your studio portfolio?")) return;
          btn.disabled = true;
          btn.textContent = "Deleting...";
          try {
            await api.delete("/uploads/image", { public_id: publicId });
            showToast("Portfolio photo deleted from Cloudinary.");
            await loadPortfolioGallery(studioId);
          } catch (err) {
            showToast(err.message || "Failed to delete photo.");
            btn.disabled = false;
            btn.textContent = "Remove";
          }
        });
      });
    } catch {
      portfolioGalleryEl.innerHTML = "";
    }
  }

  const uploadPortfolioBtn = document.getElementById("vd-upload-portfolio-btn");
  if (uploadPortfolioBtn) {
    uploadPortfolioBtn.addEventListener("click", async () => {
      const files = document.getElementById("vd-portfolio-files")?.files;
      if (!files || files.length === 0) return showToast("Please select one or more portfolio images.");
      uploadPortfolioBtn.disabled = true;
      uploadPortfolioBtn.textContent = "Uploading...";
      try {
        const fd = new FormData();
        Array.from(files).forEach((f) => fd.append("files", f));
        const res = await api.post("/uploads/portfolio", fd, true);
        showToast(`Uploaded ${res.data?.uploaded_count || files.length} portfolio photo(s)!`);
        if (currentStudioId) await loadPortfolioGallery(currentStudioId);
      } catch (err) {
        showToast(err.message || "Portfolio upload failed.");
      } finally {
        uploadPortfolioBtn.disabled = false;
        uploadPortfolioBtn.textContent = "Upload to Portfolio";
      }
    });
  }

  const kycSubmitForm = document.getElementById("vd-kyc-submit-form");
  if (kycSubmitForm) {
    kycSubmitForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const bizName = document.getElementById("vd-kyc-biz-name").value.trim();
      const bizInfo = document.getElementById("vd-kyc-biz-info").value.trim();
      const docFile = document.getElementById("vd-kyc-doc-file")?.files?.[0];
      const btn = document.getElementById("vd-kyc-submit-btn");
      btn.disabled = true;
      btn.textContent = "Submitting KYC...";
      try {
        const documents = [];
        if (docFile) {
          const fd = new FormData();
          fd.append("file", docFile);
          fd.append("document_type", "business_permit_or_coi");
          const up = await api.post("/uploads/document", fd, true);
          if (up.data?.document_url) {
            documents.push({
              document_type: up.data.document_type || "business_permit_or_coi",
              file_url: up.data.document_url,
            });
          }
        }
        await api.post("/vendor/verification", {
          business_name: bizName,
          business_info: bizInfo,
          documents,
        });
        kycSubmitForm.reset();
        showToast("KYC verification submitted for HQ Admin review!");
        await loadStudioProfileAndKyc();
      } catch (err) {
        showToast(err.message || "Failed to submit KYC.");
      } finally {
        btn.disabled = false;
        btn.textContent = "Submit KYC for Review";
      }
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap Dashboard (Redirects Non-Vendors to login.html)
     ------------------------------------------------------------------------ */
  async function initDashboard() {
    if (!api) {
      window.location.replace("login.html");
      return;
    }
    currentUser = api.isAuthenticated() ? await api.fetchMe() : null;

    if (!currentUser || currentUser.role !== "vendor") {
      window.location.replace("login.html");
      return;
    }

    if (workspaceEl) workspaceEl.hidden = false;

    // Populate sidebar bottom user card
    const userNameEl = document.getElementById("vd-user-name");
    const userEmailEl = document.getElementById("vd-user-email");
    const userAvatarEl = document.getElementById("vd-user-avatar");
    const displayName = currentUser.full_name || "Vendor";
    if (userNameEl) userNameEl.textContent = displayName;
    if (userEmailEl) userEmailEl.textContent = currentUser.email || "";
    if (userAvatarEl) userAvatarEl.textContent = displayName.charAt(0).toUpperCase();

    await Promise.all([
      loadStudioProfileAndKyc(),
      loadBookingsAndKpis(),
      loadPackages(),
      loadAddons(),
      loadTemplates(),
      loadAvailability(),
      loadConversations(),
    ]);
    await loadStudioReviews();
  }

  initDashboard();
})();
