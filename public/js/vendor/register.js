/* ==========================================================================
   Flicksy — Full-Screen 3-Step Vendor Onboarding & Business Permit Upload
   ========================================================================== */

(function () {
  "use strict";

  const api = window.FlicksyAPI;
  const WELCOME_TOAST_KEY = "flicksy_vendor_welcome_toast";
  const EMAIL_REGEX = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;
  const ALLOWED_DOC_EXTS = ["pdf", "png", "jpg", "jpeg", "webp"];
  const MAX_DOC_BYTES = 10 * 1024 * 1024;

  const DOC_TYPE_LABELS = {
    business_permit: "Mayor's / Business Permit",
    dti_sec_registration: "DTI / SEC Registration",
    coi_insurance: "Certificate of Insurance (COI)",
    bir_cor: "BIR Certificate of Registration",
  };

  const formEl = document.getElementById("vd-register-form");
  const sessionNoticeEl = document.getElementById("vd-reg-session-notice");
  const toastEl = document.getElementById("flicksy-toast");

  const panels = {
    1: document.getElementById("vd-reg-step-1"),
    2: document.getElementById("vd-reg-step-2"),
    3: document.getElementById("vd-reg-step-3"),
  };
  const stepItems = {
    1: document.getElementById("vd-step-ind-1"),
    2: document.getElementById("vd-step-ind-2"),
    3: document.getElementById("vd-step-ind-3"),
  };
  const stepTracks = {
    1: document.getElementById("vd-step-track-1"),
    2: document.getElementById("vd-step-track-2"),
  };
  const errorEls = {
    1: document.getElementById("vd-reg-error-1"),
    2: document.getElementById("vd-reg-error-2"),
    3: document.getElementById("vd-reg-error-3"),
  };

  // Form inputs
  const nameInput = document.getElementById("vd-reg-name");
  const emailInput = document.getElementById("vd-reg-email");
  const passwordInput = document.getElementById("vd-reg-password");
  const confirmInput = document.getElementById("vd-reg-confirm");
  const studioInput = document.getElementById("vd-reg-studio");
  const locationInput = document.getElementById("vd-reg-location");
  const bizNameInput = document.getElementById("vd-reg-biz-name");
  const docTypeSelect = document.getElementById("vd-reg-doc-type");
  const docFileInput = document.getElementById("vd-reg-doc-file");

  // Upload component elements
  const dropzoneEl = document.getElementById("vd-ob-dropzone");
  const chooseFileBtn = document.getElementById("vd-ob-choose-file-btn");
  const fileCardEl = document.getElementById("vd-ob-file-card");
  const fileNameEl = document.getElementById("vd-ob-file-name");
  const fileSizeEl = document.getElementById("vd-ob-file-size");
  const replaceFileBtn = document.getElementById("vd-ob-replace-file-btn");
  const removeFileBtn = document.getElementById("vd-ob-remove-file-btn");

  // Summary elements
  const summaryNameEl = document.getElementById("vd-summary-name");
  const summaryEmailEl = document.getElementById("vd-summary-email");
  const summaryStudioEl = document.getElementById("vd-summary-studio");
  const summaryLocationEl = document.getElementById("vd-summary-location");
  const summaryBizNameEl = document.getElementById("vd-summary-biz-name");
  const summaryDocEl = document.getElementById("vd-summary-doc");

  // Action buttons
  const next1Btn = document.getElementById("vd-reg-next-1");
  const back2Btn = document.getElementById("vd-reg-back-2");
  const next2Btn = document.getElementById("vd-reg-next-2");
  const back3Btn = document.getElementById("vd-reg-back-3");
  const edit1Btn = document.getElementById("vd-reg-edit-1");
  const edit2Btn = document.getElementById("vd-reg-edit-2");
  const submitBtn = document.getElementById("vd-reg-submit-btn");

  let currentStep = 1;
  let maxStepReached = 1;
  let selectedPermitFile = null;
  let toastTimer = null;
  let registeredEmailInSession = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3600);
  }

  function showStepError(step, message, focusEl) {
    const el = errorEls[step];
    if (el) {
      el.textContent = message || "";
      el.hidden = !message;
    }
    if (message && focusEl) {
      focusEl.focus();
    }
  }

  function clearAllErrors() {
    showStepError(1, "");
    showStepError(2, "");
    showStepError(3, "");
  }

  function formatFileSize(bytes) {
    if (!bytes) return "0 KB";
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function validateFile(file) {
    if (!file) return "Please upload your business permit or supporting registration document.";
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED_DOC_EXTS.includes(ext)) {
      return "Invalid file format. Please upload a PDF, PNG, JPG, or WebP document.";
    }
    if (file.size > MAX_DOC_BYTES) {
      return "File exceeds the 10 MB size limit. Please upload a smaller document.";
    }
    return "";
  }

  function renderFileState() {
    const hasFile = Boolean(selectedPermitFile);
    if (dropzoneEl) dropzoneEl.hidden = hasFile;
    if (fileCardEl) fileCardEl.hidden = !hasFile;

    if (hasFile) {
      const docType = docTypeSelect?.value || "business_permit";
      const docTypeLabel = DOC_TYPE_LABELS[docType] || docType;
      if (fileNameEl) fileNameEl.textContent = selectedPermitFile.name;
      if (fileSizeEl) {
        fileSizeEl.textContent = `${docTypeLabel} · ${formatFileSize(selectedPermitFile.size)}`;
      }
    }
  }

  function handleSelectedFile(file) {
    if (!file) return;
    const err = validateFile(file);
    if (err) {
      showStepError(2, err);
      if (docFileInput) docFileInput.value = "";
      return;
    }
    selectedPermitFile = file;
    showStepError(2, "");
    renderFileState();
  }

  function clearSelectedFile() {
    selectedPermitFile = null;
    if (docFileInput) docFileInput.value = "";
    renderFileState();
  }

  function populateReviewSummary() {
    const docType = docTypeSelect?.value || "business_permit";
    const docTypeLabel = DOC_TYPE_LABELS[docType] || docType;

    if (summaryNameEl) summaryNameEl.textContent = (nameInput?.value || "").trim() || "—";
    if (summaryEmailEl) summaryEmailEl.textContent = (emailInput?.value || "").trim().toLowerCase() || "—";
    if (summaryStudioEl) summaryStudioEl.textContent = (studioInput?.value || "").trim() || "—";
    if (summaryLocationEl) summaryLocationEl.textContent = (locationInput?.value || "").trim() || "Metro Manila";
    if (summaryBizNameEl) summaryBizNameEl.textContent = (bizNameInput?.value || "").trim() || "—";
    if (summaryDocEl) {
      summaryDocEl.textContent = selectedPermitFile
        ? `${docTypeLabel} — ${selectedPermitFile.name} (${formatFileSize(selectedPermitFile.size)})`
        : "Not uploaded";
    }
  }

  function setStep(step, focusTarget) {
    currentStep = step;
    if (step > maxStepReached) maxStepReached = step;

    [1, 2, 3].forEach((n) => {
      const panel = panels[n];
      if (panel) panel.hidden = n !== step;

      const item = stepItems[n];
      if (item) {
        const isDone = n < step;
        const isActive = n === step;
        item.classList.toggle("is-active", isActive);
        item.classList.toggle("is-done", isDone);
        if (isActive) {
          item.setAttribute("aria-current", "step");
        } else {
          item.removeAttribute("aria-current");
        }
        const circle = item.querySelector(".vd-ob-step-circle");
        if (circle) circle.textContent = isDone ? "✓" : String(n);
        const btn = item.querySelector(".vd-ob-step-btn");
        if (btn) btn.disabled = n > maxStepReached;
      }
    });

    if (stepTracks[1]) stepTracks[1].classList.toggle("is-done", step > 1);
    if (stepTracks[2]) stepTracks[2].classList.toggle("is-done", step > 2);

    if (step === 3) {
      populateReviewSummary();
    }

    clearAllErrors();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (focusTarget) {
      focusTarget.focus();
    }
  }

  function validateStep1() {
    showStepError(1, "");
    const fullName = (nameInput?.value || "").trim();
    const email = (emailInput?.value || "").trim();
    const password = passwordInput?.value || "";
    const confirmPassword = confirmInput?.value || "";

    if (!fullName) {
      showStepError(1, "Please enter your full name.", nameInput);
      return false;
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      showStepError(1, "Please enter a valid business email address.", emailInput);
      return false;
    }
    if (password.length < 6) {
      showStepError(1, "Password must be at least 6 characters long.", passwordInput);
      return false;
    }
    if (password !== confirmPassword) {
      showStepError(1, "Passwords do not match. Please re-enter to confirm.", confirmInput);
      return false;
    }
    return true;
  }

  function validateStep2() {
    showStepError(2, "");
    const studioName = (studioInput?.value || "").trim();
    const location = (locationInput?.value || "").trim();
    const bizName = (bizNameInput?.value || "").trim();

    if (!studioName) {
      showStepError(2, "Please enter your studio name.", studioInput);
      return false;
    }
    if (!location) {
      showStepError(2, "Please enter your primary studio location.", locationInput);
      return false;
    }
    if (!bizName) {
      showStepError(2, "Please enter your registered business name for KYC review.", bizNameInput);
      return false;
    }

    const file = selectedPermitFile || docFileInput?.files?.[0] || null;
    const fileErr = validateFile(file);
    if (fileErr) {
      showStepError(2, fileErr, chooseFileBtn || dropzoneEl);
      return false;
    }
    selectedPermitFile = file;
    return true;
  }

  // Password show/hide toggles
  document.querySelectorAll("[data-toggle-for]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-for");
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      btn.textContent = showing ? "Show" : "Hide";
      const labelBase = targetId === "vd-reg-confirm" ? "confirm password" : "password";
      btn.setAttribute("aria-label", showing ? `Show ${labelBase}` : `Hide ${labelBase}`);
      btn.setAttribute("aria-pressed", String(!showing));
    });
  });

  // Business Permit File Upload interactions (Click, Keyboard, Drag & Drop, Replace, Remove)
  function triggerFilePicker() {
    docFileInput?.click();
  }

  if (chooseFileBtn) {
    chooseFileBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerFilePicker();
    });
  }

  if (dropzoneEl) {
    dropzoneEl.addEventListener("click", triggerFilePicker);
    dropzoneEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerFilePicker();
      }
    });
    ["dragenter", "dragover"].forEach((evt) => {
      dropzoneEl.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzoneEl.classList.add("is-dragover");
      });
    });
    ["dragleave", "dragend", "drop"].forEach((evt) => {
      dropzoneEl.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzoneEl.classList.remove("is-dragover");
      });
    });
    dropzoneEl.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) handleSelectedFile(file);
    });
  }

  if (docFileInput) {
    docFileInput.addEventListener("change", () => {
      const file = docFileInput.files?.[0];
      if (file) handleSelectedFile(file);
    });
  }

  if (docTypeSelect) {
    docTypeSelect.addEventListener("change", renderFileState);
  }

  if (replaceFileBtn) {
    replaceFileBtn.addEventListener("click", triggerFilePicker);
  }

  if (removeFileBtn) {
    removeFileBtn.addEventListener("click", () => {
      clearSelectedFile();
      chooseFileBtn?.focus();
    });
  }

  // Step navigation buttons
  if (next1Btn) {
    next1Btn.addEventListener("click", () => {
      if (!validateStep1()) return;
      setStep(2, studioInput);
    });
  }

  if (back2Btn) {
    back2Btn.addEventListener("click", () => setStep(1, nameInput));
  }

  if (next2Btn) {
    next2Btn.addEventListener("click", () => {
      if (!validateStep2()) return;
      setStep(3);
    });
  }

  if (back3Btn) {
    back3Btn.addEventListener("click", () => setStep(2, studioInput));
  }

  if (edit1Btn) {
    edit1Btn.addEventListener("click", () => setStep(1, emailInput));
  }

  if (edit2Btn) {
    edit2Btn.addEventListener("click", () => setStep(2, studioInput));
  }

  // Top progress stepper navigation (clickable for unlocked steps)
  document.querySelectorAll("[data-goto-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.gotoStep);
      if (!target || target === currentStep || target > maxStepReached) return;
      if (target === 2 && !validateStep1()) return;
      if (target === 3 && (!validateStep1() || !validateStep2())) return;
      setStep(target);
    });
  });

  // Enter-key progression on Step 1
  if (panels[1]) {
    panels[1].addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.tagName === "INPUT") {
        e.preventDefault();
        if (validateStep1()) setStep(2, studioInput);
      }
    });
  }

  function setSubmitting(isLoading, label) {
    if (submitBtn) {
      submitBtn.disabled = isLoading;
      submitBtn.textContent = isLoading ? (label || "Submitting...") : "Submit Application for Review";
    }
    if (back3Btn) back3Btn.disabled = isLoading;
    if (edit1Btn) edit1Btn.disabled = isLoading;
    if (edit2Btn) edit2Btn.disabled = isLoading;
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
      sessionNoticeEl.textContent = `You are currently signed in as ${user.full_name} (${user.role}). Submitting this vendor application will sign you into your new Vendor Portal to track KYC approval.`;
      sessionNoticeEl.hidden = false;
    }
  }

  // Final Submit: Register (pending studio) -> Auto-Login -> Upload Permit -> Submit KYC -> Dashboard
  if (formEl) {
    formEl.addEventListener("submit", async (e) => {
      e.preventDefault();

      if (currentStep === 1) {
        if (validateStep1()) setStep(2, studioInput);
        return;
      }
      if (currentStep === 2) {
        if (validateStep2()) setStep(3);
        return;
      }

      if (!validateStep1()) {
        setStep(1);
        validateStep1();
        return;
      }
      if (!validateStep2()) {
        setStep(2);
        validateStep2();
        return;
      }

      if (!api) {
        showStepError(3, "API client failed to load. Please refresh the page.");
        return;
      }

      const full_name = (nameInput?.value || "").trim();
      const email = (emailInput?.value || "").trim().toLowerCase();
      const password = passwordInput?.value || "";
      const studio_name = (studioInput?.value || "").trim();
      const location = (locationInput?.value || "").trim() || "Metro Manila";
      const business_name = (bizNameInput?.value || "").trim();
      const document_type = docTypeSelect?.value || "business_permit";
      const docTypeLabel = DOC_TYPE_LABELS[document_type] || document_type;
      const docFile = selectedPermitFile;

      const business_info = `Supporting document uploaded: ${docTypeLabel} (${docFile.name}, ${formatFileSize(docFile.size)}) · Primary Location: ${location}`;

      setSubmitting(true, "Creating vendor account...");
      try {
        if (registeredEmailInSession !== email) {
          await api.register({
            full_name,
            email,
            password,
            role: "vendor",
            studio_name,
            location,
          });
          registeredEmailInSession = email;
        }

        setSubmitting(true, "Signing you in...");
        await api.login(email, password);

        const documents = [];
        if (docFile) {
          setSubmitting(true, "Uploading business permit...");
          const fd = new FormData();
          fd.append("file", docFile);
          fd.append("document_type", document_type);
          const up = await api.post("/uploads/document", fd, true);
          if (up.data?.document_url) {
            documents.push({
              document_type: up.data.document_type || document_type,
              file_url: up.data.document_url,
            });
          }
        }

        setSubmitting(true, "Submitting application for review...");
        await api.post("/vendor/verification", {
          business_name,
          business_info,
          documents,
        });

        try {
          sessionStorage.setItem(
            WELCOME_TOAST_KEY,
            `Application submitted for ${studio_name}! Awaiting HQ Admin KYC approval.`
          );
        } catch {
          // Ignore sessionStorage errors
        }

        showToast("Application submitted! Opening your Vendor Portal...");
        window.location.replace("dashboard.html");
      } catch (err) {
        const msg = err?.message || "Unable to submit vendor application. Please try again.";
        if (err?.status === 409) {
          showStepError(
            3,
            `${msg} Click "Edit" on Account Details above to use a different business email, or sign in instead.`
          );
        } else {
          showStepError(3, msg);
        }
        setSubmitting(false);
      }
    });
  }

  checkExistingSession();
})();
