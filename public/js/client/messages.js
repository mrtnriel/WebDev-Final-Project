/* ==========================================================================
   Flicksy — Client Portal: 03 / Messages
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const unreadBadgeEl = document.getElementById("cm-unread-badge");
  const unreadTabEl = document.getElementById("cm-unread-tab");
  const searchInput = document.getElementById("cm-search");
  const filterBtns = Array.from(document.querySelectorAll(".cp-filter-pill[data-filter]"));
  const threadListEl = document.getElementById("cm-thread-list");
  const activeAvatarEl = document.getElementById("cm-active-avatar");
  const activeNameEl = document.getElementById("cm-active-name");
  const activeSubEl = document.getElementById("cm-active-sub");
  const historyEl = document.getElementById("cm-chat-history");
  const composerForm = document.getElementById("cm-composer-form");
  const composerInput = document.getElementById("cm-composer-input");
  const attachBtn = document.getElementById("cm-attach-btn");
  const attachLabel = document.getElementById("cm-attach-label");
  const fileInput = document.getElementById("cm-file-input");
  const sendBtn = document.getElementById("cm-send-btn");
  const sideBodyEl = document.getElementById("cm-booking-side-body");
  const toastEl = document.getElementById("flicksy-toast");

  let toastTimer = null;
  let currentUser = null;
  let conversations = [];
  let bookings = [];
  let packagesById = {};
  let activeFilter = "all";
  let searchQuery = "";
  let activeConvId = null;
  let pendingAttachmentUrl = null;
  let lastThreadsSig = "";
  let lastMessagesSig = "";
  let isPollInFlight = false;
  let pollTimer = null;

  function getThreadsSignature(list) {
    return (list || [])
      .map((c) => `${c.conversation_id}:${c.last_message || ""}:${c.unread_count || 0}`)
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

  const TRASH_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 11v6M14 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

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

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function openImageLightbox(imgUrl, altText = "Shared photo") {
    if (!imgUrl) return;
    let backdrop = document.getElementById("cp-image-lightbox");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "cp-image-lightbox";
      backdrop.className = "cp-lightbox-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
      backdrop.setAttribute("aria-label", "Image preview");
      backdrop.hidden = true;
      backdrop.innerHTML = `
        <button type="button" class="cp-lightbox-close" id="cp-lightbox-close" aria-label="Close image preview">×</button>
        <div class="cp-lightbox-content">
          <img class="cp-lightbox-img" id="cp-lightbox-img" src="" alt="" />
        </div>
      `;
      document.body.appendChild(backdrop);

      const closeLightbox = () => {
        backdrop.hidden = true;
        const img = document.getElementById("cp-lightbox-img");
        if (img) img.src = "";
      };

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop || e.target.id === "cp-lightbox-close") {
          closeLightbox();
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !backdrop.hidden) {
          closeLightbox();
        }
      });
    }

    const imgEl = document.getElementById("cp-lightbox-img");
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
    openImageLightbox(trigger.dataset.lightboxSrc, trigger.dataset.lightboxAlt || "Shared photo");
  });

  function openDeleteMessageConfirm(convId, messageId) {
    let backdrop = document.getElementById("cp-delete-msg-modal");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "cp-delete-msg-modal";
      backdrop.className = "cp-confirm-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
      backdrop.setAttribute("aria-labelledby", "cp-del-msg-title");
      backdrop.hidden = true;
      backdrop.innerHTML = `
        <div class="cp-confirm-card">
          <h3 class="cp-confirm-title" id="cp-del-msg-title">Delete Message?</h3>
          <p class="cp-confirm-text">Are you sure you want to delete this message? It will be permanently removed from the conversation.</p>
          <div class="cp-confirm-actions">
            <button type="button" class="cp-confirm-cancel" id="cp-del-msg-cancel">Cancel</button>
            <button type="button" class="cp-confirm-danger" id="cp-del-msg-confirm">Delete</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop || e.target.id === "cp-del-msg-cancel") {
          backdrop.hidden = true;
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !backdrop.hidden) {
          backdrop.hidden = true;
        }
      });
    }

    const oldConfirmBtn = document.getElementById("cp-del-msg-confirm");
    const confirmBtn = oldConfirmBtn.cloneNode(true);
    oldConfirmBtn.parentNode.replaceChild(confirmBtn, oldConfirmBtn);
    confirmBtn.disabled = false;
    confirmBtn.textContent = "Delete";

    confirmBtn.addEventListener("click", async () => {
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Deleting...";
      try {
        await api.delete(`/conversations/${convId}/messages/${messageId}`);
        backdrop.hidden = true;
        showToast("Message deleted.");
        await selectConversation(convId);
      } catch (err) {
        showToast(err.message || "Could not delete message.");
        confirmBtn.disabled = false;
        confirmBtn.textContent = "Delete";
      }
    });

    backdrop.hidden = false;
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

  function formatShortDate(iso) {
    if (!iso) return "TBD";
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function formatDayLabel(iso) {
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

  function formatTimeOnly(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  function formatTimestamp(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function renderAvatarHtml(logoUrl, name) {
    if (logoUrl) {
      const src = api.resolveAssetUrl(logoUrl, "../../");
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(name)}" />`;
    }
    return escapeHtml((name || "S").charAt(0).toUpperCase());
  }

  const archivedTabEl = document.getElementById("cm-archived-tab");
  const archiveBtnEl = document.getElementById("cm-archive-btn");

  let myBookingsCache = [];
  api.get("/bookings/my").then((res) => {
    if (Array.isArray(res?.data)) myBookingsCache = res.data;
  }).catch(() => {});

  function formatMessageBody(text) {
    const escaped = escapeHtml(text || "");
    return escaped
      .replace(/(https?:\/\/[^\s<]+)/g, (url) => {
        return `<a href="${url}" class="cp-msg-link" target="_blank" rel="noopener noreferrer">${url}</a>`;
      })
      .replace(/(\/pages\/booking\/checkout\.html\?booking_id=(\d+))/g, (path, _full, bid) => {
        const booking = myBookingsCache.find((b) => Number(b.booking_id) === Number(bid));
        const payStatus = String(booking?.payment_status || "").toLowerCase();
        if (payStatus === "paid" || payStatus === "fully_paid") {
          return `<span class="cp-msg-pay-link" style="background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;cursor:default;pointer-events:none;">✓ Paid / Completed</span>`;
        }
        if (payStatus === "downpayment_paid" || payStatus === "partial") {
          return `<span class="cp-msg-pay-link" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a;cursor:default;pointer-events:none;">✓ Downpayment Paid</span>`;
        }
        const rel = `../booking/checkout.html?${path.split("?")[1]}`;
        return `<a href="${rel}" class="cp-msg-pay-link">Proceed to Payment →</a>`;
      })
      .replace(/\n/g, "<br />");
  }

  function updateUnreadCounters() {
    const unreadThreads = conversations.filter((c) => !c.is_archived && Number(c.unread_count || 0) > 0).length;
    const archivedThreads = conversations.filter((c) => Boolean(c.is_archived)).length;
    if (unreadBadgeEl) unreadBadgeEl.textContent = `${unreadThreads} unread`;
    if (unreadTabEl) unreadTabEl.textContent = `Unread (${unreadThreads})`;
    if (archivedTabEl) archivedTabEl.textContent = `Archived (${archivedThreads})`;
  }

  function renderThreads() {
    updateUnreadCounters();
    const q = searchQuery.toLowerCase();
    const filtered = conversations.filter((c) => {
      const isArch = Boolean(c.is_archived);
      if (activeFilter === "archived") {
        if (!isArch) return false;
      } else {
        if (isArch) return false;
        if (activeFilter === "unread" && Number(c.unread_count || 0) <= 0) return false;
      }
      if (q && !(c.studio_name || "").toLowerCase().includes(q) && !(c.last_message || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      const emptyMsg = activeFilter === "archived" ? "No archived conversations." : "No conversations found.";
      threadListEl.innerHTML = `<p style="font-size:14px;color:#6b6b6b;padding:12px;">${emptyMsg}</p>`;
      return;
    }

    threadListEl.innerHTML = filtered
      .map((c) => {
        const isActive = Number(c.conversation_id) === Number(activeConvId);
        const hasUnread = Number(c.unread_count || 0) > 0;
        return `
          <button type="button" class="cp-thread-item${isActive ? " is-active" : ""}" data-conv-id="${c.conversation_id}">
            <span class="cp-avatar-circle">${renderAvatarHtml(c.studio_logo, c.studio_name)}</span>
            <span class="cp-thread-preview">
              <span class="cp-thread-name-row">
                <span class="cp-thread-name">${escapeHtml(c.studio_name)}</span>
                ${hasUnread ? '<span class="cp-unread-dot" aria-label="Unread"></span>' : ""}
              </span>
              <span class="cp-thread-snippet">${escapeHtml(c.last_message || "Start a conversation...")}</span>
            </span>
          </button>`;
      })
      .join("");

    threadListEl.querySelectorAll("[data-conv-id]").forEach((btn) => {
      btn.addEventListener("click", () => selectConversation(Number(btn.dataset.convId)));
    });
  }

  function renderBookingContext(conv, messages) {
    if (!sideBodyEl) return;
    const urlBookingId = Number(new URLSearchParams(window.location.search).get("booking_id") || 0);
    const matchingBooking =
      bookings.find((b) => urlBookingId && Number(b.booking_id) === urlBookingId && Number(b.studio_id) === Number(conv.studio_id)) ||
      bookings.find((b) => Number(b.studio_id) === Number(conv.studio_id));

    const sharedImages = (messages || []).filter((m) => m.attachment_url).map((m) => m.attachment_url);

    if (!matchingBooking) {
      sideBodyEl.innerHTML = `
        <p style="font-size:14px;color:#6b6b6b;margin:0;">
          No booking with <strong>${escapeHtml(conv.studio_name)}</strong> yet.
        </p>
        <a href="../studios/studio-details.html?id=${conv.studio_id}" class="cp-btn cp-btn--primary cp-btn--full">View Studio</a>
      `;
      return;
    }

    const photoSrc = api.resolveAssetUrl(
      packagesById[matchingBooking.package_id] || conv.studio_logo || "assets/e31f4.webp",
      "../../"
    );
    const isPaid = ["fully_paid", "downpayment_paid", "completed"].includes(matchingBooking.payment_status);
    const payLabel = matchingBooking.payment_status === "fully_paid" ? "Paid in full" : isPaid ? "Deposit paid" : "Unpaid";
    const statusText = String(matchingBooking.status || "pending").replace("_", " ");
    const formattedStatus = statusText.charAt(0).toUpperCase() + statusText.slice(1);

    const filesHtml =
      sharedImages.length > 0
        ? sharedImages
            .slice(0, 6)
            .map(
              (url) =>
                `<button type="button" class="cp-shared-thumb" data-lightbox-src="${escapeHtml(url)}" data-lightbox-alt="Shared attachment" aria-label="View shared photo"><img src="${escapeHtml(url)}" alt="Shared attachment" /></button>`
            )
            .join("")
        : `<p style="grid-column:1/-1;font-size:13px;color:#888;margin:0;">No files shared in this chat yet.</p>`;

    sideBodyEl.innerHTML = `
      <img src="${escapeHtml(photoSrc)}" alt="${escapeHtml(matchingBooking.package_name)}" class="cp-booking-side__photo" />
      <div>
        <h3 class="cp-booking-side__title">${escapeHtml(matchingBooking.package_name)}</h3>
        <p class="cp-booking-side__sub">${escapeHtml(matchingBooking.event_type || "Photobooth Event")}</p>
      </div>
      <div class="cp-booking-side__kv">
        <div class="cp-kv-row"><span>Event date</span><strong>${escapeHtml(formatShortDate(matchingBooking.event_date))}</strong></div>
        <div class="cp-kv-row"><span>Payment</span><strong class="${isPaid ? "is-paid" : ""}">${payLabel}</strong></div>
        <div class="cp-kv-row"><span>Studio</span><strong>${escapeHtml(matchingBooking.studio_name)}</strong></div>
      </div>
      <div class="cp-status-pill-soft">${escapeHtml(formattedStatus)}</div>
      <a href="booking-detail.html?id=${matchingBooking.booking_id}" class="cp-btn cp-btn--primary cp-btn--full">View booking</a>
      <div>
        <p class="cp-shared-files__title">Shared Files</p>
        <div class="cp-shared-files__grid">${filesHtml}</div>
      </div>
    `;
  }

  const shellEl = document.querySelector(".cp-messages-shell");
  const mobileBackBtn = document.getElementById("cm-mobile-back");
  if (mobileBackBtn && shellEl) {
    mobileBackBtn.addEventListener("click", () => {
      shellEl.classList.remove("is-chat-open");
    });
  }

  function renderMessagesHistory(convId, conv, msgs, { autoScroll = true } = {}) {
    if (msgs.length === 0) {
      historyEl.innerHTML = `<p style="margin:auto;color:#6b6b6b;font-size:14px;">No messages yet. Say hello to ${escapeHtml(conv.studio_name)}!</p>`;
      return;
    }

    let lastDayKey = "";
    historyEl.innerHTML = msgs
      .map((m) => {
        const isMine = Number(m.sender_id) === Number(currentUser.user_id);
        const d = m.sent_at ? new Date(m.sent_at) : null;
        const dayKey = d && !Number.isNaN(d.getTime())
          ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
          : "";
        let dayDividerHtml = "";
        if (dayKey && dayKey !== lastDayKey) {
          lastDayKey = dayKey;
          dayDividerHtml = `<p class="cp-chat-timestamp">${escapeHtml(formatDayLabel(m.sent_at))}</p>`;
        }
        const timeStr = formatTimeOnly(m.sent_at);
        const fullTimeStr = formatTimestamp(m.sent_at);
        const imgHtml = m.attachment_url
          ? `<button type="button" class="cp-msg-attachment-btn" data-lightbox-src="${escapeHtml(m.attachment_url)}" data-lightbox-alt="Attachment" aria-label="View shared photo"><img src="${escapeHtml(m.attachment_url)}" alt="Attachment" class="cp-msg-attachment" /></button>`
          : "";
        const deleteBtnHtml = isMine
          ? `<button type="button" class="cp-msg-delete-btn" data-delete-msg="${m.message_id}" title="Delete message" aria-label="Delete message">${TRASH_ICON_SVG}</button>`
          : "";
        return `
          ${dayDividerHtml}
          <div class="cp-msg-row${isMine ? " cp-msg-row--client" : ""}">
            ${deleteBtnHtml}
            <div class="cp-msg-stack">
              <div class="cp-msg-bubble">
                ${m.body ? `<div>${formatMessageBody(m.body)}</div>` : ""}
                ${imgHtml}
              </div>
              ${timeStr ? `<span class="cp-msg-time" title="${escapeHtml(fullTimeStr)}">${escapeHtml(timeStr)}</span>` : ""}
            </div>
          </div>`;
      })
      .join("");

    historyEl.querySelectorAll("[data-delete-msg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openDeleteMessageConfirm(convId, Number(btn.dataset.deleteMsg));
      });
    });

    if (autoScroll) {
      scrollChatToBottom(historyEl);
    }
  }

  async function pollChatSilently() {
    if (isPollInFlight || document.visibilityState !== "visible") return;
    if (!api || !api.isAuthenticated()) return;

    isPollInFlight = true;
    try {
      const targetConvId = activeConvId;
      const [convRes, msgRes] = await Promise.all([
        api.get("/conversations"),
        targetConvId ? api.get(`/conversations/${targetConvId}/messages`) : Promise.resolve(null),
      ]);

      const nextThreads = Array.isArray(convRes?.data) ? convRes.data : [];
      const nextThreadsSig = getThreadsSignature(nextThreads);
      if (nextThreadsSig !== lastThreadsSig) {
        conversations = nextThreads;
        if (targetConvId) {
          const activeConv = conversations.find((c) => Number(c.conversation_id) === Number(targetConvId));
          if (activeConv) activeConv.unread_count = 0;
        }
        lastThreadsSig = getThreadsSignature(conversations);
        renderThreads();
      }

      if (msgRes && Number(targetConvId) === Number(activeConvId)) {
        const nextMsgs = Array.isArray(msgRes.data) ? msgRes.data : [];
        const nextMsgsSig = getMessagesSignature(nextMsgs);
        if (nextMsgsSig !== lastMessagesSig) {
          const shouldAutoScroll = isNearBottom(historyEl);
          lastMessagesSig = nextMsgsSig;
          const conv = conversations.find((c) => Number(c.conversation_id) === Number(targetConvId));
          if (conv) {
            renderMessagesHistory(targetConvId, conv, nextMsgs, { autoScroll: shouldAutoScroll });
            const lastMsg = nextMsgs[nextMsgs.length - 1];
            conv.last_message = lastMsg ? (lastMsg.body || "[Attachment]") : "";
            renderThreads();
            renderBookingContext(conv, nextMsgs);
          }
        }
      }
    } catch {
      // Ignore transient polling errors
    } finally {
      isPollInFlight = false;
    }
  }

  function startChatPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(pollChatSilently, 4000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        pollChatSilently();
      }
    });
  }

  async function selectConversation(convId) {
    activeConvId = convId;
    const conv = conversations.find((c) => Number(c.conversation_id) === Number(convId));
    if (!conv) return;
    if (shellEl) shellEl.classList.add("is-chat-open");

    conv.unread_count = 0;
    renderThreads();

    if (activeAvatarEl) activeAvatarEl.innerHTML = renderAvatarHtml(conv.studio_logo, conv.studio_name);
    if (activeNameEl) activeNameEl.textContent = conv.studio_name;
    if (activeSubEl) activeSubEl.textContent = "Your booking conversation";
    if (archiveBtnEl) {
      archiveBtnEl.hidden = false;
      archiveBtnEl.textContent = conv.is_archived ? "Unarchive" : "Archive";
      archiveBtnEl.onclick = async () => {
        const nextArch = !Boolean(conv.is_archived);
        archiveBtnEl.disabled = true;
        try {
          await api.patch(`/conversations/${conv.conversation_id}/archive`, { archived: nextArch });
          conv.is_archived = nextArch;
          archiveBtnEl.textContent = conv.is_archived ? "Unarchive" : "Archive";
          renderThreads();
          showToast(nextArch ? "Conversation archived." : "Conversation restored to inbox.");
        } catch (err) {
          showToast(err.message || "Could not update archive status.");
        } finally {
          archiveBtnEl.disabled = false;
        }
      };
    }
    if (composerInput) {
      composerInput.disabled = false;
      composerInput.placeholder = `Write a message to ${conv.studio_name}…`;
    }
    if (attachBtn) attachBtn.disabled = false;
    if (sendBtn) sendBtn.disabled = false;

    historyEl.innerHTML = window.FlicksySkeleton
      ? window.FlicksySkeleton.chat("Loading messages...")
      : `<div class="flicksy-skeleton--chat" aria-hidden="true"><div class="flicksy-skeleton flicksy-skeleton--bubble" style="width:58%;"></div><div class="flicksy-skeleton flicksy-skeleton--bubble flicksy-skeleton--bubble-out" style="width:48%;"></div></div>`;

    try {
      const res = await api.get(`/conversations/${convId}/messages`);
      const msgs = Array.isArray(res.data) ? res.data : [];
      lastMessagesSig = getMessagesSignature(msgs);
      renderMessagesHistory(convId, conv, msgs, { autoScroll: true });

      const lastMsg = msgs[msgs.length - 1];
      conv.last_message = lastMsg ? (lastMsg.body || "[Attachment]") : "";
      lastThreadsSig = getThreadsSignature(conversations);
      renderThreads();
      renderBookingContext(conv, msgs);
    } catch (err) {
      historyEl.innerHTML = `<p style="margin:auto;color:#a61b1b;font-size:14px;">${escapeHtml(err.message || "Could not load messages.")}</p>`;
    }
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value.trim();
      renderThreads();
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter;
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderThreads();
    });
  });

  if (attachBtn && fileInput) {
    attachBtn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      attachLabel.textContent = "Uploading...";
      attachBtn.disabled = true;
      try {
        const fd = new FormData();
        fd.append("file", file);
        const upRes = await api.post("/uploads/image", fd, true);
        pendingAttachmentUrl = upRes.data?.image_url || null;
        attachLabel.textContent = pendingAttachmentUrl ? `Attached: ${file.name.slice(0, 18)}` : "Attach file";
        showToast("Image attached! Click Send to share it.");
      } catch (err) {
        showToast(err.message || "Image upload failed.");
        attachLabel.textContent = "Attach file";
      } finally {
        attachBtn.disabled = false;
        fileInput.value = "";
      }
    });
  }

  if (composerForm) {
    composerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!activeConvId) return;
      const text = (composerInput?.value || "").trim();
      if (!text && !pendingAttachmentUrl) return;

      sendBtn.disabled = true;
      sendBtn.textContent = "Sending...";
      try {
        const payload = {};
        if (text) payload.body = text;
        if (pendingAttachmentUrl) payload.attachment_url = pendingAttachmentUrl;
        await api.post(`/conversations/${activeConvId}/messages`, payload);
        composerInput.value = "";
        pendingAttachmentUrl = null;
        if (attachLabel) attachLabel.textContent = "Attach file";

        const conv = conversations.find((c) => Number(c.conversation_id) === Number(activeConvId));
        if (conv) conv.last_message = text || "[Attachment]";
        await selectConversation(activeConvId);
      } catch (err) {
        showToast(err.message || "Failed to send message.");
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = "Send";
      }
    });
  }

  async function init() {
    if (!api || !api.isAuthenticated()) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`../auth/login.html?next=${next}`);
      return;
    }

    currentUser = await api.fetchMe();
    if (!currentUser) {
      window.location.replace("../auth/login.html");
      return;
    }
    if (currentUser.role === "vendor") {
      window.location.replace("../vendor/dashboard.html");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const targetStudioId = Number(params.get("studio_id") || 0);

    try {
      const [convRes, bookingsRes, pkgRes] = await Promise.all([
        api.get("/conversations"),
        api.get("/bookings").catch(() => ({ data: [] })),
        api.get("/marketplace/packages").catch(() => ({ data: [] })),
      ]);

      conversations = Array.isArray(convRes.data) ? convRes.data : [];
      lastThreadsSig = getThreadsSignature(conversations);
      bookings = Array.isArray(bookingsRes.data) ? bookingsRes.data : [];
      (pkgRes.data || []).forEach((p) => {
        if (p.package_id && p.image_url) packagesById[p.package_id] = p.image_url;
      });
      startChatPolling();

      if (targetStudioId) {
        let existing = conversations.find((c) => Number(c.studio_id) === targetStudioId);
        if (!existing) {
          const created = await api.post("/conversations", { studio_id: targetStudioId });
          if (created.data?.conversation_id) {
            const refreshed = await api.get("/conversations");
            conversations = Array.isArray(refreshed.data) ? refreshed.data : conversations;
            existing = conversations.find((c) => Number(c.conversation_id) === Number(created.data.conversation_id));
          }
        }
        renderThreads();
        if (existing) {
          await selectConversation(existing.conversation_id);
          return;
        }
      }

      renderThreads();
      if (conversations.length > 0) {
        await selectConversation(conversations[0].conversation_id);
      }
    } catch (err) {
      threadListEl.innerHTML = `<p style="color:#a61b1b;font-size:14px;">${escapeHtml(err.message || "Unable to load inbox.")}</p>`;
    }
  }

  init();
})();
