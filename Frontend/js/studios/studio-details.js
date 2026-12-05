/* ==========================================================================
   Flicksy — Studio Storefront Page Interactions (All 6 Studios)
   ========================================================================== */

(function () {
  "use strict";

  const CART_STORAGE_KEY = "flicksy_package_cart";

  const STUDIOS = {
    pbj: {
      id: "pbj",
      name: "Photo Booth by PB&J",
      rating: "5.0 (67)",
      location: "Metro Manila",
      tags: ["Birthday", "Corporate", "Debut", "Wedding"],
      banners: ["../../assets/d12ff.png", "../../assets/35911.png"],
      needs: {
        bookAhead: "3 months",
        space: "10 x 10 ft",
        digital: "QR or email",
        prints: "Strips, Polaroid",
      },
      packages: [
        {
          id: "pbj-og",
          name: "PB&J OG",
          price: "₱18,000",
          image: "../../assets/29cc6.png",
          desc: "The PB&J OG booth offers a cozy and private photo experience, perfect for capturing intimate, candid moments with your loved ones.",
        },
        {
          id: "pbj-og-max",
          name: "PB&J OG Max",
          price: "₱20,000",
          image: "../../assets/095b6.png",
          desc: "Slightly larger than the PB&J OG booth, the PB&J OG Max offers a more spacious set up for bigger group shots.",
        },
        {
          id: "pbj-20",
          name: "PB&J 2.0",
          price: "₱20,000",
          image: "../../assets/00fca.png",
          desc: "Slightly larger than our OG booth, the PB&J 2.0 provides just a bit more space, allowing guests to stand comfortably. Ideal for group photos or those who want a little extra room.",
        },
        {
          id: "pbj-05",
          name: "PB&J 0.5",
          price: "₱20,000",
          image: "../../assets/fbb17.png",
          desc: "Capturing guests with a whole new perspective with PB&J 0.5. Using a fisheye lens for that fun, wide-angle effect, this booth takes photos from above, giving each shot a unique and playful twist.",
        },
      ],
      addons:
        "We offer optional enhancements including custom booth decals, additional reprints, extra service hours, framed photo strips, and three-strip print upgrades. Please refer to the individual package details to view which add-ons are included or available for your selection.",
      policy:
        "Reservations must be made at least three months prior to the event. A 50% non-refundable down payment is required to confirm your booking. Complimentary rescheduling is permitted up to seven days before the event, while initial deposits remain non-refundable upon cancellation.",
    },
    mvn: {
      id: "mvn",
      name: "MVN Photostudio Photobooth",
      rating: "5.0 (49)",
      location: "Metro Manila",
      tags: ["Birthday", "Corporate", "Wedding"],
      banners: ["../../assets/3307f.png", "../../assets/41f77.png"],
      needs: {
        bookAhead: "1 month",
        space: "8 x 8 ft",
        digital: "SMS, QR, or gallery",
        prints: "4×6, Strips, Glam",
      },
      packages: [
        {
          id: "pbj-og",
          name: "Enclosed Vintage-Style Photobooth",
          price: "₱28,000",
          image: "../../assets/b2660.png",
          desc: "Our enclosed vintage-style photobooth is the perfect addition to create lasting memories and bring a nostalgic vibe to any occasion.",
        },
        {
          id: "pbj-og-max",
          name: "Interactive Booth",
          price: "₱8,500",
          image: "../../assets/b9c29.png",
          desc: "Whether it’s a wedding, birthday party, corporate event, or any special occasion, our self-serve photobooth will take your guests’ experience to the next level.",
        },
        {
          id: "pbj-20",
          name: "Spectrum Booth",
          price: "₱65,000",
          image: "../../assets/ba268.png",
          desc: "The spectrum photobooth is a high-tech video and photo booth that offers an RGB LED lighting bar so your guests can pose and be a model in a minute.",
        },
        {
          id: "pbj-05",
          name: "Korean-Inspired 0.5 Photobooth",
          price: "₱30,000",
          image: "../../assets/7b012.png",
          desc: "Step into a charming fusion of Korean pop culture and Manila’s vibrant spirit with our Korean-Inspired 0.5 Photobooth!",
        },
      ],
      addons:
        "We offer optional enhancements including extended idle hours, custom backdrop installations, luxury prop packages, magnetic print sleeves, and additional service hours. Please refer to the individual package details to view which add-ons are included or available for your selection.",
      policy:
        "Reservations must be made at least one month prior to the event. A 50% non-refundable retainer is required to lock in your date, with the remaining balance due seven days before the event. Complimentary rescheduling is permitted up to fourteen days prior, subject to studio availability.",
    },
    flashbox: {
      id: "flashbox",
      name: "The Flashbox",
      rating: "5.0 (34)",
      location: "Metro Manila",
      tags: ["Wedding"],
      banners: ["../../assets/65ca0.png", "../../assets/71f78.png"],
      needs: {
        bookAhead: "2 weeks",
        space: "8 x 8 ft",
        digital: "QR code & online gallery",
        prints: "Standard 4R & photo strips",
      },
      packages: [
        {
          id: "pbj-og",
          name: "Starter Package",
          price: "Starts at ₱2,500",
          image: "../../assets/724f0.png",
          desc: "An enclosed, modern curtain booth experience offering two hours of unlimited photo strips, curated basic props, and instant digital gallery access for intimate celebrations.",
        },
        {
          id: "pbj-og-max",
          name: "Classic Package",
          price: "Starts at ₱4,500",
          image: "../../assets/8440f.png",
          desc: "An open-air studio photobooth setup featuring professional DSLR capture, flattering studio lighting, custom event print layouts, and instant digital gallery access for guests.",
        },
        {
          id: "pbj-20",
          name: "Deluxe Package",
          price: "Starts at ₱6,500",
          image: "../../assets/c77c5.png",
          desc: "An extended six-hour enclosed booth package complete with unlimited prints, Polaroid-style keepsakes, a custom backdrop installation, and a dedicated physical scrapbook for guest messages.",
        },
      ],
      addons:
        "We offer optional enhancements including extra print copies, magnetic backing upgrades, custom scrapbook stations, acrylic keyrings, and out-of-town transportation coverage across Luzon. Please refer to the individual package details to view which add-ons are included or available for your selection.",
      policy:
        "Reservations must be made at least two weeks prior to the event. A 50% non-refundable down payment is required to secure your event date, with the remaining balance settled on or before the event day. Complimentary rescheduling is permitted up to seven days prior.",
    },
    selfiebooth: {
      id: "selfiebooth",
      name: "Selfie Booth PH",
      rating: "5.0 (25)",
      location: "Metro Manila",
      tags: ["Birthday", "Corporate", "Debut", "Wedding"],
      banners: ["../../assets/fb7c7.png", "../../assets/9686d.png"],
      needs: {
        bookAhead: "2 weeks",
        space: "10 x 10 ft",
        digital: "QR, AirDrop & online gallery",
        prints: "4R standees & photo strips",
      },
      packages: [
        {
          id: "pbj-og",
          name: "Selfie Booth Photobooth",
          price: "Starts at ₱4,499",
          image: "../../assets/b0b93.png",
          desc: "A sleek, ring-lit iPad selfie station complete with red-carpet stanchions, curated props, custom overlay templates, and instant digital sharing for modern parties and brand activations.",
        },
        {
          id: "pbj-og-max",
          name: "Spin360 Video Booth",
          price: "₱19,999",
          image: "../../assets/821c6.png",
          desc: "An interactive slow-motion 360-degree video platform with studio LED lighting, custom music and graphic overlays, and instant QR or AirDrop downloads for high-energy guest clips.",
        },
        {
          id: "pbj-20",
          name: "Studio Booth",
          price: "₱15,999",
          image: "../../assets/38edb.png",
          desc: "A professional DSLR portrait studio brought directly to your venue, featuring dual studio strobes, a luxe sequin or solid backdrop, custom-designed layouts, and high-quality prints on photo standees.",
        },
      ],
      addons:
        "We offer optional enhancements including extra service hours, magnetic print upgrades, custom backdrop installations, red-carpet stanchion setups, and out-of-town transport coverage.",
      policy:
        "Reservations must be made at least two weeks prior to the event. A 50% non-refundable down payment is required to secure your event date, with the remaining balance settled on or before the event day.",
    },
    goodtake: {
      id: "goodtake",
      name: "Good Take PH",
      rating: "5.0 (10)",
      location: "Metro Manila",
      tags: ["Birthday", "Corporate", "Debut", "School"],
      banners: ["../../assets/16bec.png", "../../assets/04729.png"],
      needs: {
        bookAhead: "2 weeks",
        space: "8 x 8 ft",
        digital: "QR & online gallery",
        prints: "Photo strips & XL strips",
      },
      packages: [
        {
          id: "pbj-og",
          name: "Private Events Package",
          price: "Starts at ₱11,000",
          image: "../../assets/b0b93.png",
          desc: "A staffed, enclosed pop-up photobooth experience featuring three hours of coverage, managed unlimited sessions, two printed photo strips per session, custom overlay templates, and instant digital gallery access.",
        },
      ],
      addons:
        "We offer optional enhancements including magnetic print backs, custom keychains, guestbook prints, XL photo strips, and sponsored session credits.",
      policy:
        "Reservations must be made at least two weeks prior to the event. A 50% non-refundable down payment is required to secure your event date, with the remaining balance settled on or before the event day.",
    },
    fotografi: {
      id: "fotografi",
      name: "FOTOGRAFI MNL",
      rating: "5.0 (32)",
      location: "Metro Manila",
      tags: ["Birthday", "Pop Up Market", "Wedding"],
      banners: ["../../assets/e3188.png", "../../assets/17681.png"],
      needs: {
        bookAhead: "1 month",
        space: "8 x 8 ft",
        digital: "QR & online gallery",
        prints: '2"×6" & 4"×6" strips',
      },
      packages: [
        {
          id: "pbj-og",
          name: "New York Classic",
          price: "₱16,888",
          image: "../../assets/794b0.png",
          desc: 'A timeless enclosed photo booth experience offering three hours of unlimited sessions, two printed copies per shot in 2"×6" or 4"×6" formats, Normal, Sepia, or Black & White filter options and customizable strip layouts.',
        },
        {
          id: "pbj-og-max",
          name: "New York Contemporary",
          price: "₱19,888",
          image: "../../assets/eb12e.png",
          desc: "An upgraded dual-camera booth setup featuring both a wide 0.5x lens and a standard-view camera for three hours of unlimited use, complete with two prints per session, classic color or monochrome filters, and custom layout styling.",
        },
        {
          id: "pbj-20",
          name: "New York Favorite (Deconstructed Photo Booth)",
          price: "₱14,888",
          image: "../../assets/79483.png",
          desc: 'An open-air studio concept styled with an elegant haspe backdrop for three hours of unlimited capture, delivering two 2"×6" or 4"×6" prints per shot, selectable filters, customizable templates, and complimentary Metro Manila transportation.',
        },
      ],
      addons:
        "We offer optional enhancements including succeeding service hours, magnetic photo strips, additional reprints, an arch mirror with personalized decals, custom booth reskinning, and special backdrop designs. Please refer to the individual package details to view which add-ons are included or available for your selection.",
      policy:
        "Reservations are recommended at least one month prior to the event, with setup time excluded from your three-hour live session. A 50% non-refundable down payment is required to confirm your date, while Metro Manila bookings receive a ₱1,000 transportation discount and out-of-town venues incur additional logistics fees. Complimentary rescheduling is permitted up to seven days before the event.",
    },
  };

  /* ------------------------------------------------------------------------
     1. Hydrate Studio Storefront from URL (?id=...)
     ------------------------------------------------------------------------ */
  const params = new URLSearchParams(window.location.search);
  const studioId = params.get("id") || "pbj";
  const studio = STUDIOS[studioId] || STUDIOS.pbj;

  document.title = `${studio.name} — Flicksy Photobooth Rentals`;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText("sd-studio-name", studio.name);
  setText("sd-rating-text", studio.rating);
  setText("sd-location-text", studio.location);
  setText("sd-need-book", studio.needs.bookAhead);
  setText("sd-need-space", studio.needs.space);
  setText("sd-need-digital", studio.needs.digital);
  setText("sd-need-prints", studio.needs.prints);
  setText("sd-addons-text", studio.addons);
  setText("sd-policy-text", studio.policy);

  const tagsEl = document.getElementById("sd-tags-row");
  if (tagsEl) {
    tagsEl.innerHTML = studio.tags.map((t) => `<span class="sd-tag">${t}</span>`).join("");
  }

  const packagesTrack = document.getElementById("sd-packages-track");
  if (packagesTrack) {
    packagesTrack.innerHTML = studio.packages
      .map(
        (pkg) => `
        <a href="../packages/package-details.html?id=${pkg.id}" class="sd-pkg-card">
          <div class="sd-pkg-media">
            <img src="${pkg.image}" alt="${pkg.name}" />
          </div>
          <div class="sd-pkg-body">
            <div>
              <h3 class="sd-pkg-name">${pkg.name}</h3>
              <p class="sd-pkg-price">${pkg.price}</p>
            </div>
            <p class="sd-pkg-desc">${pkg.desc}</p>
          </div>
        </a>`
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     2. Banner Carousel & Packages Track Scroll
     ------------------------------------------------------------------------ */
  const bannerImg = document.getElementById("sd-banner-img");
  const bannerPrev = document.getElementById("sd-banner-prev");
  const bannerNext = document.getElementById("sd-banner-next");
  let bannerIndex = 0;

  function setBanner(index) {
    const total = studio.banners.length;
    bannerIndex = ((index % total) + total) % total;
    if (bannerImg) {
      bannerImg.src = studio.banners[bannerIndex];
      bannerImg.alt = `${studio.name} gallery photo ${bannerIndex + 1}`;
    }
  }

  setBanner(0);
  if (bannerPrev) bannerPrev.addEventListener("click", () => setBanner(bannerIndex - 1));
  if (bannerNext) bannerNext.addEventListener("click", () => setBanner(bannerIndex + 1));

  const pkgPrev = document.getElementById("sd-pkg-prev");
  const pkgNext = document.getElementById("sd-pkg-next");
  if (pkgPrev && packagesTrack) {
    pkgPrev.addEventListener("click", () => {
      packagesTrack.scrollBy({ left: -440, behavior: "smooth" });
    });
  }
  if (pkgNext && packagesTrack) {
    pkgNext.addEventListener("click", () => {
      packagesTrack.scrollBy({ left: 440, behavior: "smooth" });
    });
  }

  /* ------------------------------------------------------------------------
     3. Toast, Modal & Message Studio Action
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
    }, 2800);
  }

  const modalBackdrop = document.getElementById("flicksy-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  function openModal({ eyebrow, title, html }) {
    if (!modalBackdrop) return;
    modalEyebrow.textContent = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute("aria-hidden", "false");
    modalCloseBtn.focus();
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    modalBackdrop.setAttribute("aria-hidden", "true");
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

  const messageBtn = document.getElementById("sd-message-btn");
  if (messageBtn) {
    messageBtn.addEventListener("click", () => {
      openModal({
        eyebrow: `DIRECT INQUIRY · ${studio.location.toUpperCase()}`,
        title: `Message ${studio.name}`,
        html: `
          <p>Ask about custom curtain colors, out-of-town transport fees, or date availability before booking.</p>
          <textarea id="sd-inquiry-msg" rows="4" style="width:100%;padding:12px;border:1px solid #5c0d10;border-radius:10px;font-family:inherit;font-size:15px;" placeholder="Hi ${studio.name}, is our event date available?"></textarea>
          <button type="button" class="modal-action-btn" id="sd-send-msg-btn">Send Message</button>
        `,
      });
      const sendBtn = document.getElementById("sd-send-msg-btn");
      if (sendBtn) {
        sendBtn.addEventListener("click", () => {
          closeModal();
          showToast(`Message sent to ${studio.name}!`);
        });
      }
    });
  }

  const navCartBtn = document.getElementById("nav-search-bag-btn");
  if (navCartBtn) {
    navCartBtn.addEventListener("click", () => {
      let cart = [];
      try {
        cart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
      } catch {
        cart = [];
      }
      openModal({
        eyebrow: "BOOKING CART",
        title: `Saved Packages (${cart.length})`,
        html: `<p>You have <strong>${cart.length}</strong> package(s) in your booking cart.</p><a href="../packages/packages.html" class="modal-action-btn">Go to Packages</a>`,
      });
    });
  }

  const navAccountBtn = document.getElementById("nav-account-btn");
  if (navAccountBtn) {
    navAccountBtn.addEventListener("click", () => {
      openModal({
        eyebrow: "FLICKSY PORTAL",
        title: "Account & Persona Access",
        html: `
          <p>Sign in as a <strong>Client</strong>, <strong>Studio Vendor</strong>, or <strong>Platform Admin</strong>.</p>
          <button type="button" class="modal-action-btn" id="sd-demo-client-btn">Continue as Demo Client (Sarah)</button>
        `,
      });
      const demoBtn = document.getElementById("sd-demo-client-btn");
      if (demoBtn) {
        demoBtn.addEventListener("click", () => {
          closeModal();
          showToast("Signed in as Sarah Jenkins (Demo Client).");
        });
      }
    });
  }
})();
