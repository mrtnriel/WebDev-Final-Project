/* ==========================================================================
   Flicksy — HQ Platform Admin Dashboard Controller
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const workspaceEl = document.getElementById("ad-workspace");
  const sidebarEl = document.getElementById("ad-sidebar");
  const backdropEl = document.getElementById("ad-sidebar-backdrop");
  const mobileMenuBtn = document.getElementById("ad-mobile-menu-btn");
  const pageTitleEl = document.getElementById("ad-page-title");
  const pageSubEl = document.getElementById("ad-page-sub");
  const refreshBtn = document.getElementById("ad-refresh-btn");
  const logoutBtn = document.getElementById("ad-logout-btn");
  const toastEl = document.getElementById("flicksy-toast");

  const tabBtns = Array.from(document.querySelectorAll(".ad-side-link[data-tab]"));
  const panels = Array.from(document.querySelectorAll("[data-panel]"));

  let toastTimer = null;
  let currentAdmin = null;
  let activeTab = "overview";
  let activeKycStatus = "pending";
  let activeReportStatus = "open";
  let activePaymentStatus = "all";

  const TAB_META = {
    overview: {
      title: "Overview & KPIs",
      sub: "Live marketplace metrics, revenue split, and governance queues.",
    },
    kyc: {
      title: "Vendor KYC Queue",
      sub: "Review business permits and insurance documents before approving studios.",
    },
    users: {
      title: "User Directory",
      sub: "Search accounts by role and manage active, suspended, soft-deleted, or permanently deleted accounts.",
    },
    moderation: {
      title: "Moderation Queue",
      sub: "Investigate and resolve client or vendor abuse reports.",
    },
    payments: {
      title: "Payments & Refunds",
      sub: "Review settled bookings and toggle simulated refunds with automatic calendar release.",
    },
    categories: {
      title: "Occasion Categories",
      sub: "Manage global event taxonomy tags displayed across the marketplace.",
    },
  };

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

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function closeMobileSidebar() {
    sidebarEl?.classList.remove("is-open");
    if (backdropEl) backdropEl.hidden = true;
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener("click", () => {
      const open = sidebarEl?.classList.toggle("is-open");
      if (backdropEl) backdropEl.hidden = !open;
    });
  }
  if (backdropEl) backdropEl.addEventListener("click", closeMobileSidebar);

  function switchTab(tabName) {
    activeTab = tabName;
    tabBtns.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    panels.forEach((p) => {
      p.hidden = p.dataset.panel !== tabName;
    });
    const meta = TAB_META[tabName] || TAB_META.overview;
    if (pageTitleEl) pageTitleEl.textContent = meta.title;
    if (pageSubEl) pageSubEl.textContent = meta.sub;
    closeMobileSidebar();
  }

  tabBtns.forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
  document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.jumpTab));
  });

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (api) await api.logout();
      window.location.replace("login.html");
    });
  }

  /* ------------------------------------------------------------------------
     1. Live KPIs
     ------------------------------------------------------------------------ */
  async function loadKpis() {
    try {
      const res = await api.get("/admin/analytics/kpis");
      const m = res.data?.metrics || {};
      const q = res.data?.action_queues || {};

      document.getElementById("kpi-gmv").textContent = formatPeso(m.gross_merchandise_volume);
      document.getElementById("kpi-commission").textContent = formatPeso(m.platform_take_rate_revenue_10_percent);
      document.getElementById("kpi-vendor-net").textContent = `90% Studio Net: ${formatPeso(m.net_vendor_allocations_90_percent)}`;
      document.getElementById("kpi-studios").textContent = String(m.verified_studios ?? 0);
      document.getElementById("kpi-bookings").textContent = `Active Reservations: ${m.active_reservations ?? 0}`;
      document.getElementById("kpi-users").textContent = String(m.total_users ?? 0);
      document.getElementById("kpi-clients").textContent = `Active Clients: ${m.total_clients ?? 0}`;

      const pendingKyc = Number(q.pending_vendor_verifications || 0);
      const openReports = Number(q.open_moderation_reports || 0);

      const kycBadge = document.getElementById("ad-badge-kyc");
      if (kycBadge) {
        kycBadge.textContent = String(pendingKyc);
        kycBadge.hidden = pendingKyc === 0;
      }
      const repBadge = document.getElementById("ad-badge-reports");
      if (repBadge) {
        repBadge.textContent = String(openReports);
        repBadge.hidden = openReports === 0;
      }

      document.getElementById("ov-kyc-summary").textContent =
        pendingKyc === 0
          ? "No pending vendor KYC submissions right now."
          : `${pendingKyc} vendor verification${pendingKyc === 1 ? "" : "s"} waiting for review.`;
      document.getElementById("ov-reports-summary").textContent =
        openReports === 0
          ? "No open moderation reports right now."
          : `${openReports} open moderation report${openReports === 1 ? "" : "s"} awaiting action.`;
    } catch (err) {
      showToast(err.message || "Failed to load KPI analytics.");
    }
  }

  /* ------------------------------------------------------------------------
     2. Vendor KYC Queue
     ------------------------------------------------------------------------ */
  const kycListEl = document.getElementById("ad-kyc-list");

  async function loadKycQueue(status = activeKycStatus) {
    activeKycStatus = status;
    if (kycListEl) {
      kycListEl.setAttribute("aria-busy", "true");
      kycListEl.innerHTML = window.FlicksySkeleton
        ? window.FlicksySkeleton.rows(2, { label: `Loading ${status} submissions...` })
        : `<p class="ad-empty">Loading ${escapeHtml(status)} submissions...</p>`;
    }

    try {
      const res = await api.get(`/admin/verifications?status=${encodeURIComponent(status)}`);
      const list = Array.isArray(res.data) ? res.data : [];

      if (list.length === 0) {
        kycListEl.innerHTML = `<p class="ad-empty">No vendor verifications with status "${escapeHtml(status.replace("_", " "))}".</p>`;
        return;
      }

      kycListEl.innerHTML = list
        .map((v) => {
          const docs = Array.isArray(v.documents) ? v.documents : [];
          const docsHtml =
            docs.length > 0
              ? `<div class="ad-doc-links">${docs
                  .map(
                    (d) =>
                      `<a href="${escapeHtml(d.file_url)}" target="_blank" rel="noopener noreferrer" class="ad-doc-link">View ${escapeHtml(d.document_type || "Document")}</a>`
                  )
                  .join("")}</div>`
              : `<p class="ad-queue-card__meta">No documents attached.</p>`;

          const actionControls =
            status === "pending" || status === "resubmit_required"
              ? `
                <div class="ad-queue-actions">
                  <input type="text" class="ad-input" style="flex:1;min-width:220px;height:36px;" placeholder="Admin remarks (optional)..." data-kyc-remarks="${v.verification_id}" value="${escapeHtml(v.admin_remarks || "")}" />
                  <button type="button" class="ad-btn ad-btn--sage ad-btn--sm" data-kyc-action="approved" data-kyc-id="${v.verification_id}">Approve</button>
                  <button type="button" class="ad-btn ad-btn--ghost ad-btn--sm" data-kyc-action="resubmit_required" data-kyc-id="${v.verification_id}">Request Resubmit</button>
                  <button type="button" class="ad-btn ad-btn--danger ad-btn--sm" data-kyc-action="rejected" data-kyc-id="${v.verification_id}">Reject</button>
                </div>`
              : v.admin_remarks
              ? `<p class="ad-queue-card__meta"><strong>Remarks:</strong> ${escapeHtml(v.admin_remarks)}</p>`
              : "";

          return `
            <article class="ad-queue-card">
              <div class="ad-queue-card__head">
                <div>
                  <h3 class="ad-queue-card__title">${escapeHtml(v.business_name)}</h3>
                  <p class="ad-queue-card__meta">${escapeHtml(v.vendor_name)} (${escapeHtml(v.vendor_email)}) · Submitted ${escapeHtml(formatDate(v.submitted_at))}</p>
                </div>
                <span class="ad-badge ad-badge--${escapeHtml(v.status)}">${escapeHtml(v.status.replace("_", " "))}</span>
              </div>
              ${v.business_info ? `<p class="ad-queue-card__body">${escapeHtml(v.business_info)}</p>` : ""}
              ${docsHtml}
              ${actionControls}
            </article>`;
        })
        .join("");

      kycListEl.querySelectorAll("[data-kyc-action]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const vid = Number(btn.dataset.kycId);
          const nextStatus = btn.dataset.kycAction;
          const remarksInput = kycListEl.querySelector(`[data-kyc-remarks="${vid}"]`);
          const remarks = (remarksInput?.value || "").trim();

          btn.disabled = true;
          try {
            await api.patch(`/admin/verifications/${vid}`, {
              status: nextStatus,
              admin_remarks: remarks,
            });
            showToast(`Verification #${vid} marked as ${nextStatus.replace("_", " ")}.`);
            await Promise.all([loadKycQueue(activeKycStatus), loadKpis()]);
          } catch (err) {
            showToast(err.message || "Could not update verification.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      kycListEl.innerHTML = `<p class="ad-empty" style="color:var(--error);">${escapeHtml(err.message || "Failed to load KYC queue.")}</p>`;
    }
  }

  document.querySelectorAll("[data-kyc-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-kyc-status]").forEach((b) => b.classList.toggle("is-active", b === btn));
      loadKycQueue(btn.dataset.kycStatus);
    });
  });

  /* ------------------------------------------------------------------------
     3. User Directory
     ------------------------------------------------------------------------ */
  const usersTbody = document.getElementById("ad-users-tbody");
  const userSearchInput = document.getElementById("ad-user-search");
  const userRoleSelect = document.getElementById("ad-user-role");
  const userStatusSelect = document.getElementById("ad-user-status");

  async function loadUsers() {
    const qs = new URLSearchParams();
    if (userRoleSelect?.value) qs.set("role", userRoleSelect.value);
    if (userStatusSelect?.value) qs.set("status", userStatusSelect.value);
    if (userSearchInput?.value.trim()) qs.set("search", userSearchInput.value.trim());

    try {
      const res = await api.get(`/admin/users${qs.toString() ? `?${qs.toString()}` : ""}`);
      const list = Array.isArray(res.data) ? res.data : [];

      if (list.length === 0) {
        usersTbody.innerHTML = `<tr><td colspan="5" class="ad-empty">No matching users found.</td></tr>`;
        return;
      }

      usersTbody.innerHTML = list
        .map((u) => {
          const isSelf = currentAdmin && Number(u.user_id) === Number(currentAdmin.user_id);
          const actions = isSelf
            ? `<span class="ad-queue-card__meta">Current session</span>`
            : `
              <div class="ad-queue-actions">
                ${u.account_status !== "active" ? `<button type="button" class="ad-btn ad-btn--sage ad-btn--sm" data-user-status="active" data-user-id="${u.user_id}">Activate</button>` : ""}
                ${u.account_status === "active" ? `<button type="button" class="ad-btn ad-btn--ghost ad-btn--sm" data-user-status="suspended" data-user-id="${u.user_id}">Suspend</button>` : ""}
                ${u.account_status !== "deleted" ? `<button type="button" class="ad-btn ad-btn--danger ad-btn--sm" data-user-status="deleted" data-user-id="${u.user_id}">Soft-Delete</button>` : ""}
                <button type="button" class="ad-btn ad-btn--danger-solid ad-btn--sm" data-user-delete-perm="${u.user_id}" data-user-name="${escapeHtml(u.full_name)}" data-user-email="${escapeHtml(u.email)}" data-user-role="${escapeHtml(u.role)}">Delete Permanently</button>
              </div>`;

          return `
            <tr>
              <td>
                <strong>${escapeHtml(u.full_name)}</strong>
                <div class="ad-queue-card__meta">${escapeHtml(u.email)}</div>
              </td>
              <td><span class="ad-badge">${escapeHtml(u.role)}</span></td>
              <td><span class="ad-badge ad-badge--${escapeHtml(u.account_status)}">${escapeHtml(u.account_status)}</span></td>
              <td>${escapeHtml(formatDate(u.created_at))}</td>
              <td>${actions}</td>
            </tr>`;
        })
        .join("");

      usersTbody.querySelectorAll("[data-user-status]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const uid = Number(btn.dataset.userId);
          const nextStatus = btn.dataset.userStatus;
          btn.disabled = true;
          try {
            await api.patch(`/admin/users/${uid}/status`, { status: nextStatus });
            showToast(`User #${uid} updated to ${nextStatus}.`);
            await Promise.all([loadUsers(), loadKpis()]);
          } catch (err) {
            showToast(err.message || "Failed to update user status.");
            btn.disabled = false;
          }
        });
      });

      usersTbody.querySelectorAll("[data-user-delete-perm]").forEach((btn) => {
        btn.addEventListener("click", () => {
          openPermanentDeleteModal({
            userId: Number(btn.dataset.userDeletePerm),
            fullName: btn.dataset.userName || "this user",
            email: btn.dataset.userEmail || "",
            role: btn.dataset.userRole || "user",
          });
        });
      });
    } catch (err) {
      usersTbody.innerHTML = `<tr><td colspan="5" class="ad-empty" style="color:var(--error);">${escapeHtml(err.message || "Failed to load users.")}</td></tr>`;
    }
  }

  function openPermanentDeleteModal({ userId, fullName, email, role }) {
    let backdrop = document.getElementById("ad-perm-delete-modal-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "ad-perm-delete-modal-backdrop";
      backdrop.className = "ad-bk-modal-backdrop";
      backdrop.hidden = true;
      backdrop.innerHTML = `
        <div class="ad-bk-modal" role="dialog" aria-modal="true" aria-labelledby="ad-perm-del-title" style="max-width:460px;">
          <div class="ad-bk-modal__head">
            <div>
              <p class="ad-bk-modal__eyebrow" style="color:#b91c1c;">IRREVERSIBLE ACTION</p>
              <h3 class="ad-bk-modal__title" id="ad-perm-del-title">Permanently Delete Account</h3>
            </div>
            <button type="button" class="ad-bk-modal__close" id="ad-perm-del-close" aria-label="Close modal">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div class="ad-bk-modal__body" id="ad-perm-del-body"></div>
        </div>
      `;
      document.body.appendChild(backdrop);

      const close = () => {
        backdrop.hidden = true;
        document.body.style.overflow = "";
      };
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop || e.target.id === "ad-perm-del-close") close();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !backdrop.hidden) close();
      });
    }

    const bodyEl = document.getElementById("ad-perm-del-body");
    bodyEl.innerHTML = `
      <p style="margin:0 0 12px;color:var(--ink-2);line-height:1.5;">
        You are about to permanently delete <strong>${escapeHtml(fullName)}</strong>
        (${escapeHtml(email || `User #${userId}`)}, role: <strong>${escapeHtml(role)}</strong>).
      </p>
      <p style="margin:0 0 18px;font-size:13px;color:#b91c1c;background:#fef2f2;border:1px solid rgba(185,28,28,0.2);padding:10px 12px;border-radius:10px;line-height:1.45;">
        This will permanently remove the account and all associated studios, bookings, messages, reviews, and records from the database. This cannot be undone.
      </p>
      <div class="ad-queue-actions" style="justify-content:flex-end;">
        <button type="button" class="ad-btn ad-btn--ghost" id="ad-perm-del-cancel">Cancel</button>
        <button type="button" class="ad-btn ad-btn--danger-solid" id="ad-perm-del-confirm">Delete Permanently</button>
      </div>
    `;

    backdrop.hidden = false;
    document.body.style.overflow = "hidden";

    const cancelBtn = document.getElementById("ad-perm-del-cancel");
    const confirmBtn = document.getElementById("ad-perm-del-confirm");

    cancelBtn.addEventListener("click", () => {
      backdrop.hidden = true;
      document.body.style.overflow = "";
    });

    confirmBtn.addEventListener("click", async () => {
      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.textContent = "Deleting...";
      try {
        await api.delete(`/admin/users/${userId}`);
        backdrop.hidden = true;
        document.body.style.overflow = "";
        showToast(`User #${userId} permanently deleted.`);
        await Promise.all([loadUsers(), loadKpis()]);
      } catch (err) {
        showToast(err.message || "Failed to permanently delete user.");
        confirmBtn.disabled = false;
        cancelBtn.disabled = false;
        confirmBtn.textContent = "Delete Permanently";
      }
    });
  }

  let searchTimer = null;
  if (userSearchInput) {
    userSearchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadUsers, 250);
    });
  }
  if (userRoleSelect) userRoleSelect.addEventListener("change", loadUsers);
  if (userStatusSelect) userStatusSelect.addEventListener("change", loadUsers);

  /* ------------------------------------------------------------------------
     4. Moderation Reports Queue
     ------------------------------------------------------------------------ */
  const reportsListEl = document.getElementById("ad-reports-list");

  async function loadReports(status = activeReportStatus) {
    activeReportStatus = status;
    if (reportsListEl) {
      reportsListEl.setAttribute("aria-busy", "true");
      reportsListEl.innerHTML = window.FlicksySkeleton
        ? window.FlicksySkeleton.rows(2, { label: `Loading ${status} reports...` })
        : `<p class="ad-empty">Loading ${escapeHtml(status)} reports...</p>`;
    }

    try {
      const res = await api.get(`/admin/moderation-reports?status=${encodeURIComponent(status)}`);
      const list = Array.isArray(res.data) ? res.data : [];

      if (list.length === 0) {
        reportsListEl.innerHTML = `<p class="ad-empty">No ${escapeHtml(status)} moderation reports.</p>`;
        return;
      }

      reportsListEl.innerHTML = list
        .map((r) => {
          const evidenceHtml = r.evidence_url
            ? `<div class="ad-doc-links"><a href="${escapeHtml(r.evidence_url)}" target="_blank" rel="noopener noreferrer" class="ad-doc-link">View Evidence Screenshot</a></div>`
            : "";
          const actionsHtml =
            status === "open"
              ? `
                <div class="ad-queue-actions">
                  <button type="button" class="ad-btn ad-btn--sage ad-btn--sm" data-report-action="resolved" data-report-id="${r.report_id}">Mark Resolved</button>
                  <button type="button" class="ad-btn ad-btn--ghost ad-btn--sm" data-report-action="dismissed" data-report-id="${r.report_id}">Dismiss</button>
                </div>`
              : "";

          return `
            <article class="ad-queue-card">
              <div class="ad-queue-card__head">
                <div>
                  <h3 class="ad-queue-card__title">Report #${r.report_id} · ${escapeHtml(r.target_type)} #${r.target_id}</h3>
                  <p class="ad-queue-card__meta">Reported by ${escapeHtml(r.reporter_name)} (${escapeHtml(r.reporter_email)}) · ${escapeHtml(formatDate(r.created_at))}</p>
                </div>
                <span class="ad-badge ad-badge--${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
              </div>
              <p class="ad-queue-card__body">${escapeHtml(r.reason)}</p>
              ${evidenceHtml}
              ${actionsHtml}
            </article>`;
        })
        .join("");

      reportsListEl.querySelectorAll("[data-report-action]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const rid = Number(btn.dataset.reportId);
          const nextStatus = btn.dataset.reportAction;
          btn.disabled = true;
          try {
            await api.patch(`/admin/moderation-reports/${rid}`, { status: nextStatus });
            showToast(`Report #${rid} marked as ${nextStatus}.`);
            await Promise.all([loadReports(activeReportStatus), loadKpis()]);
          } catch (err) {
            showToast(err.message || "Failed to update report.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      reportsListEl.innerHTML = `<p class="ad-empty" style="color:var(--error);">${escapeHtml(err.message || "Failed to load reports.")}</p>`;
    }
  }

  document.querySelectorAll("[data-report-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-report-status]").forEach((b) => b.classList.toggle("is-active", b === btn));
      loadReports(btn.dataset.reportStatus);
    });
  });

  /* ------------------------------------------------------------------------
     5. Payments & Simulated Refunds
     ------------------------------------------------------------------------ */
  const paymentsTbody = document.getElementById("ad-payments-tbody");
  const paymentSearchInput = document.getElementById("ad-payment-search");

  async function loadPayments(status = activePaymentStatus) {
    activePaymentStatus = status;
    if (!paymentsTbody) return;

    const qs = new URLSearchParams();
    if (status && status !== "all") qs.set("status", status);
    if (paymentSearchInput?.value.trim()) qs.set("search", paymentSearchInput.value.trim());

    try {
      const res = await api.get(`/admin/payments${qs.toString() ? `?${qs.toString()}` : ""}`);
      const list = Array.isArray(res.data) ? res.data : [];

      if (list.length === 0) {
        paymentsTbody.innerHTML = `<tr><td colspan="5" class="ad-empty">No matching payments found.</td></tr>`;
        return;
      }

      paymentsTbody.innerHTML = list
        .map((p) => {
          const isRefunded = p.payment_status === "refunded";
          const toggleLabel = isRefunded ? "Revert Refund" : "Issue Refund";
          const toggleCls = isRefunded ? "ad-btn--ghost" : "ad-btn--danger";

          return `
            <tr>
              <td>
                <strong>Booking #${p.booking_id}</strong>
                <div class="ad-queue-card__meta">${escapeHtml(p.latest_reference || "—")} · ${escapeHtml(formatDate(p.event_date))}</div>
              </td>
              <td>
                <strong>${escapeHtml(p.client_name)}</strong>
                <div class="ad-queue-card__meta">${escapeHtml(p.studio_name)}</div>
              </td>
              <td>
                <strong>${escapeHtml(formatPeso(p.amount_paid))}</strong>
                <div class="ad-queue-card__meta">10% Fee: ${escapeHtml(formatPeso(p.commission_amount))} · ${escapeHtml(p.payment_methods || "—")}</div>
              </td>
              <td>
                <div class="ad-queue-card__meta" style="font-weight:600;color:${
                  String(p.booking_status).toLowerCase() === "completed"
                    ? "#15803d"
                    : String(p.booking_status).toLowerCase() === "confirmed"
                    ? "#1d4ed8"
                    : String(p.booking_status).toLowerCase() === "cancelled" || String(p.booking_status).toLowerCase() === "refunded"
                    ? "#b91c1c"
                    : "#4b5563"
                };">Booking: ${escapeHtml(p.booking_status)}</div>
              </td>
              <td>
                <div class="ad-queue-actions">
                  <button
                    type="button"
                    class="ad-btn ad-btn--ghost ad-btn--sm"
                    data-view-booking="${p.booking_id}"
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    class="ad-btn ${toggleCls} ad-btn--sm"
                    data-refund-booking="${p.booking_id}"
                    data-next-refund="${isRefunded ? "false" : "true"}"
                  >
                    ${toggleLabel}
                  </button>
                </div>
              </td>
            </tr>`;
        })
        .join("");

      paymentsTbody.querySelectorAll("[data-view-booking]").forEach((btn) => {
        btn.addEventListener("click", () => {
          openAdminBookingModal(Number(btn.dataset.viewBooking));
        });
      });

      paymentsTbody.querySelectorAll("[data-refund-booking]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const bid = Number(btn.dataset.refundBooking);
          const nextRefund = btn.dataset.nextRefund === "true";
          btn.disabled = true;
          btn.textContent = nextRefund ? "Refunding..." : "Reverting...";
          try {
            const res = await api.patch(`/admin/payments/${bid}/refund`, { refunded: nextRefund });
            showToast(res.message || (nextRefund ? `Booking #${bid} refunded.` : `Booking #${bid} refund reverted.`));
            await Promise.all([loadPayments(activePaymentStatus), loadKpis()]);
          } catch (err) {
            showToast(err.message || "Failed to update refund status.");
            btn.disabled = false;
            btn.textContent = nextRefund ? "Issue Refund" : "Revert Refund";
          }
        });
      });
    } catch (err) {
      paymentsTbody.innerHTML = `<tr><td colspan="5" class="ad-empty" style="color:var(--error);">${escapeHtml(err.message || "Failed to load payments.")}</td></tr>`;
    }
  }

  document.querySelectorAll("[data-payment-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-payment-status]").forEach((b) => b.classList.toggle("is-active", b === btn));
      loadPayments(btn.dataset.paymentStatus);
    });
  });

  function ensureAdminBookingModal() {
    let backdrop = document.getElementById("ad-booking-modal-backdrop");
    if (backdrop) return backdrop;

    backdrop = document.createElement("div");
    backdrop.id = "ad-booking-modal-backdrop";
    backdrop.className = "ad-bk-modal-backdrop";
    backdrop.hidden = true;
    backdrop.innerHTML = `
      <div class="ad-bk-modal" role="dialog" aria-modal="true" aria-labelledby="ad-bk-modal-title">
        <div class="ad-bk-modal__head">
          <div>
            <p class="ad-bk-modal__eyebrow" id="ad-bk-modal-eyebrow">BOOKING DETAILS</p>
            <h3 class="ad-bk-modal__title" id="ad-bk-modal-title">Booking</h3>
          </div>
          <button type="button" class="ad-bk-modal__close" id="ad-bk-modal-close" aria-label="Close booking details">×</button>
        </div>
        <div class="ad-bk-modal__body" id="ad-bk-modal-body"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const close = () => {
      backdrop.hidden = true;
    };
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.id === "ad-bk-modal-close") close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !backdrop.hidden) close();
    });
    return backdrop;
  }

  async function openAdminBookingModal(bookingId) {
    if (!bookingId) return;
    const backdrop = ensureAdminBookingModal();
    const eyebrowEl = document.getElementById("ad-bk-modal-eyebrow");
    const titleEl = document.getElementById("ad-bk-modal-title");
    const bodyEl = document.getElementById("ad-bk-modal-body");

    if (eyebrowEl) eyebrowEl.textContent = `BOOKING #${bookingId}`;
    if (titleEl) titleEl.textContent = "Loading booking…";
    if (bodyEl) bodyEl.innerHTML = `<p class="ad-bk-muted">Fetching booking details…</p>`;
    backdrop.hidden = false;

    try {
      const res = await api.get(`/bookings/${bookingId}`);
      const b = res.data;
      if (!b) throw new Error("Booking not found.");

      if (eyebrowEl) {
        eyebrowEl.textContent = `BOOKING #${b.booking_id} · ${String(b.status || "").replace(/_/g, " ").toUpperCase()}`;
      }
      if (titleEl) titleEl.textContent = b.package_name || `Booking #${b.booking_id}`;

      const pkgImg = b.package_image ? api.resolveAssetUrl(b.package_image, "../../") : "";
      const templatesList =
        Array.isArray(b.templates) && b.templates.length > 0
          ? b.templates
          : b.template_name || b.template_preview
            ? [{ template_id: b.template_id, name: b.template_name, preview_url: b.template_preview }]
            : [];
      const addonsList = Array.isArray(b.addons) ? b.addons : [];
      const paymentsList = Array.isArray(b.payments) ? b.payments : [];

      bodyEl.innerHTML = `
        <div class="ad-bk-section">
          <p class="ad-bk-kicker">Package</p>
          <div class="ad-bk-card">
            ${pkgImg ? `<img class="ad-bk-thumb" src="${escapeHtml(pkgImg)}" alt="${escapeHtml(b.package_name || "Package")}" />` : ""}
            <div class="ad-bk-card-info">
              <div class="ad-bk-row"><strong>${escapeHtml(b.package_name || "Package")}</strong><strong>${escapeHtml(formatPeso(b.package_price_snapshot || 0))}</strong></div>
              <p class="ad-bk-muted">${escapeHtml(b.studio_name || "")}${b.duration_hours ? ` · ${Number(b.duration_hours)} hrs` : ""}</p>
            </div>
          </div>
        </div>

        <div class="ad-bk-section">
          <p class="ad-bk-kicker">${templatesList.length > 1 ? `Photostrip Templates (${templatesList.length})` : "Photostrip Template"}</p>
          ${
            templatesList.length > 0
              ? `<div class="ad-bk-tpl-grid">${templatesList
                  .map((t) => {
                    const tImg = t.preview_url ? api.resolveAssetUrl(t.preview_url, "../../") : "";
                    return `
                      <div class="ad-bk-card ad-bk-card--compact">
                        ${tImg ? `<img class="ad-bk-thumb ad-bk-thumb--strip" src="${escapeHtml(tImg)}" alt="${escapeHtml(t.name || "Template")}" />` : ""}
                        <div class="ad-bk-card-info"><strong>${escapeHtml(t.name || "Studio Template")}</strong></div>
                      </div>`;
                  })
                  .join("")}</div>`
              : `<p class="ad-bk-muted">Standard / Custom Studio Strip</p>`
          }
        </div>

        <div class="ad-bk-section">
          <p class="ad-bk-kicker">Add-ons</p>
          ${
            addonsList.length > 0
              ? `<ul class="ad-bk-list">${addonsList
                  .map((a) => {
                    const qty = Number(a.quantity || 1);
                    const total = Number(a.price_snapshot || 0) * qty;
                    return `<li class="ad-bk-row"><span>${escapeHtml(qty > 1 ? `${a.name} ×${qty}` : a.name)}</span><strong>${escapeHtml(formatPeso(total))}</strong></li>`;
                  })
                  .join("")}</ul>`
              : `<p class="ad-bk-muted">No add-ons selected</p>`
          }
        </div>

        <div class="ad-bk-section">
          <p class="ad-bk-kicker">Event &amp; Client</p>
          <div class="ad-bk-grid">
            <div><span class="ad-bk-label">Event Date</span><p>${escapeHtml(formatDate(b.event_date))}${b.event_time ? ` · ${escapeHtml(b.event_time)}` : ""}</p></div>
            <div><span class="ad-bk-label">Occasion</span><p>${escapeHtml(b.event_type || "General Event")}</p></div>
            <div class="ad-bk-grid--full"><span class="ad-bk-label">Venue</span><p>${escapeHtml(b.event_location || "—")}</p></div>
            <div><span class="ad-bk-label">Client</span><p>${escapeHtml(b.contact_name || b.client_name || "—")}</p></div>
            <div><span class="ad-bk-label">Contact</span><p>${escapeHtml(b.contact_email || b.client_email || "—")}${b.contact_phone ? ` · ${escapeHtml(b.contact_phone)}` : ""}</p></div>
          </div>
          ${b.event_details ? `<p class="ad-bk-note">${escapeHtml(b.event_details)}</p>` : ""}
        </div>

        <div class="ad-bk-section">
          <p class="ad-bk-kicker">Payments · Total ${escapeHtml(formatPeso(b.total_amount || 0))}</p>
          ${
            paymentsList.length > 0
              ? `<ul class="ad-bk-list">${paymentsList
                  .map((p) => `<li class="ad-bk-row"><span>${escapeHtml(String(p.payment_type || "payment").replace(/_/g, " "))} · ${escapeHtml(String(p.payment_method || "—").replace(/_/g, " "))}${p.reference_number ? ` · Ref: ${escapeHtml(p.reference_number)}` : ""} (${escapeHtml(p.status)})</span><strong>${escapeHtml(formatPeso(p.amount))}</strong></li>`)
                  .join("")}</ul>`
              : `<p class="ad-bk-muted">No recorded payments yet.</p>`
          }
        </div>
      `;

      bodyEl.querySelectorAll("img").forEach((img) => {
        img.addEventListener("error", () => img.remove());
      });
    } catch (err) {
      if (titleEl) titleEl.textContent = `Booking #${bookingId}`;
      if (bodyEl) {
        bodyEl.innerHTML = `<p class="ad-bk-muted" style="color:var(--error);">${escapeHtml(err.message || "Failed to load booking details.")}</p>`;
      }
    }
  }

  let paymentSearchTimer = null;
  if (paymentSearchInput) {
    paymentSearchInput.addEventListener("input", () => {
      clearTimeout(paymentSearchTimer);
      paymentSearchTimer = setTimeout(() => loadPayments(activePaymentStatus), 250);
    });
  }

  /* ------------------------------------------------------------------------
     6. Global Occasion Categories CRUD
     ------------------------------------------------------------------------ */
  const catsTbody = document.getElementById("ad-cats-tbody");
  const catForm = document.getElementById("ad-cat-form");
  const catNameInput = document.getElementById("ad-cat-name");
  const catAddBtn = document.getElementById("ad-cat-add-btn");

  async function loadCategories() {
    try {
      let res;
      try {
        res = await api.get("/admin/categories");
      } catch {
        res = await api.get("/marketplace/categories");
      }
      const list = Array.isArray(res.data) ? res.data : [];

      if (list.length === 0) {
        catsTbody.innerHTML = `<tr><td colspan="4" class="ad-empty">No occasion categories found.</td></tr>`;
        return;
      }

      catsTbody.innerHTML = list
        .map((c) => {
          const isActive = c.is_active !== false;
          return `
            <tr>
              <td>#${c.category_id}</td>
              <td>
                <input type="text" class="ad-input" style="height:36px;max-width:260px;" value="${escapeHtml(c.name)}" data-cat-edit-name="${c.category_id}" aria-label="Category name" />
              </td>
              <td>
                <span class="ad-badge ad-badge--${isActive ? "active" : "inactive"}">${isActive ? "Active" : "Inactive"}</span>
              </td>
              <td>
                <div class="ad-queue-actions">
                  <button type="button" class="ad-btn ad-btn--primary ad-btn--sm" data-cat-save="${c.category_id}">Rename</button>
                  <button type="button" class="ad-btn ad-btn--ghost ad-btn--sm" data-cat-toggle="${c.category_id}" data-cat-active="${isActive}">
                    ${isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </td>
            </tr>`;
        })
        .join("");

      catsTbody.querySelectorAll("[data-cat-save]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const cid = Number(btn.dataset.catSave);
          const nameEl = catsTbody.querySelector(`[data-cat-edit-name="${cid}"]`);
          const newName = (nameEl?.value || "").trim();
          if (!newName) {
            showToast("Category name cannot be empty.");
            return;
          }
          btn.disabled = true;
          try {
            await api.patch(`/admin/categories/${cid}`, { name: newName });
            showToast(`Category #${cid} renamed to "${newName}".`);
            await loadCategories();
          } catch (err) {
            showToast(err.message || "Failed to rename category.");
            btn.disabled = false;
          }
        });
      });

      catsTbody.querySelectorAll("[data-cat-toggle]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const cid = Number(btn.dataset.catToggle);
          const currentlyActive = btn.dataset.catActive === "true";
          btn.disabled = true;
          try {
            await api.patch(`/admin/categories/${cid}`, { is_active: !currentlyActive });
            showToast(`Category #${cid} ${!currentlyActive ? "activated" : "deactivated"}.`);
            await loadCategories();
          } catch (err) {
            showToast(err.message || "Failed to update category.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      catsTbody.innerHTML = `<tr><td colspan="4" class="ad-empty" style="color:var(--error);">${escapeHtml(err.message || "Failed to load categories.")}</td></tr>`;
    }
  }

  if (catForm) {
    catForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = (catNameInput?.value || "").trim();
      if (!name) return;
      catAddBtn.disabled = true;
      catAddBtn.textContent = "Adding...";
      try {
        await api.post("/admin/categories", { name });
        catNameInput.value = "";
        showToast(`Added occasion category "${name}".`);
        await loadCategories();
      } catch (err) {
        showToast(err.message || "Could not create category.");
      } finally {
        catAddBtn.disabled = false;
        catAddBtn.textContent = "+ Add Category";
      }
    });
  }

  /* ------------------------------------------------------------------------
     Admin Topbar Notifications Bell (/api/v1/notifications)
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

  function getAdminNotifIconSvg(type) {
    const t = String(type || "").toLowerCase();
    if (t === "verification") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`;
    }
    if (t === "moderation") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/></svg>`;
    }
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`;
  }

  function resolveAdminNotifTab(notif) {
    const type = String(notif?.type || "").toLowerCase();
    const actionUrl = String(notif?.action_url || "").toLowerCase();
    if (type === "verification" || actionUrl.includes("kyc") || actionUrl.includes("verification")) {
      return "kyc";
    }
    if (type === "moderation" || actionUrl.includes("moderation") || actionUrl.includes("report")) {
      return "moderation";
    }
    return "overview";
  }

  function closeAdminNotifDropdown() {
    const btn = document.getElementById("ad-notif-btn");
    const menu = document.getElementById("ad-notif-dropdown");
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function renderAdminNotifications() {
    const menu = document.getElementById("ad-notif-dropdown");
    const badge = document.getElementById("ad-notif-badge");
    if (!menu) return;

    const unreadCount = cachedNotifications.filter((n) => !n.is_read).length;
    if (badge) {
      badge.textContent = unreadCount > 0 ? (unreadCount > 9 ? "9+" : String(unreadCount)) : "";
      badge.hidden = unreadCount === 0;
    }

    const itemsHtml =
      cachedNotifications.length === 0
        ? `<p class="ad-notif-empty">You’re all caught up!</p>`
        : cachedNotifications
            .slice(0, 15)
            .map((n) => {
              const typeLabel = String(n.type || "update").toLowerCase();
              const timeText = formatNotifRelativeTime(n.created_at);
              return `
              <button type="button" class="ad-notif-item${n.is_read ? "" : " is-unread"}" data-ad-notif-id="${n.notification_id}">
                <span class="ad-notif-item-icon">${getAdminNotifIconSvg(typeLabel)}</span>
                <span class="ad-notif-item-body">
                  <span class="ad-notif-msg">${escapeHtml(n.message)}</span>
                  <span class="ad-notif-meta-row">
                    <span class="ad-notif-meta">${escapeHtml(typeLabel)}</span>
                    ${timeText ? `<span>${escapeHtml(timeText)}</span>` : ""}
                  </span>
                </span>
                ${n.is_read ? "" : `<span class="ad-notif-dot" aria-label="Unread"></span>`}
              </button>`;
            })
            .join("");

    menu.innerHTML = `
      <div class="ad-notif-head">
        <span class="ad-notif-title">
          <strong>Notifications</strong>
          ${unreadCount > 0 ? `<span class="ad-notif-count">${unreadCount}</span>` : ""}
        </span>
        ${unreadCount > 0 ? `<button type="button" class="ad-notif-mark-all" id="ad-notif-mark-all">Mark all read</button>` : ""}
      </div>
      <div class="ad-notif-list">${itemsHtml}</div>
    `;

    const markAllBtn = menu.querySelector("#ad-notif-mark-all");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", async () => {
        cachedNotifications = cachedNotifications.map((n) => ({ ...n, is_read: true }));
        renderAdminNotifications();
        try {
          await api.patch("/notifications/mark-all-read");
        } catch {
          // Non-blocking
        }
      });
    }

    menu.querySelectorAll("[data-ad-notif-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nid = Number(btn.dataset.adNotifId);
        const notif = cachedNotifications.find((n) => Number(n.notification_id) === nid);
        cachedNotifications = cachedNotifications.map((n) =>
          Number(n.notification_id) === nid ? { ...n, is_read: true } : n
        );
        renderAdminNotifications();
        closeAdminNotifDropdown();
        try {
          await api.patch(`/notifications/${nid}/read`);
        } catch {
          // Non-blocking
        }
        const targetTab = resolveAdminNotifTab(notif);
        switchTab(targetTab);
        if (targetTab === "kyc") loadKycQueue(activeKycStatus);
        if (targetTab === "moderation") loadReports(activeReportStatus);
      });
    });
  }

  async function loadAdminNotifications() {
    if (!api || !api.isAuthenticated()) return;
    try {
      const res = await api.get("/notifications");
      cachedNotifications = Array.isArray(res.data) ? res.data : [];
      renderAdminNotifications();
    } catch {
      // Non-blocking
    }
  }

  function bindAdminNotificationEvents() {
    if (notifEventsBound) return;
    const wrap = document.getElementById("ad-notif-wrap");
    const btn = document.getElementById("ad-notif-btn");
    const menu = document.getElementById("ad-notif-dropdown");
    if (!wrap || !btn || !menu) return;
    notifEventsBound = true;

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      btn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        renderAdminNotifications();
        loadAdminNotifications();
      }
    });

    document.addEventListener("click", (e) => {
      if (!menu.hidden && !wrap.contains(e.target)) {
        closeAdminNotifDropdown();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        closeAdminNotifDropdown();
        btn.focus();
      }
    });

    if (!notifPollTimer) {
      notifPollTimer = setInterval(() => {
        if (document.visibilityState === "visible") {
          loadAdminNotifications();
        }
      }, 30000);
    }
  }

  async function refreshAll() {
    await Promise.all([
      loadKpis(),
      loadKycQueue(activeKycStatus),
      loadUsers(),
      loadReports(activeReportStatus),
      loadPayments(activePaymentStatus),
      loadCategories(),
      loadAdminNotifications(),
    ]);
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Refreshing...";
      await refreshAll();
      refreshBtn.disabled = false;
      refreshBtn.textContent = "Refresh Data";
      showToast("Dashboard data refreshed.");
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap Admin Portal
     ------------------------------------------------------------------------ */
  async function init() {
    if (!api || !api.isAuthenticated()) {
      window.location.replace("login.html");
      return;
    }

    currentAdmin = await api.fetchMe();
    if (!currentAdmin || currentAdmin.role !== "admin") {
      window.location.replace("login.html");
      return;
    }

    if (workspaceEl) workspaceEl.hidden = false;
    const name = currentAdmin.full_name || "HQ Admin";
    document.getElementById("ad-user-name").textContent = name;
    document.getElementById("ad-user-email").textContent = currentAdmin.email || "";
    document.getElementById("ad-user-avatar").textContent = name.charAt(0).toUpperCase();

    bindAdminNotificationEvents();
    await refreshAll();
  }

  init();
})();
