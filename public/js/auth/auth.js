/* ==========================================================================
   Flicksy — Login & Create Account Interactive Logic
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
  const api = window.FlicksyAPI;

  const loginPanel = document.getElementById("login-panel");
  const signupPanel = document.getElementById("signup-panel");
  const forgotPanel = document.getElementById("forgot-panel");
  const resetPanel = document.getElementById("reset-panel");
  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const forgotForm = document.getElementById("forgot-form");
  const resetForm = document.getElementById("reset-form");
  const loginError = document.getElementById("login-error");
  const signupError = document.getElementById("signup-error");
  const forgotError = document.getElementById("forgot-error");
  const resetError = document.getElementById("reset-error");
  let activeResetToken = "";

  const sessionBanner = document.getElementById("auth-session-banner");
  const sessionText = document.getElementById("auth-session-text");
  const sessionLogoutBtn = document.getElementById("auth-session-logout");

  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalClose = document.getElementById("modal-close");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const toastEl = document.getElementById("toast");

  let toastTimer = null;

  /* ------------------------------------------------------------------------
     Helpers: Toast, Modal, Storage
     ------------------------------------------------------------------------ */
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3400);
  }

  function openModal({ eyebrow = "FLICKSY", title = "Notice", html = "" }) {
    if (!modalBackdrop) return;
    modalEyebrow.textContent = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    document.body.style.overflow = "";
  }

  if (modalClose) modalClose.addEventListener("click", closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalBackdrop && !modalBackdrop.hidden) {
      closeModal();
    }
  });

  function getSavedUser() {
    return api && api.isAuthenticated() ? api.getUser() : null;
  }

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderSessionBanner() {
    if (!sessionBanner || !sessionText) return;
    const user = getSavedUser();
    if (user && user.email) {
      const displayName = escapeHtml(user.full_name || user.name || user.email);
      const roleSuffix = user.role ? ` (${escapeHtml(user.role)})` : "";
      if (user.role === "vendor") {
        sessionText.innerHTML = `Signed in as ${displayName}${roleSuffix} · <a href="../vendor/dashboard.html" style="color:#5c0d10;font-weight:700;text-decoration:underline;">Open Vendor Dashboard</a>`;
      } else if (user.role === "admin") {
        sessionText.innerHTML = `Signed in as ${displayName}${roleSuffix} · <a href="../admin/dashboard.html" style="color:#5c0d10;font-weight:700;text-decoration:underline;">Open Admin Portal</a>`;
      } else {
        sessionText.innerHTML = `Signed in as ${displayName}${roleSuffix} · <a href="../client/bookings.html" style="color:#5c0d10;font-weight:700;text-decoration:underline;">Go to My Bookings</a>`;
      }
      sessionBanner.hidden = false;
    } else {
      sessionBanner.hidden = true;
    }
  }

  function setButtonLoading(formEl, isLoading, loadingText) {
    const btn = formEl ? formEl.querySelector('button[type="submit"]') : null;
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.originalText) btn.dataset.originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = loadingText;
    } else {
      btn.disabled = false;
      if (btn.dataset.originalText) btn.textContent = btn.dataset.originalText;
    }
  }

  function redirectAfterAuth(user) {
    const nextUrl = new URLSearchParams(window.location.search).get("next");
    if (nextUrl && !/^(https?:|\/\/|javascript:|data:)/i.test(nextUrl.trim())) {
      setTimeout(() => {
        window.location.href = nextUrl;
      }, 450);
      return;
    }
    if (user && user.role === "vendor") {
      setTimeout(() => {
        window.location.href = "../vendor/dashboard.html";
      }, 450);
      return;
    }
    if (user && user.role === "admin") {
      setTimeout(() => {
        window.location.href = "../admin/dashboard.html";
      }, 450);
      return;
    }
    setTimeout(() => {
      window.location.href = "../../index.html";
    }, 450);
  }

  document.querySelectorAll("[data-demo-persona]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!api) return;
      const persona = btn.dataset.demoPersona;
      btn.disabled = true;
      try {
        const data = await api.switchDemo(persona);
        renderSessionBanner();
        showToast(`Signed in as ${data.user?.full_name || persona}! Redirecting...`);
        redirectAfterAuth(data.user);
      } catch (err) {
        showToast(err.message || "Demo switch failed.");
        btn.disabled = false;
      }
    });
  });

  if (sessionLogoutBtn) {
    sessionLogoutBtn.addEventListener("click", async () => {
      sessionLogoutBtn.disabled = true;
      try {
        if (api) await api.logout();
      } finally {
        sessionLogoutBtn.disabled = false;
        renderSessionBanner();
        showToast("You have been signed out.");
      }
    });
  }

  /* ------------------------------------------------------------------------
     Mode Switching (Login <-> Sign Up <-> Forgot Password <-> Reset Password)
     ------------------------------------------------------------------------ */
  function setMode(mode, { updateUrl = true } = {}) {
    const validModes = ["login", "signup", "forgot", "reset"];
    const targetMode = validModes.includes(mode) ? mode : "login";

    if (loginPanel) loginPanel.hidden = targetMode !== "login";
    if (signupPanel) signupPanel.hidden = targetMode !== "signup";
    if (forgotPanel) forgotPanel.hidden = targetMode !== "forgot";
    if (resetPanel) resetPanel.hidden = targetMode !== "reset";

    const titles = {
      login: "Log In — Flicksy Photobooth Rentals",
      signup: "Sign Up — Flicksy Photobooth Rentals",
      forgot: "Forgot Password — Flicksy Photobooth Rentals",
      reset: "Reset Password — Flicksy Photobooth Rentals",
    };
    document.title = titles[targetMode];

    clearErrors();

    if (updateUrl && window.history && window.history.replaceState) {
      const url = new URL(window.location.href);
      if (targetMode === "login") {
        url.searchParams.delete("mode");
        url.searchParams.delete("token");
      } else {
        url.searchParams.set("mode", targetMode);
        if (targetMode !== "reset") {
          url.searchParams.delete("token");
        }
      }
      window.history.replaceState({}, "", url.toString());
    }
  }

  function clearErrors() {
    [loginError, signupError, forgotError, resetError].forEach((el) => {
      if (el) {
        el.hidden = true;
        el.textContent = "";
      }
    });
    document.querySelectorAll(".auth-input.is-invalid").forEach((input) => {
      input.classList.remove("is-invalid");
    });
  }

  document.querySelectorAll("[data-switch-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.dataset.switchMode;
      if (nextMode === "forgot") {
        const loginEmailVal = document.getElementById("login-email")?.value?.trim();
        const forgotEmailEl = document.getElementById("forgot-email");
        if (loginEmailVal && forgotEmailEl && !forgotEmailEl.value) {
          forgotEmailEl.value = loginEmailVal;
        }
      }
      setMode(nextMode);
    });
  });

  // Read initial mode from URL (?mode=signup|forgot|reset&token=...) & auth reason notice
  const initialParams = new URLSearchParams(window.location.search);
  const initialModeParam = (initialParams.get("mode") || "").toLowerCase();
  activeResetToken = (initialParams.get("token") || "").trim();

  const noticeBanner = document.getElementById("auth-notice-banner");
  function showNoticeBanner(msg, isSuccess = false) {
    if (!noticeBanner) return;
    noticeBanner.textContent = msg;
    noticeBanner.classList.toggle("auth-notice-banner--success", Boolean(isSuccess));
    noticeBanner.hidden = !msg;
  }

  if (initialModeParam === "reset") {
    if (activeResetToken) {
      setMode("reset", { updateUrl: false });
    } else {
      setMode("forgot", { updateUrl: false });
      showNoticeBanner("That password reset link is missing a token. Please request a new reset link below.", false);
    }
  } else if (initialModeParam === "forgot") {
    setMode("forgot", { updateUrl: false });
  } else if (initialModeParam === "signup") {
    setMode("signup", { updateUrl: false });
  } else {
    setMode("login", { updateUrl: false });
  }

  const REASON_MESSAGES = {
    book: "An account is required to book a photobooth package. Please sign in or create an account to continue.",
    favorite: "Please sign in or create a Flicksy account to save studios and packages to your favorites.",
    message: "Please sign in or create an account to message photobooth studios.",
    account: "Please sign in to access your bookings, messages, and account settings.",
  };
  const reasonKey = initialParams.get("reason");
  if (reasonKey && REASON_MESSAGES[reasonKey]) {
    showNoticeBanner(REASON_MESSAGES[reasonKey], false);
  } else if (initialParams.get("next") && !api?.isAuthenticated()) {
    showNoticeBanner("Please sign in or create a Flicksy account to continue.", false);
  }

  /* ------------------------------------------------------------------------
     Password Visibility Toggles
     ------------------------------------------------------------------------ */
  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.togglePassword;
      const input = document.getElementById(targetId);
      if (!input) return;

      const isCurrentlyPassword = input.type === "password";
      input.type = isCurrentlyPassword ? "text" : "password";
      btn.setAttribute("aria-pressed", String(isCurrentlyPassword));
      btn.setAttribute("aria-label", isCurrentlyPassword ? "Hide password" : "Show password");

      const hiddenIcon = btn.querySelector(".auth-eye-icon--hidden");
      const visibleIcon = btn.querySelector(".auth-eye-icon--visible");
      if (hiddenIcon) hiddenIcon.toggleAttribute("hidden", isCurrentlyPassword);
      if (visibleIcon) visibleIcon.toggleAttribute("hidden", !isCurrentlyPassword);
    });
  });

  /* ------------------------------------------------------------------------
     Terms & Conditions Modal
     ------------------------------------------------------------------------ */
  const openTermsBtn = document.getElementById("open-terms-btn");
  if (openTermsBtn) {
    openTermsBtn.addEventListener("click", (e) => {
      e.preventDefault();
      openModal({
        eyebrow: "FLICKSY LEGAL",
        title: "Terms and Conditions",
        html: `
          <p>By creating a Flicksy account, you agree to provide accurate event and contact details for studio bookings and split-payment coordination.</p>
          <p style="margin-top:12px;">All listed photobooth studios carry verified host protection coverage, and reservations require zero upfront charge until vendor confirmation.</p>
          <button type="button" class="modal-action-btn" id="accept-terms-modal-btn">I Understand</button>
        `,
      });
      const acceptBtn = document.getElementById("accept-terms-modal-btn");
      if (acceptBtn) {
        acceptBtn.addEventListener("click", () => {
          const checkbox = document.getElementById("signup-terms");
          if (checkbox) checkbox.checked = true;
          closeModal();
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Form Validation & Submission
     ------------------------------------------------------------------------ */
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function showFormError(el, message, inputEl) {
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
    if (inputEl) {
      inputEl.classList.add("is-invalid");
      inputEl.focus();
    }
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors();

      const emailInput = document.getElementById("login-email");
      const passwordInput = document.getElementById("login-password");
      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (!email || !isValidEmail(email)) {
        showFormError(loginError, "Please enter a valid email address.", emailInput);
        return;
      }
      if (!password || password.length < 6) {
        showFormError(loginError, "Please enter your password (at least 6 characters).", passwordInput);
        return;
      }

      if (!api) {
        showFormError(loginError, "API client failed to load. Please refresh the page.");
        return;
      }

      setButtonLoading(loginForm, true, "Logging in...");
      try {
        const data = await api.login(email, password);
        const displayName = data.user?.full_name || email;
        renderSessionBanner();
        showToast(
          data.user?.role === "vendor"
            ? `Welcome back, ${displayName}! Opening Vendor Dashboard...`
            : `Welcome back, ${displayName}!`
        );
        loginForm.reset();
        redirectAfterAuth(data.user);
      } catch (err) {
        showFormError(loginError, err.message || "Unable to sign in. Please check your credentials.");
      } finally {
        setButtonLoading(loginForm, false);
      }
    });
  }

  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors();

      const firstNameInput = document.getElementById("signup-first-name");
      const lastNameInput = document.getElementById("signup-last-name");
      const emailInput = document.getElementById("signup-email");
      const passwordInput = document.getElementById("signup-password");
      const confirmInput = document.getElementById("signup-confirm-password");
      const termsCheckbox = document.getElementById("signup-terms");

      const firstName = firstNameInput.value.trim();
      const lastName = lastNameInput.value.trim();
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      const confirmPassword = confirmInput.value;

      if (!firstName) {
        showFormError(signupError, "Please enter your first name.", firstNameInput);
        return;
      }
      if (!lastName) {
        showFormError(signupError, "Please enter your last name.", lastNameInput);
        return;
      }
      if (!email || !isValidEmail(email)) {
        showFormError(signupError, "Please enter a valid email address.", emailInput);
        return;
      }
      if (password.length < 6) {
        showFormError(signupError, "Password must be at least 6 characters.", passwordInput);
        return;
      }
      if (password !== confirmPassword) {
        showFormError(signupError, "Passwords do not match.", confirmInput);
        return;
      }
      if (!termsCheckbox.checked) {
        showFormError(signupError, "Please agree to the Terms and Conditions to continue.");
        termsCheckbox.focus();
        return;
      }

      if (!api) {
        showFormError(signupError, "API client failed to load. Please refresh the page.");
        return;
      }

      const fullName = `${firstName} ${lastName}`;
      setButtonLoading(signupForm, true, "Creating account...");
      try {
        await api.register({
          full_name: fullName,
          email,
          password,
          role: "client",
        });
        signupForm.reset();
        setMode("login");
        const loginEmailEl = document.getElementById("login-email");
        const loginPwEl = document.getElementById("login-password");
        if (loginEmailEl) loginEmailEl.value = email;
        showNoticeBanner("Account created successfully! Please sign in with your email and password.", true);
        showToast("Account created! Please log in with your credentials.");
        loginPwEl?.focus();
      } catch (err) {
        showFormError(signupError, err.message || "Unable to create account. Please try again.");
      } finally {
        setButtonLoading(signupForm, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Forgot Password & Reset Password Forms
     ------------------------------------------------------------------------ */
  if (forgotForm) {
    forgotForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors();

      const emailInput = document.getElementById("forgot-email");
      const email = emailInput.value.trim();

      if (!email || !isValidEmail(email)) {
        showFormError(forgotError, "Please enter a valid email address.", emailInput);
        return;
      }

      if (!api) {
        showFormError(forgotError, "API client failed to load. Please refresh the page.");
        return;
      }

      setButtonLoading(forgotForm, true, "Sending reset link...");
      try {
        const res = await api.forgotPassword(email);
        forgotForm.reset();
        showNoticeBanner(
          res.message || "If an active account exists for that email, we've sent a password reset link.",
          true
        );
        showToast("Password reset link sent! Check your inbox.");
      } catch (err) {
        showFormError(forgotError, err.message || "Unable to send password reset email. Please try again.");
      } finally {
        setButtonLoading(forgotForm, false);
      }
    });
  }

  if (resetForm) {
    resetForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors();

      const passwordInput = document.getElementById("reset-password");
      const confirmInput = document.getElementById("reset-confirm-password");
      const newPassword = passwordInput.value;
      const confirmPassword = confirmInput.value;

      if (!activeResetToken) {
        showFormError(resetError, "Missing or expired reset token. Please request a new reset link.");
        return;
      }
      if (newPassword.length < 6) {
        showFormError(resetError, "New password must be at least 6 characters.", passwordInput);
        return;
      }
      if (newPassword !== confirmPassword) {
        showFormError(resetError, "Passwords do not match.", confirmInput);
        return;
      }

      if (!api) {
        showFormError(resetError, "API client failed to load. Please refresh the page.");
        return;
      }

      setButtonLoading(resetForm, true, "Updating password...");
      try {
        const res = await api.resetPassword(activeResetToken, newPassword);
        activeResetToken = "";
        resetForm.reset();
        setMode("login");
        const loginEmailEl = document.getElementById("login-email");
        const loginPwEl = document.getElementById("login-password");
        if (res.data?.email && loginEmailEl) {
          loginEmailEl.value = res.data.email;
        }
        showNoticeBanner(
          res.message || "Your password has been reset successfully. You can now sign in.",
          true
        );
        showToast("Password updated! Please sign in with your new password.");
        loginPwEl?.focus();
      } catch (err) {
        showFormError(resetError, err.message || "Unable to reset password. Please request a new link.");
      } finally {
        setButtonLoading(resetForm, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Shared Navbar Cart Button (on auth page)
     ------------------------------------------------------------------------ */
  const navCartBtn = document.getElementById("nav-search-bag-btn");
  if (navCartBtn) {
    navCartBtn.addEventListener("click", () => {
      let cart = [];
      try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        cart = raw ? JSON.parse(raw) : [];
      } catch {
        cart = [];
      }
      openModal({
        eyebrow: "BOOKING CART",
        title: "Your Photobooth Cart",
        html:
          cart.length === 0
            ? `<p>Your cart is currently empty. Browse curated photobooth packages to start planning your event.</p><a href="../packages/packages.html" class="modal-action-btn">Browse Packages</a>`
            : `<p>You have <strong>${cart.length}</strong> package(s) saved in your booking cart.</p><a href="../packages/packages.html" class="modal-action-btn">View Booking Cart</a>`,
      });
    });
  }

  /* ------------------------------------------------------------------------
     Photobooth Strip Printing Animation (Matches Landing Page)
     ------------------------------------------------------------------------ */
  const boothPhotoEl = document.querySelector(".booth-side-photo");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (boothPhotoEl && !prefersReducedMotion) {
    const BOOTH_PRINT_STRIPS = [
      { src: "../../assets/95654.webp", width: "199.71%", objectFit: "fill" },
      { src: "../../assets/5daf8.webp", width: "192.85%", objectFit: "fill" },
      { src: "../../assets/f49fb.webp", width: "100%", objectFit: "cover" },
      { src: "../../assets/c67a0.webp", width: "200.56%", objectFit: "fill" },
      { src: "../../assets/af27d.webp", width: "100%", objectFit: "cover" },
      { src: "../../assets/14bb3.webp", width: "200%", objectFit: "fill" },
      { src: "../../assets/b6e8a.webp", width: "100%", objectFit: "cover" },
    ];

    let stripIndex = 0;

    function cycleBoothStrip() {
      boothPhotoEl.classList.remove("is-printing");
      boothPhotoEl.classList.add("is-retracting");

      setTimeout(() => {
        stripIndex = (stripIndex + 1) % BOOTH_PRINT_STRIPS.length;
        const nextStrip = BOOTH_PRINT_STRIPS[stripIndex];
        boothPhotoEl.src = nextStrip.src;
        boothPhotoEl.style.width = nextStrip.width;
        boothPhotoEl.style.objectFit = nextStrip.objectFit;

        // Force reflow before printing down
        void boothPhotoEl.offsetWidth;

        boothPhotoEl.classList.remove("is-retracting");
        boothPhotoEl.classList.add("is-printing");
      }, 580);
    }

    setInterval(cycleBoothStrip, 3400);
  }

  // Initial session state check (verify JWT with backend if present)
  renderSessionBanner();
  if (api && api.isAuthenticated()) {
    api.fetchMe().then(() => {
      renderSessionBanner();
    });
  }
  window.addEventListener("flicksy:auth-changed", renderSessionBanner);
})();
