/* ==========================================================================
   Flicksy — Client Portal: 06a / 06b / 06c Account Settings
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const CITY_KEY = "flicksy_user_city";
  const NOTIF_PREFS_KEY = "flicksy_notif_prefs";
  const toastEl = document.getElementById("flicksy-toast");

  const tabs = Array.from(document.querySelectorAll("[data-settings-tab]"));
  const panels = Array.from(document.querySelectorAll("[data-settings-panel]"));

  const avatarEl = document.getElementById("set-avatar");
  const fullNameInput = document.getElementById("set-full-name");
  const emailInput = document.getElementById("set-email");
  const phoneInput = document.getElementById("set-phone");
  const cityInput = document.getElementById("set-city");
  const personalForm = document.getElementById("set-personal-form");
  const personalSaveBtn = document.getElementById("set-personal-save");
  const personalCancelBtn = document.getElementById("set-personal-cancel");

  const pwForm = document.getElementById("set-password-form");
  const currentPwInput = document.getElementById("set-current-pw");
  const newPwInput = document.getElementById("set-new-pw");
  const confirmPwInput = document.getElementById("set-confirm-pw");
  const pwSaveBtn = document.getElementById("set-pw-save");
  const pwCancelBtn = document.getElementById("set-pw-cancel");
  const forgotPwBtn = document.getElementById("set-forgot-pw");

  const switchBtns = Array.from(document.querySelectorAll(".cp-switch[data-pref]"));
  const notifSaveBtn = document.getElementById("set-notif-save");
  const notifCancelBtn = document.getElementById("set-notif-cancel");

  let toastTimer = null;
  let initialProfile = { full_name: "", email: "", phone: "", city: "" };

  const DEFAULT_PREFS = {
    booking_updates_email: true,
    booking_updates_sms: true,
    booking_reminders_email: true,
    booking_reminders_sms: true,
    studio_messages_email: true,
    studio_messages_sms: false,
    offers_email: false,
    offers_sms: false,
  };

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function switchTab(tabName) {
    tabs.forEach((btn) => {
      const active = btn.dataset.settingsTab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.settingsPanel !== tabName;
    });
  }

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.settingsTab));
  });

  function hydratePersonalForm(data) {
    initialProfile = {
      full_name: data.full_name || "",
      email: data.email || "",
      phone: data.phone || "",
      city: localStorage.getItem(CITY_KEY) || "",
    };
    if (fullNameInput) fullNameInput.value = initialProfile.full_name;
    if (emailInput) emailInput.value = initialProfile.email;
    if (phoneInput) phoneInput.value = initialProfile.phone;
    if (cityInput) cityInput.value = initialProfile.city;
    if (avatarEl) {
      avatarEl.textContent = (initialProfile.full_name || "U").trim().charAt(0).toUpperCase();
    }
  }

  if (personalCancelBtn) {
    personalCancelBtn.addEventListener("click", () => {
      hydratePersonalForm(initialProfile);
      showToast("Changes discarded.");
    });
  }

  if (personalForm) {
    personalForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const full_name = (fullNameInput?.value || "").trim();
      let phone = (phoneInput?.value || "").trim();
      const city = (cityInput?.value || "").trim();

      if (!full_name) {
        showToast("Full name is required.");
        fullNameInput?.focus();
        return;
      }

      if (phone) {
        const cleanedPhone = phone.replace(/[\s\-().]+/g, "");
        if (/^09\d{9}$/.test(cleanedPhone)) {
          phone = cleanedPhone;
        } else if (/^\+639\d{9}$/.test(cleanedPhone)) {
          phone = `0${cleanedPhone.slice(3)}`;
        } else if (/^639\d{9}$/.test(cleanedPhone)) {
          phone = `0${cleanedPhone.slice(2)}`;
        } else {
          showToast("Enter a valid Philippine mobile number (e.g. 09171234567 or +639171234567).");
          phoneInput?.focus();
          return;
        }
      }

      personalSaveBtn.disabled = true;
      personalSaveBtn.textContent = "Saving...";
      try {
        const res = await api.patch("/users/profile", { full_name, phone });
        try {
          localStorage.setItem(CITY_KEY, city);
        } catch {
          // Ignore
        }
        const updated = res.data || { ...initialProfile, full_name, phone };
        api.setSession(api.getToken(), { ...(api.getUser() || {}), ...updated });
        hydratePersonalForm(updated);
        showToast("Personal information saved!");
      } catch (err) {
        showToast(err.message || "Failed to update profile.");
      } finally {
        personalSaveBtn.disabled = false;
        personalSaveBtn.textContent = "Save Changes";
      }
    });
  }

  if (forgotPwBtn) {
    forgotPwBtn.addEventListener("click", async () => {
      const email = (emailInput?.value || api?.getUser()?.email || "").trim();
      if (!email) {
        showToast("Unable to find your account email. Please refresh the page.");
        return;
      }
      forgotPwBtn.disabled = true;
      const origText = forgotPwBtn.textContent;
      forgotPwBtn.textContent = "Sending reset link...";
      try {
        await api.forgotPassword(email);
        showToast(`Password reset link sent to ${email}. Check your inbox!`);
      } catch (err) {
        showToast(err.message || "Failed to send password reset email.");
      } finally {
        forgotPwBtn.disabled = false;
        forgotPwBtn.textContent = origText;
      }
    });
  }

  if (pwCancelBtn) {
    pwCancelBtn.addEventListener("click", () => {
      pwForm?.reset();
      showToast("Password form cleared.");
    });
  }

  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.togglePassword;
      const input = document.getElementById(targetId);
      if (!input) return;

      const isCurrentlyHidden = input.type === "password";
      input.type = isCurrentlyHidden ? "text" : "password";
      btn.setAttribute("aria-pressed", String(isCurrentlyHidden));
      btn.setAttribute("aria-label", isCurrentlyHidden ? "Hide password" : "Show password");

      const showIcon = btn.querySelector(".cp-eye-icon--show");
      const hideIcon = btn.querySelector(".cp-eye-icon--hide");
      if (showIcon) showIcon.toggleAttribute("hidden", isCurrentlyHidden);
      if (hideIcon) hideIcon.toggleAttribute("hidden", !isCurrentlyHidden);
    });
  });

  if (pwForm) {
    pwForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const current_password = currentPwInput?.value || "";
      const new_password = newPwInput?.value || "";
      const confirm_password = confirmPwInput?.value || "";

      if (!current_password || !new_password || !confirm_password) {
        showToast("Please complete all password fields.");
        return;
      }
      if (new_password.length < 6) {
        showToast("New password must be at least 6 characters.");
        newPwInput?.focus();
        return;
      }
      if (new_password !== confirm_password) {
        showToast("New password and confirmation do not match.");
        confirmPwInput?.focus();
        return;
      }

      pwSaveBtn.disabled = true;
      pwSaveBtn.textContent = "Updating...";
      try {
        await api.patch("/users/change-password", { current_password, new_password });
        pwForm.reset();
        showToast("Password updated successfully!");
      } catch (err) {
        showToast(err.message || "Could not update password.");
      } finally {
        pwSaveBtn.disabled = false;
        pwSaveBtn.textContent = "Update Password";
      }
    });
  }

  function loadNotifPrefs() {
    let saved = { ...DEFAULT_PREFS };
    try {
      const raw = localStorage.getItem(NOTIF_PREFS_KEY);
      if (raw) saved = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      // Use defaults
    }
    switchBtns.forEach((btn) => {
      const key = btn.dataset.pref;
      btn.setAttribute("aria-checked", String(Boolean(saved[key])));
    });
  }

  switchBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const isChecked = btn.getAttribute("aria-checked") === "true";
      btn.setAttribute("aria-checked", String(!isChecked));
    });
  });

  if (notifCancelBtn) {
    notifCancelBtn.addEventListener("click", () => {
      loadNotifPrefs();
      showToast("Notification preferences restored.");
    });
  }

  if (notifSaveBtn) {
    notifSaveBtn.addEventListener("click", () => {
      const next = {};
      switchBtns.forEach((btn) => {
        next[btn.dataset.pref] = btn.getAttribute("aria-checked") === "true";
      });
      try {
        localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      showToast("Notification preferences saved!");
    });
  }

  async function init() {
    if (!api || !api.isAuthenticated()) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`../auth/login.html?next=${next}`);
      return;
    }

    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam && ["personal", "security", "notifications"].includes(tabParam)) {
      switchTab(tabParam);
    }

    loadNotifPrefs();

    try {
      const res = await api.get("/users/profile");
      if (res.data) {
        hydratePersonalForm(res.data);
      }
    } catch (err) {
      if (err.status === 401) {
        window.location.replace("../auth/login.html");
        return;
      }
      const cached = api.getUser();
      if (cached) hydratePersonalForm(cached);
    }
  }

  init();
})();
