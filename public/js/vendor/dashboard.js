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
  let activeBookingFilter = "active";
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

  const TRASH_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 11v6M14 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  const EDIT_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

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
    modalBody.querySelectorAll("[data-modal-cancel]").forEach((btn) => {
      btn.addEventListener("click", closeModal);
    });
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    const firstField = modalBody.querySelector("input:not([type='hidden']), textarea, select");
    (firstField || modalCloseBtn)?.focus();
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

  function renderBookingsSkeleton(count = 4, label = "Loading studio bookings...") {
    const widths = [
      { d: 92, t: 56, p: "68%", o: "48%", v: "82%", c: 104, e: 120, a: 68, s: 96 },
      { d: 88, t: 52, p: "74%", o: "42%", v: "76%", c: 96, e: 112, a: 64, s: 76 },
      { d: 96, t: 54, p: "62%", o: "52%", v: "86%", c: 110, e: 124, a: 72, s: 80 },
      { d: 86, t: 50, p: "70%", o: "44%", v: "70%", c: 92, e: 108, a: 66, s: 74 },
    ];
    const rows = Array.from({ length: count }, (_, idx) => {
      const w = widths[idx % widths.length];
      return `
        <div class="vd-bk-row vd-bk-row--skeleton">
          <div class="vd-bk-date"><span class="vd-skel" style="width:${w.d}px;height:13px;"></span><span class="vd-skel vd-skel--sub" style="width:${w.t}px;height:11px;"></span></div>
          <div class="vd-bk-info"><span class="vd-skel" style="width:${w.p};height:14px;"></span><span class="vd-skel vd-skel--sub" style="width:${w.o};height:11px;"></span></div>
          <div class="vd-bk-venue-col"><span class="vd-skel" style="width:${w.v};height:13px;"></span></div>
          <div class="vd-bk-client"><span class="vd-skel" style="width:${w.c}px;height:13px;"></span><span class="vd-skel vd-skel--sub" style="width:${w.e}px;height:11px;"></span></div>
          <div class="vd-bk-amount"><span class="vd-skel" style="width:${w.a}px;height:14px;"></span><span class="vd-skel vd-skel--sub" style="width:38px;height:11px;"></span></div>
          <div class="vd-bk-status-col"><span class="vd-skel" style="width:${w.s}px;height:13px;"></span></div>
          <div class="vd-bk-chevron-col"></div>
        </div>`;
    }).join("");

    return `
      <span class="flicksy-skeleton-sr" role="status">${escapeHtml(label)}</span>
      <div class="vd-bk-table vd-bk-table--skeleton" aria-hidden="true">
        <div class="vd-bk-header">
          <span>Event Date</span>
          <span>Package</span>
          <span>Venue</span>
          <span>Client</span>
          <span class="vd-bk-col-right">Amount</span>
          <span class="vd-bk-col-right">Status &amp; Action</span>
          <span></span>
        </div>
        ${rows}
      </div>`;
  }

  function setLoading(el, label, variant = "rows") {
    if (!el) return;
    el.setAttribute("aria-busy", "true");
    if (el.id === "vd-bookings-list") {
      el.innerHTML = renderBookingsSkeleton(4, label || "Loading studio bookings...");
      return;
    }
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

  const tabBtns = Array.from(document.querySelectorAll(".vd-side-link[data-tab]"));
  const panels = Array.from(document.querySelectorAll(".vd-surface[data-panel]"));
  const UNLOCKED_PENDING_TABS = new Set(["kyc", "studio"]);
  let isStudioApproved = true;
  let initialGateApplied = false;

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
    if (!isStudioApproved && !UNLOCKED_PENDING_TABS.has(tabName)) {
      showToast("Your studio is awaiting HQ Admin KYC approval. Operational tools unlock once approved.");
      return;
    }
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
    const mainCanvas = document.querySelector(".vd-main-canvas");
    if (mainCanvas) mainCanvas.classList.toggle("is-messages-view", tabName === "messages");
    if (tabName === "messages") {
      scrollChatToBottom(chatMessagesEl);
      pollVendorChatSilently();
    }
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
     1. Bookings & 5-Step Operational Tracker (Structured Table + Detail Drawer)
     ------------------------------------------------------------------------ */
  const bookingsListEl = document.getElementById("vd-bookings-list");
  const bookingFilterBtns = Array.from(document.querySelectorAll("#vd-booking-filters .vd-subtab"));
  const kpiFilterBtns = Array.from(document.querySelectorAll("[data-kpi-filter]"));

  const drawerEl = document.getElementById("vd-booking-drawer");
  const drawerBackdropEl = document.getElementById("vd-booking-drawer-backdrop");
  const drawerCloseBtn = document.getElementById("vd-drawer-close-btn");
  const drawerEyebrowEl = document.getElementById("vd-drawer-eyebrow");
  const drawerTitleEl = document.getElementById("vd-drawer-title");
  const drawerBodyEl = document.getElementById("vd-drawer-body");
  const drawerFooterEl = document.getElementById("vd-drawer-footer");
  let activeDrawerBookingId = null;
  const bookingDetailCache = new Map();

  function mergeBookingWithDetail(summary, detail) {
    if (!detail) return summary;
    return {
      ...summary,
      ...detail,
      payment_status: summary?.payment_status ?? detail.payment_status,
      amount_paid: summary?.amount_paid ?? detail.amount_paid,
    };
  }

  async function refreshBookingDetailInDrawer(bookingSummary) {
    const id = Number(bookingSummary?.booking_id);
    if (!id) return;
    try {
      const res = await api.get(`/bookings/${id}`);
      const detail = res?.data;
      if (!detail) return;
      bookingDetailCache.set(id, detail);
      if (activeDrawerBookingId === id) {
        const latestSummary = allBookings.find((item) => Number(item.booking_id) === id) || bookingSummary;
        renderBookingDrawerContent(mergeBookingWithDetail(latestSummary, detail), { isLoadingDetail: false });
      }
    } catch {
      if (activeDrawerBookingId === id) {
        const latestSummary = allBookings.find((item) => Number(item.booking_id) === id) || bookingSummary;
        renderBookingDrawerContent(mergeBookingWithDetail(latestSummary, bookingDetailCache.get(id)), { isLoadingDetail: false });
      }
    }
  }

  const ACTIVE_BOOKING_STATUSES = ["pending", "approved", "confirmed", "dispatched", "on_site"];
  const TRACKER_STEPS = [
    { key: "pending", label: "Requested" },
    { key: "approved", label: "Approved" },
    { key: "confirmed", label: "Confirmed" },
    { key: "dispatched", label: "En Route" },
    { key: "on_site", label: "On-Site" },
    { key: "completed", label: "Completed" },
  ];

  function formatCompactPeso(amount) {
    const num = Number(amount || 0);
    const hasCents = Math.abs(num % 1) > 0.001;
    return `₱${num.toLocaleString("en-PH", {
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: hasCents ? 2 : 0,
    })}`;
  }

  function formatBookingDateParts(dateStr, timeStr) {
    const cleanDate = String(dateStr || "").slice(0, 10);
    const parts = cleanDate.split("-").map(Number);
    let month = "TBD";
    let day = "—";
    let year = "";
    let fullDate = cleanDate || "Date TBD";

    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      month = d.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
      day = String(d.getDate());
      year = String(d.getFullYear());
      fullDate = d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }

    let time = "";
    if (timeStr) {
      const tParts = String(timeStr).split(":");
      const h = parseInt(tParts[0], 10);
      const m = parseInt(tParts[1] || "0", 10);
      if (!Number.isNaN(h)) {
        const suffix = h >= 12 ? "PM" : "AM";
        const h12 = h % 12 || 12;
        time = `${h12}:${String(Number.isNaN(m) ? 0 : m).padStart(2, "0")} ${suffix}`;
      } else {
        time = String(timeStr);
      }
    }

    return { month, day, year, time, fullDate };
  }

  function parseClientDisplay(rawName) {
    const original = String(rawName || "Client").trim();
    const isVerified = /\(verified\)/i.test(original);
    const isDemo = /\(demo client\)/i.test(original);
    const name = original
      .replace(/\s*\((verified|demo client)\)\s*/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { name: name || "Client", isVerified, isDemo };
  }

  function getStatusMeta(status) {
    const map = {
      pending: { label: "Needs Approval", hint: "New booking request waiting for your approval" },
      approved: { label: "Awaiting Deposit", hint: "Waiting for client's 30% downpayment" },
      confirmed: { label: "Confirmed", hint: "Deposit paid — ready for event day" },
      dispatched: { label: "En Route", hint: "Crew is on the way to the venue" },
      on_site: { label: "On-Site", hint: "Photobooth is live at the venue" },
      completed: { label: "Completed", hint: "Event fulfilled" },
      cancelled: { label: "Cancelled", hint: "Booking cancelled" },
      rejected: { label: "Declined", hint: "Booking declined" },
    };
    return map[status] || { label: String(status || "Unknown").replace(/_/g, " "), hint: "" };
  }

  function getPaymentSummary(paymentStatus) {
    const s = String(paymentStatus || "unpaid").toLowerCase();
    if (s === "completed" || s === "paid" || s === "fully_paid") {
      return { label: "Paid", tone: "paid" };
    }
    if (s === "downpayment_paid" || s === "partial" || s === "deposit_paid") {
      return { label: "30% Deposit", tone: "partial" };
    }
    return { label: "Unpaid", tone: "unpaid" };
  }

  function setBookingFilter(status) {
    activeBookingFilter = status || "all";
    bookingFilterBtns.forEach((b) => {
      b.classList.toggle("is-active", b.dataset.status === activeBookingFilter);
    });
    kpiFilterBtns.forEach((card) => {
      card.classList.toggle("is-active", card.dataset.kpiFilter === activeBookingFilter);
    });
    renderBookingsList();
  }

  bookingFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => setBookingFilter(btn.dataset.status || "all"));
  });

  kpiFilterBtns.forEach((card) => {
    card.addEventListener("click", () => {
      const target = card.dataset.kpiFilter;
      setBookingFilter(activeBookingFilter === target ? "all" : target);
    });
  });

  function updateFilterTabCounts() {
    const counts = {
      all: allBookings.length,
      active: allBookings.filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status)).length,
      pending: allBookings.filter((b) => b.status === "pending").length,
      approved: allBookings.filter((b) => b.status === "approved").length,
      confirmed: allBookings.filter((b) => b.status === "confirmed").length,
      in_progress: allBookings.filter((b) => b.status === "dispatched" || b.status === "on_site").length,
      completed: allBookings.filter((b) => b.status === "completed").length,
    };
    document.querySelectorAll("[data-count-for]").forEach((el) => {
      const key = el.dataset.countFor;
      const val = counts[key] ?? 0;
      el.textContent = String(val);
      el.classList.toggle("is-zero", val === 0);
    });
  }

  function getNextTrackerAction(status) {
    if (status === "confirmed") return { nextStage: "dispatched", label: "Mark Dispatched" };
    if (status === "dispatched") return { nextStage: "on_site", label: "Mark On-Site" };
    if (status === "on_site") return { nextStage: "completed", label: "Mark Completed" };
    return null;
  }

  async function executeBookingAction(action, id, stage, triggerBtn, extra = {}) {
    if (action === "tracker" && stage === "completed") {
      const targetBk = allBookings.find((item) => Number(item.booking_id) === Number(id));
      const payCheck = targetBk ? getPaymentSummary(targetBk.payment_status) : null;
      if (payCheck && payCheck.tone !== "paid") {
        showToast("Please record the 70% remaining balance as paid before marking completed.");
        return;
      }
    }
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      if (action === "accept") {
        await api.patch(`/bookings/${id}/accept`);
        showToast(`Booking #${id} accepted! Date locked & client notified.`);
      } else if (action === "decline") {
        const reason = (extra.reason || "Schedule conflict / fully booked").trim();
        await api.patch(`/bookings/${id}/decline`, { reason });
        showToast(`Booking #${id} declined.`);
      } else if (action === "cancel") {
        const reason = (extra.reason || "Cancelled by studio").trim();
        await api.patch(`/bookings/${id}/cancel`, { reason });
        showToast(`Booking #${id} cancelled and date released.`);
      } else if (action === "tracker") {
        await api.patch(`/bookings/${id}/tracker`, { next_stage: stage });
        showToast(`Booking #${id} updated to '${stage.replace(/_/g, " ")}'.`);
      }

      if (extra.blockDate && extra.eventDate) {
        const iso = String(extra.eventDate).slice(0, 10);
        const alreadyBlocked = availabilityBlocks.some(
          (blk) => !blk.booking_id && String(blk.date).slice(0, 10) === iso
        );
        if (!alreadyBlocked) {
          try {
            await api.post("/vendor/availability/toggle-block", {
              date: iso,
              reason: (extra.reason || "Fully booked").slice(0, 95),
            });
          } catch {
            // Non-fatal if date is already blocked or past
          }
        }
      }

      await Promise.all([loadBookingsAndKpis(), loadAvailability()]);
      if (activeDrawerBookingId === id) {
        const updated = allBookings.find((item) => Number(item.booking_id) === id);
        if (updated) {
          const cached = bookingDetailCache.get(id);
          renderBookingDrawerContent(mergeBookingWithDetail(updated, cached), { isLoadingDetail: !cached });
          refreshBookingDetailInDrawer(updated);
        }
      }
    } catch (err) {
      showToast(err.message || "Action failed.");
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }

  function openDeclineOrCancelBookingModal(booking, mode) {
    const isDecline = mode === "decline";
    const dt = formatBookingDateParts(booking.event_date, booking.event_time);
    const isoDate = String(booking.event_date || "").slice(0, 10);
    const presetReasons = [
      "Too many bookings / fully booked",
      "Another client paid deposit first",
      "Equipment or staff unavailable on this date",
      "Venue outside service area",
    ];

    openModal({
      eyebrow: isDecline ? "CONFIRM DECLINE" : "CONFIRM CANCELLATION",
      title: isDecline ? `Decline Booking #${booking.booking_id}?` : `Cancel Booking #${booking.booking_id}?`,
      html: `
        <div class="vd-modal-form">
          <p style="margin:0;font-size:14px;color:#4a4742;line-height:1.55;">
            Are you sure you want to ${isDecline ? "decline" : "cancel"} <strong>${escapeHtml(booking.package_name || "this booking")}</strong> on <strong>${escapeHtml(dt.dateLabel || isoDate)}</strong>? The client will be notified and see the reason below.
          </p>
          <label class="vd-field">
            <span>${isDecline ? "Decline" : "Cancellation"} Reason</span>
            <select id="vd-cancel-preset" class="vd-input" style="margin-bottom:8px;">
              <option value="">Choose a quick reason or write custom below...</option>
              ${presetReasons.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("")}
            </select>
            <textarea id="vd-cancel-reason-text" class="vd-input" rows="3" placeholder="Enter reason shown to the client..."></textarea>
          </label>
          ${
            isoDate
              ? `<label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:#1d1d1f;cursor:pointer;margin-top:4px;">
                   <input type="checkbox" id="vd-cancel-block-date" />
                   <span>Also block <strong>${escapeHtml(isoDate)}</strong> on my Availability Calendar</span>
                 </label>`
              : ""
          }
          <p id="vd-cancel-err" style="margin:0;color:#b3261e;font-size:13px;font-weight:600;" hidden></p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" id="vd-cancel-modal-back">Keep Booking</button>
            <button type="button" class="vd-btn vd-btn--danger" id="vd-cancel-modal-confirm">
              ${isDecline ? "Confirm Decline" : "Confirm Cancel"}
            </button>
          </div>
        </div>
      `,
    });

    const presetEl = document.getElementById("vd-cancel-preset");
    const textEl = document.getElementById("vd-cancel-reason-text");
    presetEl?.addEventListener("change", () => {
      if (presetEl.value && textEl) textEl.value = presetEl.value;
    });

    document.getElementById("vd-cancel-modal-back")?.addEventListener("click", closeModal);
    document.getElementById("vd-cancel-modal-confirm")?.addEventListener("click", async () => {
      const reason = (textEl?.value || "").trim();
      const errEl = document.getElementById("vd-cancel-err");
      if (!reason) {
        if (errEl) {
          errEl.textContent = "Please provide a reason so the client understands why.";
          errEl.hidden = false;
        }
        textEl?.focus();
        return;
      }
      if (errEl) errEl.hidden = true;
      const confirmBtn = document.getElementById("vd-cancel-modal-confirm");
      const blockDate = Boolean(document.getElementById("vd-cancel-block-date")?.checked);
      confirmBtn.disabled = true;
      confirmBtn.textContent = isDecline ? "Declining..." : "Cancelling...";
      await executeBookingAction(mode, Number(booking.booking_id), "", confirmBtn, {
        reason,
        blockDate,
        eventDate: isoDate,
      });
      closeModal();
    });
  }

  function renderBookingDrawerContent(b, options = {}) {
    const isLoadingDetail = Boolean(options.isLoadingDetail);
    const dt = formatBookingDateParts(b.event_date, b.event_time);
    const client = parseClientDisplay(b.contact_name || b.client_name);
    const email = b.contact_email || b.client_email || "";
    const phone = b.contact_phone || "";
    const statusMeta = getStatusMeta(b.status);
    const pay = getPaymentSummary(b.payment_status);
    const total = Number(b.total_amount || 0);
    const deposit = total * 0.3;
    const balance = total - deposit;

    const pkgPrice = Number(b.package_price_snapshot ?? 0);
    const travelFee = Number(b.travel_fee_snapshot ?? 0);
    const addonsList = Array.isArray(b.addons) ? b.addons : [];
    const addonsTotal = addonsList.reduce(
      (sum, a) => sum + Number(a.price_snapshot || 0) * Number(a.quantity || 1),
      0
    );
    const itemizedBase = pkgPrice + travelFee + addonsTotal;
    const extraHoursFee =
      !isLoadingDetail && pkgPrice > 0 && total - itemizedBase > 0.01
        ? Math.round((total - itemizedBase) * 100) / 100
        : 0;

    const paymentsList = Array.isArray(b.payments) ? b.payments : [];
    const formatPaymentMethodLabel = (m) => {
      const map = {
        gcash_maya: "GCash / Maya",
        bank_transfer: "Bank Transfer",
        cash: "Cash",
        card: "Card",
      };
      return map[String(m || "").toLowerCase()] || (m ? String(m).replace(/_/g, " ") : "—");
    };
    const formatPaymentTypeLabel = (t) => {
      const map = {
        downpayment: "30% Downpayment",
        balance: "70% Balance",
        full: "Full Payment",
      };
      return map[String(t || "").toLowerCase()] || (t ? String(t).replace(/_/g, " ") : "Payment");
    };
    const formatPaidAt = (iso) => {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      return d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    };
    const paymentHistoryHtml =
      paymentsList.length > 0
        ? `
        <div class="vd-pay-history">
          <span class="vd-booking-kicker">Recorded Payments</span>
          <ul class="vd-pay-history-list">
            ${paymentsList
              .map((p) => {
                const statusStr = String(p.status || "completed").toLowerCase();
                const metaParts = [
                  formatPaymentMethodLabel(p.payment_method),
                  p.reference_number ? `Ref: ${p.reference_number}` : "",
                  formatPaidAt(p.paid_at),
                ].filter(Boolean);
                return `
                  <li class="vd-pay-history-item">
                    <div class="vd-pay-history-main">
                      <span class="vd-pay-history-type">${escapeHtml(formatPaymentTypeLabel(p.payment_type))}</span>
                      <span class="vd-pay-history-status vd-pay-history-status--${escapeHtml(statusStr)}">${escapeHtml(statusStr)}</span>
                    </div>
                    <div class="vd-pay-history-row">
                      <span class="vd-pay-history-meta">${escapeHtml(metaParts.join(" · "))}</span>
                      <strong>${formatPeso(p.amount)}</strong>
                    </div>
                  </li>`;
              })
              .join("")}
          </ul>
        </div>`
        : "";

    const pkgImgUrl = b.package_image ? api.resolveAssetUrl(b.package_image, "../../") : "";
    const templatesList =
      Array.isArray(b.templates) && b.templates.length > 0
        ? b.templates
        : b.template_name || b.template_preview
          ? [{ template_id: b.template_id, name: b.template_name, preview_url: b.template_preview }]
          : [];
    const durationLabel = b.duration_hours
      ? `${Number(b.duration_hours)} ${Number(b.duration_hours) === 1 ? "hr" : "hrs"}`
      : "";
    const notesText = String(b.event_details || "").trim();

    const templatesSectionHtml =
      templatesList.length > 0
        ? `
        <div class="vd-booking-block">
          <span class="vd-booking-kicker">${
            templatesList.length > 1
              ? `Photostrip Templates (${templatesList.length})`
              : "Photostrip Template"
          }</span>
          <div class="vd-booking-templates-list">
            ${templatesList
              .map((tpl) => {
                const imgUrl = tpl.preview_url ? api.resolveAssetUrl(tpl.preview_url, "../../") : "";
                const tplName = tpl.name || "Selected Studio Template";
                return `
                  <div class="vd-booking-card vd-booking-card--template">
                    ${
                      imgUrl
                        ? `<button type="button" class="vd-booking-thumb-btn vd-booking-thumb-btn--strip" data-lightbox-src="${escapeHtml(imgUrl)}" data-lightbox-alt="${escapeHtml(tplName)}" aria-label="View full-size photostrip template ${escapeHtml(tplName)}">
                            <img class="vd-booking-thumb vd-booking-thumb--strip" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(tplName)}" loading="lazy" />
                          </button>`
                        : ""
                    }
                    <div class="vd-booking-card-info">
                      <p class="vd-booking-name">${escapeHtml(tplName)}</p>
                      ${imgUrl ? `<p class="vd-booking-meta">Click preview to enlarge</p>` : ""}
                    </div>
                  </div>`;
              })
              .join("")}
          </div>
        </div>`
        : !isLoadingDetail
          ? `
        <div class="vd-booking-subrow">
          <span class="vd-booking-kicker">Photostrip Template</span>
          <span class="vd-booking-muted">Standard / Custom Studio Strip</span>
        </div>`
          : "";

    const bookingDetailsHtml = `
      <div class="vd-booking-card">
        ${
          pkgImgUrl
            ? `<button type="button" class="vd-booking-thumb-btn" data-lightbox-src="${escapeHtml(pkgImgUrl)}" data-lightbox-alt="${escapeHtml(b.package_name || "Booked package photo")}" aria-label="View full-size package photo">
                <img class="vd-booking-thumb" src="${escapeHtml(pkgImgUrl)}" alt="${escapeHtml(b.package_name || "Package")}" loading="lazy" />
              </button>`
            : ""
        }
        <div class="vd-booking-card-info">
          <div class="vd-booking-card-top">
            <span class="vd-booking-kicker">Package</span>
            ${pkgPrice > 0 ? `<span class="vd-booking-price">${formatPeso(pkgPrice)}</span>` : ""}
          </div>
          <p class="vd-booking-name">${escapeHtml(b.package_name || "Photobooth Package")}</p>
          ${durationLabel ? `<p class="vd-booking-meta">${escapeHtml(durationLabel)} session</p>` : ""}
          ${isLoadingDetail ? `<p class="vd-booking-loading">Loading package details…</p>` : ""}
        </div>
      </div>

      ${templatesSectionHtml}

      <div class="vd-booking-block">
        <span class="vd-booking-kicker">Add-ons</span>
        ${
          isLoadingDetail && addonsList.length === 0
            ? `<p class="vd-booking-loading">Loading selected add-ons…</p>`
            : addonsList.length > 0
              ? `<ul class="vd-booking-addons">${addonsList
                  .map((a) => {
                    const qty = Number(a.quantity || 1);
                    const lineTotal = Number(a.price_snapshot || 0) * qty;
                    const label = qty > 1 ? `${a.name} ×${qty}` : a.name;
                    return `<li class="vd-booking-addon-row"><span>${escapeHtml(label)}</span><strong>${formatPeso(lineTotal)}</strong></li>`;
                  })
                  .join("")}</ul>`
              : `<p class="vd-booking-muted">No add-ons selected</p>`
        }
      </div>

      ${
        notesText
          ? `
        <div class="vd-booking-block">
          <span class="vd-booking-kicker">Client Notes &amp; Requests</span>
          <p class="vd-booking-note">${escapeHtml(notesText)}</p>
        </div>`
          : ""
      }
    `;

    const itemizedPaymentRows = [];
    if (pkgPrice > 0) {
      itemizedPaymentRows.push(`
        <div class="vd-pay-row vd-pay-row--sub">
          <span>Base Package (${escapeHtml(b.package_name || "Package")})</span>
          <span>${formatPeso(pkgPrice)}</span>
        </div>`);
    }
    if (addonsList.length > 0) {
      addonsList.forEach((a) => {
        const qty = Number(a.quantity || 1);
        const lineTotal = Number(a.price_snapshot || 0) * qty;
        const label = qty > 1 ? `${a.name} ×${qty}` : a.name;
        itemizedPaymentRows.push(`
          <div class="vd-pay-row vd-pay-row--sub">
            <span>Add-on: ${escapeHtml(label)}</span>
            <span>${formatPeso(lineTotal)}</span>
          </div>`);
      });
    }
    if (travelFee > 0) {
      itemizedPaymentRows.push(`
        <div class="vd-pay-row vd-pay-row--sub">
          <span>Travel Fee</span>
          <span>${formatPeso(travelFee)}</span>
        </div>`);
    }
    if (extraHoursFee > 0) {
      itemizedPaymentRows.push(`
        <div class="vd-pay-row vd-pay-row--sub">
          <span>Extra Hours / Overtime Fee</span>
          <span>${formatPeso(extraHoursFee)}</span>
        </div>`);
    }

    const isTerminalBad = b.status === "cancelled" || b.status === "rejected";
    const currentStepIdx = TRACKER_STEPS.findIndex((s) => s.key === b.status);

    const STEP_ICONS = {
      pending: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M14 2v6h6M9 13h6M9 17h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
      approved: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="2" y="5" width="20" height="14" rx="2.5" stroke="currentColor" stroke-width="1.9"/><path d="M2 10h20M6 15h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
      confirmed: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      dispatched: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7V8z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="5.5" cy="18.5" r="2.2" stroke="currentColor" stroke-width="1.8"/><circle cx="18.5" cy="18.5" r="2.2" stroke="currentColor" stroke-width="1.8"/></svg>`,
      on_site: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" stroke="currentColor" stroke-width="1.8"/></svg>`,
      completed: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="17" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      done: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    };

    const reasonHtml = b.cancellation_reason
      ? `<div style="margin-top:6px;font-size:13px;color:#5a554c;"><strong>Reason:</strong> ${escapeHtml(b.cancellation_reason)}</div>`
      : "";
    const stepperHtml = isTerminalBad
      ? `<div class="vd-drawer-alert">This booking was <strong>${escapeHtml(statusMeta.label.toLowerCase())}</strong>.${reasonHtml}</div>`
      : `
        <div class="vd-stepper-card">
          <ol class="vd-stepper" aria-label="Booking fulfillment progress">
            ${TRACKER_STEPS.map((step, idx) => {
              const isAllDone = b.status === "completed";
              const state =
                isAllDone || idx < currentStepIdx
                  ? "is-done"
                  : idx === currentStepIdx
                    ? "is-current"
                    : "is-upcoming";
              const subText =
                state === "is-done" ? "Done" : state === "is-current" ? "Current" : "Upcoming";
              const iconSvg = state === "is-done" ? STEP_ICONS.done : STEP_ICONS[step.key] || "";
              const lineDone = isAllDone || idx < currentStepIdx;
              return `
                <li class="vd-step ${state}">
                  <div class="vd-step-node-wrap">
                    <span class="vd-step-circle" aria-hidden="true">${iconSvg}</span>
                    ${idx < TRACKER_STEPS.length - 1 ? `<span class="vd-step-line ${lineDone ? "is-done" : ""}" aria-hidden="true"></span>` : ""}
                  </div>
                  <span class="vd-step-label">${step.label}</span>
                  <span class="vd-step-sub">${subText}</span>
                </li>`;
            }).join("")}
          </ol>
        </div>`;

    drawerTitleEl.textContent = b.package_name || "Photobooth Package";
    drawerEyebrowEl.innerHTML = `
      <span>#${b.booking_id}</span>
      <span aria-hidden="true">·</span>
      <span class="vd-status-inline vd-status-inline--${escapeHtml(b.status)}"><span class="vd-status-dot"></span>${escapeHtml(statusMeta.label)}</span>`;

    drawerBodyEl.innerHTML = `
      <section class="vd-drawer-section">
        <h3 class="vd-drawer-sec-title">Fulfillment Progress</h3>
        ${stepperHtml}
        ${statusMeta.hint ? `<p class="vd-drawer-hint">${escapeHtml(statusMeta.hint)}</p>` : ""}
      </section>

      <section class="vd-drawer-section">
        <h3 class="vd-drawer-sec-title">Booking Details</h3>
        <div class="vd-booking-details">
          ${bookingDetailsHtml}
        </div>
      </section>

      <section class="vd-drawer-section">
        <h3 class="vd-drawer-sec-title">Event Details</h3>
        <dl class="vd-detail-grid">
          <div class="vd-detail-item">
            <dt>Date &amp; Time</dt>
            <dd>${escapeHtml(dt.fullDate)}${dt.time ? ` · ${escapeHtml(dt.time)}` : ""}</dd>
          </div>
          <div class="vd-detail-item">
            <dt>Occasion</dt>
            <dd>${escapeHtml(b.event_type || "General Event")}</dd>
          </div>
          <div class="vd-detail-item vd-detail-item--full">
            <dt>Venue / Location</dt>
            <dd>${escapeHtml(b.event_location || "Venue not specified")}</dd>
          </div>
        </dl>
      </section>

      <section class="vd-drawer-section">
        <div class="vd-drawer-sec-head">
          <h3 class="vd-drawer-sec-title">Client Contact</h3>
          <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" id="vd-drawer-message-btn">Message Client</button>
        </div>
        <dl class="vd-detail-grid">
          <div class="vd-detail-item vd-detail-item--full">
            <dt>Name</dt>
            <dd class="vd-client-dd">
              <span>${escapeHtml(client.name)}</span>
              ${client.isVerified ? `<span class="vd-verified-chip">✓ Verified</span>` : ""}
              ${client.isDemo ? `<span class="vd-demo-chip">Demo</span>` : ""}
            </dd>
          </div>
          <div class="vd-detail-item">
            <dt>Email</dt>
            <dd>${email ? `<a class="vd-detail-link" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>` : "—"}</dd>
          </div>
          <div class="vd-detail-item">
            <dt>Phone</dt>
            <dd>${phone ? `<a class="vd-detail-link" href="tel:${escapeHtml(phone)}">${escapeHtml(phone)}</a>` : "—"}</dd>
          </div>
        </dl>
      </section>

      <section class="vd-drawer-section">
        <h3 class="vd-drawer-sec-title">Payment Breakdown</h3>
        <div class="vd-pay-summary">
          ${itemizedPaymentRows.join("")}
          <div class="vd-pay-row ${itemizedPaymentRows.length ? "vd-pay-row--total" : ""}">
            <span>Booking Total</span>
            <strong>${formatPeso(total)}</strong>
          </div>
          <div class="vd-pay-row">
            <span>30% Downpayment</span>
            <span>${formatPeso(deposit)}</span>
          </div>
          <div class="vd-pay-row">
            <span>70% Remaining Balance</span>
            <span>${formatPeso(balance)}</span>
          </div>
          <div class="vd-pay-row vd-pay-row--status">
            <span>Payment Status</span>
            <span class="vd-pay-pill vd-pay-pill--${pay.tone}">${pay.label}</span>
          </div>
        </div>
        ${paymentHistoryHtml}
        ${
          pay.tone === "partial" && ["confirmed", "dispatched", "on_site", "completed"].includes(b.status)
            ? `
          <form class="vd-balance-action" id="vd-mark-balance-form" data-booking-id="${b.booking_id}">
            <div class="vd-balance-action-info">
              <strong>Collect 70% Remaining Balance</strong>
              <span>Records ${formatPeso(balance)} with automatic 90/10 platform split.</span>
            </div>
            <div class="vd-balance-action-controls">
              <select id="vd-balance-method" class="vd-input vd-balance-select" aria-label="Payment method">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="gcash_maya">GCash / Maya</option>
                <option value="card">Card</option>
              </select>
              <button type="submit" class="vd-btn vd-btn--primary vd-btn--sm" id="vd-mark-balance-btn">Mark 70% Paid</button>
            </div>
          </form>`
            : ""
        }
      </section>`;

    drawerBodyEl.querySelectorAll("[data-lightbox-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openChatImageLightbox(btn.dataset.lightboxSrc, btn.dataset.lightboxAlt || "Booking photo");
      });
      const img = btn.querySelector("img");
      if (img) {
        img.addEventListener("error", () => {
          btn.remove();
        });
      }
    });

    const balanceForm = document.getElementById("vd-mark-balance-form");
    if (balanceForm) {
      balanceForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const bid = Number(balanceForm.dataset.bookingId);
        const method = document.getElementById("vd-balance-method")?.value || "cash";
        const btn = document.getElementById("vd-mark-balance-btn");
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Recording...";
        }
        try {
          await api.post("/payments/balance", { booking_id: bid, payment_method: method });
          showToast(`Remaining 70% balance for Booking #${bid} marked as paid!`);
          await loadBookingsAndKpis();
          const updated = allBookings.find((item) => Number(item.booking_id) === bid);
          if (updated && activeDrawerBookingId === bid) {
            const cached = bookingDetailCache.get(bid);
            renderBookingDrawerContent(mergeBookingWithDetail(updated, cached), { isLoadingDetail: !cached });
            refreshBookingDetailInDrawer(updated);
          }
        } catch (err) {
          showToast(err.message || "Failed to record balance payment.");
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Mark 70% Paid";
          }
        }
      });
    }

    const msgBtn = document.getElementById("vd-drawer-message-btn");
    if (msgBtn) {
      msgBtn.addEventListener("click", async () => {
        const targetClientId = Number(b.client_id);
        const targetClientName = client.name;
        closeBookingDrawer();
        activateTab("messages");
        if (allConversations.length === 0) {
          await loadConversations();
        }
        const match = allConversations.find(
          (c) => Number(c.client_id) === targetClientId
        );
        if (match) {
          await loadConversationMessages(match.conversation_id, match.client_name);
          renderChatThreads();
        } else {
          showToast(`No conversation thread with ${targetClientName} yet.`);
        }
      });
    }

    const tracker = getNextTrackerAction(b.status);
    let footerHtml = "";
    if (b.status === "pending") {
      footerHtml = `
        <button type="button" class="vd-btn vd-btn--danger" data-drawer-action="decline" data-id="${b.booking_id}">Decline Request</button>
        <button type="button" class="vd-btn vd-btn--primary" data-drawer-action="accept" data-id="${b.booking_id}">Accept Booking</button>`;
    } else if (b.status === "approved") {
      // QA-08: Allow vendors to cancel bookings in 'Awaiting Deposit' status
      footerHtml = `
        <button type="button" class="vd-btn vd-btn--danger" data-drawer-action="cancel" data-id="${b.booking_id}">Cancel Booking</button>
        <button type="button" class="vd-btn vd-btn--ghost" id="vd-drawer-done-btn">Close</button>`;
    } else if (tracker) {
      // QA-02: Block 'Mark Completed' until 70% remaining balance is recorded as paid (100% paid)
      const isCompletionBlocked = tracker.nextStage === "completed" && pay.tone !== "paid";
      footerHtml = isCompletionBlocked
        ? `
          <span class="vd-drawer-footer-note">Collect the 70% remaining balance first to enable completion.</span>
          <button type="button" class="vd-btn vd-btn--primary" disabled title="Collect 70% remaining balance before marking completed">
            ${tracker.label}
          </button>`
        : `
          <button type="button" class="vd-btn vd-btn--primary" data-drawer-action="tracker" data-stage="${tracker.nextStage}" data-id="${b.booking_id}">
            ${tracker.label}
          </button>`;
    } else {
      footerHtml = `<button type="button" class="vd-btn vd-btn--ghost" id="vd-drawer-done-btn">Close</button>`;
    }
    drawerFooterEl.innerHTML = footerHtml;

    const doneBtn = document.getElementById("vd-drawer-done-btn");
    if (doneBtn) doneBtn.addEventListener("click", closeBookingDrawer);

    drawerFooterEl.querySelectorAll("[data-drawer-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.drawerAction;
        if (action === "decline" || action === "cancel") {
          openDeclineOrCancelBookingModal(b, action);
          return;
        }
        executeBookingAction(
          action,
          Number(btn.dataset.id),
          btn.dataset.stage,
          btn
        );
      });
    });
  }

  function openBookingDrawer(booking) {
    if (!drawerEl || !drawerBackdropEl || !booking) return;
    const id = Number(booking.booking_id);
    activeDrawerBookingId = id;
    const cached = bookingDetailCache.get(id);
    renderBookingDrawerContent(mergeBookingWithDetail(booking, cached), { isLoadingDetail: !cached });
    drawerBackdropEl.hidden = false;
    drawerEl.hidden = false;
    requestAnimationFrame(() => {
      drawerBackdropEl.classList.add("is-open");
      drawerEl.classList.add("is-open");
    });
    drawerBackdropEl.setAttribute("aria-hidden", "false");
    drawerEl.setAttribute("aria-hidden", "false");
    drawerCloseBtn?.focus();
    refreshBookingDetailInDrawer(booking);
  }

  function closeBookingDrawer() {
    if (!drawerEl || !drawerBackdropEl) return;
    activeDrawerBookingId = null;
    drawerBackdropEl.classList.remove("is-open");
    drawerEl.classList.remove("is-open");
    drawerBackdropEl.setAttribute("aria-hidden", "true");
    drawerEl.setAttribute("aria-hidden", "true");
    setTimeout(() => {
      if (!activeDrawerBookingId) {
        drawerBackdropEl.hidden = true;
        drawerEl.hidden = true;
      }
    }, 220);
  }

  if (drawerCloseBtn) drawerCloseBtn.addEventListener("click", closeBookingDrawer);
  if (drawerBackdropEl) drawerBackdropEl.addEventListener("click", closeBookingDrawer);
  document.addEventListener("keydown", (e) => {
    const lb = document.getElementById("vd-image-lightbox");
    if (lb && !lb.hidden) return;
    if (e.key === "Escape" && drawerEl && !drawerEl.hidden) closeBookingDrawer();
  });

  function renderBookingsList() {
    if (!bookingsListEl) return;
    bookingsListEl.setAttribute("aria-busy", "false");

    const filtered = allBookings.filter((b) => {
      let statusOk = true;
      if (activeBookingFilter === "active") {
        statusOk = ACTIVE_BOOKING_STATUSES.includes(b.status);
      } else if (activeBookingFilter === "in_progress") {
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
      bookingsListEl.innerHTML = `
        <div class="vd-empty-state">
          <p class="vd-empty-title">No bookings match this view</p>
          <p class="vd-empty-sub">Try switching status tabs or clearing your search query.</p>
          ${
            activeBookingFilter !== "all" || bookingSearchQuery
              ? `<button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" id="vd-reset-booking-filter">Show All Bookings</button>`
              : ""
          }
        </div>`;
      const resetBtn = document.getElementById("vd-reset-booking-filter");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          bookingSearchQuery = "";
          if (globalSearchInput) globalSearchInput.value = "";
          setBookingFilter("all");
        });
      }
      return;
    }

    const headerHtml = `
      <div class="vd-bk-header" aria-hidden="true">
        <span>Event Date</span>
        <span>Package</span>
        <span>Venue</span>
        <span>Client</span>
        <span class="vd-bk-col-right">Amount</span>
        <span class="vd-bk-col-right">Status</span>
        <span></span>
      </div>`;

    const rowsHtml = filtered
      .map((b) => {
        const dt = formatBookingDateParts(b.event_date, b.event_time);
        const client = parseClientDisplay(b.contact_name || b.client_name);
        const clientEmail = b.contact_email || b.client_email || "";
        const statusMeta = getStatusMeta(b.status);
        const pay = getPaymentSummary(b.payment_status);
        const tracker = getNextTrackerAction(b.status);
        const isCompletedOrClosed = ["completed", "cancelled", "rejected"].includes(b.status);

        const occasionLabel = b.event_type || "General Event";
        const venueLabel = b.event_location || "Venue TBD";

        // QA-11: Inline Accept/Decline buttons removed from table rows; decisions happen inside the details drawer.
        const inlineActionHtml = "";

        const verifiedSvg = client.isVerified
          ? `<svg class="vd-verified-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-label="Verified client" title="Verified client">
              <circle cx="12" cy="12" r="10" fill="#137333" fill-opacity="0.14"/>
              <path d="M8.5 12.5l2.2 2.2 4.8-5.2" stroke="#137333" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
          : "";

        const shortDateLabel =
          dt.day !== "—"
            ? `${dt.month.charAt(0)}${dt.month.slice(1).toLowerCase()} ${dt.day}${dt.year ? `, ${dt.year}` : ""}`
            : "Date TBD";

        return `
          <div class="vd-bk-row ${isCompletedOrClosed ? "is-history" : "is-active-item"}" role="button" tabindex="0" data-open-booking="${b.booking_id}" aria-label="View details for booking #${b.booking_id} ${escapeHtml(b.package_name)}">
            <div class="vd-bk-date">
              <strong class="vd-date-primary">${escapeHtml(shortDateLabel)}</strong>
              <span class="vd-date-time">${escapeHtml(dt.time || "Time TBD")}</span>
            </div>

            <div class="vd-bk-info">
              <div class="vd-bk-title-row">
                <strong class="vd-bk-pkg">${escapeHtml(b.package_name || "Photobooth Package")}</strong>
                <span class="vd-bk-id">#${b.booking_id}</span>
              </div>
              <p class="vd-bk-venue">${escapeHtml(occasionLabel)}</p>
            </div>

            <div class="vd-bk-venue-col">
              <p class="vd-bk-venue-text" title="${escapeHtml(venueLabel)}">${escapeHtml(venueLabel)}</p>
            </div>

            <div class="vd-bk-client">
              <span class="vd-bk-client-name">${escapeHtml(client.name)}${verifiedSvg}</span>
              ${clientEmail ? `<span class="vd-bk-client-sub" title="${escapeHtml(clientEmail)}">${escapeHtml(clientEmail)}</span>` : ""}
            </div>

            <div class="vd-bk-amount">
              <strong class="vd-bk-price">${formatCompactPeso(b.total_amount)}</strong>
              <span class="vd-bk-pay vd-bk-pay--${pay.tone}">${pay.label}</span>
            </div>

            <div class="vd-bk-status-col">
              <span class="vd-status-inline vd-status-inline--${escapeHtml(b.status)}">
                <span class="vd-status-dot"></span>${escapeHtml(statusMeta.label)}
              </span>
              ${inlineActionHtml}
            </div>

            <div class="vd-bk-chevron-col" aria-hidden="true">
              <svg class="vd-bk-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
          </div>`;
      })
      .join("");

    bookingsListEl.innerHTML = `<div class="vd-bk-table">${headerHtml}${rowsHtml}</div>`;

    bookingsListEl.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        executeBookingAction(
          btn.dataset.action,
          Number(btn.dataset.id),
          btn.dataset.stage,
          btn
        );
      });
    });

    bookingsListEl.querySelectorAll("[data-open-booking]").forEach((row) => {
      const openHandler = () => {
        const id = Number(row.dataset.openBooking);
        const booking = allBookings.find((item) => Number(item.booking_id) === id);
        if (booking) openBookingDrawer(booking);
      };
      row.addEventListener("click", openHandler);
      row.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openHandler();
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

      updateFilterTabCounts();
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
      const pkgs = [...(res.data || [])].sort(
        (a, b) => Number(b.is_active !== false) - Number(a.is_active !== false)
      );
      allPackages = pkgs;
      packagesListEl.setAttribute("aria-busy", "false");

      if (pkgs.length === 0) {
        packagesListEl.innerHTML = `<p class="vd-muted">No packages yet. Click "+ Add Package" to create one.</p>`;
        return;
      }

      const activePkgs = pkgs.filter((p) => p.is_active !== false);
      const inactivePkgs = pkgs.filter((p) => p.is_active === false);

      const renderPackageCard = (p) => {
        const isActive = p.is_active !== false;
        const thumbSrc = api.resolveAssetUrl(p.image_url || "assets/placeholder-image.webp", "../../");
        return `
        <article class="vd-item-card vd-pkg-card${isActive ? "" : " is-inactive"}">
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
            <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm vd-btn--icon" data-edit-pkg="${p.package_id}" title="Edit package" aria-label="Edit package">${EDIT_ICON_SVG}</button>
            ${
              isActive
                ? `<button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-pkg="${p.package_id}">Deactivate</button>`
                : `<button type="button" class="vd-btn vd-btn--primary vd-btn--sm" data-reactivate-pkg="${p.package_id}">Reactivate</button>`
            }
            <button type="button" class="vd-btn vd-btn--danger vd-btn--sm vd-btn--icon" data-perm-del-pkg="${p.package_id}" title="Delete permanently" aria-label="Delete package permanently">${TRASH_ICON_SVG}</button>
          </div>
        </article>`;
      };

      const pkgSections = [];
      if (activePkgs.length > 0) {
        pkgSections.push(
          `<div class="vd-tpl-section-divider"><span>Active</span><span class="vd-tpl-section-count">${activePkgs.length}</span></div>`,
          ...activePkgs.map(renderPackageCard)
        );
      }
      if (inactivePkgs.length > 0) {
        pkgSections.push(
          `<div class="vd-tpl-section-divider vd-tpl-section-divider--inactive"><span>Inactive</span><span class="vd-tpl-section-count">${inactivePkgs.length}</span></div>`,
          ...inactivePkgs.map(renderPackageCard)
        );
      }

      packagesListEl.innerHTML = pkgSections.join("");

      packagesListEl.querySelectorAll("[data-edit-pkg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pkg = allPackages.find((x) => Number(x.package_id) === Number(btn.dataset.editPkg));
          if (pkg) openEditPackageModal(pkg);
        });
      });

      packagesListEl.querySelectorAll("[data-del-pkg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pkg = allPackages.find((x) => Number(x.package_id) === Number(btn.dataset.delPkg));
          if (pkg) openDeactivatePackageModal(pkg);
        });
      });

      packagesListEl.querySelectorAll("[data-perm-del-pkg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pkg = allPackages.find((x) => Number(x.package_id) === Number(btn.dataset.permDelPkg));
          if (pkg) openPermanentDeletePackageModal(pkg);
        });
      });

      packagesListEl.querySelectorAll("[data-reactivate-pkg]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          btn.textContent = "Reactivating...";
          try {
            await api.put(`/vendor/packages/${btn.dataset.reactivatePkg}`, { is_active: true });
            showToast("Package reactivated.");
            await loadPackages();
          } catch (err) {
            showToast(err.message || "Could not reactivate package.");
            btn.disabled = false;
            btn.textContent = "Reactivate";
          }
        });
      });
    } catch (err) {
      setError(packagesListEl, err.message || "Failed to load packages.", loadPackages);
    }
  }

  function openDeactivatePackageModal(pkg) {
    const thumbSrc = api.resolveAssetUrl(pkg.image_url || "assets/placeholder-image.webp", "../../");
    openModal({
      eyebrow: "Packages",
      title: "Deactivate Package?",
      html: `
        <div class="vd-modal-form">
          <div class="vd-media-preview vd-media-preview--cover" style="height:150px;">
            <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(pkg.name)}" />
          </div>
          <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
            Are you sure you want to deactivate <strong>${escapeHtml(pkg.name)}</strong> (${formatPeso(pkg.price)} · ${pkg.duration_hours} hrs)? It will be hidden from your public storefront until you reactivate it.
          </p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="button" class="vd-btn vd-btn--danger" id="vd-confirm-del-pkg-btn">Deactivate Package</button>
          </div>
        </div>
      `,
    });

    const confirmBtn = document.getElementById("vd-confirm-del-pkg-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deactivating...";
        try {
          await api.delete(`/vendor/packages/${pkg.package_id}`);
          closeModal();
          showToast("Package deactivated.");
          await loadPackages();
        } catch (err) {
          showToast(err.message || "Could not deactivate package.");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Deactivate Package";
        }
      });
    }
  }

  function openPermanentDeletePackageModal(pkg) {
    const thumbSrc = api.resolveAssetUrl(pkg.image_url || "assets/placeholder-image.webp", "../../");
    openModal({
      eyebrow: "Packages",
      title: "Delete Package Permanently?",
      html: `
        <div class="vd-modal-form">
          <div class="vd-media-preview vd-media-preview--cover" style="height:150px;">
            <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(pkg.name)}" />
          </div>
          <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
            Are you sure you want to permanently delete <strong>${escapeHtml(pkg.name)}</strong> (${formatPeso(pkg.price)} · ${pkg.duration_hours} hrs)? This action cannot be undone.
          </p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="button" class="vd-btn vd-btn--danger-solid" id="vd-confirm-perm-del-pkg-btn">Delete Permanently</button>
          </div>
        </div>
      `,
    });

    const confirmBtn = document.getElementById("vd-confirm-perm-del-pkg-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deleting...";
        try {
          await api.delete(`/vendor/packages/${pkg.package_id}?permanent=true`);
          closeModal();
          showToast("Package deleted permanently.");
          await loadPackages();
        } catch (err) {
          showToast(err.message || "Could not delete package.");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Delete Permanently";
        }
      });
    }
  }

  function setupPackagePhotoManager({ gridEl, fileInputEl, initialUrls = [] }) {
    let existingUrls = initialUrls.filter(Boolean);
    let pendingFiles = [];

    const renderGrid = () => {
      if (!gridEl) return;
      const items = [
        ...existingUrls.map((url, idx) => ({
          kind: "existing",
          idx,
          src: api.resolveAssetUrl(url, "../../"),
        })),
        ...pendingFiles.map((item, idx) => ({
          kind: "pending",
          idx,
          src: item.previewUrl,
        })),
      ];

      if (items.length === 0) {
        gridEl.innerHTML = `<p class="vd-muted" style="font-size:12px;margin:4px 0 0;">No photos selected yet.</p>`;
        return;
      }

      gridEl.innerHTML = items
        .map(
          (item, overallIdx) => `
          <div style="position:relative;width:72px;height:72px;border-radius:8px;overflow:hidden;border:1px solid #e5e2dc;background:#f7f5f2;">
            <img src="${escapeHtml(item.src)}" alt="Package photo ${overallIdx + 1}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            ${overallIdx === 0 ? `<span style="position:absolute;bottom:3px;left:3px;background:rgba(89,18,18,0.88);color:#fff;font-size:9px;font-weight:700;padding:1px 5px;border-radius:4px;">Cover</span>` : ""}
            <button
              type="button"
              data-remove-photo="${item.kind}:${item.idx}"
              aria-label="Remove photo"
              style="position:absolute;top:3px;right:3px;width:20px;height:20px;border-radius:50%;border:none;background:rgba(20,12,10,0.75);color:#fff;font-size:13px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;"
            >&times;</button>
          </div>
        `
        )
        .join("");

      gridEl.querySelectorAll("[data-remove-photo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const [kind, rawIdx] = btn.dataset.removePhoto.split(":");
          const idx = Number(rawIdx);
          if (kind === "existing") {
            existingUrls.splice(idx, 1);
          } else {
            const removed = pendingFiles.splice(idx, 1)[0];
            if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
          }
          renderGrid();
        });
      });
    };

    if (fileInputEl) {
      fileInputEl.addEventListener("change", () => {
        const files = Array.from(fileInputEl.files || []);
        files.forEach((file) => {
          pendingFiles.push({ file, previewUrl: URL.createObjectURL(file) });
        });
        fileInputEl.value = "";
        renderGrid();
      });
    }

    renderGrid();

    return {
      async uploadAndGetGallery() {
        const uploadedUrls = [];
        for (const item of pendingFiles) {
          const fd = new FormData();
          fd.append("file", item.file);
          const up = await api.post("/uploads/image", fd, true);
          if (up.data?.image_url) uploadedUrls.push(up.data.image_url);
        }
        return [...existingUrls, ...uploadedUrls];
      },
    };
  }

  const openAddPkgBtn = document.getElementById("vd-open-add-pkg-btn");
  function openNewPackageModal() {
    openModal({
      eyebrow: "New Package",
      title: "Create Photobooth Package",
      html: `
        <form id="vd-new-pkg-form" class="vd-modal-form">
          <label class="vd-field">
            <span>Package Name</span>
            <input type="text" id="np-name" class="vd-input" placeholder="e.g. Classic Matte 3-Hour Package" required />
          </label>
          <div class="vd-modal-row">
            <label class="vd-field">
              <span>Price (₱)</span>
              <input type="number" id="np-price" class="vd-input" placeholder="e.g. 8500" min="500" step="100" required />
            </label>
            <label class="vd-field">
              <span>Duration (hrs)</span>
              <input type="number" id="np-hours" class="vd-input" placeholder="3" min="1" max="12" value="3" required />
            </label>
          </div>
          <label class="vd-field">
            <span>Short Description <span class="vd-field-opt">(Optional)</span></span>
            <textarea id="np-desc" class="vd-input" rows="2" placeholder="Highlight the booth style, print quality, or ideal event type"></textarea>
          </label>
          <label class="vd-field">
            <span>Inclusions</span>
            <textarea id="np-inclusions" class="vd-input" rows="3" placeholder="One inclusion per line (e.g. Unlimited 2x6 strips)" required></textarea>
          </label>
          <div class="vd-field">
            <span>Package Photos <span class="vd-field-opt">(Optional — booth &amp; sample output shots)</span></span>
            <div id="np-photo-grid" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px;"></div>
            <input type="file" id="np-file" class="vd-input" accept="image/*" multiple />
          </div>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="submit" class="vd-btn vd-btn--primary" id="np-submit">Create Package</button>
          </div>
        </form>
      `,
    });

    const photoMgr = setupPackagePhotoManager({
      gridEl: document.getElementById("np-photo-grid"),
      fileInputEl: document.getElementById("np-file"),
    });

    const form = document.getElementById("vd-new-pkg-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById("np-submit");
        submitBtn.disabled = true;
        submitBtn.textContent = "Creating...";
        try {
          const gallery = await photoMgr.uploadAndGetGallery();
          const payload = {
            name: document.getElementById("np-name").value.trim(),
            price: Number(document.getElementById("np-price").value),
            duration_hours: Number(document.getElementById("np-hours").value),
            description: document.getElementById("np-desc").value.trim(),
            inclusions: document.getElementById("np-inclusions").value.trim(),
            gallery_images: gallery,
          };
          if (gallery.length > 0) payload.image_url = gallery[0];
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
    const initialUrls =
      Array.isArray(pkg.gallery_images) && pkg.gallery_images.length > 0
        ? pkg.gallery_images
        : pkg.image_url
        ? [pkg.image_url]
        : [];

    openModal({
      eyebrow: `Edit Package #${pkg.package_id}`,
      title: `Edit ${pkg.name}`,
      html: `
        <form id="vd-edit-pkg-form" class="vd-modal-form">
          <label class="vd-field">
            <span>Package Name</span>
            <input type="text" id="ep-name" class="vd-input" value="${escapeHtml(pkg.name)}" placeholder="Package Name" required />
          </label>
          <div class="vd-modal-row">
            <label class="vd-field">
              <span>Price (₱)</span>
              <input type="number" id="ep-price" class="vd-input" value="${Number(pkg.price || 0)}" placeholder="Price (₱)" min="500" step="100" required />
            </label>
            <label class="vd-field">
              <span>Duration (hrs)</span>
              <input type="number" id="ep-hours" class="vd-input" value="${Number(pkg.duration_hours || 3)}" placeholder="Duration (hrs)" min="1" max="12" required />
            </label>
          </div>
          <label class="vd-field">
            <span>Short Description <span class="vd-field-opt">(Optional)</span></span>
            <textarea id="ep-desc" class="vd-input" rows="2" placeholder="Short description">${escapeHtml(pkg.description || "")}</textarea>
          </label>
          <label class="vd-field">
            <span>Inclusions</span>
            <textarea id="ep-inclusions" class="vd-input" rows="3" placeholder="Inclusions (one per line)" required>${escapeHtml(pkg.inclusions || "")}</textarea>
          </label>
          <div class="vd-field">
            <span>Package Photos <span class="vd-field-opt">(Add or remove booth &amp; sample output photos)</span></span>
            <div id="ep-photo-grid" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px;"></div>
            <input type="file" id="ep-file" class="vd-input" accept="image/*" multiple />
          </div>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="submit" class="vd-btn vd-btn--primary" id="ep-submit">Save Changes</button>
          </div>
        </form>
      `,
    });

    const photoMgr = setupPackagePhotoManager({
      gridEl: document.getElementById("ep-photo-grid"),
      fileInputEl: document.getElementById("ep-file"),
      initialUrls,
    });

    const form = document.getElementById("vd-edit-pkg-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById("ep-submit");
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
        try {
          const gallery = await photoMgr.uploadAndGetGallery();
          const payload = {
            name: document.getElementById("ep-name").value.trim(),
            price: Number(document.getElementById("ep-price").value),
            duration_hours: Number(document.getElementById("ep-hours").value),
            description: document.getElementById("ep-desc").value.trim(),
            inclusions: document.getElementById("ep-inclusions").value.trim(),
            gallery_images: gallery,
            image_url: gallery[0] || null,
          };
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
      eyebrow: `Edit Add-on #${addon.addon_id}`,
      title: `Edit ${addon.name}`,
      html: `
        <form id="vd-edit-addon-form" class="vd-modal-form">
          <label class="vd-field">
            <span>Add-on Name</span>
            <input type="text" id="ea-name" class="vd-input" value="${escapeHtml(addon.name)}" placeholder="Add-on name (e.g. Extra Hour)" required />
          </label>
          <label class="vd-field">
            <span>Price (₱)</span>
            <input type="number" id="ea-price" class="vd-input" value="${Number(addon.price || 0)}" placeholder="e.g. 1500" min="0" step="50" required />
          </label>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="submit" class="vd-btn vd-btn--primary" id="ea-submit">Save Changes</button>
          </div>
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

  async function loadAddons() {
    setLoading(addonsListEl, "Loading add-ons...");
    try {
      const res = await api.get("/vendor/addons");
      const addons = [...(res.data || [])].sort(
        (a, b) => Number(b.is_active !== false) - Number(a.is_active !== false)
      );
      allAddons = addons;
      addonsListEl.setAttribute("aria-busy", "false");

      if (addons.length === 0) {
        addonsListEl.innerHTML = `<p class="vd-muted">No add-ons yet.</p>`;
        return;
      }

      const activeAddons = addons.filter((a) => a.is_active !== false);
      const inactiveAddons = addons.filter((a) => a.is_active === false);

      const renderAddonCard = (a) => {
        const isActive = a.is_active !== false;
        return `
        <article class="vd-item-card vd-addon-item${isActive ? "" : " is-inactive"}">
          <div class="vd-item-main">
            <h3 class="vd-addon-title">${escapeHtml(a.name)}</h3>
            <p class="vd-item-meta">+${formatPeso(a.price)}</p>
          </div>
          <div class="vd-item-actions">
            <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm vd-btn--icon" data-edit-addon="${a.addon_id}" title="Edit add-on" aria-label="Edit add-on">${EDIT_ICON_SVG}</button>
            ${
              isActive
                ? `<button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-addon="${a.addon_id}" title="Deactivate add-on">Deactivate</button>`
                : `<button type="button" class="vd-btn vd-btn--primary vd-btn--sm" data-reactivate-addon="${a.addon_id}">Reactivate</button>`
            }
            <button type="button" class="vd-btn vd-btn--danger vd-btn--sm vd-btn--icon" data-perm-del-addon="${a.addon_id}" title="Delete permanently" aria-label="Delete add-on permanently">${TRASH_ICON_SVG}</button>
          </div>
        </article>`;
      };

      const addonSections = [];
      if (activeAddons.length > 0) {
        addonSections.push(
          `<div class="vd-tpl-section-divider"><span>Active</span><span class="vd-tpl-section-count">${activeAddons.length}</span></div>`,
          ...activeAddons.map(renderAddonCard)
        );
      }
      if (inactiveAddons.length > 0) {
        addonSections.push(
          `<div class="vd-tpl-section-divider vd-tpl-section-divider--inactive"><span>Inactive</span><span class="vd-tpl-section-count">${inactiveAddons.length}</span></div>`,
          ...inactiveAddons.map(renderAddonCard)
        );
      }

      addonsListEl.innerHTML = addonSections.join("");

      addonsListEl.querySelectorAll("[data-edit-addon]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const addon = allAddons.find((x) => Number(x.addon_id) === Number(btn.dataset.editAddon));
          if (addon) openEditAddonModal(addon);
        });
      });

      addonsListEl.querySelectorAll("[data-del-addon]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const addon = allAddons.find((x) => Number(x.addon_id) === Number(btn.dataset.delAddon));
          if (addon) openRemoveAddonModal(addon);
        });
      });

      addonsListEl.querySelectorAll("[data-perm-del-addon]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const addon = allAddons.find((x) => Number(x.addon_id) === Number(btn.dataset.permDelAddon));
          if (addon) openPermanentDeleteAddonModal(addon);
        });
      });

      addonsListEl.querySelectorAll("[data-reactivate-addon]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          btn.textContent = "Reactivating...";
          try {
            await api.put(`/vendor/addons/${btn.dataset.reactivateAddon}`, { is_active: true });
            showToast("Add-on reactivated.");
            await loadAddons();
          } catch (err) {
            showToast(err.message || "Failed to reactivate add-on.");
            btn.disabled = false;
            btn.textContent = "Reactivate";
          }
        });
      });
    } catch (err) {
      setError(addonsListEl, err.message || "Failed to load add-ons.", loadAddons);
    }
  }

  function openRemoveAddonModal(addon) {
    openModal({
      eyebrow: "Add-ons",
      title: "Deactivate Add-on?",
      html: `
        <div class="vd-modal-form">
          <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
            Are you sure you want to deactivate <strong>${escapeHtml(addon.name)}</strong> (+${formatPeso(addon.price)})? Clients will not be able to select it during booking until you reactivate it.
          </p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="button" class="vd-btn vd-btn--danger" id="vd-confirm-del-addon-btn">Deactivate Add-on</button>
          </div>
        </div>
      `,
    });

    const confirmBtn = document.getElementById("vd-confirm-del-addon-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deactivating...";
        try {
          await api.delete(`/vendor/addons/${addon.addon_id}`);
          closeModal();
          showToast("Add-on deactivated.");
          await loadAddons();
        } catch (err) {
          showToast(err.message || "Failed to deactivate add-on.");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Deactivate Add-on";
        }
      });
    }
  }

  function openPermanentDeleteAddonModal(addon) {
    openModal({
      eyebrow: "Add-ons",
      title: "Delete Add-on Permanently?",
      html: `
        <div class="vd-modal-form">
          <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
            Are you sure you want to permanently delete <strong>${escapeHtml(addon.name)}</strong> (+${formatPeso(addon.price)})? This action cannot be undone.
          </p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="button" class="vd-btn vd-btn--danger-solid" id="vd-confirm-perm-del-addon-btn">Delete Permanently</button>
          </div>
        </div>
      `,
    });

    const confirmBtn = document.getElementById("vd-confirm-perm-del-addon-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deleting...";
        try {
          await api.delete(`/vendor/addons/${addon.addon_id}?permanent=true`);
          closeModal();
          showToast("Add-on deleted permanently.");
          await loadAddons();
        } catch (err) {
          showToast(err.message || "Failed to delete add-on.");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Delete Permanently";
        }
      });
    }
  }

  function openNewAddonModal() {
    openModal({
      eyebrow: "New Add-on",
      title: "Add Studio Add-on",
      html: `
        <form id="vd-new-addon-form" class="vd-modal-form">
          <label class="vd-field">
            <span>Add-on Name</span>
            <input type="text" id="na-name" class="vd-input" placeholder="e.g. Extra Hour, Magnetic Strips" required />
          </label>
          <label class="vd-field">
            <span>Price (₱)</span>
            <input type="number" id="na-price" class="vd-input" placeholder="e.g. 1500" min="0" step="50" required />
          </label>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="submit" class="vd-btn vd-btn--primary" id="na-submit">Add Add-on</button>
          </div>
        </form>
      `,
    });

    const form = document.getElementById("vd-new-addon-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById("na-submit");
        submitBtn.disabled = true;
        submitBtn.textContent = "Adding...";
        try {
          await api.post("/vendor/addons", {
            name: document.getElementById("na-name").value.trim(),
            price: Number(document.getElementById("na-price").value),
          });
          closeModal();
          showToast("Add-on added!");
          await loadAddons();
        } catch (err) {
          showToast(err.message || "Could not add add-on.");
          submitBtn.disabled = false;
          submitBtn.textContent = "Add Add-on";
        }
      });
    }
  }

  const openAddAddonBtn = document.getElementById("vd-open-add-addon");
  if (openAddAddonBtn) openAddAddonBtn.addEventListener("click", openNewAddonModal);

  /* ------------------------------------------------------------------------
     3. Interactive Monthly Calendar Availability & Side Day Inspector
     ------------------------------------------------------------------------ */
  const calGridEl = document.getElementById("vd-calendar-grid");
  const calMonthLabelEl = document.getElementById("vd-cal-month-label");
  const calMonthSummaryEl = document.getElementById("vd-cal-month-summary");
  const calInspectorEl = document.getElementById("vd-cal-inspector");
  const calPrevBtn = document.getElementById("vd-cal-prev");
  const calNextBtn = document.getElementById("vd-cal-next");
  const calTodayBtn = document.getElementById("vd-cal-today");

  function toIsoDate(y, mZeroIndexed, d) {
    return `${y}-${String(mZeroIndexed + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function formatReadableIsoDate(iso) {
    const parts = String(iso || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return iso || "";
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function getTodayIso() {
    return toIsoDate(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  }

  function formatBlockReasonLabel(reason) {
    const clean = String(reason || "").trim();
    if (!clean || /^manual vendor blackout$/i.test(clean) || /^blocked by studio$/i.test(clean)) {
      return "Unavailable";
    }
    return clean;
  }

  async function toggleCalendarBlock(isoDate, reasonText, btnEl) {
    if (!isoDate) return;
    if (btnEl) btnEl.disabled = true;
    try {
      const res = await api.post("/vendor/availability/toggle-block", {
        date: isoDate,
        reason: reasonText || "Manual vendor blackout",
      });
      showToast(res.message || "Calendar updated.");
      await loadAvailability();
    } catch (err) {
      showToast(err.message || "Could not update calendar.");
      if (btnEl) btnEl.disabled = false;
    }
  }

  function getCalendarStatusTone(status) {
    const s = String(status || "").toLowerCase();
    if (s === "pending") return "pending";
    if (s === "approved") return "approved";
    if (s === "confirmed") return "confirmed";
    if (s === "dispatched" || s === "on_site") return "in-progress";
    return null; // completed, cancelled, rejected are hidden from calendar
  }

  function getCalendarBookingsForDate(iso) {
    return allBookings.filter((bk) => {
      if (String(bk.event_date || "").slice(0, 10) !== iso) return false;
      return getCalendarStatusTone(bk.status) !== null;
    });
  }

  function renderDayInspector(iso) {
    if (!calInspectorEl) return;
    selectedCalDate = iso;
    const todayIso = getTodayIso();
    const isPast = iso < todayIso;

    const entries = availabilityBlocks.filter((b) => String(b.date).slice(0, 10) === iso);
    const manualBlock = entries.find((e) => !e.booking_id);
    const dayBookings = getCalendarBookingsForDate(iso);

    let statusPill = `<span class="vd-cal-status-pill vd-cal-status-pill--open">Available</span>`;
    if (manualBlock) {
      statusPill = `<span class="vd-cal-status-pill vd-cal-status-pill--blocked">Unavailable</span>`;
    } else if (dayBookings.length > 0) {
      statusPill = `<span class="vd-cal-status-pill vd-cal-status-pill--booked">${dayBookings.length} Active Booking${dayBookings.length > 1 ? "s" : ""}</span>`;
    } else if (isPast) {
      statusPill = `<span class="vd-cal-status-pill vd-cal-status-pill--past">Past Date</span>`;
    }

    let bookingsHtml = "";
    if (dayBookings.length > 0) {
      bookingsHtml = `
        <div class="vd-cal-ins-section">
          <h3 class="vd-cal-ins-heading">Scheduled Booking${dayBookings.length > 1 ? "s" : ""}</h3>
          <div class="vd-cal-ins-bookings">
            ${dayBookings
              .map((bk) => {
                const dt = formatBookingDateParts(bk.event_date, bk.event_time);
                const client = parseClientDisplay(bk.contact_name || bk.client_name);
                const statusMeta = getStatusMeta(bk.status);
                return `
                  <div class="vd-cal-ins-bk-card">
                    <div class="vd-cal-ins-bk-top">
                      <strong>${escapeHtml(bk.package_name || `Booking #${bk.booking_id}`)}</strong>
                      <span class="vd-bk-id">#${bk.booking_id}</span>
                    </div>
                    <p class="vd-cal-ins-bk-meta">${escapeHtml(client.name)} · ${escapeHtml(dt.time || "Time TBD")}</p>
                    ${bk.event_location ? `<p class="vd-cal-ins-bk-venue">${escapeHtml(bk.event_location)}</p>` : ""}
                    <div class="vd-cal-ins-bk-foot">
                      <span class="vd-status-inline vd-status-inline--${escapeHtml(bk.status)}"><span class="vd-status-dot"></span>${escapeHtml(statusMeta.label)}</span>
                      <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" data-cal-open-booking="${bk.booking_id}">View Details</button>
                    </div>
                  </div>`;
              })
              .join("")}
          </div>
        </div>`;
    }

    let actionHtml = "";
    if (manualBlock) {
      actionHtml = `
        <div class="vd-cal-ins-section">
          <h3 class="vd-cal-ins-heading">Unavailability Note</h3>
          <p class="vd-cal-ins-note">${escapeHtml(formatBlockReasonLabel(manualBlock.reason))}</p>
          <p class="vd-cal-ins-desc">Clients cannot request bookings on this date while it is marked unavailable.</p>
          <button type="button" class="vd-btn vd-btn--ghost vd-cal-ins-full-btn" id="vd-cal-reopen-btn">Reopen Date</button>
        </div>`;
    } else if (isPast) {
      actionHtml = `
        <div class="vd-cal-ins-section">
          <p class="vd-cal-ins-desc">This date has already passed and cannot be booked by clients.</p>
        </div>`;
    } else {
      actionHtml = `
        <div class="vd-cal-ins-section">
          <h3 class="vd-cal-ins-heading">${dayBookings.length > 0 ? "Additional Block" : "Mark Unavailable"}</h3>
          <p class="vd-cal-ins-desc">${
            dayBookings.length > 0
              ? "This date has active bookings. You can also mark it unavailable to stop new requests."
              : "Clients can book this date on your public storefront."
          }</p>
          <form class="vd-cal-ins-form" id="vd-block-date-form">
            <label class="vd-cal-ins-label" for="vd-block-reason">Reason (optional)</label>
            <input type="text" id="vd-block-reason" class="vd-input" placeholder="e.g. Holiday, Equipment maintenance" />
            <button type="submit" class="vd-btn vd-btn--primary vd-cal-ins-full-btn" id="vd-cal-toggle-btn">Mark Unavailable</button>
          </form>
        </div>`;
    }

    calInspectorEl.innerHTML = `
      <div class="vd-cal-ins-head">
        <div class="vd-cal-ins-date-row">
          <strong class="vd-cal-ins-date">${escapeHtml(formatReadableIsoDate(iso))}</strong>
          ${statusPill}
        </div>
      </div>
      ${bookingsHtml}
      ${actionHtml}`;

    calInspectorEl.querySelectorAll("[data-cal-open-booking]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bk = allBookings.find((x) => Number(x.booking_id) === Number(btn.dataset.calOpenBooking));
        if (bk) openBookingDrawer(bk);
      });
    });

    const reopenBtn = document.getElementById("vd-cal-reopen-btn");
    if (reopenBtn) {
      reopenBtn.addEventListener("click", () => {
        reopenBtn.textContent = "Reopening...";
        toggleCalendarBlock(iso, manualBlock.reason || "Manual vendor blackout", reopenBtn);
      });
    }

    const blockForm = document.getElementById("vd-block-date-form");
    if (blockForm) {
      blockForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const reasonVal = document.getElementById("vd-block-reason")?.value.trim() || "Manual vendor blackout";
        const submitBtn = document.getElementById("vd-cal-toggle-btn");
        if (submitBtn) submitBtn.textContent = "Updating...";
        toggleCalendarBlock(iso, reasonVal, submitBtn);
      });
    }
  }

  function updateSelectedDateDrawer(iso) {
    selectedCalDate = iso;
    renderDayInspector(iso);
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
    const todayIso = getTodayIso();

    const byDate = {};
    availabilityBlocks.forEach((b) => {
      const key = String(b.date).slice(0, 10);
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push(b);
    });

    let monthBookedCount = 0;
    let monthBlockedCount = 0;

    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(`<div class="vd-cal-cell vd-cal-cell--empty" aria-hidden="true"></div>`);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toIsoDate(calYear, calMonth, day);
      const entries = byDate[iso] || [];
      const manualBlock = entries.find((e) => !e.booking_id);
      const dayBookings = getCalendarBookingsForDate(iso);
      const isPast = iso < todayIso;

      if (dayBookings.length > 0) monthBookedCount += 1;
      if (manualBlock) monthBlockedCount += 1;

      const classes = ["vd-cal-cell"];
      if (isPast) classes.push("is-past");
      if (iso === todayIso) classes.push("is-today");
      if (iso === selectedCalDate) classes.push("is-selected");
      if (manualBlock) {
        classes.push("is-blocked");
      } else if (dayBookings.length > 0) {
        const primaryTone = getCalendarStatusTone(dayBookings[0].status);
        if (primaryTone) classes.push(`is-${primaryTone}`);
      }

      const chips = [];
      dayBookings.slice(0, 2).forEach((bk) => {
        const tone = getCalendarStatusTone(bk.status) || "confirmed";
        const dt = formatBookingDateParts(bk.event_date, bk.event_time);
        const label = dt.time ? `${bk.package_name} · ${dt.time}` : bk.package_name;
        chips.push(`<span class="vd-cal-chip vd-cal-chip--${tone}" title="${escapeHtml(label)}">${escapeHtml(label)}</span>`);
      });
      if (manualBlock) {
        const blockLabel = formatBlockReasonLabel(manualBlock.reason);
        chips.push(`<span class="vd-cal-chip vd-cal-chip--blocked" title="${escapeHtml(blockLabel)}">${escapeHtml(blockLabel)}</span>`);
      }

      cells.push(`
        <button type="button" class="${classes.join(" ")}" data-cal-date="${iso}" aria-label="${formatReadableIsoDate(iso)}">
          <span class="vd-cal-day-num">${day}</span>
          ${chips.join("")}
        </button>
      `);
    }

    if (calMonthSummaryEl) {
      const parts = [];
      if (monthBookedCount > 0) parts.push(`${monthBookedCount} Booked`);
      if (monthBlockedCount > 0) parts.push(`${monthBlockedCount} Unavailable`);
      calMonthSummaryEl.textContent = parts.length > 0 ? parts.join(" · ") : "All dates open";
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
      updateSelectedDateDrawer(getTodayIso());
    });
  }

  async function loadAvailability() {
    try {
      const res = await api.get("/vendor/availability");
      availabilityBlocks = Array.isArray(res.data) ? res.data : [];
      if (!selectedCalDate) {
        selectedCalDate = getTodayIso();
      }
      renderCalendarGrid();
      renderDayInspector(selectedCalDate);
    } catch (err) {
      showToast(err.message || "Failed to load availability.");
    }
  }

  /* ------------------------------------------------------------------------
     3b. Photostrip Templates CRUD
     ------------------------------------------------------------------------ */
  const templatesGridEl = document.getElementById("vd-templates-grid");
  const openUploadTplBtn = document.getElementById("vd-open-upload-tpl-btn");

  async function loadTemplates() {
    if (!templatesGridEl) return;
    setLoading(templatesGridEl, "Loading templates...");
    try {
      const res = await api.get("/vendor/templates");
      const list = [...(res.data || [])].sort(
        (a, b) => Number(b.is_active !== false) - Number(a.is_active !== false)
      );
      templatesGridEl.setAttribute("aria-busy", "false");

      if (list.length === 0) {
        templatesGridEl.innerHTML = `<p class="vd-muted">No photostrip templates yet. Click "+ Upload Template" to add one.</p>`;
        return;
      }

      const activeTemplates = list.filter((t) => t.is_active !== false);
      const inactiveTemplates = list.filter((t) => t.is_active === false);

      const renderTemplateCard = (t) => {
        const isActive = t.is_active !== false;
        const src = api.resolveAssetUrl(t.preview_url || "assets/placeholder-image.webp", "../../");
        return `
          <article class="vd-tpl-card${isActive ? "" : " is-inactive"}">
            <div class="vd-tpl-card__media">
              <img src="${escapeHtml(src)}" alt="${escapeHtml(t.name)}" loading="lazy" decoding="async" />
            </div>
            <div class="vd-tpl-card__body">
              <strong class="vd-tpl-card__title" style="font-size:14px;">${escapeHtml(t.name)}</strong>
              <div class="vd-tpl-card__actions">
                ${
                  isActive
                    ? `<button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-tpl="${t.template_id}">Deactivate</button>`
                    : `<button type="button" class="vd-btn vd-btn--primary vd-btn--sm" data-reactivate-tpl="${t.template_id}">Reactivate</button>`
                }
                <button type="button" class="vd-btn vd-btn--danger vd-btn--sm vd-btn--icon" data-perm-del-tpl="${t.template_id}" title="Delete permanently" aria-label="Delete template permanently">${TRASH_ICON_SVG}</button>
              </div>
            </div>
          </article>`;
      };

      const sections = [];
      if (activeTemplates.length > 0) {
        sections.push(
          `<div class="vd-tpl-section-divider"><span>Active</span><span class="vd-tpl-section-count">${activeTemplates.length}</span></div>`,
          ...activeTemplates.map(renderTemplateCard)
        );
      }
      if (inactiveTemplates.length > 0) {
        sections.push(
          `<div class="vd-tpl-section-divider vd-tpl-section-divider--inactive"><span>Inactive</span><span class="vd-tpl-section-count">${inactiveTemplates.length}</span></div>`,
          ...inactiveTemplates.map(renderTemplateCard)
        );
      }

      templatesGridEl.innerHTML = sections.join("");

      templatesGridEl.querySelectorAll("[data-del-tpl]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tpl = list.find((t) => String(t.template_id) === String(btn.dataset.delTpl));
          if (!tpl) return;
          openRemoveTemplateModal(tpl);
        });
      });

      templatesGridEl.querySelectorAll("[data-perm-del-tpl]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tpl = list.find((t) => String(t.template_id) === String(btn.dataset.permDelTpl));
          if (!tpl) return;
          openPermanentDeleteTemplateModal(tpl);
        });
      });

      templatesGridEl.querySelectorAll("[data-reactivate-tpl]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          btn.textContent = "Reactivating...";
          try {
            await api.put(`/vendor/templates/${btn.dataset.reactivateTpl}`, { is_active: true });
            showToast("Template reactivated.");
            await loadTemplates();
          } catch (err) {
            showToast(err.message || "Failed to reactivate template.");
            btn.disabled = false;
            btn.textContent = "Reactivate";
          }
        });
      });
    } catch (err) {
      setError(templatesGridEl, err.message || "Failed to load templates.", loadTemplates);
    }
  }

  function openRemoveTemplateModal(tpl) {
    const imgSrc = api.resolveAssetUrl(tpl.preview_url || "assets/placeholder-image.webp", "../../");
    openModal({
      eyebrow: "Photostrip Templates",
      title: "Deactivate Template?",
      html: `
        <div class="vd-modal-form">
          <div class="vd-tpl-card__media" style="height:180px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(tpl.name)}" />
          </div>
          <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
            Are you sure you want to deactivate <strong>${escapeHtml(tpl.name)}</strong>? Clients will not be able to preview it in the Gallery or select it during booking until you reactivate it.
          </p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="button" class="vd-btn vd-btn--danger" id="vd-confirm-del-tpl-btn">Deactivate Template</button>
          </div>
        </div>
      `,
    });

    const confirmBtn = document.getElementById("vd-confirm-del-tpl-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deactivating...";
        try {
          await api.delete(`/vendor/templates/${tpl.template_id}`);
          closeModal();
          showToast("Template deactivated.");
          await loadTemplates();
        } catch (err) {
          showToast(err.message || "Failed to deactivate template.");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Deactivate Template";
        }
      });
    }
  }

  function openPermanentDeleteTemplateModal(tpl) {
    const imgSrc = api.resolveAssetUrl(tpl.preview_url || "assets/placeholder-image.webp", "../../");
    openModal({
      eyebrow: "Photostrip Templates",
      title: "Delete Template Permanently?",
      html: `
        <div class="vd-modal-form">
          <div class="vd-tpl-card__media" style="height:180px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(tpl.name)}" />
          </div>
          <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
            Are you sure you want to permanently delete <strong>${escapeHtml(tpl.name)}</strong>? This action cannot be undone.
          </p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="button" class="vd-btn vd-btn--danger-solid" id="vd-confirm-perm-del-tpl-btn">Delete Permanently</button>
          </div>
        </div>
      `,
    });

    const confirmBtn = document.getElementById("vd-confirm-perm-del-tpl-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deleting...";
        try {
          await api.delete(`/vendor/templates/${tpl.template_id}?permanent=true`);
          closeModal();
          showToast("Template deleted permanently.");
          await loadTemplates();
        } catch (err) {
          showToast(err.message || "Failed to delete template.");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Delete Permanently";
        }
      });
    }
  }

  function openUploadTemplateModal() {
    openModal({
      eyebrow: "New Template",
      title: "Upload Photostrip Template",
      html: `
        <form id="vd-template-form" class="vd-modal-form">
          <label class="vd-field">
            <span>Template Name</span>
            <input type="text" id="vd-tpl-name" class="vd-input" placeholder="e.g. Classic Cream 3-Shot" required />
          </label>
          <label class="vd-field">
            <span>Template Image</span>
            <input type="file" id="vd-tpl-file" class="vd-input" accept="image/*" required />
          </label>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="submit" class="vd-btn vd-btn--primary" id="vd-tpl-submit">Upload Template</button>
          </div>
        </form>
      `,
    });

    const form = document.getElementById("vd-template-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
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
          closeModal();
          showToast("Photostrip template uploaded!");
          await loadTemplates();
        } catch (err) {
          showToast(err.message || "Failed to upload template.");
          submitBtn.disabled = false;
          submitBtn.textContent = "Upload Template";
        }
      });
    }
  }

  if (openUploadTplBtn) openUploadTplBtn.addEventListener("click", openUploadTemplateModal);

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

    const formatLedgerMethod = (raw) => {
      const m = String(raw || "").toLowerCase().trim();
      if (m === "gcash") return "GCash";
      if (m === "maya" || m === "paymaya") return "Maya";
      if (m === "simulated_card" || m === "card" || m === "credit_card") return "Credit / Debit Card";
      if (m === "bank_transfer" || m === "bank") return "Bank Transfer";
      if (m === "cash") return "Cash";
      return raw ? raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—";
    };

    tbody.innerHTML = allPayments
      .map((p) => {
        const typeLabel =
          p.payment_type === "balance"
            ? "70% Balance"
            : p.payment_type === "full"
              ? "Full Payment"
              : "30% Deposit";
        const rawStatus = String(p.settlement_status || p.payment_status || "settled").toLowerCase();
        const statusLabel = rawStatus.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        const statusTone = rawStatus === "settled" || rawStatus === "completed" ? "confirmed" : "pending";
        const dateLabel = p.event_date ? formatChatShortDate(p.event_date) : "—";
        return `
        <tr>
          <td>
            <div class="vd-bk-title-row">
              <strong class="vd-bk-pkg">Booking #${p.booking_id}</strong>
              <span class="vd-ledger-type">${typeLabel}</span>
            </div>
            <div class="vd-ledger-ref">${escapeHtml(p.reference_number || "—")}</div>
          </td>
          <td class="vd-ledger-date">${escapeHtml(dateLabel)}</td>
          <td class="vd-ledger-method">${escapeHtml(formatLedgerMethod(p.payment_method))}</td>
          <td class="vd-col-right">${formatPeso(p.amount)}</td>
          <td class="vd-col-right vd-ledger-fee">-${formatPeso(p.commission_amount)}</td>
          <td class="vd-col-right vd-ledger-net">${formatPeso(p.net_vendor_earnings)}</td>
          <td class="vd-col-right">
            <span class="vd-status-inline vd-status-inline--${statusTone}">
              <span class="vd-status-dot"></span>${escapeHtml(statusLabel)}
            </span>
          </td>
        </tr>`;
      })
      .join("");
  }

  let allReviews = [];
  let activeReviewFilter = "unanswered";
  let editingReviewId = null;

  const reviewFilterBtns = Array.from(document.querySelectorAll("#vd-review-filters .vd-subtab"));
  const reviewKpiFilterBtns = Array.from(document.querySelectorAll("[data-rev-filter]"));

  function setReviewFilter(status) {
    activeReviewFilter = status || "all";
    reviewFilterBtns.forEach((b) => {
      b.classList.toggle("is-active", b.dataset.revStatus === activeReviewFilter);
    });
    reviewKpiFilterBtns.forEach((c) => {
      c.classList.toggle("is-active", c.dataset.revFilter === activeReviewFilter);
    });
    renderStudioReviews();
  }

  reviewFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => setReviewFilter(btn.dataset.revStatus || "all"));
  });

  reviewKpiFilterBtns.forEach((card) => {
    card.addEventListener("click", () => {
      const target = card.dataset.revFilter;
      setReviewFilter(activeReviewFilter === target ? "all" : target);
    });
  });

  function formatReviewDate(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return String(isoStr).slice(0, 10);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function renderStudioReviews() {
    const listEl = document.getElementById("vd-reviews-list");
    if (!listEl) return;
    listEl.setAttribute("aria-busy", "false");

    const filtered = allReviews.filter((r) => {
      const hasReply = Boolean(r.vendor_reply && String(r.vendor_reply).trim());
      if (activeReviewFilter === "unanswered") return !hasReply;
      if (activeReviewFilter === "replied") return hasReply;
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="vd-empty-state">
          <p class="vd-empty-title">${
            allReviews.length === 0 ? "No verified client reviews yet" : "No reviews in this view"
          }</p>
          <p class="vd-empty-sub">${
            allReviews.length === 0
              ? "Client reviews will appear here after completed bookings."
              : "Switch tabs to see your other reviews."
          }</p>
        </div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((r) => {
        const rid = Number(r.review_id);
        const rating = Number(r.rating || 5);
        const client = parseClientDisplay(r.client_name || "Verified Client");
        const dateLabel = formatReviewDate(r.created_at);
        const hasReply = Boolean(r.vendor_reply && String(r.vendor_reply).trim());
        const isEditing = editingReviewId === rid;

        const verifiedSvg = client.isVerified
          ? `<svg class="vd-verified-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-label="Verified client" title="Verified client">
              <circle cx="12" cy="12" r="10" fill="#137333" fill-opacity="0.14"/>
              <path d="M8.5 12.5l2.2 2.2 4.8-5.2" stroke="#137333" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
          : "";

        let replySectionHtml = "";
        if (hasReply && !isEditing) {
          replySectionHtml = `
            <div class="vd-review-reply">
              <div class="vd-review-reply-head">
                <span class="vd-review-reply-label">Your Public Reply</span>
                <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" data-edit-reply="${rid}">Edit Reply</button>
              </div>
              <p class="vd-review-reply-text">${escapeHtml(r.vendor_reply)}</p>
            </div>`;
        } else if (hasReply && isEditing) {
          replySectionHtml = `
            <form class="vd-review-form" data-reply-form="${rid}" data-is-edit="true">
              <label class="vd-review-form-label" for="vd-reply-input-${rid}">Edit your public reply</label>
              <textarea id="vd-reply-input-${rid}" class="vd-input vd-review-textarea" rows="3" required>${escapeHtml(r.vendor_reply)}</textarea>
              <div class="vd-review-form-actions">
                <button type="button" class="vd-btn vd-btn--ghost vd-btn--sm" data-cancel-edit="${rid}">Cancel</button>
                <button type="submit" class="vd-btn vd-btn--primary vd-btn--sm">Save Changes</button>
              </div>
            </form>`;
        } else {
          replySectionHtml = `
            <form class="vd-review-form" data-reply-form="${rid}" data-is-edit="false">
              <textarea class="vd-input vd-review-textarea" rows="2" placeholder="Write a public reply to this review..." required></textarea>
              <div class="vd-review-form-actions">
                <button type="submit" class="vd-btn vd-btn--primary vd-btn--sm">Post Reply</button>
              </div>
            </form>`;
        }

        return `
          <article class="vd-review-card">
            <div class="vd-review-head">
              <div class="vd-review-author">
                <strong class="vd-review-name">${escapeHtml(client.name)}${verifiedSvg}</strong>
                <span class="vd-review-stars" aria-label="${rating} out of 5 stars">${"★".repeat(rating)}${"☆".repeat(Math.max(0, 5 - rating))}</span>
                <span class="vd-review-score">${rating.toFixed(1)}</span>
              </div>
              <div class="vd-review-meta">
                ${r.booking_id ? `<span>Booking #${r.booking_id}</span>` : ""}
                ${dateLabel ? `<span>${escapeHtml(dateLabel)}</span>` : ""}
              </div>
            </div>
            <p class="vd-review-comment">${escapeHtml(r.comment || "No written comment provided.")}</p>
            ${replySectionHtml}
          </article>`;
      })
      .join("");

    listEl.querySelectorAll("[data-edit-reply]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingReviewId = Number(btn.dataset.editReply);
        renderStudioReviews();
        const textarea = document.getElementById(`vd-reply-input-${editingReviewId}`);
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        }
      });
    });

    listEl.querySelectorAll("[data-cancel-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingReviewId = null;
        renderStudioReviews();
      });
    });

    listEl.querySelectorAll("[data-reply-form]").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const rid = Number(form.dataset.replyForm);
        const isEdit = form.dataset.isEdit === "true";
        const textarea = form.querySelector("textarea");
        const submitBtn = form.querySelector('button[type="submit"]');
        const reply = (textarea?.value || "").trim();
        if (!reply) return;

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = isEdit ? "Saving..." : "Posting...";
        }

        try {
          await api.post(`/reviews/${rid}/reply`, { reply });
          editingReviewId = null;
          showToast(isEdit ? "Public reply updated!" : "Public reply posted!");
          await loadStudioReviews();
        } catch (err) {
          showToast(err.message || "Failed to save reply.");
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = isEdit ? "Save Changes" : "Post Reply";
          }
        }
      });
    });
  }

  async function loadStudioReviews() {
    const listEl = document.getElementById("vd-reviews-list");
    if (!listEl || !currentStudioId) return;
    try {
      const res = await api.get(`/reviews/studio/${currentStudioId}`);
      allReviews = Array.isArray(res.data) ? res.data : [];

      const total = allReviews.length;
      const repliedCount = allReviews.filter((r) => r.vendor_reply && String(r.vendor_reply).trim()).length;
      const unansweredCount = total - repliedCount;
      const avgRating =
        total > 0
          ? (allReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / total).toFixed(1)
          : "—";

      const avgEl = document.getElementById("vd-rev-avg");
      const totalEl = document.getElementById("vd-rev-total");
      const unansweredEl = document.getElementById("vd-rev-unanswered");
      const repliedEl = document.getElementById("vd-rev-replied");
      if (avgEl) avgEl.textContent = total > 0 ? `${avgRating} ★` : "—";
      if (totalEl) totalEl.textContent = String(total);
      if (unansweredEl) unansweredEl.textContent = String(unansweredCount);
      if (repliedEl) repliedEl.textContent = String(repliedCount);

      const navBadge = document.getElementById("vd-nav-reviews-badge");
      if (navBadge) {
        navBadge.textContent = String(unansweredCount);
        navBadge.hidden = unansweredCount === 0;
      }

      const revCounts = { all: total, unanswered: unansweredCount, replied: repliedCount };
      document.querySelectorAll("[data-rev-count]").forEach((el) => {
        const val = revCounts[el.dataset.revCount] ?? 0;
        el.textContent = String(val);
        el.classList.toggle("is-zero", val === 0);
      });

      renderStudioReviews();
    } catch (err) {
      listEl.setAttribute("aria-busy", "false");
      listEl.innerHTML = `<p class="vd-muted">${escapeHtml(err.message || "Could not load reviews.")}</p>`;
    }
  }

  /* ------------------------------------------------------------------------
     4. Client Inbox (3-Column Workspace Matching Client Chat)
     ------------------------------------------------------------------------ */
  const chatShellEl = document.getElementById("vd-chat-shell");
  const chatMobileBackBtn = document.getElementById("vd-chat-mobile-back");
  const chatUnreadBadgeEl = document.getElementById("vd-chat-unread-badge");
  const chatUnreadTabEl = document.getElementById("vd-chat-unread-tab");
  const chatSearchInput = document.getElementById("vd-chat-search");
  const chatFilterBtns = Array.from(document.querySelectorAll(".vd-chat-filter-pill[data-chat-filter]"));
  const chatThreadsEl = document.getElementById("vd-chat-threads");
  const chatActiveAvatarEl = document.getElementById("vd-chat-active-avatar");
  const chatHeaderEl = document.getElementById("vd-chat-header");
  const chatSubEl = document.getElementById("vd-chat-sub");
  const chatMessagesEl = document.getElementById("vd-chat-messages");
  const chatFormEl = document.getElementById("vd-chat-form");
  const chatInputEl = document.getElementById("vd-chat-input");
  const chatSendBtn = document.getElementById("vd-chat-send-btn");
  const chatAttachBtn = document.getElementById("vd-chat-attach-btn");
  const chatAttachLabel = document.getElementById("vd-chat-attach-label");
  const chatFileInput = document.getElementById("vd-chat-file");
  const chatAttachmentPreview = document.getElementById("vd-chat-attachment-preview");
  const chatAttachmentThumb = document.getElementById("vd-chat-attachment-thumb");
  const chatAttachmentName = document.getElementById("vd-chat-attachment-name");
  const chatAttachmentClear = document.getElementById("vd-chat-attachment-clear");
  const chatBookingSideEl = document.getElementById("vd-chat-booking-side");
  const chatArchivedTabEl = document.getElementById("vd-chat-archived-tab");
  const chatArchiveBtnEl = document.getElementById("vd-chat-archive-btn");

  function formatVendorChatBody(text) {
    const escaped = escapeHtml(text || "");
    return escaped
      .replace(/(https?:\/\/[^\s<]+)/g, (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;">${url}</a>`)
      .replace(/(\/pages\/booking\/checkout\.html\?booking_id=(\d+))/g, (path, _full, bid) => {
        const booking = allBookings.find((b) => Number(b.booking_id) === Number(bid));
        const payStatus = String(booking?.payment_status || "").toLowerCase();
        if (payStatus === "paid" || payStatus === "fully_paid") {
          return `<br /><span class="vd-msg-pay-link" style="background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;cursor:default;pointer-events:none;">✓ Paid / Completed</span>`;
        }
        if (payStatus === "downpayment_paid" || payStatus === "partial") {
          return `<br /><span class="vd-msg-pay-link" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a;cursor:default;pointer-events:none;">✓ Downpayment Paid</span>`;
        }
        const rel = `../booking/checkout.html?${path.split("?")[1]}`;
        return `<br /><a href="${rel}" class="vd-msg-pay-link">Checkout Payment Link →</a>`;
      })
      .replace(/\n/g, "<br />");
  }

  let allConversations = [];
  let activeChatFilter = "all";
  let chatSearchQuery = "";
  let pendingChatAttachmentUrl = null;
  let activeChatClientName = "";
  let lastChatThreadsSig = "";
  let lastChatMessagesSig = "";
  let isChatPollInFlight = false;
  let chatPollTimer = null;

  function getThreadsSignature(list) {
    return (list || [])
      .map((t) => `${t.conversation_id}:${t.last_message || ""}:${t.unread_count || 0}`)
      .join("|");
  }

  function getMessagesSignature(list) {
    return (list || [])
      .map((m) => `${m.message_id}:${m.body || ""}:${m.attachment_url || ""}`)
      .join("|");
  }

  function isNearBottom(el, threshold = 80) {
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
  }

  function renderChatMessagesDom(convId, msgs, { autoScroll = true } = {}) {
    if (!chatMessagesEl) return;
    chatMessagesEl.setAttribute("aria-busy", "false");

    if (msgs.length === 0) {
      chatMessagesEl.innerHTML = `<p class="vd-chat-empty-hint">No messages yet. Say hello to ${escapeHtml(activeChatClientName)}!</p>`;
      return;
    }

    let lastDayKey = "";
    chatMessagesEl.innerHTML = msgs
      .map((m) => {
        const isMine = Number(m.sender_id) === Number(currentUser?.user_id);
        const d = m.sent_at ? new Date(m.sent_at) : null;
        const dayKey = d && !Number.isNaN(d.getTime())
          ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
          : "";
        let dayDividerHtml = "";
        if (dayKey && dayKey !== lastDayKey) {
          lastDayKey = dayKey;
          dayDividerHtml = `<p class="vd-chat-timestamp">${escapeHtml(formatChatDayLabel(m.sent_at))}</p>`;
        }
        const timeStr = formatChatTimeOnly(m.sent_at);
        const fullTimeStr = formatChatTimestamp(m.sent_at);
        const imgUrl = m.attachment_url ? api.resolveAssetUrl(m.attachment_url, "../../") : "";
        const imgHtml = imgUrl
          ? `<button type="button" class="vd-msg-attachment-btn" data-lightbox-src="${escapeHtml(imgUrl)}" data-lightbox-alt="Shared photo" aria-label="View shared photo"><img src="${escapeHtml(imgUrl)}" alt="Shared photo" class="vd-msg-attachment" loading="lazy" /></button>`
          : "";
        const bodyHtml = m.body ? `<div>${formatVendorChatBody(m.body)}</div>` : "";
        const mediaOnlyClass = imgHtml && !m.body ? " vd-msg-bubble--media-only" : "";
        const deleteBtnHtml = isMine
          ? `<button type="button" class="vd-msg-delete-btn" data-delete-msg="${m.message_id}" title="Delete message" aria-label="Delete message">${TRASH_ICON_SVG}</button>`
          : "";
        return `
          ${dayDividerHtml}
          <div class="vd-msg-row${isMine ? " vd-msg-row--mine" : ""}">
            ${deleteBtnHtml}
            <div class="vd-msg-stack">
              <div class="vd-msg-bubble${mediaOnlyClass}">
                ${bodyHtml}
                ${imgHtml}
              </div>
              ${timeStr ? `<span class="vd-msg-time" title="${escapeHtml(fullTimeStr)}">${escapeHtml(timeStr)}</span>` : ""}
            </div>
          </div>`;
      })
      .join("");

    chatMessagesEl.querySelectorAll("[data-delete-msg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const msgId = Number(btn.dataset.deleteMsg);
        openDeleteMessageModal(convId, msgId);
      });
    });

    if (autoScroll) {
      scrollChatToBottom(chatMessagesEl);
    }
  }

  async function pollVendorChatSilently() {
    if (isChatPollInFlight || document.visibilityState !== "visible") return;
    const messagesPanel = document.getElementById("panel-messages");
    if (!messagesPanel || messagesPanel.hidden) return;
    if (!api || !api.isAuthenticated()) return;

    isChatPollInFlight = true;
    try {
      const targetConvId = activeConversationId;
      const [convRes, msgRes] = await Promise.all([
        api.get("/conversations"),
        targetConvId ? api.get(`/conversations/${targetConvId}/messages`) : Promise.resolve(null),
      ]);

      const nextThreads = Array.isArray(convRes?.data) ? convRes.data : [];
      const nextThreadsSig = getThreadsSignature(nextThreads);
      if (nextThreadsSig !== lastChatThreadsSig) {
        allConversations = nextThreads;
        if (targetConvId) {
          const activeConv = allConversations.find((c) => Number(c.conversation_id) === Number(targetConvId));
          if (activeConv) activeConv.unread_count = 0;
        }
        lastChatThreadsSig = getThreadsSignature(allConversations);
        renderChatThreads();
      }

      if (msgRes && Number(targetConvId) === Number(activeConversationId)) {
        const nextMsgs = Array.isArray(msgRes.data) ? msgRes.data : [];
        const nextMsgsSig = getMessagesSignature(nextMsgs);
        if (nextMsgsSig !== lastChatMessagesSig) {
          const shouldAutoScroll = isNearBottom(chatMessagesEl);
          lastChatMessagesSig = nextMsgsSig;
          renderChatMessagesDom(targetConvId, nextMsgs, { autoScroll: shouldAutoScroll });
          const conv = allConversations.find((c) => Number(c.conversation_id) === Number(targetConvId));
          if (conv) {
            const lastMsg = nextMsgs[nextMsgs.length - 1];
            conv.last_message = lastMsg ? (lastMsg.body || "[Attachment]") : "";
            renderChatThreads();
            renderChatBookingContext(conv, nextMsgs);
          }
        }
      }
    } catch {
      // Ignore transient polling errors
    } finally {
      isChatPollInFlight = false;
    }
  }

  function startVendorChatPolling() {
    if (chatPollTimer) return;
    chatPollTimer = setInterval(pollVendorChatSilently, 4000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        pollVendorChatSilently();
      }
    });
  }

  function openChatImageLightbox(imgUrl, altText = "Shared photo") {
    if (!imgUrl) return;
    let backdrop = document.getElementById("vd-image-lightbox");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "vd-image-lightbox";
      backdrop.className = "vd-lightbox-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
      backdrop.setAttribute("aria-label", "Image preview");
      backdrop.hidden = true;
      backdrop.innerHTML = `
        <button type="button" class="vd-lightbox-close" id="vd-lightbox-close" aria-label="Close image preview">×</button>
        <div class="vd-lightbox-content">
          <img class="vd-lightbox-img" id="vd-lightbox-img" src="" alt="" />
        </div>
      `;
      document.body.appendChild(backdrop);

      const closeLightbox = () => {
        backdrop.hidden = true;
        const img = document.getElementById("vd-lightbox-img");
        if (img) img.src = "";
      };

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop || e.target.id === "vd-lightbox-close") {
          closeLightbox();
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !backdrop.hidden) {
          closeLightbox();
        }
      });
    }

    const imgEl = document.getElementById("vd-lightbox-img");
    if (imgEl) {
      imgEl.src = imgUrl;
      imgEl.alt = altText;
    }
    backdrop.hidden = false;
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target?.closest?.("[data-lightbox-src]");
    if (!trigger) return;
    e.preventDefault();
    openChatImageLightbox(trigger.dataset.lightboxSrc, trigger.dataset.lightboxAlt || "Shared photo");
  });

  function scrollChatToBottom(el) {
    if (!el) return;
    const snap = () => {
      el.scrollTop = el.scrollHeight;
    };
    snap();
    requestAnimationFrame(snap);
    el.querySelectorAll("img").forEach((img) => {
      if (!img.complete) {
        img.addEventListener("load", snap, { once: true });
      }
    });
  }

  function renderChatAvatarHtml(avatarUrl, name) {
    if (avatarUrl) {
      const src = api.resolveAssetUrl(avatarUrl, "../../");
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(name)}" />`;
    }
    return escapeHtml((name || "C").charAt(0).toUpperCase());
  }

  function formatChatDayLabel(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const today = new Date();
    const sameDay = (a, b) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
    if (sameDay(d, today)) return "Today";
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (sameDay(d, yesterday)) return "Yesterday";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function formatChatTimeOnly(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  function formatChatTimestamp(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function formatChatShortDate(iso) {
    if (!iso) return "TBD";
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function clearPendingChatAttachment() {
    pendingChatAttachmentUrl = null;
    if (chatAttachmentPreview) chatAttachmentPreview.hidden = true;
    if (chatAttachmentThumb) chatAttachmentThumb.src = "";
    if (chatAttachmentName) chatAttachmentName.textContent = "Photo attached";
    if (chatAttachLabel) chatAttachLabel.textContent = "Attach file";
    if (chatFileInput) chatFileInput.value = "";
  }

  if (chatMobileBackBtn && chatShellEl) {
    chatMobileBackBtn.addEventListener("click", () => {
      chatShellEl.classList.remove("is-chat-open");
    });
  }

  if (chatAttachmentClear) {
    chatAttachmentClear.addEventListener("click", clearPendingChatAttachment);
  }

  if (chatSearchInput) {
    chatSearchInput.addEventListener("input", () => {
      chatSearchQuery = chatSearchInput.value.trim();
      renderChatThreads();
    });
  }

  chatFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeChatFilter = btn.dataset.chatFilter || "all";
      chatFilterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderChatThreads();
    });
  });

  if (chatAttachBtn && chatFileInput) {
    chatAttachBtn.addEventListener("click", () => chatFileInput.click());
    chatFileInput.addEventListener("change", async () => {
      const file = chatFileInput.files?.[0];
      if (!file) return;
      chatAttachBtn.disabled = true;
      if (chatAttachLabel) chatAttachLabel.textContent = "Uploading...";
      try {
        const fd = new FormData();
        fd.append("file", file);
        const upRes = await api.post("/uploads/image", fd, true);
        const url = upRes.data?.image_url || null;
        if (!url) throw new Error("Upload succeeded but returned no image URL.");
        pendingChatAttachmentUrl = url;
        if (chatAttachmentThumb) {
          chatAttachmentThumb.src = api.resolveAssetUrl(url, "../../");
        }
        if (chatAttachmentName) {
          chatAttachmentName.textContent = file.name;
        }
        if (chatAttachLabel) {
          chatAttachLabel.textContent = `Attached: ${file.name.slice(0, 18)}`;
        }
        if (chatAttachmentPreview) chatAttachmentPreview.hidden = false;
        showToast("Photo attached! Click Send to share it.");
      } catch (err) {
        showToast(err.message || "Photo upload failed.");
        clearPendingChatAttachment();
      } finally {
        chatAttachBtn.disabled = false;
        chatFileInput.value = "";
      }
    });
  }

  if (chatInputEl) {
    chatInputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (chatFormEl) chatFormEl.requestSubmit();
      }
    });
  }

  function updateChatUnreadCounters() {
    const unreadThreads = allConversations.filter((c) => !c.is_archived && Number(c.unread_count || 0) > 0).length;
    const archivedThreads = allConversations.filter((c) => Boolean(c.is_archived)).length;
    if (chatUnreadBadgeEl) chatUnreadBadgeEl.textContent = `${unreadThreads} unread`;
    if (chatUnreadTabEl) chatUnreadTabEl.textContent = `Unread (${unreadThreads})`;
    if (chatArchivedTabEl) chatArchivedTabEl.textContent = `Archived (${archivedThreads})`;
  }

  const selectedChatBookingByConv = new Map();

  function renderChatBookingContext(conv, messages) {
    if (!chatBookingSideEl) return;
    const clientBookings = allBookings.filter((b) => Number(b.client_id) === Number(conv.client_id));
    const savedBookingId = selectedChatBookingByConv.get(Number(conv.conversation_id));
    const matchingBooking =
      (savedBookingId && clientBookings.find((b) => Number(b.booking_id) === Number(savedBookingId))) ||
      clientBookings.find((b) => ACTIVE_BOOKING_STATUSES.includes(b.status)) ||
      clientBookings[0] ||
      null;

    const sharedImages = (messages || [])
      .filter((m) => m.attachment_url)
      .map((m) => api.resolveAssetUrl(m.attachment_url, "../../"));

    const filesHtml =
      sharedImages.length > 0
        ? sharedImages
            .slice(0, 6)
            .map(
              (url) =>
                `<button type="button" class="vd-shared-thumb" data-lightbox-src="${escapeHtml(url)}" data-lightbox-alt="Shared attachment" aria-label="View shared photo"><img src="${escapeHtml(url)}" alt="Shared attachment" loading="lazy" /></button>`
            )
            .join("")
        : `<p style="grid-column:1/-1;font-size:13px;color:#888;margin:0;">No files shared in this chat yet.</p>`;

    if (!matchingBooking) {
      chatBookingSideEl.innerHTML = `
        <p style="font-size:14px;color:#6b6b6b;margin:0;">
          No booking from <strong>${escapeHtml(conv.client_name)}</strong> yet.
        </p>
        <div>
          <p class="vd-shared-files__title">Shared Files</p>
          <div class="vd-shared-files__grid">${filesHtml}</div>
        </div>
      `;
      return;
    }

    const pkg = allPackages.find((p) => Number(p.package_id) === Number(matchingBooking.package_id));
    const photoSrc = api.resolveAssetUrl(
      pkg?.image_url || "assets/placeholder-image.webp",
      "../../"
    );
    const pay = getPaymentSummary(matchingBooking.payment_status);
    const isPaid = pay.tone === "paid" || pay.tone === "partial";
    const statusText = String(matchingBooking.status || "pending").replace("_", " ");
    const formattedStatus = statusText.charAt(0).toUpperCase() + statusText.slice(1);

    const bookingSwitcherHtml =
      clientBookings.length > 1
        ? `
          <div style="margin-bottom: 10px;">
            <label for="vd-chat-booking-switcher" style="display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#7a6a66;margin-bottom:4px;">
              Select Booking (${clientBookings.length})
            </label>
            <select id="vd-chat-booking-switcher" style="width:100%;padding:7px 10px;border:1px solid #e2d8d5;border-radius:8px;font-size:12.5px;background:#fff;color:#2c1810;">
              ${clientBookings
                .map((b) => {
                  const ref = `#FLK-${b.booking_id}`;
                  const dateLabel = formatChatShortDate(b.event_date);
                  const st = String(b.status || "pending").replace(/_/g, " ");
                  const selected = Number(b.booking_id) === Number(matchingBooking.booking_id) ? "selected" : "";
                  return `<option value="${b.booking_id}" ${selected}>${escapeHtml(ref)} · ${escapeHtml(b.package_name || "Package")} (${escapeHtml(dateLabel)}) — ${escapeHtml(st)}</option>`;
                })
                .join("")}
            </select>
          </div>
        `
        : "";

    chatBookingSideEl.innerHTML = `
      ${bookingSwitcherHtml}
      <img src="${escapeHtml(photoSrc)}" alt="${escapeHtml(matchingBooking.package_name)}" class="vd-booking-side__photo" />
      <div>
        <h3 class="vd-booking-side__title">${escapeHtml(matchingBooking.package_name || "Photobooth Package")}</h3>
        <p class="vd-booking-side__sub">${escapeHtml(matchingBooking.event_type || "Photobooth Event")}</p>
      </div>
      <div class="vd-booking-side__kv">
        <div class="vd-kv-row"><span>Event date</span><strong>${escapeHtml(formatChatShortDate(matchingBooking.event_date))}</strong></div>
        <div class="vd-kv-row"><span>Payment</span><strong class="${isPaid ? "is-paid" : ""}">${escapeHtml(pay.label)}</strong></div>
        <div class="vd-kv-row"><span>Client</span><strong>${escapeHtml(conv.client_name)}</strong></div>
      </div>
      <div class="vd-status-pill-soft">${escapeHtml(formattedStatus)}</div>
      <button type="button" class="vd-btn vd-btn--primary" id="vd-chat-view-booking-btn" style="width:100%;">View booking</button>
      <div>
        <p class="vd-shared-files__title">Shared Files</p>
        <div class="vd-shared-files__grid">${filesHtml}</div>
      </div>
    `;

    const switcherEl = document.getElementById("vd-chat-booking-switcher");
    if (switcherEl) {
      switcherEl.addEventListener("change", () => {
        selectedChatBookingByConv.set(Number(conv.conversation_id), Number(switcherEl.value));
        renderChatBookingContext(conv, messages);
      });
    }

    const viewBookingBtn = document.getElementById("vd-chat-view-booking-btn");
    if (viewBookingBtn) {
      viewBookingBtn.addEventListener("click", () => openBookingDrawer(matchingBooking));
    }
  }

  function renderChatThreads() {
    updateChatUnreadCounters();
    if (!chatThreadsEl) return;
    const q = chatSearchQuery.toLowerCase();
    const filtered = allConversations.filter((c) => {
      const isArch = Boolean(c.is_archived);
      if (activeChatFilter === "archived") {
        if (!isArch) return false;
      } else {
        if (isArch) return false;
        if (activeChatFilter === "unread" && Number(c.unread_count || 0) <= 0) return false;
      }
      if (
        q &&
        !(c.client_name || "").toLowerCase().includes(q) &&
        !(c.last_message || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      const emptyTxt = activeChatFilter === "archived" ? "No archived conversations." : "No conversations found.";
      chatThreadsEl.innerHTML = `<p style="font-size:14px;color:#6b6b6b;padding:12px;margin:0;">${emptyTxt}</p>`;
      return;
    }

    chatThreadsEl.innerHTML = filtered
      .map((t) => {
        const isActive = Number(t.conversation_id) === Number(activeConversationId);
        const hasUnread = Number(t.unread_count || 0) > 0;
        return `
          <button type="button" class="vd-thread-item${isActive ? " is-active" : ""}" data-conv-id="${t.conversation_id}">
            <span class="vd-chat-avatar">${renderChatAvatarHtml(t.client_avatar, t.client_name)}</span>
            <span class="vd-thread-preview">
              <span class="vd-thread-name-row">
                <span class="vd-thread-name">${escapeHtml(t.client_name)}</span>
                ${hasUnread ? '<span class="vd-unread-dot" aria-label="Unread"></span>' : ""}
              </span>
              <span class="vd-thread-snippet">${escapeHtml(t.last_message || "New inquiry")}</span>
            </span>
          </button>`;
      })
      .join("");

    chatThreadsEl.querySelectorAll("[data-conv-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const conv = allConversations.find((c) => Number(c.conversation_id) === Number(btn.dataset.convId));
        if (conv) loadConversationMessages(conv.conversation_id, conv.client_name);
      });
    });
  }

  async function loadConversationMessages(convId, clientName) {
    if (activeConversationId !== convId) {
      clearPendingChatAttachment();
    }
    activeConversationId = convId;
    const conv = allConversations.find((c) => Number(c.conversation_id) === Number(convId));
    activeChatClientName = conv?.client_name || clientName || activeChatClientName;

    if (chatShellEl) chatShellEl.classList.add("is-chat-open");
    if (conv) conv.unread_count = 0;
    renderChatThreads();

    if (chatActiveAvatarEl) {
      chatActiveAvatarEl.innerHTML = renderChatAvatarHtml(conv?.client_avatar, activeChatClientName);
    }
    if (chatHeaderEl) chatHeaderEl.textContent = activeChatClientName;
    if (chatSubEl) chatSubEl.textContent = "Client booking conversation";
    if (chatArchiveBtnEl && conv) {
      chatArchiveBtnEl.hidden = false;
      chatArchiveBtnEl.textContent = conv.is_archived ? "Unarchive" : "Archive";
      chatArchiveBtnEl.onclick = async () => {
        const nextArch = !Boolean(conv.is_archived);
        chatArchiveBtnEl.disabled = true;
        try {
          await api.patch(`/conversations/${conv.conversation_id}/archive`, { archived: nextArch });
          conv.is_archived = nextArch;
          chatArchiveBtnEl.textContent = conv.is_archived ? "Unarchive" : "Archive";
          renderChatThreads();
          showToast(nextArch ? "Conversation archived." : "Conversation restored to inbox.");
        } catch (err) {
          showToast(err.message || "Could not update archive status.");
        } finally {
          chatArchiveBtnEl.disabled = false;
        }
      };
    }
    if (chatInputEl) {
      chatInputEl.disabled = false;
      chatInputEl.placeholder = `Write a message to ${activeChatClientName}…`;
    }
    if (chatAttachBtn) chatAttachBtn.disabled = false;
    if (chatSendBtn) chatSendBtn.disabled = false;

    setLoading(chatMessagesEl, "Loading messages...");

    try {
      const res = await api.get(`/conversations/${convId}/messages`);
      const msgs = Array.isArray(res.data) ? res.data : [];
      lastChatMessagesSig = getMessagesSignature(msgs);
      renderChatMessagesDom(convId, msgs, { autoScroll: true });

      if (conv) {
        const lastMsg = msgs[msgs.length - 1];
        conv.last_message = lastMsg ? (lastMsg.body || "[Attachment]") : "";
        lastChatThreadsSig = getThreadsSignature(allConversations);
        renderChatThreads();
        renderChatBookingContext(conv, msgs);
      }
    } catch (err) {
      setError(chatMessagesEl, err.message || "Failed to load messages.");
    }
  }

  function openDeleteMessageModal(convId, messageId) {
    openModal({
      eyebrow: "Messages",
      title: "Delete Message?",
      html: `
        <div class="vd-modal-form">
          <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
            Are you sure you want to delete this message? It will be permanently removed from the conversation.
          </p>
          <div class="vd-modal-actions">
            <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
            <button type="button" class="vd-btn vd-btn--danger-solid" id="vd-confirm-del-msg-btn">Delete</button>
          </div>
        </div>
      `,
    });

    const confirmBtn = document.getElementById("vd-confirm-del-msg-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deleting...";
        try {
          await api.delete(`/conversations/${convId}/messages/${messageId}`);
          closeModal();
          showToast("Message deleted.");
          await loadConversationMessages(convId, activeChatClientName);
        } catch (err) {
          showToast(err.message || "Could not delete message.");
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Delete";
        }
      });
    }
  }

  async function loadConversations() {
    setLoading(chatThreadsEl, "Loading inbox...");
    try {
      const res = await api.get("/conversations");
      allConversations = Array.isArray(res.data) ? res.data : [];
      lastChatThreadsSig = getThreadsSignature(allConversations);
      chatThreadsEl.setAttribute("aria-busy", "false");
      startVendorChatPolling();

      if (allConversations.length === 0) {
        updateChatUnreadCounters();
        chatThreadsEl.innerHTML = `<p style="font-size:14px;color:#6b6b6b;padding:12px;margin:0;">No client messages yet.</p>`;
        return;
      }

      renderChatThreads();
      if (!activeConversationId && allConversations.length > 0) {
        const first = allConversations[0];
        loadConversationMessages(first.conversation_id, first.client_name);
      }
    } catch (err) {
      setError(chatThreadsEl, err.message || "Failed to load conversations.", loadConversations);
    }
  }

  if (chatFormEl) {
    chatFormEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = (chatInputEl?.value || "").trim();
      if ((!body && !pendingChatAttachmentUrl) || !activeConversationId) return;
      if (chatSendBtn) {
        chatSendBtn.disabled = true;
        chatSendBtn.textContent = "Sending...";
      }
      try {
        const payload = {};
        if (body) payload.body = body;
        if (pendingChatAttachmentUrl) payload.attachment_url = pendingChatAttachmentUrl;
        await api.post(`/conversations/${activeConversationId}/messages`, payload);
        chatInputEl.value = "";
        clearPendingChatAttachment();

        const conv = allConversations.find((c) => Number(c.conversation_id) === Number(activeConversationId));
        if (conv) conv.last_message = body || "[Attachment]";
        await loadConversationMessages(activeConversationId, activeChatClientName);
      } catch (err) {
        showToast(err.message || "Failed to send reply.");
      } finally {
        if (chatSendBtn) {
          chatSendBtn.disabled = false;
          chatSendBtn.textContent = "Send";
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Studio Profile Settings & KYC Status
     ------------------------------------------------------------------------ */
  const studioFormEl = document.getElementById("vd-studio-form");
  const kycListEl = document.getElementById("vd-kyc-list");

  const PLACEHOLDER_MEDIA_URL = "../../assets/placeholder-image.webp";

  function renderMediaPreview(elId, url, altText, emptyText) {
    const el = document.getElementById(elId);
    if (!el) return;
    const src = url ? api.resolveAssetUrl(url, "../../") : PLACEHOLDER_MEDIA_URL;
    const alt = url ? altText : emptyText;
    el.innerHTML = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_MEDIA_URL}';" />`;
  }

  function applyStudioApprovalGate(studio, kycItems) {
    const bannerEl = document.getElementById("vd-kyc-gate-banner");
    const storefrontLink = document.getElementById("vd-view-storefront-link");
    const studioStatus = (studio?.status || "active").toLowerCase();
    isStudioApproved = studioStatus === "active";

    tabBtns.forEach((btn) => {
      const locked = !isStudioApproved && !UNLOCKED_PENDING_TABS.has(btn.dataset.tab);
      btn.classList.toggle("is-locked", locked);
      btn.setAttribute("aria-disabled", String(locked));
      if (locked) {
        btn.title = "Unlocks after HQ Admin approves your KYC verification";
      } else {
        btn.removeAttribute("title");
      }
    });

    if (storefrontLink) {
      storefrontLink.classList.toggle("is-locked", !isStudioApproved);
      storefrontLink.setAttribute("aria-disabled", String(!isStudioApproved));
      if (!isStudioApproved) {
        storefrontLink.title = "Public storefront goes live once HQ Admin approves your KYC";
      } else {
        storefrontLink.removeAttribute("title");
      }
    }

    if (bannerEl) {
      if (isStudioApproved) {
        bannerEl.hidden = true;
        bannerEl.innerHTML = "";
      } else {
        const latestKyc = Array.isArray(kycItems) && kycItems.length > 0 ? kycItems[0] : null;
        const kycStatus = (latestKyc?.status || "").toLowerCase();
        const isActionNeeded = kycStatus === "rejected" || kycStatus === "resubmit_required";
        bannerEl.className = `vd-kyc-gate-banner${isActionNeeded ? " vd-kyc-gate-banner--rejected" : ""}`;

        let headline = "Pending HQ Admin Approval";
        let detail = "Your studio application and KYC documents are under review. Your public storefront and booking tools will unlock automatically once approved.";
        if (kycStatus === "resubmit_required") {
          headline = "KYC Resubmission Requested";
          detail = latestKyc.admin_remarks
            ? `Admin remarks: ${latestKyc.admin_remarks}`
            : "HQ Admin requested updated KYC documents before approving your studio.";
        } else if (kycStatus === "rejected") {
          headline = "KYC Verification Not Approved";
          detail = latestKyc.admin_remarks
            ? `Admin remarks: ${latestKyc.admin_remarks}`
            : "Your previous KYC submission was not approved. You can submit updated business documents below.";
        } else if (!latestKyc) {
          headline = "KYC Verification Required";
          detail = "Submit your business permit or registration documents in the KYC Verification tab so HQ Admin can approve and publish your studio.";
        }

        bannerEl.innerHTML = `
          <div class="vd-kyc-gate-banner-copy">
            <strong>${escapeHtml(headline)}</strong>
            <span>${escapeHtml(detail)}</span>
          </div>
          <button type="button" class="vd-btn vd-btn--secondary vd-btn--sm" id="vd-gate-goto-kyc">
            ${isActionNeeded || !latestKyc ? "Open KYC Form" : "View KYC Status"}
          </button>
        `;
        bannerEl.hidden = false;
        const gotoKycBtn = document.getElementById("vd-gate-goto-kyc");
        if (gotoKycBtn) {
          gotoKycBtn.addEventListener("click", () => activateTab("kyc"));
        }
      }
    }

    if (!initialGateApplied) {
      initialGateApplied = true;
      if (!isStudioApproved) {
        activateTab("kyc");
      }
    }
  }

  const storefrontLinkEl = document.getElementById("vd-view-storefront-link");
  if (storefrontLinkEl) {
    storefrontLinkEl.addEventListener("click", (e) => {
      if (!isStudioApproved) {
        e.preventDefault();
        showToast("Your public storefront will go live once HQ Admin approves your KYC.");
      }
    });
  }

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
        renderMediaPreview("vd-cover-preview", s.cover_photo_url, `${s.studio_name || "Studio"} cover photo`, "No cover photo uploaded yet");
        if (s.status === "active") {
          loadPortfolioGallery(s.studio_id);
        } else if (portfolioGalleryEl) {
          portfolioGalleryEl.innerHTML = `<p class="vd-muted" style="grid-column:1/-1;margin:0;">Portfolio gallery unlocks once your studio is approved by HQ Admin.</p>`;
        }
      }

      const kycItems = Array.isArray(kycRes.data) ? kycRes.data : [];
      applyStudioApprovalGate(s, kycItems);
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

  // Cloudinary Media Uploads (Cover, Portfolio) & KYC Submission
  const uploadCoverBtn = document.getElementById("vd-upload-cover-btn");
  const coverFileInput = document.getElementById("vd-cover-file");
  if (uploadCoverBtn && coverFileInput) {
    const coverBtnLabel = uploadCoverBtn.querySelector("span") || uploadCoverBtn;
    uploadCoverBtn.addEventListener("click", () => coverFileInput.click());
    coverFileInput.addEventListener("change", async () => {
      const file = coverFileInput.files?.[0];
      if (!file) return;
      uploadCoverBtn.disabled = true;
      coverBtnLabel.textContent = "Uploading...";
      try {
        const fd = new FormData();
        fd.append("file", file);
        const up = await api.post("/uploads/image", fd, true);
        await api.put("/vendor/studio", { cover_photo_url: up.data.image_url });
        renderMediaPreview("vd-cover-preview", up.data.image_url, "Studio cover photo", "No cover photo uploaded yet");
        showToast("Studio cover photo updated!");
      } catch (err) {
        showToast(err.message || "Cover upload failed.");
      } finally {
        coverFileInput.value = "";
        uploadCoverBtn.disabled = false;
        coverBtnLabel.textContent = "Change Cover";
      }
    });
  }

  const portfolioGalleryEl = document.getElementById("vd-portfolio-gallery");

  async function loadPortfolioGallery(studioId) {
    if (!portfolioGalleryEl || !studioId) return;
    try {
      const detailRes = await api.get(`/marketplace/studios/${studioId}`);
      const rawItems = detailRes.data?.portfolio_images || detailRes.data?.portfolio;
      const items = Array.isArray(rawItems) ? rawItems : [];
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
              <img src="${escapeHtml(src)}" alt="Portfolio photo" loading="lazy" decoding="async" style="width:100%;height:84px;object-fit:cover;display:block;" />
              ${
                canDelete
                  ? `<button type="button" class="vd-btn vd-btn--danger vd-btn--sm" data-del-public-id="${escapeHtml(img.public_id)}" style="width:100%;border-radius:0;padding:4px 6px;font-size:11px;">Remove</button>`
                  : `<span style="display:block;text-align:center;font-size:11px;color:#7a5a5b;padding:4px;">Seeded</span>`
              }
            </div>`;
        })
        .join("");

      portfolioGalleryEl.querySelectorAll("[data-del-public-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const publicId = btn.dataset.delPublicId;
          if (!publicId) return;
          const imgSrc = btn.closest("div")?.querySelector("img")?.getAttribute("src") || "";
          openModal({
            eyebrow: "Portfolio Gallery",
            title: "Remove Portfolio Photo?",
            html: `
              <div class="vd-modal-form">
                ${
                  imgSrc
                    ? `<div class="vd-media-preview vd-media-preview--cover" style="height:160px;">
                         <img src="${escapeHtml(imgSrc)}" alt="Photo to remove" />
                       </div>`
                    : ""
                }
                <p style="margin:0;font-size:13.5px;color:#524e49;line-height:1.5;">
                  This photo will be permanently removed from your public Studio Details and Package galleries.
                </p>
                <div class="vd-modal-actions">
                  <button type="button" class="vd-btn vd-btn--ghost" data-modal-cancel>Cancel</button>
                  <button type="button" class="vd-btn vd-btn--danger" id="vd-confirm-del-photo-btn">Remove Photo</button>
                </div>
              </div>
            `,
          });

          const confirmBtn = document.getElementById("vd-confirm-del-photo-btn");
          if (confirmBtn) {
            confirmBtn.addEventListener("click", async () => {
              confirmBtn.disabled = true;
              confirmBtn.textContent = "Removing...";
              try {
                await api.delete("/uploads/image", { public_id: publicId });
                closeModal();
                showToast("Portfolio photo removed.");
                await loadPortfolioGallery(studioId);
              } catch (err) {
                showToast(err.message || "Failed to remove photo.");
                confirmBtn.disabled = false;
                confirmBtn.textContent = "Remove Photo";
              }
            });
          }
        });
      });
    } catch {
      portfolioGalleryEl.innerHTML = "";
    }
  }

  const uploadPortfolioBtn = document.getElementById("vd-upload-portfolio-btn");
  const portfolioFileInput = document.getElementById("vd-portfolio-files");
  if (uploadPortfolioBtn && portfolioFileInput) {
    uploadPortfolioBtn.addEventListener("click", () => portfolioFileInput.click());
    portfolioFileInput.addEventListener("change", async () => {
      const files = portfolioFileInput.files;
      if (!files || files.length === 0) return;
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
        portfolioFileInput.value = "";
        uploadPortfolioBtn.disabled = false;
        uploadPortfolioBtn.textContent = "+ Add Photos";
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
     Strict Full-Screen Pending Approval Gate (Blocks Dashboard Until Approved)
     ------------------------------------------------------------------------ */
  const pendingScreenEl = document.getElementById("vd-pending-screen");
  const pendingLogoutBtn = document.getElementById("vd-pending-logout-btn");
  const pendingRefreshBtn = document.getElementById("vd-pending-refresh-btn");
  const pendingResubmitForm = document.getElementById("vd-pending-resubmit-form");

  if (pendingLogoutBtn) {
    pendingLogoutBtn.addEventListener("click", async () => {
      if (api) await api.logout();
      window.location.replace("login.html");
    });
  }

  function renderPendingGateScreen(studio, kycItems) {
    const latestKyc = Array.isArray(kycItems) && kycItems.length > 0 ? kycItems[0] : null;
    const kycStatus = (latestKyc?.status || "").toLowerCase();
    const needsResubmit = !latestKyc || kycStatus === "resubmit_required" || kycStatus === "rejected";

    const badgeEl = document.getElementById("vd-pending-status-badge");
    const titleEl = document.getElementById("vd-pending-title");
    const subEl = document.getElementById("vd-pending-sub");
    const emailEl = document.getElementById("vd-pending-email");
    const submittedAtEl = document.getElementById("vd-pending-submitted-at");
    const studioNameEl = document.getElementById("vd-pending-studio-name");
    const bizNameEl = document.getElementById("vd-pending-biz-name");
    const kycStatusEl = document.getElementById("vd-pending-kyc-status");
    const remarksRowEl = document.getElementById("vd-pending-remarks-row");
    const remarksEl = document.getElementById("vd-pending-remarks");
    const resubmitWrapEl = document.getElementById("vd-pending-resubmit-wrap");
    const resubBizInput = document.getElementById("vd-pending-resub-biz");

    if (emailEl) emailEl.textContent = currentUser?.email || "your email";
    if (studioNameEl) studioNameEl.textContent = studio?.studio_name || "—";
    if (bizNameEl) bizNameEl.textContent = latestKyc?.business_name || studio?.studio_name || "—";
    if (resubBizInput && !resubBizInput.value) {
      resubBizInput.value = latestKyc?.business_name || studio?.studio_name || "";
    }

    if (submittedAtEl) {
      submittedAtEl.textContent = latestKyc?.submitted_at
        ? `Submitted ${new Date(latestKyc.submitted_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}`
        : "";
    }

    if (kycStatus === "resubmit_required") {
      if (badgeEl) {
        badgeEl.className = "vd-badge vd-badge--rejected";
        badgeEl.textContent = "Resubmission Required";
      }
      if (titleEl) titleEl.textContent = "Updated business permit requested";
      if (subEl) {
        subEl.innerHTML = `HQ Admin reviewed your studio application and requested an updated business permit before approval. Once approved, we'll email <strong>${escapeHtml(currentUser?.email || "")}</strong>.`;
      }
      if (kycStatusEl) kycStatusEl.textContent = "Resubmission Required";
    } else if (kycStatus === "rejected") {
      if (badgeEl) {
        badgeEl.className = "vd-badge vd-badge--rejected";
        badgeEl.textContent = "Not Approved";
      }
      if (titleEl) titleEl.textContent = "Your application was not approved";
      if (subEl) {
        subEl.innerHTML = `HQ Admin did not approve your previous verification submission. Review the remarks below and upload an updated business permit to reapply.`;
      }
      if (kycStatusEl) kycStatusEl.textContent = "Not Approved";
    } else if (!latestKyc) {
      if (badgeEl) {
        badgeEl.className = "vd-badge vd-badge--pending";
        badgeEl.textContent = "KYC Required";
      }
      if (titleEl) titleEl.textContent = "Upload your business permit to get approved";
      if (subEl) {
        subEl.innerHTML = `Submit your supporting business permit below so HQ Admin can verify and activate your studio on Flicksy.`;
      }
      if (kycStatusEl) kycStatusEl.textContent = "Awaiting KYC Document";
    } else {
      if (badgeEl) {
        badgeEl.className = "vd-badge vd-badge--pending";
        badgeEl.textContent = "Pending Review";
      }
      if (titleEl) titleEl.textContent = "Your studio application is under review";
      if (subEl) {
        subEl.innerHTML = `Flicksy HQ Admin is reviewing your business permit and studio details. We will send an email to <strong>${escapeHtml(currentUser?.email || "")}</strong> once your account is approved.`;
      }
      if (kycStatusEl) kycStatusEl.textContent = "Pending HQ Admin Approval";
    }

    if (remarksRowEl && remarksEl) {
      if (latestKyc?.admin_remarks) {
        remarksEl.textContent = latestKyc.admin_remarks;
        remarksRowEl.hidden = false;
      } else {
        remarksRowEl.hidden = true;
      }
    }

    if (resubmitWrapEl) {
      resubmitWrapEl.hidden = !needsResubmit;
    }

    if (workspaceEl) workspaceEl.hidden = true;
    if (pendingScreenEl) pendingScreenEl.hidden = false;
  }

  /* ------------------------------------------------------------------------
     Vendor Topbar Notifications Bell (/api/v1/notifications)
     ------------------------------------------------------------------------ */
  let cachedNotifications = [];
  let notifPollTimer = null;
  let notifEventsBound = false;

  function formatNotifRelativeTime(isoString) {
    if (!isoString) return "";
    const ts = new Date(isoString).getTime();
    if (Number.isNaN(ts)) return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function getNotifIconSvg(type) {
    const t = String(type || "").toLowerCase();
    if (t === "message") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    }
    if (t === "payment") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`;
    }
    if (t === "verification") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`;
    }
    if (t === "booking" || t === "cancellation") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
    }
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`;
  }

  function resolveVendorNotifTab(notif) {
    const actionUrl = String(notif?.action_url || "").toLowerCase();
    const type = String(notif?.type || "").toLowerCase();
    if (actionUrl.includes("/reviews")) return "reviews";
    if (type === "message" || actionUrl.includes("/inbox")) return "messages";
    if (type === "payment") return "earnings";
    if (type === "verification" || actionUrl.includes("/verification")) return "kyc";
    return "bookings";
  }

  function closeVendorNotifDropdown() {
    const btn = document.getElementById("vd-notif-btn");
    const menu = document.getElementById("vd-notif-dropdown");
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function renderVendorNotifications() {
    const menu = document.getElementById("vd-notif-dropdown");
    const badge = document.getElementById("vd-notif-badge");
    if (!menu) return;

    const unreadCount = cachedNotifications.filter((n) => !n.is_read).length;
    if (badge) {
      badge.textContent = unreadCount > 0 ? (unreadCount > 9 ? "9+" : String(unreadCount)) : "";
      badge.hidden = unreadCount === 0;
    }

    const itemsHtml =
      cachedNotifications.length === 0
        ? `<p class="vd-notif-empty">You’re all caught up!</p>`
        : cachedNotifications
            .slice(0, 15)
            .map((n) => {
              const typeLabel = String(n.type || "update").toLowerCase();
              const timeText = formatNotifRelativeTime(n.created_at);
              return `
              <button type="button" class="vd-notif-item${n.is_read ? "" : " is-unread"}" data-vd-notif-id="${n.notification_id}">
                <span class="vd-notif-item-icon">${getNotifIconSvg(typeLabel)}</span>
                <span class="vd-notif-item-body">
                  <span class="vd-notif-msg">${escapeHtml(n.message)}</span>
                  <span class="vd-notif-meta-row">
                    <span class="vd-notif-meta">${escapeHtml(typeLabel)}</span>
                    ${timeText ? `<span>${escapeHtml(timeText)}</span>` : ""}
                  </span>
                </span>
                ${n.is_read ? "" : `<span class="vd-notif-dot" aria-label="Unread"></span>`}
              </button>`;
            })
            .join("");

    menu.innerHTML = `
      <div class="vd-notif-head">
        <span class="vd-notif-title">
          <strong>Notifications</strong>
          ${unreadCount > 0 ? `<span class="vd-notif-count">${unreadCount}</span>` : ""}
        </span>
        ${unreadCount > 0 ? `<button type="button" class="vd-notif-mark-all" id="vd-notif-mark-all">Mark all read</button>` : ""}
      </div>
      <div class="vd-notif-list">${itemsHtml}</div>
    `;

    const markAllBtn = menu.querySelector("#vd-notif-mark-all");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", async () => {
        cachedNotifications = cachedNotifications.map((n) => ({ ...n, is_read: true }));
        renderVendorNotifications();
        try {
          await api.patch("/notifications/mark-all-read");
        } catch {
          // Non-blocking
        }
      });
    }

    menu.querySelectorAll("[data-vd-notif-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nid = Number(btn.dataset.vdNotifId);
        const notif = cachedNotifications.find((n) => Number(n.notification_id) === nid);
        cachedNotifications = cachedNotifications.map((n) =>
          Number(n.notification_id) === nid ? { ...n, is_read: true } : n
        );
        renderVendorNotifications();
        closeVendorNotifDropdown();
        try {
          await api.patch(`/notifications/${nid}/read`);
        } catch {
          // Non-blocking
        }
        const targetTab = resolveVendorNotifTab(notif);
        activateTab(targetTab);
      });
    });
  }

  async function loadVendorNotifications() {
    if (!api || !api.isAuthenticated()) return;
    try {
      const res = await api.get("/notifications");
      cachedNotifications = Array.isArray(res.data) ? res.data : [];
      renderVendorNotifications();
    } catch {
      // Non-blocking
    }
  }

  function bindVendorNotificationEvents() {
    if (notifEventsBound) return;
    const wrap = document.getElementById("vd-notif-wrap");
    const btn = document.getElementById("vd-notif-btn");
    const menu = document.getElementById("vd-notif-dropdown");
    if (!wrap || !btn || !menu) return;
    notifEventsBound = true;

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      btn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        renderVendorNotifications();
        loadVendorNotifications();
      }
    });

    document.addEventListener("click", (e) => {
      if (!menu.hidden && !wrap.contains(e.target)) {
        closeVendorNotifDropdown();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        closeVendorNotifDropdown();
        btn.focus();
      }
    });

    if (!notifPollTimer) {
      notifPollTimer = setInterval(() => {
        if (document.visibilityState === "visible") {
          loadVendorNotifications();
        }
      }, 30000);
    }
  }

  async function launchApprovedWorkspace() {
    if (pendingScreenEl) pendingScreenEl.hidden = true;
    if (workspaceEl) workspaceEl.hidden = false;

    const userNameEl = document.getElementById("vd-user-name");
    const userEmailEl = document.getElementById("vd-user-email");
    const userAvatarEl = document.getElementById("vd-user-avatar");
    const displayName = currentUser.full_name || "Vendor";
    if (userNameEl) userNameEl.textContent = displayName;
    if (userEmailEl) userEmailEl.textContent = currentUser.email || "";
    if (userAvatarEl) userAvatarEl.textContent = displayName.charAt(0).toUpperCase();

    bindVendorNotificationEvents();

    await Promise.all([
      loadStudioProfileAndKyc(),
      loadBookingsAndKpis(),
      loadPackages(),
      loadAddons(),
      loadTemplates(),
      loadAvailability(),
      loadConversations(),
      loadVendorNotifications(),
    ]);
    await loadStudioReviews();
  }

  if (pendingRefreshBtn) {
    pendingRefreshBtn.addEventListener("click", async () => {
      pendingRefreshBtn.disabled = true;
      pendingRefreshBtn.textContent = "Checking...";
      try {
        const [studioRes, kycRes] = await Promise.all([
          api.get("/vendor/studio"),
          api.get("/vendor/verification"),
        ]);
        const studio = studioRes.data;
        const kycItems = Array.isArray(kycRes.data) ? kycRes.data : [];
        if (studio && (studio.status || "").toLowerCase() === "active") {
          showToast("Your studio is approved! Opening your Vendor Dashboard...");
          await launchApprovedWorkspace();
        } else {
          renderPendingGateScreen(studio, kycItems);
          showToast("Still pending HQ Admin review. We'll email you once approved.");
        }
      } catch (err) {
        showToast(err.message || "Unable to check approval status right now.");
      } finally {
        pendingRefreshBtn.disabled = false;
        pendingRefreshBtn.textContent = "Check Approval Status";
      }
    });
  }

  if (pendingResubmitForm) {
    pendingResubmitForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const bizInput = document.getElementById("vd-pending-resub-biz");
      const typeSelect = document.getElementById("vd-pending-resub-type");
      const fileInput = document.getElementById("vd-pending-resub-file");
      const errEl = document.getElementById("vd-pending-resub-error");
      const btn = document.getElementById("vd-pending-resub-btn");

      const showResubErr = (msg) => {
        if (!errEl) return;
        errEl.textContent = msg || "";
        errEl.hidden = !msg;
      };
      showResubErr("");

      const bizName = (bizInput?.value || "").trim();
      const docType = typeSelect?.value || "business_permit";
      const file = fileInput?.files?.[0];
      if (!bizName) {
        showResubErr("Please enter your registered business name.");
        bizInput?.focus();
        return;
      }
      if (!file) {
        showResubErr("Please select a business permit document to upload.");
        fileInput?.focus();
        return;
      }

      btn.disabled = true;
      btn.textContent = "Uploading & submitting...";
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("document_type", docType);
        const up = await api.post("/uploads/document", fd, true);
        const documents = up.data?.document_url
          ? [{ document_type: up.data.document_type || docType, file_url: up.data.document_url }]
          : [];

        await api.post("/vendor/verification", {
          business_name: bizName,
          business_info: `Resubmitted supporting document: ${docType} (${file.name})`,
          documents,
        });

        pendingResubmitForm.reset();
        showToast("Updated business permit submitted for HQ Admin review!");
        const [studioRes, kycRes] = await Promise.all([
          api.get("/vendor/studio"),
          api.get("/vendor/verification"),
        ]);
        renderPendingGateScreen(studioRes.data, Array.isArray(kycRes.data) ? kycRes.data : []);
      } catch (err) {
        showResubErr(err.message || "Failed to submit updated permit.");
      } finally {
        btn.disabled = false;
        btn.textContent = "Submit Updated Permit";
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

    try {
      const welcomeToast = sessionStorage.getItem("flicksy_vendor_welcome_toast");
      if (welcomeToast) {
        sessionStorage.removeItem("flicksy_vendor_welcome_toast");
        showToast(welcomeToast);
      }
    } catch {
      // Ignore sessionStorage errors
    }

    // Check studio approval status BEFORE revealing the dashboard workspace
    try {
      const [studioRes, kycRes] = await Promise.all([
        api.get("/vendor/studio"),
        api.get("/vendor/verification"),
      ]);
      const studio = studioRes.data;
      const kycItems = Array.isArray(kycRes.data) ? kycRes.data : [];

      if (!studio || (studio.status || "").toLowerCase() !== "active") {
        renderPendingGateScreen(studio, kycItems);
        return;
      }
    } catch (err) {
      showToast(err.message || "Unable to verify studio approval status.");
    }

    await launchApprovedWorkspace();
  }

  initDashboard();
})();
