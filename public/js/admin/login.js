/* ==========================================================================
   Flicksy — Dedicated HQ Admin Portal Login
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const formEl = document.getElementById("ad-login-form");
  const emailInput = document.getElementById("ad-login-email");
  const passwordInput = document.getElementById("ad-login-password");
  const passwordToggleBtn = document.getElementById("ad-password-toggle");
  const errorEl = document.getElementById("ad-login-error");
  const submitBtn = document.getElementById("ad-login-submit");
  const sessionNoticeEl = document.getElementById("ad-session-notice");
  const toastEl = document.getElementById("flicksy-toast");

  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3000);
  }

  function showError(msg) {
    if (!errorEl) return;
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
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

  async function checkSession() {
    if (!api || !api.isAuthenticated()) return;
    const user = await api.fetchMe();
    if (!user) return;
    if (user.role === "admin") {
      window.location.replace("dashboard.html");
      return;
    }
    if (sessionNoticeEl) {
      sessionNoticeEl.textContent = `You are currently signed in as ${user.full_name} (${user.role}). Sign in below with an administrator account to access HQ Governance.`;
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
        showError("Please enter your admin email and password.");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Signing in...";
      }

      try {
        const data = await api.login(email, password);
        if (data.user?.role !== "admin") {
          await api.logout();
          showError(`This account (${data.user?.role || "non-admin"}) does not have administrator privileges.`);
          return;
        }
        showToast("Welcome back, Platform Admin!");
        window.location.replace("dashboard.html");
      } catch (err) {
        showError(err.message || "Invalid administrator credentials.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Sign In to Admin Portal";
        }
      }
    });
  }

  document.querySelectorAll("[data-demo-persona]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!api) return;
      btn.disabled = true;
      try {
        await api.switchDemo("admin");
        showToast("Signed in as HQ Admin!");
        window.location.replace("dashboard.html");
      } catch (err) {
        showError(err.message || "Demo sign-in failed.");
        btn.disabled = false;
      }
    });
  });

  checkSession();
})();
