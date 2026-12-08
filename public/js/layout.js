/* ==========================================================================
   Flicksy — Shared Layout (Consistent Navbar & Footer Across All Pages)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";

  function getBasePath(el) {
    return (el && el.dataset.basePath) || "";
  }

  function isHomePage(activeNav) {
    if (activeNav) return activeNav === "home";
    const path = window.location.pathname.toLowerCase();
    return path.endsWith("/") || path.endsWith("/index.html") || path === "";
  }

  function getCartCount() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.length : 0;
    } catch {
      return 0;
    }
  }

  function renderHeader() {
    const headerEl = document.querySelector("header.site-header[data-shared-header]");
    if (!headerEl) return;

    const base = getBasePath(headerEl);
    const active = (headerEl.dataset.activeNav || "home").toLowerCase();
    const onHome = isHomePage(active);

    const homeHref = onHome ? "#top" : `${base}index.html`;
    const packagesHref = `${base}pages/packages/packages.html`;
    const studiosHref = `${base}pages/studios/studios.html`;
    const galleryHref = `${base}pages/gallery/gallery.html`;
    const loginHref = `${base}pages/auth/login.html`;
    const isAuthPage = active === "auth";

    const navItems = [
      { key: "home", label: "Home", href: homeHref },
      { key: "packages", label: "Packages", href: packagesHref },
      { key: "studios", label: "Studios", href: studiosHref },
      { key: "gallery", label: "Gallery", href: galleryHref },
    ];

    const navLinksHtml = navItems
      .map((item) => {
        const isCurrent = item.key === active;
        return `<li><a href="${item.href}" class="nav-link${isCurrent ? " is-active" : ""}"${
          isCurrent ? ' aria-current="page"' : ""
        }>${item.label}</a></li>`;
      })
      .join("\n          ");

    headerEl.innerHTML = `
    <nav class="navbar" aria-label="Primary Navigation">
      <div class="navbar-left">
        <button
          type="button"
          class="mobile-menu-btn"
          aria-label="Toggle navigation menu"
          aria-expanded="false"
          aria-controls="primary-nav-links"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <a href="${homeHref}" class="navbar-logo" aria-label="Flicksy Home">
          <img src="${base}assets/8c15c.svg" alt="Flicksy Photobooth Rentals" width="185" height="53" />
        </a>

        <ul class="nav-links" id="primary-nav-links">
          ${navLinksHtml}
        </ul>
      </div>

      <div class="navbar-actions">
        <div class="nav-notif-wrap" id="nav-notif-wrap" hidden>
          <button
            type="button"
            class="nav-notif-btn"
            id="nav-notif-btn"
            aria-label="Notifications"
            aria-haspopup="menu"
            aria-expanded="false"
            aria-controls="nav-notif-dropdown"
            title="Notifications"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span class="nav-notif-badge" id="nav-notif-badge" hidden>0</span>
          </button>
          <div class="nav-notif-dropdown" id="nav-notif-dropdown" role="menu" aria-label="Notifications" hidden></div>
        </div>
        <div class="nav-account-wrap" id="nav-account-wrap">
          <button
            type="button"
            class="nav-avatar-btn${isAuthPage ? " is-active" : ""}"
            id="nav-account-btn"
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded="false"
            aria-controls="nav-account-dropdown"
            title="Account"
          >
            <img src="${base}assets/063c1.svg" alt="" width="40" height="40" />
          </button>
          <div
            class="nav-account-dropdown"
            id="nav-account-dropdown"
            role="menu"
            aria-label="Account menu"
            hidden
          ></div>
        </div>
      </div>
    </nav>`;

    // Bind mobile menu toggle once
    const menuBtn = headerEl.querySelector(".mobile-menu-btn");
    const navLinks = headerEl.querySelector("#primary-nav-links");
    if (menuBtn && navLinks) {
      const closeMobileMenu = () => {
        navLinks.classList.remove("is-open");
        menuBtn.setAttribute("aria-expanded", "false");
      };

      menuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = navLinks.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
      });

      navLinks.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", closeMobileMenu);
      });

      document.addEventListener("click", (e) => {
        if (navLinks.classList.contains("is-open") && !headerEl.contains(e.target)) {
          closeMobileMenu();
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && navLinks.classList.contains("is-open")) {
          closeMobileMenu();
          menuBtn.focus();
        }
      });
    }
  }

  function renderFooter() {
    const footerEl = document.querySelector("footer.site-footer[data-shared-footer]");
    if (!footerEl) return;

    const base = getBasePath(footerEl);
    const active = (footerEl.dataset.activeNav || "").toLowerCase();
    const onHome = isHomePage(active);

    const homeHref = onHome ? "#top" : `${base}index.html`;
    const packagesHref = `${base}pages/packages/packages.html`;
    const studiosHref = `${base}pages/studios/studios.html`;
    const galleryHref = `${base}pages/gallery/gallery.html`;
    const loginHref = `${base}pages/auth/login.html`;
    const isAuthPage = active === "auth";
    const currentUser = window.FlicksyAPI ? window.FlicksyAPI.getUser() : null;
    const vendorsHref =
      currentUser && currentUser.role === "vendor"
        ? `${base}pages/vendor/dashboard.html`
        : `${base}pages/vendor/login.html`;
    const adminHref =
      currentUser && currentUser.role === "admin"
        ? `${base}pages/admin/dashboard.html`
        : `${base}pages/admin/login.html`;

    footerEl.innerHTML = `
    <div class="footer-inner">
      <div class="footer-grid">
        <div class="footer-brand">
          <img src="${base}assets/e7cfb.svg" alt="Flicksy Photobooth Rentals" class="footer-logo" width="300" height="86" />
          <p class="footer-tagline">YOUR SHORTCUT TO CURATED PHOTOBOOTH BOOKINGS.</p>
        </div>

        <div class="footer-col">
          <h3 class="footer-col-title">NAVIGATION</h3>
          <ul class="footer-links">
            <li><a href="${homeHref}">Home</a></li>
            <li><a href="${packagesHref}">Browse Packages</a></li>
            <li><a href="${studiosHref}">Studios Directory</a></li>
            <li><a href="${galleryHref}">Gallery</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3 class="footer-col-title">PLATFORM PORTALS</h3>
          <ul class="footer-links">
            <li><a href="${vendorsHref}">Vendor Portal (Sellers)</a></li>
            <li><a href="${adminHref}">Platform Admin</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3 class="footer-col-title">HOST PROTECTION</h3>
          <ul class="footer-links">
            <li><a href="${base}pages/client/bookings.html">My Active Bookings</a></li>
            <li><span>Emergency Dispatch: (800) 555-FLIK</span></li>
            <li><span>COI Liability Check: Insured (₱10M)</span></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <img src="${base}assets/0d264.svg" alt="" class="footer-divider" aria-hidden="true" />
        <p class="footer-copyright">© 2026 Flicksy Photobooth Rentals Inc. All rights reserved.</p>
      </div>
    </div>`;
  }

  function updateCartBadge() {
    const badge = document.getElementById("nav-cart-count");
    if (!badge) return;
    const count = getCartCount();
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getHeaderBasePath() {
    const headerEl = document.querySelector("header.site-header[data-shared-header]");
    return getBasePath(headerEl);
  }

  function closeAccountDropdown() {
    const btn = document.getElementById("nav-account-btn");
    const menu = document.getElementById("nav-account-dropdown");
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  let accountModalOnClose = null;

  function openAccountQuickModal(eyebrow, title, bodyHtml, { onClose = null } = {}) {
    accountModalOnClose = typeof onClose === "function" ? onClose : null;
    let backdrop = document.getElementById("nav-account-modal");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "nav-account-modal";
      backdrop.className = "flicksy-modal-backdrop";
      backdrop.innerHTML = `
        <div class="flicksy-modal" role="dialog" aria-modal="true" aria-labelledby="nav-acc-modal-title">
          <button type="button" class="modal-close-btn" id="nav-acc-modal-close" aria-label="Close modal">×</button>
          <p class="modal-eyebrow" id="nav-acc-modal-eyebrow"></p>
          <h3 class="modal-title" id="nav-acc-modal-title"></h3>
          <div class="modal-body" id="nav-acc-modal-body"></div>
        </div>`;
      document.body.appendChild(backdrop);

      const closeFn = () => {
        backdrop.hidden = true;
        backdrop.setAttribute("aria-hidden", "true");
        const cb = accountModalOnClose;
        accountModalOnClose = null;
        if (cb) cb();
      };
      backdrop.querySelector("#nav-acc-modal-close").addEventListener("click", closeFn);
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeFn();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !backdrop.hidden) closeFn();
      });
    }

    backdrop.querySelector("#nav-acc-modal-eyebrow").textContent = eyebrow;
    backdrop.querySelector("#nav-acc-modal-title").textContent = title;
    backdrop.querySelector("#nav-acc-modal-body").innerHTML = bodyHtml;
    backdrop.hidden = false;
    backdrop.setAttribute("aria-hidden", "false");
  }

  function isSignedInVendor() {
    const api = window.FlicksyAPI;
    const user = api ? api.getUser() : null;
    return Boolean(api && api.isAuthenticated() && user && user.role === "vendor");
  }

  const STUDIO_SLUG_TO_ID = {
    pbj: 1,
    mvn: 2,
    flashbox: 3,
    selfiebooth: 4,
    goodtake: 5,
    fotografi: 6,
  };

  function getVendorStudioId() {
    const api = window.FlicksyAPI;
    const user = api ? api.getUser() : null;
    const id = user?.studio?.studio_id ?? user?.studio_id;
    return id ? Number(id) : null;
  }

  function isPackagesPagePath(pathname) {
    const p = String(pathname || "").toLowerCase();
    return (
      p.endsWith("/packages.html") ||
      p.endsWith("/package-details.html") ||
      p === "packages.html" ||
      p === "package-details.html"
    );
  }

  function isStudiosListPath(pathname) {
    const p = String(pathname || "").toLowerCase();
    return p.endsWith("/studios.html") || p === "studios.html";
  }

  function isStudioDetailsPath(pathname) {
    const p = String(pathname || "").toLowerCase();
    return p.endsWith("/studio-details.html") || p === "studio-details.html";
  }

  function resolveStudioIdFromUrl(url) {
    const rawId = url.searchParams.get("id") || "1";
    return STUDIO_SLUG_TO_ID[rawId.toLowerCase()] || Number(rawId) || 1;
  }

  function isOtherVendorStorefront(url) {
    if (!isStudioDetailsPath(url.pathname)) return false;
    const ownStudioId = getVendorStudioId();
    if (!ownStudioId) return false;
    return resolveStudioIdFromUrl(url) !== ownStudioId;
  }

  function openVendorStudiosModal({ redirectOnClose = false } = {}) {
    const base = getHeaderBasePath();
    const dashboardHref = `${base}pages/vendor/dashboard.html`;
    const ownStudioId = getVendorStudioId();
    const ownStorefrontHref = ownStudioId
      ? `${base}pages/studios/studio-details.html?id=${ownStudioId}`
      : dashboardHref;

    openAccountQuickModal(
      "CLIENT ACCESS ONLY",
      "Sign In as a Client to View Studios",
      `
        <p style="margin:0;line-height:1.6;">
          You're currently signed in as a vendor. Vendors can only view their own public storefront — sign in as a client to browse other studios.
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
          <a href="${dashboardHref}" class="modal-action-btn" style="text-align:center;text-decoration:none;">Go to Dashboard</a>
          <button type="button" class="modal-action-btn modal-action-btn--secondary" id="nav-vendor-switch-client-studios-btn">Sign Out &amp; Switch to Client</button>
        </div>
      `,
      {
        onClose: redirectOnClose
          ? () => {
              window.location.href = ownStorefrontHref;
            }
          : null,
      }
    );

    const switchBtn = document.getElementById("nav-vendor-switch-client-studios-btn");
    if (switchBtn) {
      switchBtn.addEventListener("click", async () => {
        switchBtn.disabled = true;
        switchBtn.textContent = "Signing out...";
        accountModalOnClose = null;
        const api = window.FlicksyAPI;
        if (api) await api.logout();
        window.location.href = `${base}pages/auth/login.html`;
      });
    }
  }

  function openVendorPackagesModal({ redirectOnClose = false } = {}) {
    const base = getHeaderBasePath();
    const dashboardHref = `${base}pages/vendor/dashboard.html`;
    openAccountQuickModal(
      "CLIENT ACCESS ONLY",
      "Sign In as a Client to View Packages",
      `
        <p style="margin:0;line-height:1.6;">
          You're currently signed in as a vendor. Packages can only be viewed if you're signed in as a client.
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
          <a href="${dashboardHref}" class="modal-action-btn" style="text-align:center;text-decoration:none;">Go to Dashboard</a>
          <button type="button" class="modal-action-btn modal-action-btn--secondary" id="nav-vendor-switch-client-btn">Sign Out &amp; Switch to Client</button>
        </div>
      `,
      {
        onClose: redirectOnClose
          ? () => {
              window.location.href = dashboardHref;
            }
          : null,
      }
    );

    const switchBtn = document.getElementById("nav-vendor-switch-client-btn");
    if (switchBtn) {
      switchBtn.addEventListener("click", async () => {
        switchBtn.disabled = true;
        switchBtn.textContent = "Signing out...";
        accountModalOnClose = null;
        const api = window.FlicksyAPI;
        if (api) await api.logout();
        window.location.href = `${base}pages/auth/login.html`;
      });
    }
  }

  function enforceVendorPackagesGuard() {
    if (!isSignedInVendor()) return;
    if (isPackagesPagePath(window.location.pathname)) {
      openVendorPackagesModal({ redirectOnClose: true });
      return;
    }
    try {
      const currentUrl = new URL(window.location.href);
      if (isStudiosListPath(currentUrl.pathname) || isOtherVendorStorefront(currentUrl)) {
        openVendorStudiosModal({ redirectOnClose: true });
      }
    } catch {
      // Ignore malformed URL
    }
  }

  async function handleSignedInAction(action, base) {
    closeAccountDropdown();
    const api = window.FlicksyAPI;
    const user = api ? api.getUser() : null;

    if (action === "dashboard") {
      window.location.href =
        user?.role === "admin"
          ? `${base}pages/admin/dashboard.html`
          : `${base}pages/vendor/dashboard.html`;
      return;
    }

    if (user?.role === "vendor" && (action === "bookings" || action === "messages" || action === "settings")) {
      window.location.href = `${base}pages/vendor/dashboard.html`;
      return;
    }

    if (user?.role === "admin" && action !== "signout") {
      window.location.href = `${base}pages/admin/dashboard.html`;
      return;
    }

    if (action === "bookings") {
      window.location.href = `${base}pages/client/bookings.html`;
      return;
    }

    if (action === "messages") {
      window.location.href = `${base}pages/client/messages.html`;
      return;
    }

    if (action === "saved") {
      window.location.href = `${base}pages/client/saved.html`;
      return;
    }

    if (action === "payments") {
      window.location.href = `${base}pages/client/payments.html`;
      return;
    }

    if (action === "settings") {
      window.location.href = `${base}pages/client/settings.html`;
      return;
    }

    if (action === "signout") {
      if (api) await api.logout();
      updateAccountIndicator();
      window.location.href = `${base}pages/auth/login.html`;
      return;
    }

    if (!api) return;

    if (action === "bookings") {
      openAccountQuickModal(
        "BOOKINGS",
        "Your Photobooth Reservations",
        window.FlicksySkeleton
          ? window.FlicksySkeleton.rows(3, { label: "Loading your bookings..." })
          : `<div class="flicksy-skeleton--stack" aria-hidden="true"><div class="flicksy-skeleton--row-card"><div class="flicksy-skeleton--row-body"><div class="flicksy-skeleton flicksy-skeleton--title"></div><div class="flicksy-skeleton flicksy-skeleton--text" style="width:80%;"></div></div></div></div>`
      );
      try {
        const res = await api.get("/bookings");
        const list = Array.isArray(res.data) ? res.data : [];
        if (list.length === 0) {
          openAccountQuickModal(
            "BOOKINGS",
            "No Bookings Yet",
            `<p>You haven't submitted a booking request yet.</p><a href="${base}pages/packages/packages.html" class="modal-action-btn" style="text-align:center;">Browse Packages</a>`
          );
          return;
        }
        const rows = list
          .map(
            (b) => `
            <div style="padding:12px 0;border-bottom:1px solid #e8e5d8;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;">
              <div>
                <strong>#${b.booking_id} · ${escapeHtml(b.package_name)}</strong>
                <div style="font-size:13px;color:#4a4e52;">${escapeHtml(b.studio_name)} · ${escapeHtml(b.event_date)} · <strong>${escapeHtml(b.status)}</strong></div>
              </div>
              ${
                b.status === "approved"
                  ? `<a href="${base}pages/booking/checkout.html?booking_id=${b.booking_id}" class="modal-action-btn" style="padding:8px 14px;font-size:13px;">Pay 30%</a>`
                  : `<span style="font-weight:700;color:#5c0d10;">₱${Number(b.total_amount || 0).toLocaleString("en-PH")}</span>`
              }
            </div>`
          )
          .join("");
        openAccountQuickModal("BOOKINGS", `Your Reservations (${list.length})`, `<div>${rows}</div>`);
      } catch (err) {
        openAccountQuickModal("BOOKINGS", "Unable to Load Bookings", `<p>${escapeHtml(err.message)}</p>`);
      }
      return;
    }

    if (action === "messages") {
      openAccountQuickModal(
        "MESSAGES",
        "Studio Conversations",
        window.FlicksySkeleton
          ? window.FlicksySkeleton.threads(3, "Loading messages...")
          : `<div class="flicksy-skeleton--stack" aria-hidden="true"><div class="flicksy-skeleton--thread"><div class="flicksy-skeleton flicksy-skeleton--circle"></div><div class="flicksy-skeleton--row-body"><div class="flicksy-skeleton flicksy-skeleton--text" style="width:55%;"></div><div class="flicksy-skeleton flicksy-skeleton--text" style="width:85%;"></div></div></div></div>`
      );
      try {
        const res = await api.get("/conversations");
        const threads = Array.isArray(res.data) ? res.data : [];
        if (threads.length === 0) {
          openAccountQuickModal(
            "MESSAGES",
            "No Messages Yet",
            `<p>Visit any studio storefront and click <strong>Message Studio</strong> to start an inquiry.</p><a href="${base}pages/studios/studios.html" class="modal-action-btn" style="text-align:center;">Explore Studios</a>`
          );
          return;
        }
        const rows = threads
          .map(
            (t) => `
            <div style="padding:10px 0;border-bottom:1px solid #e8e5d8;">
              <strong>${escapeHtml(t.studio_name)}</strong>
              <p style="margin:4px 0 0;font-size:13px;color:#4a4e52;">${escapeHtml(t.last_message || "Conversation started")}</p>
            </div>`
          )
          .join("");
        openAccountQuickModal("MESSAGES", `Conversations (${threads.length})`, `<div>${rows}</div>`);
      } catch (err) {
        openAccountQuickModal("MESSAGES", "Unable to Load Messages", `<p>${escapeHtml(err.message)}</p>`);
      }
      return;
    }

    if (action === "payments") {
      openAccountQuickModal(
        "PAYMENTS",
        "Payment History",
        window.FlicksySkeleton
          ? window.FlicksySkeleton.rows(3, { label: "Loading payments..." })
          : `<div class="flicksy-skeleton--stack" aria-hidden="true"><div class="flicksy-skeleton--row-card"><div class="flicksy-skeleton--row-body"><div class="flicksy-skeleton flicksy-skeleton--title"></div><div class="flicksy-skeleton flicksy-skeleton--text" style="width:80%;"></div></div></div></div>`
      );
      try {
        const res = await api.get("/payments/history");
        const items = Array.isArray(res.data) ? res.data : [];
        if (items.length === 0) {
          openAccountQuickModal("PAYMENTS", "No Payments Yet", `<p>Your completed downpayments and receipts will appear here.</p>`);
          return;
        }
        const rows = items
          .map(
            (p) => `
            <div style="padding:10px 0;border-bottom:1px solid #e8e5d8;display:flex;justify-content:space-between;gap:12px;">
              <div>
                <strong>${escapeHtml(p.studio_name)} (Booking #${p.booking_id})</strong>
                <div style="font-size:13px;color:#4a4e52;">Ref: ${escapeHtml(p.reference_number)} · ${escapeHtml(p.payment_method)}</div>
              </div>
              <strong style="color:#5c0d10;">₱${Number(p.amount || 0).toLocaleString("en-PH")}</strong>
            </div>`
          )
          .join("");
        openAccountQuickModal("PAYMENTS", `Payment History (${items.length})`, `<div>${rows}</div>`);
      } catch (err) {
        openAccountQuickModal("PAYMENTS", "Unable to Load Payments", `<p>${escapeHtml(err.message)}</p>`);
      }
    }
  }

  function renderAccountDropdown() {
    const menu = document.getElementById("nav-account-dropdown");
    if (!menu) return;

    const base = getHeaderBasePath();
    const api = window.FlicksyAPI;
    const user = api ? api.getUser() : null;
    const isAuthed = Boolean(api && api.isAuthenticated() && user);

    if (isAuthed) {
      const displayName = user.full_name || user.email?.split("@")[0] || "Account";
      const initial = displayName.trim().charAt(0).toUpperCase() || "F";
      const email = user.email || "";

      menu.classList.add("nav-account-dropdown--signed-in");
      menu.classList.remove("nav-account-dropdown--signed-out");

      const isDashboardOnlyRole = user.role === "vendor" || user.role === "admin";
      const menuItemsHtml = isDashboardOnlyRole
        ? `
          <button type="button" class="nav-dd-row" role="menuitem" data-dd-action="dashboard">
            <span class="nav-dd-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1"></rect>
                <rect x="14" y="3" width="7" height="7" rx="1"></rect>
                <rect x="14" y="14" width="7" height="7" rx="1"></rect>
                <rect x="3" y="14" width="7" height="7" rx="1"></rect>
              </svg>
            </span>
            <span class="nav-dd-label">Dashboard</span>
          </button>
        `
        : `
          <button type="button" class="nav-dd-row" role="menuitem" data-dd-action="bookings">
            <span class="nav-dd-icon"><img src="${base}assets/013b2.svg" alt="" /></span>
            <span class="nav-dd-label">Bookings</span>
          </button>
          <button type="button" class="nav-dd-row" role="menuitem" data-dd-action="messages">
            <span class="nav-dd-icon"><img src="${base}assets/2f297.svg" alt="" /></span>
            <span class="nav-dd-label">Messages</span>
          </button>
          <button type="button" class="nav-dd-row" role="menuitem" data-dd-action="saved">
            <span class="nav-dd-icon"><img src="${base}assets/cd967.svg" alt="" /></span>
            <span class="nav-dd-label">Favorites</span>
          </button>
          <button type="button" class="nav-dd-row" role="menuitem" data-dd-action="payments">
            <span class="nav-dd-icon"><img src="${base}assets/c0683.svg" alt="" /></span>
            <span class="nav-dd-label">Payments</span>
          </button>
          <button type="button" class="nav-dd-row" role="menuitem" data-dd-action="settings">
            <span class="nav-dd-icon"><img src="${base}assets/ef731.svg" alt="" /></span>
            <span class="nav-dd-label">Account Settings</span>
          </button>
        `;

      const avatarUrl = user.profile_pic_url
        ? api.resolveAssetUrl(user.profile_pic_url, base)
        : "";
      const avatarHtml = avatarUrl
        ? `<img src="${escapeHtml(avatarUrl)}" alt="" class="nav-dd-avatar__img" />`
        : escapeHtml(initial);

      menu.innerHTML = `
        <div class="nav-dd-summary">
          <div class="nav-dd-avatar" aria-hidden="true">${avatarHtml}</div>
          <div class="nav-dd-details">
            <p class="nav-dd-name">${escapeHtml(displayName)}</p>
            <p class="nav-dd-email">${escapeHtml(email)}</p>
          </div>
        </div>
        <div class="nav-dd-divider" role="separator"></div>
        ${menuItemsHtml}
        <div class="nav-dd-divider" role="separator"></div>
        <button type="button" class="nav-dd-row" role="menuitem" data-dd-action="signout">
          <span class="nav-dd-icon"><img src="${base}assets/3459c.svg" alt="" /></span>
          <span class="nav-dd-label">Sign Out</span>
        </button>
      `;

      menu.querySelectorAll("[data-dd-action]").forEach((rowBtn) => {
        rowBtn.addEventListener("click", () => handleSignedInAction(rowBtn.dataset.ddAction, base));
      });
    } else {
      const loginHref = `${base}pages/auth/login.html`;
      const signupHref = `${base}pages/auth/login.html?mode=signup`;

      menu.classList.add("nav-account-dropdown--signed-out");
      menu.classList.remove("nav-account-dropdown--signed-in");
      menu.innerHTML = `
        <a href="${signupHref}" class="nav-dd-row" role="menuitem">
          <span class="nav-dd-icon"><img src="${base}assets/cfb15.svg" alt="" /></span>
          <span class="nav-dd-label">Sign Up</span>
        </a>
        <div class="nav-dd-divider" role="separator"></div>
        <a href="${loginHref}" class="nav-dd-row" role="menuitem">
          <span class="nav-dd-icon"><img src="${base}assets/73854.svg" alt="" /></span>
          <span class="nav-dd-label">Log In</span>
        </a>
      `;
    }
  }

  function bindAccountDropdownEvents() {
    const wrap = document.getElementById("nav-account-wrap");
    const btn = document.getElementById("nav-account-btn");
    const menu = document.getElementById("nav-account-dropdown");
    if (!wrap || !btn || !menu) return;

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeNotifDropdown();
      const willOpen = menu.hidden;
      if (willOpen) renderAccountDropdown();
      menu.hidden = !willOpen;
      btn.setAttribute("aria-expanded", String(willOpen));
    });

    document.addEventListener("click", (e) => {
      if (!menu.hidden && !wrap.contains(e.target)) {
        closeAccountDropdown();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        closeAccountDropdown();
        btn.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Notifications Bell & Live Dropdown (/api/v1/notifications)
     ------------------------------------------------------------------------ */
  let cachedNotifications = [];

  function closeNotifDropdown() {
    const btn = document.getElementById("nav-notif-btn");
    const menu = document.getElementById("nav-notif-dropdown");
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function resolveNotifHref(notif, base) {
    const api = window.FlicksyAPI;
    const role = api?.getUser()?.role;
    if (role === "vendor") return `${base}pages/vendor/dashboard.html`;
    if (role === "admin") return `${base}pages/admin/dashboard.html`;
    if (notif.type === "booking" && notif.reference_id) {
      return `${base}pages/client/booking-detail.html?id=${notif.reference_id}`;
    }
    if (notif.type === "message") return `${base}pages/client/messages.html`;
    if (notif.type === "payment") return `${base}pages/client/payments.html`;
    return `${base}pages/client/bookings.html`;
  }

  function formatRelativeTime(isoString) {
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
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    }
    if (t === "payment") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`;
    }
    if (t === "booking") {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
    }
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`;
  }

  function renderNotifDropdown() {
    const menu = document.getElementById("nav-notif-dropdown");
    const badge = document.getElementById("nav-notif-badge");
    const headerEl = document.querySelector("[data-shared-header]");
    const base = headerEl?.dataset.basePath || "";
    if (!menu) return;

    const unreadCount = cachedNotifications.filter((n) => !n.is_read).length;
    if (badge) {
      badge.textContent = unreadCount > 0 ? (unreadCount > 9 ? "9+" : String(unreadCount)) : "";
      badge.hidden = unreadCount === 0;
    }

    const itemsHtml =
      cachedNotifications.length === 0
        ? `<p class="nav-notif-empty">You’re all caught up!</p>`
        : cachedNotifications
            .slice(0, 12)
            .map((n) => {
              const typeLabel = String(n.type || "update").toLowerCase();
              const timeText = formatRelativeTime(n.created_at);
              return `
              <button type="button" class="nav-notif-item${n.is_read ? "" : " is-unread"}" data-notif-id="${n.notification_id}" data-notif-href="${escapeHtml(resolveNotifHref(n, base))}">
                <span class="nav-notif-item-icon">${getNotifIconSvg(typeLabel)}</span>
                <span class="nav-notif-item-body">
                  <span class="nav-notif-msg">${escapeHtml(n.message)}</span>
                  <span class="nav-notif-meta-row">
                    <span class="nav-notif-meta">${escapeHtml(typeLabel)}</span>
                    ${timeText ? `<span class="nav-notif-time">${escapeHtml(timeText)}</span>` : ""}
                  </span>
                </span>
                ${n.is_read ? "" : `<span class="nav-notif-dot" aria-label="Unread"></span>`}
              </button>`;
            })
            .join("");

    menu.innerHTML = `
      <div class="nav-notif-head">
        <span class="nav-notif-title">
          <strong>Notifications</strong>
          ${unreadCount > 0 ? `<span class="nav-notif-count">${unreadCount}</span>` : ""}
        </span>
        ${unreadCount > 0 ? `<button type="button" class="nav-notif-mark-all" id="nav-notif-mark-all">Mark all read</button>` : ""}
      </div>
      <div class="nav-notif-list">${itemsHtml}</div>
    `;

    const markAllBtn = menu.querySelector("#nav-notif-mark-all");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", async () => {
        try {
          await window.FlicksyAPI.patch("/notifications/mark-all-read");
          cachedNotifications = cachedNotifications.map((n) => ({ ...n, is_read: true }));
          renderNotifDropdown();
        } catch {
          // Non-blocking
        }
      });
    }

    menu.querySelectorAll("[data-notif-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nid = Number(btn.dataset.notifId);
        const href = btn.dataset.notifHref;
        cachedNotifications = cachedNotifications.map((n) =>
          Number(n.notification_id) === nid ? { ...n, is_read: true } : n
        );
        renderNotifDropdown();
        try {
          await window.FlicksyAPI.patch(`/notifications/${nid}/read`);
        } catch {
          // Non-blocking
        }
        closeNotifDropdown();
        if (href) window.location.href = href;
      });
    });
  }

  async function refreshNotifications() {
    const wrap = document.getElementById("nav-notif-wrap");
    const badge = document.getElementById("nav-notif-badge");
    const api = window.FlicksyAPI;
    const isAuthed = Boolean(api && api.isAuthenticated() && api.getUser());
    if (wrap) wrap.hidden = !isAuthed;
    if (!isAuthed) {
      cachedNotifications = [];
      if (badge) {
        badge.textContent = "";
        badge.hidden = true;
      }
      return;
    }
    try {
      const res = await api.get("/notifications");
      cachedNotifications = Array.isArray(res.data) ? res.data : [];
      renderNotifDropdown();
    } catch {
      // Non-blocking
    }
  }

  function bindNotifDropdownEvents() {
    const wrap = document.getElementById("nav-notif-wrap");
    const btn = document.getElementById("nav-notif-btn");
    const menu = document.getElementById("nav-notif-dropdown");
    if (!wrap || !btn || !menu) return;

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeAccountDropdown();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      btn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        renderNotifDropdown();
        refreshNotifications();
      }
    });

    document.addEventListener("click", (e) => {
      if (!menu.hidden && !wrap.contains(e.target)) {
        closeNotifDropdown();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        closeNotifDropdown();
        btn.focus();
      }
    });
  }

  function updateAccountIndicator() {
    const accountBtn = document.getElementById("nav-account-btn");
    if (!accountBtn) return;

    const api = window.FlicksyAPI;
    const user = api ? api.getUser() : null;
    const isAuthed = Boolean(api && api.isAuthenticated() && user);

    accountBtn.classList.toggle("is-authenticated", isAuthed);
    if (isAuthed) {
      const displayName = user.full_name || user.email || "Account";
      const roleLabel = user.role ? ` (${user.role})` : "";
      accountBtn.setAttribute("title", `Signed in as ${displayName}${roleLabel}`);
      accountBtn.setAttribute("aria-label", `Account menu: ${displayName}`);
    } else {
      accountBtn.setAttribute("title", "Log in / Sign up");
      accountBtn.setAttribute("aria-label", "Account menu");
    }

    renderAccountDropdown();
    refreshNotifications();
    enforceVendorPackagesGuard();
  }

  document.addEventListener("click", (e) => {
    const link = e.target?.closest?.("a[href]");
    if (!link || !isSignedInVendor()) return;
    const rawHref = link.getAttribute("href") || "";
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) return;
    try {
      const url = new URL(rawHref, window.location.href);
      if (isPackagesPagePath(url.pathname)) {
        e.preventDefault();
        openVendorPackagesModal({ redirectOnClose: false });
      } else if (isStudiosListPath(url.pathname) || isOtherVendorStorefront(url)) {
        e.preventDefault();
        openVendorStudiosModal({ redirectOnClose: false });
      }
    } catch {
      // Ignore malformed hrefs
    }
  });

  renderHeader();
  renderFooter();
  updateCartBadge();
  bindAccountDropdownEvents();
  bindNotifDropdownEvents();
  updateAccountIndicator();

  const mobileMenuBtnEl = document.getElementById("mobile-menu-btn");
  if (mobileMenuBtnEl) {
    mobileMenuBtnEl.addEventListener("click", () => {
      closeAccountDropdown();
      closeNotifDropdown();
    });
  }

  // Silently verify existing JWT session on load
  if (window.FlicksyAPI && window.FlicksyAPI.isAuthenticated()) {
    window.FlicksyAPI.fetchMe().then(() => {
      updateAccountIndicator();
    });
  }

  // Keep cart badge & auth state synced across tabs and in-page changes
  window.addEventListener("storage", (e) => {
    if (e.key === CART_STORAGE_KEY) {
      updateCartBadge();
    }
    if (e.key === "flicksy_token" || e.key === "flicksy_user") {
      updateAccountIndicator();
    }
  });

  window.addEventListener("flicksy:auth-changed", () => {
    updateAccountIndicator();
  });

  window.FlicksyLayout = {
    updateCartBadge,
    updateAccountIndicator,
  };
})();
