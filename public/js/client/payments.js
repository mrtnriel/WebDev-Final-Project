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

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3000);
  }

  function openModal({ eyebrow, title, html }) {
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

      const paymentsList = Array.isArray(r.payments) ? r.payments : [];
      const breakdownHtml =
        paymentsList.length > 1
          ? `
            <hr style="border:0;border-top:1px solid #e0d6cc;margin:4px 0;" />
            <div style="font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#6b6b6b;">Payment Breakdown</div>
            ${paymentsList
              .map(
                (p) => `
              <div style="display:flex;justify-content:space-between;gap:12px;font-size:13px;">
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
        html: `
          <div style="display:grid;gap:10px;padding:14px 16px;background:#faf8f4;border:1px solid #e6ddd3;border-radius:12px;font-size:14px;">
            <div style="display:flex;justify-content:space-between;"><span>Reference Number</span><strong>${escapeHtml(r.reference_number || "—")}</strong></div>
            <div style="display:flex;justify-content:space-between;"><span>Event Date</span><strong>${escapeHtml(formatEventDate(r.event_date))}</strong></div>
            <div style="display:flex;justify-content:space-between;"><span>Venue</span><strong>${escapeHtml(r.event_location || "—")}</strong></div>
            <div style="display:flex;justify-content:space-between;"><span>Payment Method</span><strong>${escapeHtml(r.payment_method || "—")}</strong></div>
            ${breakdownHtml}
            <hr style="border:0;border-top:1px solid #e0d6cc;margin:4px 0;" />
            <div style="display:flex;justify-content:space-between;"><span>Contract Total</span><strong>${formatPeso(totalAmt, true)}</strong></div>
            <div style="display:flex;justify-content:space-between;color:#5c0d10;"><span>Total Paid</span><strong>${formatPeso(paidAmt, true)}</strong></div>
            <div style="display:flex;justify-content:space-between;"><span>Remaining Balance</span><strong>${formatPeso(balance, true)}</strong></div>
          </div>
          <div style="margin-top:16px;display:flex;justify-content:flex-end;gap:10px;">
            <a href="booking-detail.html?id=${bookingId}" class="cp-btn cp-btn--primary">View Booking</a>
          </div>
        `,
      });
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
    } catch (err) {
      showToast(err.message || "Unable to load payment history.");
      historyBodyEl.innerHTML = `<tr><td colspan="4" style="color:#a61b1b;">${escapeHtml(err.message || "Failed to load payments.")}</td></tr>`;
    }
  }

  init();
})();
