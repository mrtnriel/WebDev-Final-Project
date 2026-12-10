/* ==========================================================================
   Flicksy — Shared Layout (Consistent Navbar & Footer Across All Pages)
   ========================================================================== */

(function () {
  "use strict";

  function getBasePath(el) {
    return (el && el.dataset.basePath) || "";
  }

  function isHomePage(activeNav) {
    if (activeNav) return activeNav === "home";
    const path = window.location.pathname.toLowerCase();
    return path.endsWith("/") || path.endsWith("/index.html") || path === "";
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
          id="mobile-menu-btn"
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

      <form class="mobile-nav-search" id="mobile-nav-search" role="search" aria-label="Search Flicksy">
        <svg class="mobile-nav-search__icon" width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2.2" />
          <path d="M20 20l-3.5-3.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        </svg>
        <input
          type="search"
          id="mobile-nav-search-input"
          class="mobile-nav-search__input"
          placeholder="Search packages, studios..."
          aria-label="Search packages or studios"
          autocomplete="off"
        />
      </form>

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

    // Bind mobile inline search bar
    const mobileSearchForm = headerEl.querySelector("#mobile-nav-search");
    const mobileSearchInput = headerEl.querySelector("#mobile-nav-search-input");
    if (mobileSearchForm && mobileSearchInput) {
      const currentParams = new URLSearchParams(window.location.search);
      const initialSearch = currentParams.get("search") || "";
      if (initialSearch) mobileSearchInput.value = initialSearch;

      mobileSearchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const query = mobileSearchInput.value.trim();
        const pkgInput = document.getElementById("filter-search");
        const stInput = document.getElementById("st-search");
        const galInput = document.getElementById("gal-search");

        if (pkgInput) {
          pkgInput.value = query;
          pkgInput.dispatchEvent(new Event("input", { bubbles: true }));
          mobileSearchInput.blur();
          return;
        }
        if (stInput) {
          stInput.value = query;
          stInput.dispatchEvent(new Event("input", { bubbles: true }));
          mobileSearchInput.blur();
          return;
        }
        if (galInput) {
          galInput.value = query;
          galInput.dispatchEvent(new Event("input", { bubbles: true }));
          mobileSearchInput.blur();
          return;
        }
        const target = `${packagesHref}${query ? `?search=${encodeURIComponent(query)}` : ""}`;
        window.location.href = target;
      });
    }

    renderMobileBottomNav({ active, homeHref, packagesHref, studiosHref, galleryHref });
  }

  function renderMobileBottomNav({ active, homeHref, packagesHref, studiosHref, galleryHref }) {
    const existing = document.getElementById("mobile-bottom-nav");
    if (existing) existing.remove();

    const isMeActive = active === "client" || active === "auth" || active === "booking";
    const nav = document.createElement("nav");
    nav.id = "mobile-bottom-nav";
    nav.className = "mobile-bottom-nav";
    nav.setAttribute("aria-label", "Mobile Bottom Navigation");

    nav.innerHTML = `
      <a href="${homeHref}" class="mobile-bottom-nav__item${active === "home" ? " is-active" : ""}"${active === "home" ? ' aria-current="page"' : ""}>
        <svg class="mobile-bottom-nav__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" />
        </svg>
        <span class="mobile-bottom-nav__label">Home</span>
      </a>
      <a href="${packagesHref}" class="mobile-bottom-nav__item${active === "packages" ? " is-active" : ""}"${active === "packages" ? ' aria-current="page"' : ""}>
        <svg class="mobile-bottom-nav__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="8" height="7" rx="1.5" stroke="currentColor" stroke-width="1.9" />
          <rect x="13" y="4" width="8" height="7" rx="1.5" stroke="currentColor" stroke-width="1.9" />
          <rect x="3" y="13" width="8" height="7" rx="1.5" stroke="currentColor" stroke-width="1.9" />
          <rect x="13" y="13" width="8" height="7" rx="1.5" stroke="currentColor" stroke-width="1.9" />
        </svg>
        <span class="mobile-bottom-nav__label">Packages</span>
      </a>
      <a href="${studiosHref}" class="mobile-bottom-nav__item${active === "studios" ? " is-active" : ""}"${active === "studios" ? ' aria-current="page"' : ""}>
        <svg class="mobile-bottom-nav__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 9l1.5-4.5h15L21 9v1.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-5 0V9z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M5 12v8h14v-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class="mobile-bottom-nav__label">Studios</span>
      </a>
      <a href="${galleryHref}" class="mobile-bottom-nav__item${active === "gallery" ? " is-active" : ""}"${active === "gallery" ? ' aria-current="page"' : ""}>
        <svg class="mobile-bottom-nav__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.9" />
          <circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" />
          <path d="M21 15l-5-4.5L6 20" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class="mobile-bottom-nav__label">Gallery</span>
      </a>
      <button type="button" class="mobile-bottom-nav__item${isMeActive ? " is-active" : ""}" id="mobile-nav-me-btn" aria-label="Account and Bookings">
        <svg class="mobile-bottom-nav__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.9" />
          <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
        </svg>
        <span class="mobile-bottom-nav__label">Me</span>
      </button>
    `;

    document.body.appendChild(nav);
    document.body.classList.add("has-mobile-bottom-nav");

    const meBtn = nav.querySelector("#mobile-nav-me-btn");
    if (meBtn) {
      meBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const accountBtn = document.getElementById("nav-account-btn");
        if (accountBtn) {
          accountBtn.click();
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

        <div class="footer-col">
          <h3 class="footer-col-title">POLICIES &amp; DISCLAIMERS</h3>
          <ul class="footer-links">
            <li><a href="#policy-how-it-works" data-policy-modal="how-it-works">How It Works</a></li>
            <li><a href="#policy-lead-time" data-policy-modal="lead-time">Lead-Time &amp; Booking Policy</a></li>
            <li><a href="#policy-terms" data-policy-modal="terms">Terms &amp; Limitations</a></li>
            <li><a href="#policy-privacy" data-policy-modal="privacy">Privacy Policy</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <img src="${base}assets/0d264.svg" alt="" class="footer-divider" aria-hidden="true" />
        <p class="footer-copyright">© 2026 Flicksy Photobooth Rentals Inc. All rights reserved.</p>
      </div>
    </div>`;

    const POLICY_COPY = {
      "how-it-works": {
        title: "How It Works",
        body: `<p>Flicksy connects event hosts with verified photobooth studios across Metro Manila and nearby service areas.</p>
          <ul>
            <li><strong>1. Browse &amp; Compare:</strong> Explore curated packages, studio availability, and photostrip templates.</li>
            <li><strong>2. Request a Booking:</strong> Submit your event date, schedule, service city, and venue details. No payment is collected until the studio approves your request.</li>
            <li><strong>3. Confirm with Downpayment:</strong> Once approved, complete the 30% downpayment (or full payment) to lock in your event date.</li>
          </ul>`,
      },
      "lead-time": {
        title: "Lead-Time & Booking Policy",
        body: `<p>To ensure smooth equipment preparation and custom photostrip design, bookings are subject to studio lead-time and availability.</p>
          <ul>
            <li><strong>Advance Booking:</strong> We recommend booking at least 7–14 days before your event date.</li>
            <li><strong>Studio Approval:</strong> Reservation requests are reviewed by the studio within 24–48 hours.</li>
            <li><strong>Cancellations &amp; Rescheduling:</strong> Rescheduling or cancellation requests are coordinated directly with the assigned studio through the Flicksy Client Inbox.</li>
          </ul>`,
      },
      terms: {
        title: "Terms & Limitations",
        body: `<p>By using Flicksy Photobooth Rentals, you acknowledge the following platform terms and limitations:</p>
          <ul>
            <li><strong>Vendor-Maintained Pricing:</strong> All package rates, add-on fees, overtime charges, and service area coverages are set and maintained independently by each verified studio.</li>
            <li><strong>Preview-Only Customizer:</strong> Photostrip template previews shown during booking are for reference only; final print layouts and color calibration are prepared by your selected studio.</li>
            <li><strong>Vendor-Handled Logistics &amp; Disputes:</strong> Equipment delivery, on-site setup, operation, and any service-related disputes or refunds are handled directly by the fulfilling studio, with Flicksy providing messaging and record-keeping support.</li>
          </ul>`,
      },
      privacy: {
        title: "Privacy Policy",
        body: `<p>Flicksy respects your privacy and collects only the information necessary to coordinate your photobooth reservation.</p>
          <ul>
            <li><strong>Contact &amp; Event Details:</strong> Your name, phone number, email, and venue address are shared only with the studio you book.</li>
            <li><strong>Payment Security:</strong> Payment records and receipts are stored securely for booking verification and dispute resolution.</li>
          </ul>`,
      },
    };

    const ensurePolicyModal = () => {
      let modal = document.getElementById("flicksy-policy-modal");
      if (modal) return modal;
      modal = document.createElement("div");
      modal.id = "flicksy-policy-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "flicksy-policy-modal-title");
      modal.hidden = true;
      modal.style.cssText =
        "position:fixed;inset:0;z-index:9999;background:rgba(20,12,10,0.55);display:flex;align-items:center;justify-content:center;padding:20px;";
      modal.innerHTML = `
        <div style="background:#fff;border-radius:14px;max-width:560px;width:100%;padding:24px 26px;box-shadow:0 20px 50px rgba(0,0,0,0.22);position:relative;color:#2c1810;font-family:inherit;">
          <button type="button" id="flicksy-policy-modal-close" aria-label="Close policy dialog" style="position:absolute;top:14px;right:16px;background:none;border:none;font-size:22px;line-height:1;cursor:pointer;color:#7a6a66;">&times;</button>
          <h2 id="flicksy-policy-modal-title" style="margin:0 0 12px;font-size:20px;color:#591212;"></h2>
          <div id="flicksy-policy-modal-body" style="font-size:14px;line-height:1.6;color:#4a3b36;"></div>
        </div>
      `;
      document.body.appendChild(modal);
      const close = () => {
        modal.hidden = true;
        modal.style.display = "none";
      };
      modal.querySelector("#flicksy-policy-modal-close").addEventListener("click", close);
      modal.addEventListener("click", (e) => {
        if (e.target === modal) close();
      });
      return modal;
    };

    footerEl.querySelectorAll("[data-policy-modal]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const key = link.getAttribute("data-policy-modal");
        const data = POLICY_COPY[key];
        if (!data) return;
        const modal = ensurePolicyModal();
        modal.querySelector("#flicksy-policy-modal-title").textContent = data.title;
        modal.querySelector("#flicksy-policy-modal-body").innerHTML = data.body;
        modal.hidden = false;
        modal.style.display = "flex";
      });
    });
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
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px;">
          <a href="${dashboardHref}" class="modal-action-btn" style="text-align:center;text-decoration:none;width:100%;">Go to Dashboard</a>
          <button type="button" class="modal-action-btn modal-action-btn--secondary" id="nav-vendor-switch-client-studios-btn" style="width:100%;">Sign Out &amp; Switch to Client</button>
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
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px;">
          <a href="${dashboardHref}" class="modal-action-btn" style="text-align:center;text-decoration:none;width:100%;">Go to Dashboard</a>
          <button type="button" class="modal-action-btn modal-action-btn--secondary" id="nav-vendor-switch-client-btn" style="width:100%;">Sign Out &amp; Switch to Client</button>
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

    if (user?.role === "vendor" && action !== "signout") {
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

      const rawAvatar = user.profile_pic_url || user.profile_image_url;
      const avatarUrl = rawAvatar
        ? api.resolveAssetUrl(rawAvatar, base)
        : "";
      const navAvatarImg = document.querySelector("#nav-account-btn img");
      if (navAvatarImg) {
        if (avatarUrl) {
          navAvatarImg.src = avatarUrl;
          navAvatarImg.style.borderRadius = "50%";
          navAvatarImg.style.objectFit = "cover";
        } else {
          navAvatarImg.src = `${base}assets/063c1.svg`;
          navAvatarImg.style.borderRadius = "";
          navAvatarImg.style.objectFit = "";
        }
      }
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
      if (willOpen) {
        try {
          renderAccountDropdown();
        } catch (err) {
          console.error("Failed to render account dropdown:", err);
        }
      }
      menu.hidden = !willOpen;
      btn.setAttribute("aria-expanded", String(willOpen));
    });

    document.addEventListener("click", (e) => {
      const meBtn = document.getElementById("mobile-nav-me-btn");
      if (!menu.hidden && !wrap.contains(e.target) && !(meBtn && meBtn.contains(e.target))) {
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

  // Keep auth state synced across tabs and in-page changes
  window.addEventListener("storage", (e) => {
    if (e.key === "flicksy_token" || e.key === "flicksy_user") {
      updateAccountIndicator();
    }
  });

  window.addEventListener("flicksy:auth-changed", () => {
    updateAccountIndicator();
  });

  window.FlicksyLayout = {
    updateAccountIndicator,
  };
})();
