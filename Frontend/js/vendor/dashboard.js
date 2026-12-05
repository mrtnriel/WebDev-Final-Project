/* ==========================================================================
   Flicksy — Vendor Dashboard (Live Backend Integration)
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;

  const authGateEl = document.getElementById("vd-auth-gate");
  const gateSubEl = document.getElementById("vd-gate-sub");
  const workspaceEl = document.getElementById("vd-workspace");

  const toastEl = document.getElementById("flicksy-toast");
  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  let toastTimer = null;
  let currentUser = null;
  let allBookings = [];
  let activeBookingFilter = "all";
  let bookingSearchQuery = "";
  let activeConversationId = null;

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

  function setLoading(el, label) {
    if (!el) return;
    el.setAttribute("aria-busy", "true");
    el.innerHTML = `
      <div class="flicksy-loading-state" role="status">
        <div class="flicksy-loading-spinner" aria-hidden="true"></div>
        <p>${escapeHtml(label)}</p>
      </div>`;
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
     Inline Vendor Login, Demo Persona Switcher & Auth Gate
     ------------------------------------------------------------------------ */
  const inlineLoginForm = document.getElementById("vd-inline-login-form");
  const inlineLoginEmail = document.getElementById("vd-login-email");
  const inlineLoginPassword = document.getElementById("vd-login-password");
  const inlineLoginError = document.getElementById("vd-login-error");
  const inlineLoginSubmit = document.getElementById("vd-login-submit");

  if (inlineLoginForm) {
    inlineLoginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (inlineLoginError) {
        inlineLoginError.hidden = true;
        inlineLoginError.textContent = "";
      }

      const email = (inlineLoginEmail?.value || "").trim();
      const password = inlineLoginPassword?.value || "";
      if (!email || !password) {
        if (inlineLoginError) {
          inlineLoginError.textContent = "Please enter your vendor email and password.";
          inlineLoginError.hidden = false;
        }
        return;
      }

      if (inlineLoginSubmit) {
        inlineLoginSubmit.disabled = true;
        inlineLoginSubmit.textContent = "Signing in...";
      }

      try {
        const data = await api.login(email, password);
        if (data.user?.role !== "vendor") {
          await api.logout();
          if (inlineLoginError) {
            inlineLoginError.textContent = `This account (${data.user?.role}) is not a vendor account. Please sign in with a vendor email such as pbj@flicksy.com.`;
            inlineLoginError.hidden = false;
          }
          return;
        }
        inlineLoginForm.reset();
        showToast(`Welcome back, ${data.user.full_name}!`);
        await initDashboard();
      } catch (err) {
        if (inlineLoginError) {
          inlineLoginError.textContent = err.message || "Invalid vendor credentials.";
          inlineLoginError.hidden = false;
        }
      } finally {
        if (inlineLoginSubmit) {
          inlineLoginSubmit.disabled = false;
          inlineLoginSubmit.textContent = "Sign In to Vendor Dashboard";
        }
      }
    });
  }

  const logoutBtn = document.getElementById("vd-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (api) await api.logout();
      showToast("Signed out of vendor portal.");
      await initDashboard();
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
      const payments = Array.isArray(payRes.data) ? payRes.data : [];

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
      packagesListEl.setAttribute("aria-busy", "false");

      if (pkgs.length === 0) {
        packagesListEl.innerHTML = `<p class="vd-muted">No active packages yet. Click "+ Add Package" to create one.</p>`;
        return;
      }

      packagesListEl.innerHTML = pkgs
        .map(
          (p) => `
          <article class="vd-item-card">
            <div class="vd-item-main">
              <h3 class="vd-item-title">${escapeHtml(p.name)} — ${formatPeso(p.price)}</h3>
              <p class="vd-item-meta">${p.duration_hours} hrs · ${escapeHtml(p.description || "")}</p>
            </div>
            <div class="vd-item-actions">
              <button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-pkg="${p.package_id}">Deactivate</button>
            </div>
          </article>`
        )
        .join("");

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
          await api.post("/vendor/packages", {
            name: document.getElementById("np-name").value.trim(),
            price: Number(document.getElementById("np-price").value),
            duration_hours: Number(document.getElementById("np-hours").value),
            description: document.getElementById("np-desc").value.trim(),
            inclusions: document.getElementById("np-inclusions").value.trim(),
          });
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

  if (openAddPkgBtn) openAddPkgBtn.addEventListener("click", openNewPackageModal);
  if (primaryCtaBtn) primaryCtaBtn.addEventListener("click", openNewPackageModal);

  async function loadAddons() {
    setLoading(addonsListEl, "Loading add-ons...");
    try {
      const res = await api.get("/vendor/addons");
      const addons = (res.data || []).filter((a) => a.is_active !== false);
      addonsListEl.setAttribute("aria-busy", "false");

      if (addons.length === 0) {
        addonsListEl.innerHTML = `<p class="vd-muted">No active add-ons yet.</p>`;
        return;
      }

      addonsListEl.innerHTML = addons
        .map(
          (a) => `
          <article class="vd-item-card">
            <div class="vd-item-main">
              <h3 class="vd-item-title">${escapeHtml(a.name)}</h3>
              <p class="vd-item-meta">+${formatPeso(a.price)}</p>
            </div>
            <div class="vd-item-actions">
              <button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-addon="${a.addon_id}">Remove</button>
            </div>
          </article>`
        )
        .join("");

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
     3. Calendar Availability Blackouts
     ------------------------------------------------------------------------ */
  const availabilityListEl = document.getElementById("vd-availability-list");

  async function loadAvailability() {
    setLoading(availabilityListEl, "Loading blocked dates...");
    try {
      const res = await api.get("/vendor/availability");
      const blocks = Array.isArray(res.data) ? res.data : [];
      availabilityListEl.setAttribute("aria-busy", "false");

      if (blocks.length === 0) {
        availabilityListEl.innerHTML = `<p class="vd-muted">No blocked dates on your calendar.</p>`;
        return;
      }

      availabilityListEl.innerHTML = blocks
        .map(
          (b) => `
          <article class="vd-item-card">
            <div class="vd-item-main">
              <h3 class="vd-item-title">${escapeHtml(b.date)}</h3>
              <p class="vd-item-meta">${escapeHtml(b.reason || "Blocked")} ${
                b.booking_id ? `(Locked by Booking #${b.booking_id})` : "(Manual Blackout)"
              }</p>
            </div>
            <div class="vd-item-actions">
              ${
                !b.booking_id
                  ? `<button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" data-unblock-date="${escapeHtml(b.date)}">Unblock</button>`
                  : `<span class="vd-badge vd-badge--confirmed">Booked</span>`
              }
            </div>
          </article>`
        )
        .join("");

      availabilityListEl.querySelectorAll("[data-unblock-date]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await api.post("/vendor/availability/toggle-block", { date: btn.dataset.unblockDate });
            showToast(`Date ${btn.dataset.unblockDate} unblocked.`);
            await loadAvailability();
          } catch (err) {
            showToast(err.message || "Failed to unblock date.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      setError(availabilityListEl, err.message || "Failed to load availability.", loadAvailability);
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
        blockForm.reset();
        await loadAvailability();
      } catch (err) {
        showToast(err.message || "Could not update calendar.");
      }
    });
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
        document.getElementById("vd-studio-heading").textContent = s.studio_name;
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

  /* ------------------------------------------------------------------------
     Bootstrap Dashboard
     ------------------------------------------------------------------------ */
  async function initDashboard() {
    if (!api) return;
    currentUser = api.isAuthenticated() ? await api.fetchMe() : null;

    if (!currentUser || currentUser.role !== "vendor") {
      if (workspaceEl) workspaceEl.hidden = true;
      if (authGateEl) authGateEl.hidden = false;
      if (gateSubEl && currentUser) {
        gateSubEl.textContent = `You are currently signed in as ${currentUser.full_name} (${currentUser.role}). Please sign in with a vendor account to access the Studio Dashboard.`;
      }
      return;
    }

    if (authGateEl) authGateEl.hidden = true;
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
      loadAvailability(),
      loadConversations(),
    ]);
  }

  initDashboard();
})();
