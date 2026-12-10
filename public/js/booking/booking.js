/* ==========================================================================
   Flicksy — Booking Details & Summary (Live Backend + Calendar Check)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";
  const PENDING_CHECKOUT_KEY = "flicksy_pending_checkout";
  const api = window.FlicksyAPI;

  const SLUG_TO_ID = {
    "pbj-og": 1,
    "pbj-og-max": 2,
    "pbj-20": 3,
    "pbj-05": 4,
  };

  function formatPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const params = new URLSearchParams(window.location.search);
  const rawId = params.get("id") || "2";
  const resolvedPkgId = SLUG_TO_ID[rawId.toLowerCase()] || Number(rawId) || 2;

  let currentPkg = null;

  const pkgImgEl = document.getElementById("bk-pkg-img");
  const pkgNameEl = document.getElementById("bk-pkg-name");
  const pkgStudioEl = document.getElementById("bk-pkg-studio");
  const pkgPriceEl = document.getElementById("bk-pkg-price");
  const amountBaseEl = document.getElementById("bk-amount-base");
  const amountTravelEl = document.getElementById("bk-amount-travel");
  const amountAddonsEl = document.getElementById("bk-amount-addons");
  const amountExtraHoursRowEl = document.getElementById("bk-amount-extra-hours-row");
  const amountExtraHoursLabelEl = document.getElementById("bk-amount-extra-hours-label");
  const amountExtraHoursEl = document.getElementById("bk-amount-extra-hours");
  const amountTotalEl = document.getElementById("bk-amount-total");
  const amountDownpaymentEl = document.getElementById("bk-amount-downpayment");
  const amountBalanceEl = document.getElementById("bk-amount-balance");
  const addonListEl = document.getElementById("bk-addon-list");
  const EXTRA_HOUR_RATE = 1500;
  const STANDARD_MAX_HOURS = 6;
  const DRAFT_STORAGE_KEY = `flicksy_booking_draft_${resolvedPkgId}`;

  const backBtn = document.getElementById("bk-back-btn");
  if (backBtn) {
    backBtn.href = `../packages/package-details.html?id=${resolvedPkgId}`;
  }

  if (!api || !api.isAuthenticated()) {
    const nextPath = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`../auth/login.html?next=${nextPath}&reason=book`);
    return;
  }

  /* ------------------------------------------------------------------------
     1. Dynamic Backend Add-Ons (Circle Toggles Only) & Live Pricing
     ------------------------------------------------------------------------ */
  let toggleBtns = [];

  function renderAddonsFromBackend(addons, preselected = []) {
    toggleBtns = [];

    if (!addonListEl) return;

    const validAddons = (addons || []).filter(
      (a) =>
        a &&
        Number.isInteger(Number(a.addon_id)) &&
        Number(a.addon_id) > 0 &&
        !(a.name || "").toLowerCase().includes("hour")
    );
    if (validAddons.length === 0) {
      addonListEl.innerHTML = `<p class="bk-addon-empty" style="font-size: 13px; color: #7a6a66; margin: 6px 0;">No optional add-ons available for this package.</p>`;
      return;
    }

    const rowsHtml = validAddons.map((addon) => {
      const aid = Number(addon.addon_id);
      const price = Number(addon.price || 0);
      const isChecked = preselected.includes(String(aid));
      return `
        <div class="bk-addon-row">
          <span class="bk-addon-name">${escapeHtml(addon.name)}</span>
          <span class="bk-addon-price">${formatPeso(price)}</span>
          <button
            type="button"
            class="bk-circle-toggle${isChecked ? " is-checked" : ""}"
            data-addon-id="${aid}"
            data-addon-name="${escapeHtml(addon.name)}"
            data-addon-price="${price}"
            aria-pressed="${isChecked}"
            aria-label="Toggle ${escapeHtml(addon.name)} add-on"
          ></button>
        </div>
      `;
    });

    addonListEl.innerHTML = rowsHtml.join('<hr class="bk-divider" />');

    toggleBtns = Array.from(addonListEl.querySelectorAll(".bk-circle-toggle"));
    toggleBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const checked = btn.classList.toggle("is-checked");
        btn.setAttribute("aria-pressed", String(checked));
        calculateTotals();
        saveBookingDraft();
      });
    });
  }

  function calculateTotals() {
    let addonsTotal = 0;
    const selectedAddons = [];
    const addonItems = [];
    const addonsPayload = [];

    toggleBtns.forEach((btn) => {
      if (btn.classList.contains("is-checked")) {
        const price = Number(btn.dataset.addonPrice || 0);
        const label = btn.dataset.addonName || "Add-on";
        const aid = Number(btn.dataset.addonId);
        if (!Number.isInteger(aid) || aid <= 0) return;
        if (addonsPayload.some((item) => item.addon_id === aid)) return;
        addonsTotal += price;
        selectedAddons.push(label);
        addonItems.push({ label, price });
        addonsPayload.push({ addon_id: aid, quantity: 1 });
      }
    });

    const basePrice = Number(currentPkg?.price || 0);
    const travelFee = Number(currentPkg?.travel_fee || 0);
    const timeState = typeof getSelectedTimeState === "function" ? getSelectedTimeState() : { extraHours: 0, extraHoursFee: 0 };
    const extraHoursFee = Number(timeState.extraHoursFee || 0);
    const grandTotal = Math.round((basePrice + travelFee + addonsTotal + extraHoursFee) * 100) / 100;
    const downpayment = Math.round(grandTotal * 0.3 * 100) / 100;
    const remainingBalance = Math.round((grandTotal - downpayment) * 100) / 100;

    if (amountBaseEl) amountBaseEl.textContent = formatPeso(basePrice);
    if (amountTravelEl) amountTravelEl.textContent = formatPeso(travelFee);
    if (amountAddonsEl) amountAddonsEl.textContent = formatPeso(addonsTotal);
    if (amountExtraHoursRowEl) {
      amountExtraHoursRowEl.hidden = extraHoursFee <= 0;
      if (amountExtraHoursLabelEl && timeState.extraHours > 0) {
        amountExtraHoursLabelEl.textContent = `Additional Operating Hours (+${timeState.extraHours} hr${timeState.extraHours === 1 ? "" : "s"})`;
      }
      if (amountExtraHoursEl) amountExtraHoursEl.textContent = formatPeso(extraHoursFee);
    }
    if (amountTotalEl) amountTotalEl.textContent = formatPeso(grandTotal);
    if (amountDownpaymentEl) amountDownpaymentEl.textContent = formatPeso(downpayment);
    if (amountBalanceEl) amountBalanceEl.textContent = formatPeso(remainingBalance);

    updateEventSummaryDetails(selectedAddons, timeState);

    return { addonsTotal, travelFee, extraHoursFee, grandTotal, downpayment, remainingBalance, selectedAddons, addonItems, addonsPayload };
  }

  function updateEventSummaryDetails(selectedAddons = [], timeState = null) {
    const sumDateEl = document.getElementById("bk-sum-date");
    const sumStartEl = document.getElementById("bk-sum-start");
    const sumEndEl = document.getElementById("bk-sum-end");
    const sumDurationEl = document.getElementById("bk-sum-duration");
    const sumTypeEl = document.getElementById("bk-sum-type");
    const sumVenueEl = document.getElementById("bk-sum-venue");
    const sumAddonsEl = document.getElementById("bk-sum-addons");

    const rawDate = document.getElementById("bk-event-date")?.value || "";
    const formattedDate = rawDate
      ? new Date(`${rawDate}T00:00:00`).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : "Not selected";

    const selectedDateDisplayEl = document.getElementById("bk-selected-date-display");
    if (selectedDateDisplayEl) {
      selectedDateDisplayEl.textContent = rawDate ? `Selected Date: ${formattedDate}` : "No date selected yet — pick an available date below";
    }

    if (sumDateEl) sumDateEl.textContent = formattedDate;
    const ts = timeState || (typeof getSelectedTimeState === "function" ? getSelectedTimeState() : null);
    const sumScheduleEl = document.getElementById("bk-sum-schedule");
    if (ts && ts.valid) {
      const startLabel = formatTime12(ts.startMins);
      const endLabel = formatTime12(ts.endMins);
      if (sumStartEl) sumStartEl.textContent = startLabel;
      if (sumEndEl) sumEndEl.textContent = endLabel;
      if (sumDurationEl) {
        sumDurationEl.textContent =
          ts.extraHours > 0
            ? `${ts.durationHours} hrs (6 hrs std + ${ts.extraHours} extra)`
            : `${ts.durationHours} hr${ts.durationHours === 1 ? "" : "s"} (Standard)`;
      }
      if (sumScheduleEl) {
        const extraTag = ts.extraHours > 0 ? `, +${ts.extraHours} hr extra` : "";
        sumScheduleEl.textContent = `${startLabel} – ${endLabel} (${ts.durationHours} hrs${extraTag})`;
      }
    } else {
      if (sumStartEl) sumStartEl.textContent = startTimeSelect?.value ? formatTime12(parseMinutes(startTimeSelect.value)) : "—";
      if (sumEndEl) sumEndEl.textContent = endTimeSelect?.value ? formatTime12(parseMinutes(endTimeSelect.value)) : "—";
      if (sumDurationEl) sumDurationEl.textContent = "—";
      if (sumScheduleEl) sumScheduleEl.textContent = "—";
    }
    if (sumTypeEl) sumTypeEl.textContent = (document.getElementById("bk-event-type")?.value || "").trim() || "—";
    const serviceCityVal = (document.getElementById("bk-service-city")?.value || "").trim();
    const venueVal = (document.getElementById("bk-event-venue")?.value || "").trim();
    const combinedVenue = serviceCityVal && serviceCityVal !== "__out_of_area__"
      ? (venueVal ? `${venueVal}, ${serviceCityVal}` : serviceCityVal)
      : venueVal;
    if (sumVenueEl) sumVenueEl.textContent = combinedVenue || "—";
    if (sumAddonsEl) sumAddonsEl.textContent = selectedAddons.length > 0 ? selectedAddons.join(", ") : "None";
    const sumContactNameEl = document.getElementById("bk-sum-contact-name");
    const sumPhoneEl = document.getElementById("bk-sum-phone");
    const sumEmailEl = document.getElementById("bk-sum-email");
    const fName = (document.getElementById("bk-first-name")?.value || "").trim();
    const lName = (document.getElementById("bk-last-name")?.value || "").trim();
    const cName = [fName, lName].filter(Boolean).join(" ");
    const cPhone = (document.getElementById("bk-phone")?.value || "").trim();
    const cEmail = (document.getElementById("bk-email")?.value || "").trim();
    if (sumContactNameEl) sumContactNameEl.textContent = cName || "—";
    if (sumPhoneEl) sumPhoneEl.textContent = cPhone || "—";
    if (sumEmailEl) sumEmailEl.textContent = cEmail || "—";
  }

  let selectedTemplateIds = [];

  function syncTemplateSelectElement() {
    const selectEl = document.getElementById("bk-template");
    if (!selectEl) return;
    const selectedSet = new Set(selectedTemplateIds.map(String));
    Array.from(selectEl.options).forEach((opt) => {
      opt.selected = opt.value === "" ? selectedSet.size === 0 : selectedSet.has(opt.value);
    });
  }

  function saveBookingDraft() {
    try {
      const selectedAddonIds = toggleBtns
        .filter((b) => b.classList.contains("is-checked"))
        .map((b) => String(b.dataset.addonId));
      const draft = {
        eventDate: document.getElementById("bk-event-date")?.value || "",
        startTime: document.getElementById("bk-start-time")?.value || "",
        endTime: document.getElementById("bk-end-time")?.value || "",
        eventType: document.getElementById("bk-event-type")?.value || "",
        serviceCity: document.getElementById("bk-service-city")?.value || "",
        eventVenue: document.getElementById("bk-event-venue")?.value || "",
        firstName: document.getElementById("bk-first-name")?.value || "",
        lastName: document.getElementById("bk-last-name")?.value || "",
        phone: document.getElementById("bk-phone")?.value || "",
        email: document.getElementById("bk-email")?.value || "",
        templateId: selectedTemplateIds[0] || "",
        templateIds: selectedTemplateIds.slice(),
        requests: document.getElementById("bk-requests")?.value || "",
        addonIds: selectedAddonIds,
      };
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }

  function restoreBookingDraft() {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return [];
      const draft = JSON.parse(raw);
      if (!draft || typeof draft !== "object") return [];
      if (draft.eventDate && dateInput) {
        dateInput.value = draft.eventDate;
        const [y, m] = draft.eventDate.split("-");
        if (y && m) {
          calYear = Number(y);
          calMonth = Number(m);
        }
      }
      if (draft.startTime && startTimeSelect) startTimeSelect.value = draft.startTime;
      if (draft.endTime && endTimeSelect) endTimeSelect.value = draft.endTime;
      const typeEl = document.getElementById("bk-event-type");
      const cityEl = document.getElementById("bk-service-city");
      const venueEl = document.getElementById("bk-event-venue");
      const firstNameEl = document.getElementById("bk-first-name");
      const lastNameEl = document.getElementById("bk-last-name");
      const phoneEl = document.getElementById("bk-phone");
      const emailEl = document.getElementById("bk-email");
      const tplEl = document.getElementById("bk-template");
      if (draft.eventType && typeEl) typeEl.value = draft.eventType;
      if (draft.serviceCity && cityEl) {
        cityEl.value = draft.serviceCity;
        cityEl.dispatchEvent(new Event("change"));
      }
      if (draft.eventVenue && venueEl) venueEl.value = draft.eventVenue;
      if (draft.firstName && firstNameEl) firstNameEl.value = draft.firstName;
      if (draft.lastName && lastNameEl) lastNameEl.value = draft.lastName;
      if (draft.phone && phoneEl) phoneEl.value = draft.phone;
      if (draft.email && emailEl) emailEl.value = draft.email;
      if (draft.requests && requestsEl) {
        requestsEl.value = draft.requests;
        if (charCountEl) charCountEl.textContent = `${requestsEl.value.length}/300`;
      }
      if (Array.isArray(draft.templateIds)) {
        selectedTemplateIds = draft.templateIds.map(String).filter(Boolean);
      } else if (draft.templateId) {
        selectedTemplateIds = [String(draft.templateId)];
      }
      if (tplEl) syncTemplateSelectElement();
      updateTimeValidationUI();
      return Array.isArray(draft.addonIds) ? draft.addonIds.map(String) : [];
    } catch {
      return [];
    }
  }

  /* ------------------------------------------------------------------------
     2. Hydrate Package from Backend & Pre-fill Signed-In User Info
     ------------------------------------------------------------------------ */
  function hydrateSummaryUI() {
    if (!currentPkg) return;
    document.title = `Book ${currentPkg.name} — Flicksy Photobooth Rentals`;
    const resolvedImg = api
      ? api.resolveAssetUrl(currentPkg.image_url || "", "../../")
      : currentPkg.image_url;

    if (pkgImgEl && resolvedImg) {
      pkgImgEl.classList.remove("flicksy-skeleton");
      pkgImgEl.src = resolvedImg;
      pkgImgEl.alt = `${currentPkg.name} photobooth`;
    }
    if (pkgNameEl) pkgNameEl.textContent = currentPkg.name;
    if (pkgStudioEl) pkgStudioEl.textContent = currentPkg.studio_name;
    if (pkgPriceEl) pkgPriceEl.textContent = formatPeso(currentPkg.price);
    updateTimeValidationUI();
  }

  function populateServiceCities(pkg) {
    const citySelect = document.getElementById("bk-service-city");
    const helperEl = document.getElementById("bk-service-city-helper");
    const noticeEl = document.getElementById("bk-out-of-area-notice");
    const venueInput = document.getElementById("bk-event-venue");
    const nextStep1Btn = document.querySelector('[data-next-step="2"]');
    if (!citySelect) return;

    if (helperEl) {
      const studioName = pkg?.studio_name || "this studio";
      helperEl.textContent = `Only cities covered by ${studioName} are listed.`;
    }

    const rawAreas = pkg?.studio_service_areas ?? pkg?.service_areas ?? "";
    const areas = Array.isArray(rawAreas)
      ? rawAreas.map((s) => String(s).trim()).filter(Boolean)
      : String(rawAreas)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    citySelect.innerHTML = '<option value="">Select Service City / Area</option>';
    areas.forEach((area) => {
      const opt = document.createElement("option");
      opt.value = area;
      opt.textContent = area;
      citySelect.appendChild(opt);
    });
    const outOpt = document.createElement("option");
    outOpt.value = "__out_of_area__";
    outOpt.textContent = "Other / Out of Service Area";
    citySelect.appendChild(outOpt);

    const handleCityChange = () => {
      const val = (citySelect.value || "").trim();
      const isOutOfArea = val === "__out_of_area__";
      const hasValidCity = Boolean(val) && !isOutOfArea;

      if (noticeEl) noticeEl.hidden = !isOutOfArea;
      if (nextStep1Btn) nextStep1Btn.disabled = isOutOfArea;
      if (venueInput) {
        venueInput.disabled = !hasValidCity;
        if (isOutOfArea) {
          venueInput.value = "";
          venueInput.classList.remove("is-invalid");
        }
      }
      citySelect.classList.remove("is-invalid");
      hydrateSummaryUI();
      saveBookingDraft();
    };

    citySelect.removeEventListener("change", handleCityChange);
    citySelect.addEventListener("change", handleCityChange);
    handleCityChange();
  }

  async function loadPackageFromBackend() {
    if (!api) return;
    if (pkgImgEl) pkgImgEl.classList.add("flicksy-skeleton");

    try {
      const res = await api.get(`/marketplace/packages/${resolvedPkgId}`);
      if (res.data) {
        currentPkg = {
          ...res.data,
          badge: "Photobooth Package",
        };
        populateServiceCities(currentPkg);
        const draftAddons = restoreBookingDraft();
        const urlPreselected = (params.get("addons") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const preselected = draftAddons.length > 0 ? draftAddons : urlPreselected;

        renderAddonsFromBackend(res.data.compatible_addons || [], preselected);
        hydrateSummaryUI();
        await Promise.all([
          loadStudioTemplates(res.data.studio_id),
          loadCalendarMonth(calYear, calMonth),
        ]);
      }
    } catch (err) {
      if (pkgNameEl) pkgNameEl.textContent = "Unable to load package";
      if (pkgStudioEl) pkgStudioEl.textContent = err.message || "Check backend connection";
      if (pkgPriceEl) pkgPriceEl.textContent = "—";
      showToast(err.message || "Failed to load package details from server.");
    }

    // Pre-fill contact details if signed in
    const user = api.getUser();
    if (user) {
      const firstNameInput = document.getElementById("bk-first-name");
      const lastNameInput = document.getElementById("bk-last-name");
      const emailInput = document.getElementById("bk-email");
      if (user.full_name && firstNameInput && lastNameInput && !firstNameInput.value && !lastNameInput.value) {
        const parts = String(user.full_name).trim().split(/\s+/);
        firstNameInput.value = parts[0] || "";
        lastNameInput.value = parts.slice(1).join(" ");
      }
      if (emailInput && !emailInput.value && user.email) emailInput.value = user.email;
    }
  }

  async function loadStudioTemplates(studioId) {
    const selectEl = document.getElementById("bk-template");
    const gridEl = document.getElementById("bk-template-grid");
    if (!selectEl || !api || !studioId) return;
    try {
      const res = await api.get(`/marketplace/templates?studio_id=${Number(studioId)}`);
      const templates = Array.isArray(res.data) ? res.data : [];
      selectEl.innerHTML = `<option value="">Studio default / decide later</option>`;
      templates.forEach((tpl) => {
        const opt = document.createElement("option");
        opt.value = String(tpl.template_id);
        opt.textContent = tpl.name;
        selectEl.appendChild(opt);
      });

      const preTpl = params.get("template_id");
      const validIds = new Set(templates.map((t) => String(t.template_id)));
      let savedDraftIds = [];
      try {
        const rawDraft = sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (rawDraft) {
          const parsed = JSON.parse(rawDraft);
          if (Array.isArray(parsed?.templateIds)) {
            savedDraftIds = parsed.templateIds.map(String);
          } else if (parsed?.templateId) {
            savedDraftIds = [String(parsed.templateId)];
          }
        }
      } catch {
        // Ignore storage errors
      }

      if (preTpl && validIds.has(String(preTpl))) {
        selectedTemplateIds = [String(preTpl)];
      } else {
        selectedTemplateIds = Array.from(new Set(savedDraftIds.filter((id) => validIds.has(id))));
      }
      syncTemplateSelectElement();

      if (gridEl) {
        const isDefaultSelected = selectedTemplateIds.length === 0;
        const defaultCard = `
          <button type="button" class="bk-template-card${isDefaultSelected ? " is-selected" : ""}" data-tpl-id="" role="checkbox" aria-checked="${isDefaultSelected}">
            <span class="bk-template-check" aria-hidden="true">✓</span>
            <div class="bk-template-thumb bk-template-thumb--default">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4" y="3" width="16" height="18" rx="2" stroke="currentColor" stroke-width="1.8" />
                <path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
              </svg>
              <span>Decide Later</span>
            </div>
            <span class="bk-template-name">Studio Default</span>
          </button>`;

        const tplCards = templates
          .map((tpl) => {
            const tid = String(tpl.template_id);
            const selected = selectedTemplateIds.includes(tid);
            const imgSrc = api.resolveAssetUrl(tpl.preview_url || "assets/e31f4.webp", "../../");
            return `
              <button type="button" class="bk-template-card${selected ? " is-selected" : ""}" data-tpl-id="${escapeHtml(tid)}" role="checkbox" aria-checked="${selected}">
                <span class="bk-template-check" aria-hidden="true">✓</span>
                <div class="bk-template-thumb">
                  <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(tpl.name)} photostrip template" loading="lazy" />
                </div>
                <span class="bk-template-name">${escapeHtml(tpl.name)}</span>
              </button>`;
          })
          .join("");

        gridEl.innerHTML = defaultCard + tplCards;
        gridEl.setAttribute("aria-busy", "false");

        const cards = Array.from(gridEl.querySelectorAll(".bk-template-card"));
        const syncCardStates = () => {
          const selectedSet = new Set(selectedTemplateIds);
          const noneSelected = selectedSet.size === 0;
          cards.forEach((c) => {
            const tid = c.dataset.tplId || "";
            const isSel = tid === "" ? noneSelected : selectedSet.has(tid);
            c.classList.toggle("is-selected", isSel);
            c.setAttribute("aria-checked", String(isSel));
          });
          syncTemplateSelectElement();
          saveBookingDraft();
        };

        cards.forEach((card) => {
          card.addEventListener("click", () => {
            const chosen = card.dataset.tplId || "";
            if (chosen === "") {
              selectedTemplateIds = [];
            } else if (selectedTemplateIds.includes(chosen)) {
              selectedTemplateIds = selectedTemplateIds.filter((id) => id !== chosen);
            } else {
              selectedTemplateIds = [...selectedTemplateIds, chosen];
            }
            syncCardStates();
          });
        });
      }
    } catch {
      // Optional field; keep default option
      selectedTemplateIds = [];
      syncTemplateSelectElement();
      if (gridEl) {
        gridEl.setAttribute("aria-busy", "false");
        gridEl.innerHTML = `
          <button type="button" class="bk-template-card is-selected" data-tpl-id="" role="checkbox" aria-checked="true">
            <span class="bk-template-check" aria-hidden="true">✓</span>
            <div class="bk-template-thumb bk-template-thumb--default">
              <span>Decide Later</span>
            </div>
            <span class="bk-template-name">Studio Default</span>
          </button>`;
      }
    }
  }

  /* ------------------------------------------------------------------------
     3. Interactive Studio Availability Calendar & Time Selection
     ------------------------------------------------------------------------ */
  const dateInput = document.getElementById("bk-event-date");
  const dateErrorEl = document.getElementById("bk-date-error");
  const calMonthEl = document.getElementById("bk-cal-month");
  const calGridEl = document.getElementById("bk-cal-grid");
  const calPrevBtn = document.getElementById("bk-cal-prev");
  const calNextBtn = document.getElementById("bk-cal-next");
  const calStatusEl = document.getElementById("bk-cal-status");

  const startTimeSelect = document.getElementById("bk-start-time");
  const endTimeSelect = document.getElementById("bk-end-time");
  const timeSummaryEl = document.getElementById("bk-time-summary");
  const timeErrorEl = document.getElementById("bk-time-error");

  const todayDate = new Date();
  const localIsoToday = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`;
  let calYear = todayDate.getFullYear();
  let calMonth = todayDate.getMonth() + 1;
  const blockedDatesMap = {};
  let isSelectedDateBlocked = false;

  function setDateError(msg) {
    if (!dateErrorEl) return;
    dateErrorEl.textContent = msg || "";
    dateErrorEl.hidden = !msg;
    if (dateInput) dateInput.classList.toggle("is-invalid", Boolean(msg));
  }

  function renderCalendarGrid(year, month) {
    if (!calGridEl || !calMonthEl) return;
    const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    calMonthEl.textContent = monthLabel;

    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const selectedVal = dateInput?.value || "";
    const cells = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push(`<span class="bk-cal-day bk-cal-day--empty" aria-hidden="true"></span>`);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const isPast = iso < localIsoToday;
      const blockedReason = blockedDatesMap[iso];
      const isBlocked = Boolean(blockedReason);
      const isDisabled = isPast || isBlocked;
      const isSelected = iso === selectedVal && !isDisabled;

      cells.push(`
        <button
          type="button"
          class="bk-cal-day${isBlocked ? " is-blocked" : ""}${isSelected ? " is-selected" : ""}"
          data-cal-date="${iso}"
          ${isDisabled ? "disabled" : ""}
          title="${isBlocked ? escapeHtml(blockedReason) : isPast ? "Past date" : "Available"}"
          aria-label="${iso}${isBlocked ? " Unavailable" : isPast ? " Past date" : " Available"}"
        >${d}</button>`);
    }

    calGridEl.innerHTML = cells.join("");
    calGridEl.querySelectorAll("[data-cal-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iso = btn.dataset.calDate;
        if (!iso || btn.disabled) return;
        if (dateInput) dateInput.value = iso;
        isSelectedDateBlocked = false;
        setDateError("");
        renderCalendarGrid(calYear, calMonth);
        calculateTotals();
        saveBookingDraft();
      });
    });
  }

  async function loadCalendarMonth(year, month) {
    renderCalendarGrid(year, month);
    if (!api || !currentPkg?.studio_id) return;
    if (calStatusEl) {
      calStatusEl.textContent = "Checking studio availability...";
      calStatusEl.hidden = false;
    }
    try {
      const res = await api.get(
        `/marketplace/studios/${currentPkg.studio_id}/calendar?year=${Number(year)}&month=${Number(month)}`
      );
      const dates = res.data?.dates || [];
      dates.forEach((d) => {
        if (d.status === "blocked") {
          blockedDatesMap[d.date] = d.reason || "Unavailable";
        } else {
          delete blockedDatesMap[d.date];
        }
      });
      if (calStatusEl) calStatusEl.hidden = true;
      renderCalendarGrid(year, month);
      if (dateInput?.value && blockedDatesMap[dateInput.value]) {
        isSelectedDateBlocked = true;
        setDateError(`Selected date is unavailable (${blockedDatesMap[dateInput.value]}). Please pick another date.`);
      }
    } catch {
      if (calStatusEl) {
        calStatusEl.innerHTML = `<span>Unable to load calendar availability.</span><button type="button" class="bk-cal-retry" id="bk-cal-retry" style="font-weight:700;color:#5c0d10;text-decoration:underline;background:none;border:0;cursor:pointer;">Retry</button>`;
        calStatusEl.hidden = false;
        document.getElementById("bk-cal-retry")?.addEventListener("click", () => loadCalendarMonth(year, month));
      }
    }
  }

  if (calPrevBtn) {
    calPrevBtn.addEventListener("click", () => {
      calMonth -= 1;
      if (calMonth < 1) {
        calMonth = 12;
        calYear -= 1;
      }
      loadCalendarMonth(calYear, calMonth);
    });
  }

  if (calNextBtn) {
    calNextBtn.addEventListener("click", () => {
      calMonth += 1;
      if (calMonth > 12) {
        calMonth = 1;
        calYear += 1;
      }
      loadCalendarMonth(calYear, calMonth);
    });
  }

  if (dateInput) {
    dateInput.min = localIsoToday;
    dateInput.addEventListener("change", async () => {
      isSelectedDateBlocked = false;
      setDateError("");
      const val = dateInput.value;
      if (!val) return;
      if (val < localIsoToday) {
        isSelectedDateBlocked = true;
        setDateError("Event date cannot be in the past.");
        return;
      }
      const [yearStr, monthStr] = val.split("-");
      if (yearStr && monthStr) {
        calYear = Number(yearStr);
        calMonth = Number(monthStr);
        await loadCalendarMonth(calYear, calMonth);
      }
      if (blockedDatesMap[val]) {
        isSelectedDateBlocked = true;
        setDateError(`Selected date is unavailable (${blockedDatesMap[val]}). Please choose another date.`);
      } else {
        renderCalendarGrid(calYear, calMonth);
      }
    });
  }

  function formatTime12(mins) {
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${period}`;
  }

  function formatTime24(mins) {
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  if (startTimeSelect && endTimeSelect) {
    for (let mins = 360; mins <= 1350; mins += 30) {
      const opt = document.createElement("option");
      opt.value = formatTime24(mins);
      opt.textContent = formatTime12(mins);
      startTimeSelect.appendChild(opt);
    }
    for (let mins = 420; mins <= 1410; mins += 30) {
      const opt = document.createElement("option");
      opt.value = formatTime24(mins);
      opt.textContent = formatTime12(mins);
      endTimeSelect.appendChild(opt);
    }
  }

  function parseMinutes(val) {
    if (!val || !val.includes(":")) return null;
    const [h, m] = val.split(":").map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  }

  function getPackageBaseHours() {
    const pkgHrs = Number(currentPkg?.duration_hours || 0);
    return pkgHrs > 0 ? pkgHrs : STANDARD_MAX_HOURS;
  }

  function getSelectedTimeState() {
    const startMins = parseMinutes(startTimeSelect?.value);
    const endMins = parseMinutes(endTimeSelect?.value);
    const baseHours = getPackageBaseHours();
    if (startMins === null || endMins === null) {
      return { valid: false, reason: "missing", durationHours: 0, baseHours, extraHours: 0, extraHoursFee: 0 };
    }
    if (endMins <= startMins) {
      return { valid: false, reason: "order", durationHours: 0, baseHours, extraHours: 0, extraHoursFee: 0 };
    }
    const durationHours = (endMins - startMins) / 60;
    const extraHours = durationHours > baseHours ? Number((durationHours - baseHours).toFixed(2)) : 0;
    const extraHoursFee = extraHours > 0 ? Math.round(extraHours * EXTRA_HOUR_RATE * 100) / 100 : 0;
    return {
      valid: true,
      startMins,
      endMins,
      rangeLabel: `${formatTime12(startMins)} – ${formatTime12(endMins)}`,
      durationHours,
      baseHours,
      extraHours,
      extraHoursFee,
    };
  }

  function updateTimeValidationUI() {
    const state = getSelectedTimeState();
    if (timeErrorEl) timeErrorEl.hidden = true;
    startTimeSelect?.classList.remove("is-invalid");
    endTimeSelect?.classList.remove("is-invalid");

    if (!startTimeSelect?.value || !endTimeSelect?.value) {
      if (timeSummaryEl) timeSummaryEl.hidden = true;
      calculateTotals();
      return;
    }

    if (!state.valid && state.reason === "order") {
      if (timeSummaryEl) timeSummaryEl.hidden = true;
      if (timeErrorEl) {
        timeErrorEl.textContent = "End time must be later than start time.";
        timeErrorEl.hidden = false;
      }
      endTimeSelect?.classList.add("is-invalid");
      calculateTotals();
      return;
    }

    if (timeSummaryEl) {
      timeSummaryEl.hidden = false;
      timeSummaryEl.classList.toggle("is-overtime", state.extraHours > 0);
      const hrsText = `${state.durationHours} hr${state.durationHours === 1 ? "" : "s"}`;
      const baseHrsText = `${state.baseHours}-hour`;
      if (state.extraHours > 0) {
        timeSummaryEl.innerHTML = `
          <strong>${escapeHtml(state.rangeLabel)} · Total: ${hrsText}</strong>
          <span>Exceeds ${escapeHtml(baseHrsText)} package duration by <strong>${state.extraHours} hr${state.extraHours === 1 ? "" : "s"}</strong> · Additional Operating Hours: <strong>+${formatPeso(state.extraHoursFee)}</strong> (${formatPeso(EXTRA_HOUR_RATE)}/hr)</span>
        `;
      } else {
        timeSummaryEl.innerHTML = `
          <strong>${escapeHtml(state.rangeLabel)} · Total: ${hrsText}</strong>
          <span>Included in ${escapeHtml(baseHrsText)} package duration.</span>
        `;
      }
    }
    calculateTotals();
  }

  startTimeSelect?.addEventListener("change", updateTimeValidationUI);
  endTimeSelect?.addEventListener("change", updateTimeValidationUI);
  renderCalendarGrid(calYear, calMonth);

  /* ------------------------------------------------------------------------
     4. Additional Requests Live Character Counter
     ------------------------------------------------------------------------ */
  const requestsEl = document.getElementById("bk-requests");
  const charCountEl = document.getElementById("bk-char-count");

  if (requestsEl && charCountEl) {
    requestsEl.addEventListener("input", () => {
      charCountEl.textContent = `${requestsEl.value.length}/300`;
    });
  }

  /* ------------------------------------------------------------------------
     5. Toast & Accessible Modal Helpers
     ------------------------------------------------------------------------ */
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

  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  let lastFocusedEl = null;

  function openModal({ eyebrow, title, html, isConfirmation = false }) {
    if (!modalBackdrop) return;
    lastFocusedEl = document.activeElement;
    const modalEl = modalBackdrop.querySelector(".flicksy-modal");
    if (modalEl) modalEl.classList.toggle("flicksy-modal--confirmation", Boolean(isConfirmation));
    modalEyebrow.textContent = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    modalCloseBtn.focus();
  }

  let isSubmittingBooking = false;
  let submittedBookingId = null;
  const bookingIdempotencyKey =
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
      ? `bk-${crypto.randomUUID()}`
      : `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    modalBackdrop.setAttribute("aria-hidden", "true");
    // QA-01: Once a reservation is submitted, closing the confirmation modal redirects to My Bookings
    if (submittedBookingId) {
      window.location.href = `../client/booking-detail.html?id=${encodeURIComponent(submittedBookingId)}`;
      return;
    }
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalBackdrop && !modalBackdrop.hidden) closeModal();
  });

  /* ------------------------------------------------------------------------
     6. Booking Submission -> POST /api/v1/bookings -> Checkout Page
     ------------------------------------------------------------------------ */
  const formEl = document.getElementById("bk-form");
  const checkoutBtn = document.getElementById("bk-checkout-btn");

  const requiredFields = [
    "bk-event-date",
    "bk-start-time",
    "bk-end-time",
    "bk-event-type",
    "bk-event-venue",
    "bk-first-name",
    "bk-last-name",
    "bk-phone",
    "bk-email",
  ];

  // Searchable Event Type Combobox
  const EVENT_TYPE_SUGGESTIONS = [
    "Wedding",
    "Birthday",
    "Debut",
    "Corporate",
    "Graduation",
    "Anniversary",
    "Baptism",
    "Reunion",
    "Holiday Party",
    "Others",
  ];
  const eventTypeInput = document.getElementById("bk-event-type");
  const eventTypeList = document.getElementById("bk-event-type-list");
  const eventTypeCombobox = document.getElementById("bk-event-type-combobox");

  function renderEventTypeSuggestions(filterText = "") {
    if (!eventTypeList || !eventTypeInput) return;
    const q = filterText.trim().toLowerCase();
    const matches = EVENT_TYPE_SUGGESTIONS.filter((item) => !q || item.toLowerCase().includes(q));
    if (matches.length === 0) {
      eventTypeList.innerHTML = `<li class="bk-combobox-option" data-custom-val="${escapeHtml(filterText.trim())}">Use custom: "${escapeHtml(filterText.trim())}"</li>`;
    } else {
      eventTypeList.innerHTML = matches
        .map((item) => `<li class="bk-combobox-option" role="option" data-val="${escapeHtml(item)}">${escapeHtml(item)}</li>`)
        .join("");
    }
    eventTypeList.querySelectorAll(".bk-combobox-option").forEach((li) => {
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const val = li.dataset.val || li.dataset.customVal || "";
        if (val) eventTypeInput.value = val;
        eventTypeList.hidden = true;
        eventTypeInput.setAttribute("aria-expanded", "false");
        eventTypeInput.classList.remove("is-invalid");
        calculateTotals();
        saveBookingDraft();
      });
    });
    eventTypeList.hidden = false;
    eventTypeInput.setAttribute("aria-expanded", "true");
  }

  if (eventTypeInput && eventTypeList) {
    eventTypeInput.addEventListener("focus", () => renderEventTypeSuggestions(eventTypeInput.value));
    eventTypeInput.addEventListener("input", () => {
      renderEventTypeSuggestions(eventTypeInput.value);
      calculateTotals();
      saveBookingDraft();
    });
    eventTypeInput.addEventListener("blur", () => {
      setTimeout(() => {
        eventTypeList.hidden = true;
        eventTypeInput.setAttribute("aria-expanded", "false");
      }, 150);
    });
    document.addEventListener("click", (e) => {
      if (eventTypeCombobox && !eventTypeCombobox.contains(e.target)) {
        eventTypeList.hidden = true;
        eventTypeInput.setAttribute("aria-expanded", "false");
      }
    });
  }

  requiredFields.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      el.classList.remove("is-invalid");
      calculateTotals();
      saveBookingDraft();
    });
    el.addEventListener("change", () => {
      el.classList.remove("is-invalid");
      calculateTotals();
      saveBookingDraft();
    });
  });
  requestsEl?.addEventListener("input", saveBookingDraft);
  document.getElementById("bk-template")?.addEventListener("change", saveBookingDraft);

  function normalizePhMobile(raw) {
    const cleaned = String(raw || "").replace(/[\s\-().]+/g, "");
    if (/^09\d{9}$/.test(cleaned)) return cleaned;
    if (/^\+639\d{9}$/.test(cleaned)) return `0${cleaned.slice(3)}`;
    if (/^639\d{9}$/.test(cleaned)) return `0${cleaned.slice(2)}`;
    return null;
  }

  const phoneInputEl = document.getElementById("bk-phone");
  const phoneErrorEl = document.getElementById("bk-phone-error");

  function validatePhoneField() {
    if (!phoneInputEl) return null;
    const raw = (phoneInputEl.value || "").trim();
    const normalized = normalizePhMobile(raw);
    if (!normalized) {
      if (phoneErrorEl) {
        phoneErrorEl.textContent = "Enter a valid Philippine mobile number (e.g. 09171234567 or +639171234567).";
        phoneErrorEl.hidden = false;
      }
      phoneInputEl.classList.add("is-invalid");
      return null;
    }
    if (phoneErrorEl) phoneErrorEl.hidden = true;
    phoneInputEl.classList.remove("is-invalid");
    return normalized;
  }

  phoneInputEl?.addEventListener("blur", () => {
    if ((phoneInputEl.value || "").trim()) {
      const norm = validatePhoneField();
      if (norm) phoneInputEl.value = norm;
    }
  });
  phoneInputEl?.addEventListener("input", () => {
    if (phoneErrorEl) phoneErrorEl.hidden = true;
  });

  async function submitBookingRequest() {
    // QA-01: Block duplicate submissions while in-flight or after already submitted
    if (isSubmittingBooking) return;
    if (submittedBookingId) {
      window.location.href = `../client/booking-detail.html?id=${encodeURIComponent(submittedBookingId)}`;
      return;
    }

    let firstInvalid = null;

    requiredFields.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const val = (el.value || "").trim();
      const invalid = !val || (el.type === "email" && !val.includes("@"));
      el.classList.toggle("is-invalid", invalid);
      if (invalid && !firstInvalid) firstInvalid = el;
    });

    if (firstInvalid) {
      firstInvalid.focus();
      showToast("Please complete all required event and contact fields.");
      return;
    }

    const normalizedPhone = validatePhoneField();
    if (!normalizedPhone) {
      phoneInputEl?.focus();
      showToast("Please enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX).");
      return;
    }
    if (phoneInputEl) phoneInputEl.value = normalizedPhone;

    const timeState = getSelectedTimeState();
    if (!timeState.valid) {
      updateTimeValidationUI();
      endTimeSelect?.focus();
      showToast("Please select a valid start and end time (end time must be later than start time).");
      return;
    }

    if (dateInput && dateInput.value < localIsoToday) {
      setDateError("Event date cannot be in the past.");
      dateInput.focus();
      showToast("Event date cannot be in the past.");
      return;
    }

    if (isSelectedDateBlocked) {
      dateInput?.focus();
      showToast("That date is blocked on the studio calendar. Please pick another date.");
      return;
    }

    if (!currentPkg) {
      showToast("Package details are still loading. Please wait a moment.");
      return;
    }

    if (!api || !api.isAuthenticated()) {
      const nextPath = encodeURIComponent(window.location.pathname + window.location.search);
      openModal({
        eyebrow: "SIGN IN REQUIRED",
        title: "Sign In to Reserve Your Date",
        html: `
          <p>Please sign in with your Flicksy client account to submit a booking reservation to <strong>${escapeHtml(currentPkg.studio_name)}</strong>.</p>
          <a href="../auth/login.html?next=${nextPath}" class="modal-action-btn" style="text-align:center;">Sign In / Create Account</a>
        `,
      });
      return;
    }

    const { addonsTotal, travelFee, extraHoursFee, grandTotal, downpayment, remainingBalance, addonItems, addonsPayload } = calculateTotals();
    const eventDate = document.getElementById("bk-event-date").value;
    const eventTime = startTimeSelect?.value || "";
    const eventEndTime = endTimeSelect?.value || "";
    const eventType = (document.getElementById("bk-event-type")?.value || "").trim();
    const serviceCity = (document.getElementById("bk-service-city")?.value || "").trim();
    const eventVenue = document.getElementById("bk-event-venue").value.trim();
    const combinedLocation = serviceCity && serviceCity !== "__out_of_area__"
      ? `${eventVenue}, ${serviceCity}`
      : eventVenue;
    const firstName = (document.getElementById("bk-first-name")?.value || "").trim();
    const lastName = (document.getElementById("bk-last-name")?.value || "").trim();
    const fullName = [firstName, lastName].filter(Boolean).join(" ");
    const phone = normalizedPhone;
    const email = document.getElementById("bk-email").value.trim();
    const scheduleNote = `Schedule: ${timeState.rangeLabel} (${timeState.durationHours} hrs${timeState.extraHours > 0 ? `, +${timeState.extraHours} extra hr(s)` : ""})`;
    const rawRequests = (requestsEl?.value || "").trim();
    const requests = rawRequests ? `${scheduleNote}\n${rawRequests}` : scheduleNote;
    const templateIdsPayload = selectedTemplateIds
      .map((id) => Number(id))
      .filter((n) => Number.isInteger(n) && n > 0);
    const templateId = templateIdsPayload.length > 0 ? templateIdsPayload[0] : null;

    const originalBtnText = checkoutBtn.textContent;
    isSubmittingBooking = true;
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = "Submitting Reservation...";

    try {
      const bookingPayload = {
        studio_id: Number(currentPkg.studio_id),
        package_id: Number(currentPkg.package_id),
        event_date: eventDate,
        event_time: eventTime,
        event_end_time: eventEndTime,
        event_type: eventType,
        service_city: serviceCity,
        event_location: combinedLocation,
        event_details: requests,
        contact_name: fullName,
        contact_phone: phone,
        contact_email: email,
        addons: addonsPayload,
        idempotency_key: bookingIdempotencyKey,
      };
      if (templateIdsPayload.length > 0) {
        bookingPayload.template_ids = templateIdsPayload;
        bookingPayload.template_id = templateId;
      }
      const bookingRes = await api.post("/bookings", bookingPayload);

      const created = bookingRes.data;
      submittedBookingId = created.booking_id;
      const serverTotal = Number(created.total_amount ?? grandTotal);
      const serverDownpayment = Number(created.downpayment_due_upon_acceptance ?? Math.round(serverTotal * 0.3 * 100) / 100);
      const formattedEventDate = new Date(`${eventDate}T00:00:00`).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });

      const pendingCheckout = {
        bookingId: created.booking_id,
        bookingStatus: created.status || "pending",
        studioId: Number(currentPkg.studio_id),
        packageId: Number(currentPkg.package_id),
        packageBadge: currentPkg.badge,
        packageName: currentPkg.name,
        studio: currentPkg.studio_name,
        packageImage: api.resolveAssetUrl(currentPkg.image_url || "assets/e31f4.webp", "../../"),
        packagePrice: Number(created.package_price_snapshot ?? currentPkg.price),
        travelFee: Number(created.travel_fee_snapshot ?? travelFee),
        extraHoursFee,
        addonItems,
        addonsPayload,
        addonsTotal,
        total: serverTotal,
        eventDate,
        eventTime: timeState.rangeLabel,
        eventType,
        eventVenue,
        fullName,
        phone,
        email,
        requests,
      };

      try {
        localStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(pendingCheckout));
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }

      // QA-01: Keep submit button locked after successful submission
      checkoutBtn.disabled = true;
      checkoutBtn.textContent = "Reservation Submitted";
      isSubmittingBooking = false;

      openModal({
        eyebrow: `BOOKING REFERENCE #${created.booking_id}`,
        title: "Reservation Submitted",
        isConfirmation: true,
        html: `
          <p class="bk-conf-subtitle">Your reservation request has been successfully submitted and is awaiting studio approval.</p>
          <div class="bk-conf-grid">
            <div class="bk-conf-item">
              <span class="bk-conf-label">Booking Reference</span>
              <span class="bk-conf-value">#FLK-${escapeHtml(created.booking_id)}</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Reservation Status</span>
              <span class="bk-conf-pill">Pending Studio Approval</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Selected Studio</span>
              <span class="bk-conf-value">${escapeHtml(currentPkg.studio_name)}</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Selected Package</span>
              <span class="bk-conf-value">${escapeHtml(currentPkg.name)}</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Event Type</span>
              <span class="bk-conf-value">${escapeHtml(eventType)}</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Event Date</span>
              <span class="bk-conf-value">${escapeHtml(formattedEventDate)}</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Event Time</span>
              <span class="bk-conf-value">${escapeHtml(timeState.rangeLabel)} (${timeState.durationHours} hrs)</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Total Booking Amount</span>
              <span class="bk-conf-value">${formatPeso(serverTotal)}</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Required Downpayment (30%)</span>
              <span class="bk-conf-value">${formatPeso(serverDownpayment)}</span>
            </div>
            <div class="bk-conf-item">
              <span class="bk-conf-label">Current Payment Status</span>
              <span class="bk-conf-value">Pending (₱0.00 collected)</span>
            </div>
          </div>
          <div class="bk-conf-notice">
            <strong>No payment has been collected yet.</strong> Payment is required only after the studio approves your reservation. You can track approval and pay your downpayment anytime in <strong>My Bookings</strong>.
          </div>
          <div class="bk-conf-actions">
            <a href="../client/bookings.html" class="bk-conf-btn bk-conf-btn--primary">View My Bookings</a>
            <a href="../packages/packages.html" class="bk-conf-btn bk-conf-btn--secondary">Browse More Packages</a>
            <button type="button" class="bk-conf-btn bk-conf-btn--ghost" id="bk-conf-close-btn">Close</button>
          </div>
        `,
      });
      document.getElementById("bk-conf-close-btn")?.addEventListener("click", closeModal);
    } catch (err) {
      isSubmittingBooking = false;
      showToast(err.message || "Could not submit booking request.");
      checkoutBtn.disabled = false;
      checkoutBtn.textContent = originalBtnText;
    }
  }

  /* ------------------------------------------------------------------------
     6b. Multi-Step Booking Wizard Controller
     ------------------------------------------------------------------------ */
  let currentStep = 1;
  const stepPanels = Array.from(document.querySelectorAll("[data-step-panel]"));
  const stepBtns = Array.from(document.querySelectorAll("[data-step-btn]"));
  const stepConnectors = Array.from(document.querySelectorAll(".bk-wizard-connector"));
  const STEP_CHECK_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function validateStep(stepNum) {
    if (stepNum === 1) {
      if (!dateInput || !dateInput.value) {
        setDateError("Please pick an available event date from the calendar.");
        showToast("Please select an event date.");
        return false;
      }
      if (dateInput.value < localIsoToday) {
        setDateError("Event date cannot be in the past.");
        showToast("Event date cannot be in the past.");
        return false;
      }
      if (isSelectedDateBlocked) {
        showToast("That date is blocked on the studio calendar. Please pick another date.");
        return false;
      }
      const timeState = getSelectedTimeState();
      if (!timeState.valid) {
        updateTimeValidationUI();
        endTimeSelect?.focus();
        showToast("Please select a valid start and end time.");
        return false;
      }
      const typeEl = document.getElementById("bk-event-type");
      if (typeEl && !(typeEl.value || "").trim()) {
        typeEl.classList.add("is-invalid");
        typeEl.focus();
        showToast("Please select an event type.");
        return false;
      }
      if (typeEl) typeEl.classList.remove("is-invalid");

      const cityEl = document.getElementById("bk-service-city");
      const cityVal = (cityEl?.value || "").trim();
      if (!cityVal || cityVal === "__out_of_area__") {
        if (cityEl) {
          cityEl.classList.add("is-invalid");
          cityEl.focus();
        }
        showToast(
          cityVal === "__out_of_area__"
            ? "This studio does not service the selected area. Please browse studios in your area."
            : "Please select a Service City / Area."
        );
        return false;
      }
      if (cityEl) cityEl.classList.remove("is-invalid");

      const venueEl = document.getElementById("bk-event-venue");
      if (venueEl && !(venueEl.value || "").trim()) {
        venueEl.classList.add("is-invalid");
        venueEl.focus();
        showToast("Please enter the specific venue / street address.");
        return false;
      }
      if (venueEl) venueEl.classList.remove("is-invalid");
      return true;
    }

    if (stepNum === 2) {
      return true;
    }

    if (stepNum === 3) {
      const firstNameEl = document.getElementById("bk-first-name");
      if (firstNameEl && !(firstNameEl.value || "").trim()) {
        firstNameEl.classList.add("is-invalid");
        firstNameEl.focus();
        showToast("Please enter your first name.");
        return false;
      }
      if (firstNameEl) firstNameEl.classList.remove("is-invalid");

      const lastNameEl = document.getElementById("bk-last-name");
      if (lastNameEl && !(lastNameEl.value || "").trim()) {
        lastNameEl.classList.add("is-invalid");
        lastNameEl.focus();
        showToast("Please enter your last name.");
        return false;
      }
      if (lastNameEl) lastNameEl.classList.remove("is-invalid");
      const normalizedPhone = validatePhoneField();
      if (!normalizedPhone) {
        phoneInputEl?.focus();
        showToast("Please enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX).");
        return false;
      }
      if (phoneInputEl) phoneInputEl.value = normalizedPhone;
      const emailEl = document.getElementById("bk-email");
      const emailVal = (emailEl?.value || "").trim();
      if (emailEl && (!emailVal || !emailVal.includes("@"))) {
        emailEl.classList.add("is-invalid");
        emailEl.focus();
        showToast("Please enter a valid email address.");
        return false;
      }
      return true;
    }

    return true;
  }

  function goToStep(targetStep) {
    const clamped = Math.max(1, Math.min(4, Number(targetStep) || 1));
    if (clamped > currentStep) {
      for (let s = currentStep; s < clamped; s++) {
        if (!validateStep(s)) return false;
      }
    }
    currentStep = clamped;
    stepPanels.forEach((panel) => {
      panel.hidden = Number(panel.dataset.stepPanel) !== currentStep;
    });
    stepBtns.forEach((btn) => {
      const n = Number(btn.dataset.stepBtn);
      const isDone = n < currentStep;
      const numEl = btn.querySelector(".bk-wizard-step__num");
      btn.classList.toggle("is-active", n === currentStep);
      btn.classList.toggle("is-done", isDone);
      if (numEl) {
        if (isDone) {
          numEl.innerHTML = STEP_CHECK_SVG;
        } else {
          numEl.textContent = String(n);
        }
      }
      if (n === currentStep) {
        btn.setAttribute("aria-current", "step");
      } else {
        btn.removeAttribute("aria-current");
      }
    });
    stepConnectors.forEach((conn, idx) => {
      conn.classList.toggle("is-done", idx < currentStep - 1);
    });
    if (currentStep === 4) {
      calculateTotals();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  document.querySelectorAll("[data-next-step]").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.nextStep)));
  });

  document.querySelectorAll("[data-prev-step]").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.prevStep)));
  });

  stepBtns.forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.stepBtn)));
  });

  if (checkoutBtn && formEl) {
    checkoutBtn.addEventListener("click", submitBookingRequest);
    formEl.addEventListener("submit", (e) => {
      e.preventDefault();
      if (currentStep < 4) {
        goToStep(currentStep + 1);
      } else {
        submitBookingRequest();
      }
    });
  }

  loadPackageFromBackend();
})();
