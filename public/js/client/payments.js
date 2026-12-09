/* ==========================================================================
   Flicksy — Client Portal: 05 / Payments
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const kpiOutstandingEl = document.getElementById("pay-kpi-outstanding");
  const kpiNoteEl = document.getElementById("pay-kpi-note");
  const kpiTotalEl = document.getElementById("pay-kpi-total");
  const kpiCountEl = document.getElementById("pay-kpi-count");
  const historyCountEl = document.getElementById("pay-history-count");
  const historyBodyEl = document.getElementById("pay-history-body");
  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const toastEl = document.getElementById("flicksy-toast");

  let toastTimer = null;

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatPeso(amount, decimals = false) {
    return `₱${Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: decimals ? 2 : 0,
      maximumFractionDigits: decimals ? 2 : 0,
    })}`;
  }

  function formatEventDate(iso) {
    if (!iso) return "TBD";
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function formatPaidDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-PH", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function formatPaymentMethod(method) {
    if (!method) return "—";
    return String(method)
      .split(" + ")
      .map((part) => {
        const key = part.trim().toLowerCase();
        if (key === "simulated_card" || key === "card") return "Credit / Debit Card";
        if (key === "gcash") return "GCash";
        if (key === "maya" || key === "paymaya") return "Maya";
        if (key === "bank_transfer") return "Bank Transfer";
        if (key === "cash") return "Cash";
        return part.trim().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      })
      .join(" + ");
  }

  function printReceipt(receipt) {
    const prevTitle = document.title;
    const rawRef = receipt?.reference_number || `Booking-${receipt?.booking_id || "Receipt"}`;
    const safeRef = String(rawRef).replace(/[^a-zA-Z0-9_-]+/g, "-");
    document.title = `Flicksy-Receipt-${safeRef}`;

    const restoreTitle = () => {
      document.title = prevTitle;
      window.removeEventListener("afterprint", restoreTitle);
    };
    window.addEventListener("afterprint", restoreTitle);

    window.print();
    // Fallback in case browser does not fire afterprint
    setTimeout(restoreTitle, 1500);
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

  function openModal({ eyebrow, title, html, isReceipt = false }) {
    if (!modalBackdrop) return;
    modalEyebrow.textContent = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    document.body.classList.toggle("cp-receipt-open", Boolean(isReceipt));
    modalCloseBtn?.focus();
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    modalBackdrop.setAttribute("aria-hidden", "true");
    document.body.classList.remove("cp-receipt-open");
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

  async function openReceiptModal(bookingId) {
    openModal({
      eyebrow: "SETTLEMENT RECEIPT",
      title: `Booking #${bookingId}`,
      html: window.FlicksySkeleton
        ? window.FlicksySkeleton.rows(2, { withAction: false, label: "Loading receipt..." })
        : `<div class="flicksy-skeleton--stack" aria-hidden="true"><div class="flicksy-skeleton--row-card"><div class="flicksy-skeleton--row-body"><div class="flicksy-skeleton flicksy-skeleton--title"></div><div class="flicksy-skeleton flicksy-skeleton--text" style="width:80%;"></div></div></div></div>`,
    });

    try {
      const res = await api.get(`/payments/receipt/${bookingId}`);
      const r = res.data;
      if (!r) throw new Error("Receipt not available.");
      const paidAmt = Number(r.amount_paid || 0);
      const totalAmt = Number(r.total_amount || 0);
      const balance =
        r.remaining_balance !== undefined && r.remaining_balance !== null
          ? Number(r.remaining_balance)
          : Math.max(0, totalAmt - paidAmt);

      const paymentTypeLabel = (type) => {
        const t = String(type || "").toLowerCase();
        if (t === "downpayment") return "30% Downpayment";
        if (t === "balance") return "70% Balance";
        if (t === "full") return "Full Payment";
        return "Payment";
      };

      const isFullyPaid = Boolean(r.is_fully_paid || balance <= 0);
      const statusLabel = isFullyPaid ? "PAID IN FULL" : "PARTIALLY PAID (30% DOWNPAYMENT)";
      const paymentsList = Array.isArray(r.payments) ? r.payments : [];
      const breakdownHtml =
        paymentsList.length > 1
          ? `
            <hr class="cp-receipt-divider" />
            <div class="cp-receipt-section-label">Payment Breakdown</div>
            ${paymentsList
              .map(
                (p) => `
              <div class="cp-receipt-row cp-receipt-row--sub">
                <span>${escapeHtml(paymentTypeLabel(p.payment_type))} · ${escapeHtml(p.reference_number || "—")}</span>
                <strong>${formatPeso(p.amount, true)}</strong>
              </div>`
              )
              .join("")}
          `
          : "";

      openModal({
        eyebrow: `RECEIPT · ${r.reference_number || `FLK-${bookingId}`}`,
        title: r.studio_name || `Booking #${bookingId}`,
        isReceipt: true,
        html: `
          <div class="cp-receipt-print-head" aria-hidden="true">
            <div class="cp-receipt-print-brand">
              <span class="cp-receipt-print-logo">flicksy.</span>
              <span class="cp-receipt-print-tag">OFFICIAL SETTLEMENT RECEIPT</span>
            </div>
            <div class="cp-receipt-print-meta">
              <div><strong>Booking #${escapeHtml(bookingId)}</strong></div>
              <div>Issued: ${escapeHtml(formatPaidDate(r.paid_at))}</div>
            </div>
          </div>

          <div class="cp-receipt-sheet">
            <div class="cp-receipt-status ${isFullyPaid ? "cp-receipt-status--paid" : "cp-receipt-status--partial"}">
              ${statusLabel}
            </div>
            <div class="cp-receipt-row"><span>Reference Number</span><strong>${escapeHtml(r.reference_number || "—")}</strong></div>
            ${r.package_name ? `<div class="cp-receipt-row"><span>Package</span><strong>${escapeHtml(r.package_name)}</strong></div>` : ""}
            <div class="cp-receipt-row"><span>Client</span><strong>${escapeHtml(r.client_name || "—")}</strong></div>
            <div class="cp-receipt-row"><span>Studio</span><strong>${escapeHtml(r.studio_name || "—")}</strong></div>
            <div class="cp-receipt-row"><span>Event Date</span><strong>${escapeHtml(formatEventDate(r.event_date))}</strong></div>
            <div class="cp-receipt-row"><span>Venue</span><strong>${escapeHtml(r.event_location || "—")}</strong></div>
            <div class="cp-receipt-row"><span>Payment Method</span><strong>${escapeHtml(formatPaymentMethod(r.payment_method))}</strong></div>
            <div class="cp-receipt-row"><span>Date Paid</span><strong>${escapeHtml(formatPaidDate(r.paid_at))}</strong></div>
            ${
              Array.isArray(r.addons) && r.addons.length > 0
                ? `<hr class="cp-receipt-divider" /><div class="cp-receipt-section-label">Itemized Breakdown</div>
                   ${r.package_price_snapshot != null ? `<div class="cp-receipt-row cp-receipt-row--sub"><span>${escapeHtml(r.package_name || "Base Package")}</span><strong>${formatPeso(r.package_price_snapshot, true)}</strong></div>` : ""}
                   ${Number(r.travel_fee_snapshot || 0) > 0 ? `<div class="cp-receipt-row cp-receipt-row--sub"><span>Travel Fee</span><strong>${formatPeso(r.travel_fee_snapshot, true)}</strong></div>` : ""}
                   ${r.addons.map((a) => `<div class="cp-receipt-row cp-receipt-row--sub"><span>${escapeHtml(a.name)}${Number(a.quantity || 1) > 1 ? ` ×${a.quantity}` : ""}</span><strong>${formatPeso(Number(a.price_snapshot || 0) * Number(a.quantity || 1), true)}</strong></div>`).join("")}`
                : ""
            }
            ${breakdownHtml}
            <hr class="cp-receipt-divider" />
            <div class="cp-receipt-row"><span>Contract Total</span><strong>${formatPeso(totalAmt, true)}</strong></div>
            <div class="cp-receipt-row cp-receipt-row--accent"><span>Total Paid</span><strong>${formatPeso(paidAmt, true)}</strong></div>
            <div class="cp-receipt-row"><span>Remaining Balance</span><strong>${formatPeso(balance, true)}</strong></div>
          </div>

          <div class="cp-receipt-print-foot" aria-hidden="true">
            <p>Thank you for booking with Flicksy Photobooth Rentals. Keep this receipt for your event records.</p>
            <p>Booking Reference: #${escapeHtml(bookingId)} · ${escapeHtml(r.reference_number || "—")}</p>
          </div>

          <div class="cp-receipt-actions">
            <button type="button" class="cp-btn cp-btn--outline" id="cp-print-receipt-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                <rect x="6" y="14" width="12" height="8"></rect>
              </svg>
              Print / Save PDF
            </button>
            <a href="booking-detail.html?id=${bookingId}" class="cp-btn cp-btn--primary">View Booking</a>
          </div>
        `,
      });

      const printBtn = document.getElementById("cp-print-receipt-btn");
      if (printBtn) {
        printBtn.addEventListener("click", () => printReceipt(r));
      }
    } catch (err) {
      openModal({
        eyebrow: "SETTLEMENT RECEIPT",
        title: "Receipt Unavailable",
        html: `<p>${escapeHtml(err.message || "Could not load receipt.")}</p>`,
      });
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

    try {
      const [payRes, bookingsRes] = await Promise.all([
        api.get("/payments/history"),
        api.get("/bookings").catch(() => ({ data: [] })),
      ]);

      const payments = Array.isArray(payRes.data) ? payRes.data : [];
      const bookings = Array.isArray(bookingsRes.data) ? bookingsRes.data : [];
      const bookingsById = Object.fromEntries(bookings.map((b) => [Number(b.booking_id), b]));

      const completedPayments = payments.filter((p) => p.payment_status === "completed");
      const totalPaid = completedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

      // Outstanding = approved bookings needing 30% downpayment + remaining balances on active confirmed bookings
      const approvedDue = bookings
        .filter((b) => b.status === "approved")
        .reduce((sum, b) => sum + Math.round(Number(b.total_amount || 0) * 0.3), 0);

      if (kpiOutstandingEl) kpiOutstandingEl.textContent = formatPeso(approvedDue);
      if (kpiNoteEl) {
        kpiNoteEl.textContent =
          approvedDue > 0 ? "Downpayment due on accepted bookings" : "You’re all paid up";
      }
      if (kpiTotalEl) kpiTotalEl.textContent = formatPeso(totalPaid);
      if (kpiCountEl) kpiCountEl.textContent = String(completedPayments.length);
      if (historyCountEl) {
        historyCountEl.textContent = `${completedPayments.length} paid booking${completedPayments.length === 1 ? "" : "s"}`;
      }

      if (completedPayments.length === 0) {
        historyBodyEl.innerHTML = `
          <tr>
            <td colspan="4" style="padding:28px 0;color:#6b6b6b;">
              No completed payments yet. Once a studio accepts your booking and you settle the 30% downpayment, your receipts will appear here.
            </td>
          </tr>`;
        return;
      }

      historyBodyEl.innerHTML = completedPayments
        .map((p) => {
          const b = bookingsById[Number(p.booking_id)];
          const pkgTitle = b?.package_name || `Booking #${p.booking_id}`;
          return `
            <tr>
              <td>
                <p class="cp-pay-booking-name">${escapeHtml(pkgTitle)}</p>
                <p class="cp-pay-studio-name">${escapeHtml(p.studio_name || "")}</p>
              </td>
              <td>${escapeHtml(formatEventDate(p.event_date))}</td>
              <td class="cp-pay-amount">${formatPeso(p.amount, true)}</td>
              <td>
                <button type="button" class="cp-btn cp-btn--primary" data-receipt-booking="${p.booking_id}">
                  View receipt
                </button>
              </td>
            </tr>`;
        })
        .join("");

      historyBodyEl.querySelectorAll("[data-receipt-booking]").forEach((btn) => {
        btn.addEventListener("click", () => openReceiptModal(Number(btn.dataset.receiptBooking)));
      });

      // QA-06: Support deep-linking directly to a receipt via ?receipt=<booking_id>
      const requestedReceipt = Number(new URLSearchParams(window.location.search).get("receipt") || 0);
      if (requestedReceipt > 0) {
        openReceiptModal(requestedReceipt);
      }
    } catch (err) {
      showToast(err.message || "Unable to load payment history.");
      historyBodyEl.innerHTML = `<tr><td colspan="4" style="color:#a61b1b;">${escapeHtml(err.message || "Failed to load payments.")}</td></tr>`;
    }
  }

  init();
})();
