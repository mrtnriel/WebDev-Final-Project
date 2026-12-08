/* ==========================================================================
   Flicksy — Client Portal: 06a / 06b Account Settings
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
  const ALLOWED_AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
  const ALLOWED_AVATAR_EXTS = /\.(jpe?g|png|webp)$/i;
  const toastEl = document.getElementById("flicksy-toast");

  const tabs = Array.from(document.querySelectorAll("[data-settings-tab]"));
  const panels = Array.from(document.querySelectorAll("[data-settings-panel]"));

  const avatarEl = document.getElementById("set-avatar");
  const avatarInput = document.getElementById("set-avatar-input");
  const avatarUploadBtn = document.getElementById("set-avatar-upload-btn");
  const avatarRemoveBtn = document.getElementById("set-avatar-remove-btn");

  const fullNameInput = document.getElementById("set-full-name");
  const emailInput = document.getElementById("set-email");
  const phoneInput = document.getElementById("set-phone");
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

  const deleteOpenBtn = document.getElementById("set-delete-open-btn");
  const deleteModal = document.getElementById("set-delete-modal");
  const deleteForm = document.getElementById("set-delete-form");
  const deletePwInput = document.getElementById("set-delete-password");
  const deleteErrorEl = document.getElementById("set-delete-error");
  const deleteCancelBtn = document.getElementById("set-delete-cancel");
  const deleteConfirmBtn = document.getElementById("set-delete-confirm");

  let toastTimer = null;
  let initialProfile = { full_name: "", email: "", phone: "", profile_pic_url: "" };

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

  function renderAvatar(profilePicUrl, fullName) {
    if (!avatarEl) return;
    const initial = (fullName || "U").trim().charAt(0).toUpperCase() || "U";
    const resolvedUrl = profilePicUrl ? api.resolveAssetUrl(profilePicUrl, "../../") : "";

    avatarEl.innerHTML = "";
    if (resolvedUrl) {
      const img = document.createElement("img");
      img.src = resolvedUrl;
      img.alt = `${fullName || "User"} profile photo`;
      img.className = "cp-settings-avatar__img";
      img.addEventListener("error", () => {
        avatarEl.textContent = initial;
      });
      avatarEl.appendChild(img);
    } else {
      avatarEl.textContent = initial;
    }

    if (avatarRemoveBtn) {
      avatarRemoveBtn.hidden = !resolvedUrl;
    }
  }

  function hydratePersonalForm(data) {
    initialProfile = {
      full_name: data.full_name || "",
      email: data.email || "",
      phone: data.phone || "",
      profile_pic_url: data.profile_pic_url || "",
    };
    if (fullNameInput) fullNameInput.value = initialProfile.full_name;
    if (emailInput) emailInput.value = initialProfile.email;
    if (phoneInput) phoneInput.value = initialProfile.phone;
    renderAvatar(initialProfile.profile_pic_url, initialProfile.full_name);
  }

  /* ------------------------------------------------------------------------
     Avatar Upload & Removal (POST /uploads/image + PATCH /users/profile)
     ------------------------------------------------------------------------ */
  if (avatarUploadBtn && avatarInput) {
    avatarUploadBtn.addEventListener("click", () => avatarInput.click());

    avatarInput.addEventListener("change", async () => {
      const file = avatarInput.files && avatarInput.files[0];
      avatarInput.value = "";
      if (!file) return;

      const validType = ALLOWED_AVATAR_TYPES.has(file.type) || ALLOWED_AVATAR_EXTS.test(file.name || "");
      if (!validType) {
        showToast("Please choose a JPG, PNG, or WebP image.");
        return;
      }
      if (file.size > MAX_AVATAR_BYTES) {
        showToast("Profile photo must be 5 MB or smaller.");
        return;
      }

      avatarUploadBtn.disabled = true;
      if (avatarRemoveBtn) avatarRemoveBtn.disabled = true;
      const origLabel = avatarUploadBtn.textContent;
      avatarUploadBtn.textContent = "Uploading...";

      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", "flicksy/avatars");

        const uploadRes = await api.post("/uploads/image", fd, true);
        const imageUrl = uploadRes.data?.image_url;
        if (!imageUrl) {
          throw new Error("Image upload did not return a URL.");
        }

        const profileRes = await api.patch("/users/profile", { profile_pic_url: imageUrl });
        const updated = profileRes.data || { ...initialProfile, profile_pic_url: imageUrl };
        api.setSession(api.getToken(), { ...(api.getUser() || {}), ...updated });
        hydratePersonalForm(updated);
        showToast("Profile photo updated!");
      } catch (err) {
        showToast(err.message || "Failed to upload profile photo.");
      } finally {
        avatarUploadBtn.disabled = false;
        avatarUploadBtn.textContent = origLabel;
        if (avatarRemoveBtn) avatarRemoveBtn.disabled = false;
      }
    });
  }

  if (avatarRemoveBtn) {
    avatarRemoveBtn.addEventListener("click", async () => {
      avatarRemoveBtn.disabled = true;
      if (avatarUploadBtn) avatarUploadBtn.disabled = true;
      const origLabel = avatarRemoveBtn.textContent;
      avatarRemoveBtn.textContent = "Removing...";

      try {
        const profileRes = await api.patch("/users/profile", { profile_pic_url: "" });
        const updated = profileRes.data || { ...initialProfile, profile_pic_url: "" };
        api.setSession(api.getToken(), { ...(api.getUser() || {}), ...updated });
        hydratePersonalForm(updated);
        showToast("Profile photo removed.");
      } catch (err) {
        showToast(err.message || "Failed to remove profile photo.");
      } finally {
        avatarRemoveBtn.disabled = false;
        avatarRemoveBtn.textContent = origLabel;
        if (avatarUploadBtn) avatarUploadBtn.disabled = false;
      }
    });
  }

  /* ------------------------------------------------------------------------
     Personal Information Form (PATCH /users/profile)
     ------------------------------------------------------------------------ */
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

  /* ------------------------------------------------------------------------
     Password & Security (Forgot Password, Change Password, Account Delete)
     ------------------------------------------------------------------------ */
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

  function setDeleteError(msg) {
    if (!deleteErrorEl) return;
    if (msg) {
      deleteErrorEl.textContent = msg;
      deleteErrorEl.hidden = false;
    } else {
      deleteErrorEl.textContent = "";
      deleteErrorEl.hidden = true;
    }
  }

  function openDeleteModal() {
    if (!deleteModal) return;
    deleteForm?.reset();
    setDeleteError("");
    if (deletePwInput) deletePwInput.type = "password";
    deleteModal.hidden = false;
    requestAnimationFrame(() => deletePwInput?.focus());
  }

  function closeDeleteModal() {
    if (!deleteModal) return;
    deleteModal.hidden = true;
    deleteForm?.reset();
    setDeleteError("");
  }

  if (deleteOpenBtn) {
    deleteOpenBtn.addEventListener("click", openDeleteModal);
  }
  if (deleteCancelBtn) {
    deleteCancelBtn.addEventListener("click", closeDeleteModal);
  }
  if (deleteModal) {
    deleteModal.addEventListener("click", (e) => {
      if (e.target === deleteModal && !deleteConfirmBtn?.disabled) {
        closeDeleteModal();
      }
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && deleteModal && !deleteModal.hidden && !deleteConfirmBtn?.disabled) {
      closeDeleteModal();
    }
  });

  if (deleteForm) {
    deleteForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const password = deletePwInput?.value || "";
      if (!password) {
        setDeleteError("Please enter your current password to confirm.");
        deletePwInput?.focus();
        return;
      }

      setDeleteError("");
      deleteConfirmBtn.disabled = true;
      if (deleteCancelBtn) deleteCancelBtn.disabled = true;
      const origLabel = deleteConfirmBtn.textContent;
      deleteConfirmBtn.textContent = "Deactivating...";

      try {
        await api.delete("/users/account", { password });
        api.clearSession();
        closeDeleteModal();
        showToast("Your account has been deactivated.");
        setTimeout(() => {
          window.location.replace("../../index.html");
        }, 900);
      } catch (err) {
        setDeleteError(err.message || "Could not deactivate account.");
        deleteConfirmBtn.disabled = false;
        deleteConfirmBtn.textContent = origLabel;
        if (deleteCancelBtn) deleteCancelBtn.disabled = false;
      }
    });
  }

  async function init() {
    if (!api || !api.isAuthenticated()) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`../auth/login.html?next=${next}`);
      return;
    }

    // Remove legacy localStorage-only keys from older versions
    try {
      localStorage.removeItem("flicksy_user_city");
      localStorage.removeItem("flicksy_notif_prefs");
    } catch {
      // Ignore storage access errors
    }

    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam && ["personal", "security"].includes(tabParam)) {
      switchTab(tabParam);
    }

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
