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
        <a href="${homeHref}" class="navbar-logo" aria-label="Flicksy Home">
          <img src="${base}assets/8c15c.svg" alt="Flicksy Photobooth Rentals" width="185" height="53" />
        </a>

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

        <ul class="nav-links" id="primary-nav-links">
          ${navLinksHtml}
        </ul>
      </div>

      <div class="navbar-actions">
        <button
          type="button"
          class="nav-icon-group-btn"
          id="nav-search-bag-btn"
          aria-label="Search packages and view booking cart"
          title="Search &amp; Booking Cart"
        >
          <img src="${base}assets/58890.svg" alt="" width="66" height="20" />
          <span class="nav-cart-badge" id="nav-cart-count" hidden>0</span>
        </button>
        <a
          href="${loginHref}"
          class="nav-avatar-btn${isAuthPage ? " is-active" : ""}"
          id="nav-account-btn"
          aria-label="Log in or create an account"
          title="Log in / Sign up"${isAuthPage ? '\n          aria-current="page"' : ""}
        >
          <img src="${base}assets/063c1.svg" alt="" width="40" height="40" />
        </a>
      </div>
    </nav>`;

    // Bind mobile menu toggle once
    const menuBtn = headerEl.querySelector(".mobile-menu-btn");
    const navLinks = headerEl.querySelector("#primary-nav-links");
    if (menuBtn && navLinks) {
      menuBtn.addEventListener("click", () => {
        const isOpen = navLinks.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
      });

      navLinks.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          navLinks.classList.remove("is-open");
          menuBtn.setAttribute("aria-expanded", "false");
        });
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
    const vendorsHref = onHome ? "#vendors" : `${base}index.html#vendors`;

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
            <li><a href="#admin" data-portal="admin">Platform Admin</a></li>
            <li><a href="#schema" data-portal="schema">Database Schema (.md)</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3 class="footer-col-title">HOST PROTECTION</h3>
          <ul class="footer-links">
            <li><a href="#bookings" data-portal="bookings">My Active Bookings</a></li>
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
      accountBtn.setAttribute("aria-label", `Account: ${displayName}`);
    } else {
      accountBtn.setAttribute("title", "Log in / Sign up");
      accountBtn.setAttribute("aria-label", "Log in or create an account");
    }
  }

  renderHeader();
  renderFooter();
  updateCartBadge();
  updateAccountIndicator();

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
