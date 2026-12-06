/* ==========================================================================
   Flicksy — Dedicated Vendor Portal Login
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const formEl = document.getElementById("vd-login-form");
  const emailInput = document.getElementById("vd-login-email");
  const passwordInput = document.getElementById("vd-login-password");
  const passwordToggleBtn = document.getElementById("vd-password-toggle");
  const errorEl = document.getElementById("vd-login-error");
  const submitBtn = document.getElementById("vd-login-submit");
  const sessionNoticeEl = document.getElementById("vd-session-notice");
  const toastEl = document.getElementById("flicksy-toast");

  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function showError(message) {
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = !message;
  }

  if (passwordToggleBtn && passwordInput) {
    passwordToggleBtn.addEventListener("click", () => {
      const showing = passwordInput.type === "text";
      passwordInput.type = showing ? "password" : "text";
      passwordToggleBtn.textContent = showing ? "Show" : "Hide";
      passwordToggleBtn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
      passwordToggleBtn.setAttribute("aria-pressed", String(!showing));
    });
  }

  async function checkExistingSession() {
    if (!api || !api.isAuthenticated()) return;
    const user = await api.fetchMe();
    if (!user) return;

    if (user.role === "vendor") {
      window.location.replace("dashboard.html");
      return;
    }

    if (sessionNoticeEl) {
      sessionNoticeEl.textContent = `You are currently signed in as ${user.full_name} (${user.role}). Sign in below with a vendor account to open the Studio Dashboard.`;
      sessionNoticeEl.hidden = false;
    }
  }

  if (formEl) {
    formEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError("");

      const email = (emailInput?.value || "").trim();
      const password = passwordInput?.value || "";

      if (!email || !password) {
        showError("Please enter your vendor email and password.");
        (email ? passwordInput : emailInput)?.focus();
        return;
      }

      if (!api) {
        showError("API client failed to load. Please refresh the page.");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Signing in...";
      }

      try {
        const data = await api.login(email, password);
        if (data.user?.role !== "vendor") {
          await api.logout();
          showError(
            `This account (${data.user?.role || "non-vendor"}) is not a vendor account. Please sign in with a vendor email such as pbj@flicksy.com.`
          );
          return;
        }

        showToast(`Welcome back, ${data.user.full_name}! Opening Studio Dashboard...`);
        window.location.replace("dashboard.html");
      } catch (err) {
        showError(err.message || "Invalid vendor credentials.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Sign In to Vendor Dashboard";
        }
      }
    });
  }

  document.querySelectorAll("[data-demo-persona]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!api) return;
      btn.disabled = true;
      try {
        const data = await api.switchDemo(btn.dataset.demoPersona);
        showToast(`Signed in as ${data.user?.full_name || "Vendor"}! Opening Studio Dashboard...`);
        window.location.replace("dashboard.html");
      } catch (err) {
        showError(err.message || "Demo sign-in failed.");
        btn.disabled = false;
      }
    });
  });

  checkExistingSession();
})();
