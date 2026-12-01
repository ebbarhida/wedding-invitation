import { INVITATION_CONFIG } from "./config.js";
import {
  resolveGuestContext,
  listWishes,
  createWish,
  computeWishStats,
} from "./store.js";
import { WeddingAudioPlayer } from "./audio.js";
import { renderQrToCanvas } from "./qrcode.js";

const $ = (id) => document.getElementById(id);

let activeWishes = [];
let activeFilter = "all";
let lightboxIndex = 0;
let galleryIndex = 0;
let galleryTimer = null;
let galleryAutoPlaying = true;
let toastTimer = null;
let autoScrollRaf = null;
let autoScrollActive = false;

const audioPlayer = new WeddingAudioPlayer(INVITATION_CONFIG.media.musicUrl);

/* ==========================================================================
   HELPERS
   ========================================================================== */

function showToast(message) {
  const toastEl = $("toast");
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback ke execCommand
  }

  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function formatWishDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function buildGoogleCalendarUrl(eventItem) {
  if (!eventItem.calendarStart || !eventItem.calendarEnd) return "";
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set(
    "text",
    `${eventItem.title} - ${INVITATION_CONFIG.couple.displayTitle}`
  );
  url.searchParams.set(
    "dates",
    `${eventItem.calendarStart}/${eventItem.calendarEnd}`
  );
  url.searchParams.set("location", eventItem.venue);
  url.searchParams.set(
    "details",
    `Undangan Pernikahan ${INVITATION_CONFIG.couple.displayTitle}`
  );
  return url.toString();
}

function createSvgElement(viewBox, pathsMarkup, className = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  svg.innerHTML = pathsMarkup;
  return svg;
}

/* ==========================================================================
   RENDER STATIC & DYNAMIC TEMPLATE SECTIONS
   ========================================================================== */

function populateInvitationContent(guestCtx) {
  const cfg = INVITATION_CONFIG;
  document.title = cfg.meta.title;

  // Cover & Hero
  $("cover-photo").src = cfg.media.coverPhoto;
  $("cover-couple-title").textContent = cfg.couple.displayTitle;
  $("cover-guest-name").textContent = guestCtx.guestName;

  if (guestCtx.hasCustomWebMessage) {
    const coverMsg = $("cover-custom-message");
    coverMsg.textContent = guestCtx.customWebMessage;
    coverMsg.hidden = false;

    $("main-guest-greeting").textContent = `Pesan Khusus untuk ${guestCtx.guestName}`;
    $("main-custom-message").textContent = guestCtx.customWebMessage;
    $("main-custom-message-box").hidden = false;
  }

  $("hero-couple-title").textContent = cfg.couple.displayTitle;
  $("hero-date-label").textContent = cfg.couple.weddingDateLabel;

  // Hero slideshow
  const slideshow = $("hero-slideshow");
  slideshow.textContent = "";
  const slides = cfg.media.heroSlides.length
    ? cfg.media.heroSlides
    : [cfg.media.coverPhoto];
  slides.forEach((src, idx) => {
    const img = createEl(
      "img",
      `hero-slide-img${idx === 0 ? " is-active" : ""}`
    );
    img.src = src;
    img.alt = `Foto Pasangan ${idx + 1}`;
    slideshow.appendChild(img);
  });

  if (slides.length > 1) {
    let slideIdx = 0;
    setInterval(() => {
      const imgs = slideshow.querySelectorAll(".hero-slide-img");
      if (imgs.length < 2) return;
      imgs[slideIdx].classList.remove("is-active");
      slideIdx = (slideIdx + 1) % imgs.length;
      imgs[slideIdx].classList.add("is-active");
    }, 5200);
  }

  // Opening Salam
  $("arabic-salam").textContent = cfg.greeting.arabicSalam;
  $("opening-text").textContent = cfg.greeting.openingText;

  // Mempelai
  const { groom, bride } = cfg.couple;
  $("groom-role-label").textContent = groom.roleLabel;
  $("groom-photo").src = groom.photo;
  $("groom-nickname").textContent = groom.nickname;
  $("groom-fullname").textContent = groom.fullName;
  $("groom-parents").textContent = groom.parents;
  $("groom-address").textContent = groom.address;
  if (groom.instagramHandle && groom.instagramUrl) {
    $("groom-ig-handle").textContent = `@${groom.instagramHandle}`;
    $("groom-ig-link").href = groom.instagramUrl;
    $("groom-ig-link").hidden = false;
  } else {
    $("groom-ig-link").hidden = true;
  }

  $("bride-role-label").textContent = bride.roleLabel;
  $("bride-photo").src = bride.photo;
  $("bride-nickname").textContent = bride.nickname;
  $("bride-fullname").textContent = bride.fullName;
  $("bride-parents").textContent = bride.parents;
  $("bride-address").textContent = bride.address;
  if (bride.instagramHandle && bride.instagramUrl) {
    $("bride-ig-handle").textContent = `@${bride.instagramHandle}`;
    $("bride-ig-link").href = bride.instagramUrl;
    $("bride-ig-link").hidden = false;
  } else {
    $("bride-ig-link").hidden = true;
  }

  // Save The Date & Ayat
  $("quote-heading-top").textContent = cfg.quote.headingTop;
  $("quote-heading-bottom").textContent = cfg.quote.headingBottom;
  $("verse-arabic").textContent = cfg.quote.arabicVerse;
  $("verse-translation").textContent = cfg.quote.translation;
  $("verse-source").textContent = cfg.quote.source;
  $("save-photo-back").src = cfg.media.saveDatePhotoBack;
  $("save-photo-front").src = cfg.media.saveDatePhotoFront;

  // Events
  renderEvents();
  $("events-closing-note").textContent = cfg.events.closingNote;
  $("map-venue-label").textContent = cfg.events.primaryMapLabel;
  $("map-direct-link").href = cfg.events.primaryMapUrl;
  $("event-map-iframe").src = cfg.events.mapEmbedUrl;

  // Gifts
  $("gifts-intro").textContent = cfg.gifts.intro;
  $("gifts-toggle-note").textContent = cfg.gifts.toggleNote;
  $("gifts-protocol-notice").textContent = cfg.gifts.protocolNotice;
  renderBankCards();

  // RSVP & Guestbook
  $("rsvp-heading").textContent = cfg.rsvp.heading;
  if (guestCtx.hasPersonalizedName) {
    $("rsvp-name").value = guestCtx.guestName;
  }
  renderCustomRsvpFields();

  // Gallery & Video
  renderVideo();
  renderGallery();

  // Closing
  $("closing-photo").src = cfg.media.closingPhoto;
  $("closing-couple-title").textContent = cfg.couple.displayTitle;
  $("closing-thanks-title").textContent = cfg.closing.thankYouTitle;
  $("closing-subtitle").textContent = cfg.closing.subtitle;
  $("closing-credit").textContent = cfg.closing.credit;

  // QR Modal guest label
  $("qr-guest-name").textContent = guestCtx.guestName;
}

function renderEvents() {
  const container = $("events-list");
  container.textContent = "";

  INVITATION_CONFIG.events.items.forEach((ev) => {
    const block = createEl("article", "event-block reveal");
    block.appendChild(createEl("h3", "event-title", ev.title));
    block.appendChild(createEl("p", "event-meta", ev.date));
    block.appendChild(createEl("p", "event-meta", ev.time));
    block.appendChild(createEl("p", "event-venue", ev.venue));

    const actions = createEl("div", "event-actions");

    if (ev.mapsUrl) {
      const mapLink = createEl("a", "event-map-link", "Maps Lokasi Acara");
      mapLink.href = ev.mapsUrl;
      mapLink.target = "_blank";
      mapLink.rel = "noopener noreferrer";
      actions.appendChild(mapLink);
    }

    const calUrl = buildGoogleCalendarUrl(ev);
    if (calUrl) {
      const calLink = createEl("a", "event-cal-link", "+ Simpan Kalender");
      calLink.href = calUrl;
      calLink.target = "_blank";
      calLink.rel = "noopener noreferrer";
      actions.appendChild(calLink);
    }

    if (actions.childElementCount > 0) {
      block.appendChild(actions);
    }
    container.appendChild(block);
  });
}

function renderBankCards() {
  const container = $("bank-cards-list");
  container.textContent = "";

  INVITATION_CONFIG.gifts.accounts.forEach((acc) => {
    const card = createEl("article", "atm-card reveal");

    const top = createEl("div", "atm-card-top");
    const chipSvg = createSvgElement(
      "0 0 40 30",
      '<rect x="1" y="1" width="38" height="28" rx="5" fill="#d8b566" stroke="#a68132" stroke-width="1.2"/><line x1="1" y1="10" x2="39" y2="10" stroke="#a68132" stroke-width="1"/><line x1="1" y1="20" x2="39" y2="20" stroke="#a68132" stroke-width="1"/><line x1="13" y1="1" x2="13" y2="29" stroke="#a68132" stroke-width="1"/><line x1="27" y1="1" x2="27" y2="29" stroke="#a68132" stroke-width="1"/>',
      "atm-chip"
    );
    const bankBadge = createEl("span", "atm-bank-badge", acc.bankCode);
    bankBadge.style.color = acc.accent || "#1d1c19";

    top.appendChild(chipSvg);
    top.appendChild(bankBadge);

    const accNum = createEl("p", "atm-account-number", acc.accountNumber);

    const bottom = createEl("div", "atm-card-bottom");
    bottom.appendChild(createEl("p", "atm-holder", acc.accountHolder));

    const copyBtn = createEl("button", "btn-copy-account", "Copy");
    copyBtn.type = "button";
    copyBtn.setAttribute(
      "aria-label",
      `Salin nomor rekening ${acc.bankName} ${acc.accountNumber}`
    );
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(acc.accountNumber);
      if (ok) {
        copyBtn.textContent = "Tersalin!";
        copyBtn.classList.add("is-copied");
        showToast(`Nomor rekening ${acc.bankCode} disalin`);
        setTimeout(() => {
          copyBtn.textContent = "Copy";
          copyBtn.classList.remove("is-copied");
        }, 2000);
      }
    });

    bottom.appendChild(copyBtn);
    card.appendChild(top);
    card.appendChild(accNum);
    card.appendChild(bottom);
    container.appendChild(card);
  });
}

function renderCustomRsvpFields() {
  const container = $("rsvp-custom-fields");
  container.textContent = "";

  INVITATION_CONFIG.rsvp.customFields.forEach((field) => {
    const group = createEl("div", "form-group");
    const label = createEl("label", "", field.label);
    const inputId = `rsvp-custom-${field.id}`;
    label.setAttribute("for", inputId);
    group.appendChild(label);

    if (field.type === "select") {
      const select = createEl("select");
      select.id = inputId;
      select.name = field.id;
      (field.options || []).forEach((opt, idx) => {
        const optionEl = createEl("option", "", opt);
        optionEl.value = idx === 0 ? "" : opt;
        select.appendChild(optionEl);
      });
      group.appendChild(select);
    } else {
      const input = createEl("input");
      input.id = inputId;
      input.name = field.id;
      input.type = "text";
      input.placeholder = field.placeholder || "";
      group.appendChild(input);
    }

    container.appendChild(group);
  });
}

function renderVideo() {
  const videoCard = $("video-card");
  const container = $("video-embed-container");
  container.textContent = "";

  const embedUrl = (INVITATION_CONFIG.media.youtubeEmbedUrl || "").trim();
  if (!embedUrl) {
    if (videoCard) videoCard.hidden = true;
    return;
  }

  if (videoCard) videoCard.hidden = false;
  $("video-caption").textContent = INVITATION_CONFIG.media.videoCaption;

  const iframe = createEl("iframe");
  iframe.src = embedUrl;
  iframe.title = INVITATION_CONFIG.media.videoCaption;
  iframe.loading = "lazy";
  iframe.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
  iframe.allowFullscreen = true;
  container.appendChild(iframe);
}

function renderGallery() {
  const slidesEl = $("gallery-slides");
  const thumbsEl = $("gallery-thumbs");
  const captionEl = $("gallery-active-caption");
  const counterEl = $("gallery-counter");
  const playBtn = $("gallery-play-toggle");
  const stageEl = document.querySelector(".gallery-stage");
  const items = INVITATION_CONFIG.gallery;

  if (!slidesEl || !thumbsEl) return;
  slidesEl.textContent = "";
  thumbsEl.textContent = "";

  if (!items.length) {
    const section = $("galeri");
    if (section) section.hidden = true;
    return;
  }

  const prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  galleryAutoPlaying = !prefersReduced;

  items.forEach((item, index) => {
    const slideBtn = createEl(
      "button",
      `gallery-slide${index === 0 ? " is-active" : ""}`
    );
    slideBtn.type = "button";
    slideBtn.setAttribute("aria-label", `Perbesar foto: ${item.caption}`);
    const slideImg = createEl("img");
    slideImg.src = item.src;
    slideImg.alt = item.caption;
    slideImg.loading = index < 2 ? "eager" : "lazy";
    slideBtn.appendChild(slideImg);
    slideBtn.addEventListener("click", () => openLightbox(index));
    slidesEl.appendChild(slideBtn);

    const thumbBtn = createEl(
      "button",
      `gallery-thumb${index === 0 ? " is-active" : ""}`
    );
    thumbBtn.type = "button";
    thumbBtn.setAttribute("aria-label", `Tampilkan foto ${index + 1}: ${item.caption}`);
    const thumbImg = createEl("img");
    thumbImg.src = item.src;
    thumbImg.alt = "";
    thumbImg.loading = "lazy";
    thumbBtn.appendChild(thumbImg);
    thumbBtn.addEventListener("click", () => {
      goToSlide(index);
      restartAutoSlide();
    });
    thumbsEl.appendChild(thumbBtn);
  });

  const goToSlide = (targetIdx) => {
    galleryIndex = (targetIdx + items.length) % items.length;
    const slideNodes = slidesEl.querySelectorAll(".gallery-slide");
    const thumbNodes = thumbsEl.querySelectorAll(".gallery-thumb");

    slideNodes.forEach((node, i) =>
      node.classList.toggle("is-active", i === galleryIndex)
    );
    thumbNodes.forEach((node, i) => {
      const isCurrent = i === galleryIndex;
      node.classList.toggle("is-active", isCurrent);
      node.setAttribute("aria-current", isCurrent ? "true" : "false");
    });

    const activeThumb = thumbNodes[galleryIndex];
    if (activeThumb) {
      const targetLeft =
        activeThumb.offsetLeft -
        thumbsEl.clientWidth / 2 +
        activeThumb.clientWidth / 2;
      thumbsEl.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    }

    captionEl.textContent = items[galleryIndex].caption;
    counterEl.textContent = `${galleryIndex + 1} / ${items.length}`;
  };

  const stopAutoSlide = () => {
    if (galleryTimer) {
      clearInterval(galleryTimer);
      galleryTimer = null;
    }
  };

  const startAutoSlide = () => {
    stopAutoSlide();
    if (!galleryAutoPlaying || items.length < 2) return;
    galleryTimer = setInterval(() => {
      if ($("lightbox-dialog")?.open) return;
      goToSlide(galleryIndex + 1);
    }, 3600);
  };

  const restartAutoSlide = () => {
    if (galleryAutoPlaying) startAutoSlide();
  };

  const syncPlayButton = () => {
    if (!playBtn) return;
    playBtn.textContent = galleryAutoPlaying ? "Jeda" : "Putar";
    playBtn.setAttribute("aria-pressed", String(galleryAutoPlaying));
  };

  $("gallery-prev-btn")?.addEventListener("click", () => {
    goToSlide(galleryIndex - 1);
    restartAutoSlide();
  });

  $("gallery-next-btn")?.addEventListener("click", () => {
    goToSlide(galleryIndex + 1);
    restartAutoSlide();
  });

  playBtn?.addEventListener("click", () => {
    galleryAutoPlaying = !galleryAutoPlaying;
    syncPlayButton();
    if (galleryAutoPlaying) {
      startAutoSlide();
    } else {
      stopAutoSlide();
    }
  });

  if (stageEl) {
    let touchStartX = 0;
    stageEl.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.changedTouches[0]?.clientX || 0;
      },
      { passive: true }
    );
    stageEl.addEventListener(
      "touchend",
      (e) => {
        const touchEndX = e.changedTouches[0]?.clientX || 0;
        const dx = touchEndX - touchStartX;
        if (Math.abs(dx) > 36) {
          goToSlide(dx < 0 ? galleryIndex + 1 : galleryIndex - 1);
          restartAutoSlide();
        }
      },
      { passive: true }
    );
  }

  goToSlide(0);
  syncPlayButton();
  startAutoSlide();
}

/* ==========================================================================
   COUNTDOWN TIMER
   ========================================================================== */

function startCountdown() {
  const targetMs = new Date(INVITATION_CONFIG.couple.weddingDateIso).getTime();

  const update = () => {
    const now = Date.now();
    const diff = targetMs - now;
    if (Number.isNaN(targetMs) || diff <= 0) {
      $("cd-days").textContent = "00";
      $("cd-hours").textContent = "00";
      $("cd-minutes").textContent = "00";
      $("cd-seconds").textContent = "00";
      const statusEl = $("countdown-status");
      statusEl.textContent = "Hari Bahagia Telah Tiba";
      statusEl.hidden = false;
      return false;
    }

    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;

    $("cd-days").textContent = String(days).padStart(2, "0");
    $("cd-hours").textContent = String(hours).padStart(2, "0");
    $("cd-minutes").textContent = String(minutes).padStart(2, "0");
    $("cd-seconds").textContent = String(seconds).padStart(2, "0");
    return true;
  };

  if (update()) {
    const timer = setInterval(() => {
      if (!update()) clearInterval(timer);
    }, 1000);
  }
}

/* ==========================================================================
   GUESTBOOK & RSVP
   ========================================================================== */

function renderWishes() {
  const listEl = $("wishes-list");
  listEl.textContent = "";

  const stats = computeWishStats(activeWishes);
  $("stat-total-wishes").textContent = String(stats.totalWishes);
  $("stat-total-attending").textContent = String(stats.totalAttendingPeople);

  const filtered =
    activeFilter === "all"
      ? activeWishes
      : activeWishes.filter((w) => w.attendance === activeFilter);

  if (!filtered.length) {
    listEl.appendChild(
      createEl("p", "wishes-empty", "Belum ada ucapan pada kategori ini.")
    );
    return;
  }

  filtered.forEach((wish) => {
    const item = createEl(
      "article",
      `wish-item${wish.isPinned ? " wish-item--pinned" : ""}`
    );

    const head = createEl("div", "wish-item-head");
    const authorWrap = createEl("div", "wish-author-wrap");
    authorWrap.appendChild(createEl("h3", "wish-author", wish.name));
    if (wish.isPinned) {
      authorWrap.appendChild(createEl("span", "wish-pin-badge", "Disematkan"));
    }
    head.appendChild(authorWrap);

    const badgeClass =
      wish.attendance === "Hadir"
        ? "wish-badge--hadir"
        : wish.attendance === "Tidak Hadir"
        ? "wish-badge--tidak"
        : "wish-badge--ragu";
    const badgeLabel =
      wish.attendance === "Hadir" && wish.guestsCount > 1
        ? `${wish.attendance} (${wish.guestsCount})`
        : wish.attendance;
    head.appendChild(createEl("span", `wish-badge ${badgeClass}`, badgeLabel));

    const metaParts = [formatWishDate(wish.createdAt)];
    if (wish.relation) metaParts.push(wish.relation);
    const meta = createEl("p", "wish-meta", metaParts.filter(Boolean).join(" • "));

    const body = createEl("p", "wish-text", wish.message);

    item.appendChild(head);
    item.appendChild(meta);
    item.appendChild(body);

    if (wish.adminReply) {
      const replyBox = createEl("div", "wish-admin-reply");
      replyBox.appendChild(
        createEl("p", "wish-admin-reply-label", "Balasan Mempelai")
      );
      replyBox.appendChild(createEl("p", "wish-admin-reply-text", wish.adminReply));
      item.appendChild(replyBox);
    }

    listEl.appendChild(item);
  });
}

async function initGuestbook() {
  try {
    activeWishes = await listWishes();
    renderWishes();
  } catch (err) {
    activeWishes = [];
    const listEl = $("wishes-list");
    listEl.textContent = "";
    listEl.appendChild(
      createEl(
        "p",
        "wishes-empty",
        `Ucapan belum dapat dimuat dari database: ${err.message}`
      )
    );
  }

  const attendanceEl = $("rsvp-attendance");
  const guestsGroup = $("guests-count-group");
  const guestsSelect = $("rsvp-guests");

  attendanceEl.addEventListener("change", () => {
    const isAbsent = attendanceEl.value === "Tidak Hadir";
    guestsSelect.disabled = isAbsent;
    guestsGroup.style.opacity = isAbsent ? "0.5" : "1";
  });

  document.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document
        .querySelectorAll(".filter-chip")
        .forEach((c) => c.classList.remove("is-active"));
      chip.classList.add("is-active");
      activeFilter = chip.dataset.filter || "all";
      renderWishes();
    });
  });

  const form = $("rsvp-form");
  const feedback = $("rsvp-form-feedback");
  const submitBtn = $("rsvp-submit-btn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    feedback.hidden = true;

    const name = $("rsvp-name").value.trim();
    const message = $("rsvp-message").value.trim();
    const attendance = $("rsvp-attendance").value;
    const guestsCount = Number($("rsvp-guests").value) || 1;
    const relationEl = $("rsvp-custom-relation");
    const relation = relationEl ? relationEl.value : "";

    if (!name || !message || !attendance) {
      feedback.textContent =
        "Mohon lengkapi Nama, Ucapan & Doa, serta status Kehadiran.";
      feedback.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Mengirim...";

    try {
      await createWish({
        name,
        message,
        attendance,
        guestsCount,
        relation,
      });
      activeWishes = await listWishes();
      activeFilter = "all";
      document
        .querySelectorAll(".filter-chip")
        .forEach((c) =>
          c.classList.toggle("is-active", c.dataset.filter === "all")
        );
      renderWishes();
      $("rsvp-message").value = "";
      showToast("Terima kasih! Ucapan Anda telah tersimpan.");
    } catch (err) {
      feedback.textContent = err.message || "Gagal menyimpan ucapan.";
      feedback.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Kirim Ucapan";
    }
  });
}

/* ==========================================================================
   MODALS, LIGHTBOX & FLOATING NAV
   ========================================================================== */

function openLightbox(index) {
  const gallery = INVITATION_CONFIG.gallery;
  if (!gallery.length) return;
  lightboxIndex = (index + gallery.length) % gallery.length;
  const current = gallery[lightboxIndex];
  $("lightbox-img").src = current.src;
  $("lightbox-img").alt = current.caption;
  $("lightbox-caption").textContent = current.caption;

  const dialog = $("lightbox-dialog");
  if (!dialog.open) dialog.showModal();
}

function stopAutoScroll() {
  if (!autoScrollActive) return;
  autoScrollActive = false;
  if (autoScrollRaf) {
    cancelAnimationFrame(autoScrollRaf);
    autoScrollRaf = null;
  }
  const btn = $("btn-autoscroll");
  btn.classList.remove("is-active");
  btn.setAttribute("aria-pressed", "false");
  $("autoscroll-tooltip").hidden = true;
}

function startAutoScroll() {
  if (autoScrollActive) return;
  autoScrollActive = true;
  const btn = $("btn-autoscroll");
  btn.classList.add("is-active");
  btn.setAttribute("aria-pressed", "true");
  $("autoscroll-tooltip").hidden = false;

  let lastTime = performance.now();
  const speedPxPerSec = 42;

  const step = (now) => {
    if (!autoScrollActive) return;
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    window.scrollBy(0, speedPxPerSec * dt);

    const reachedBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 4;
    if (reachedBottom) {
      stopAutoScroll();
      return;
    }
    autoScrollRaf = requestAnimationFrame(step);
  };

  autoScrollRaf = requestAnimationFrame(step);
}

function setupControls(guestCtx) {
  // Toggle daftar rekening
  const toggleBtn = $("toggle-accounts-btn");
  const accountsBox = $("accounts-container");
  toggleBtn.addEventListener("click", () => {
    const isHidden = accountsBox.hidden;
    accountsBox.hidden = !isHidden;
    toggleBtn.setAttribute("aria-expanded", String(isHidden));
    toggleBtn.textContent = isHidden
      ? "Sembunyikan Daftar Rekening"
      : "Tampilkan Daftar Rekening";
  });

  // Close dialogs via button or backdrop click
  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dialog = $(btn.dataset.closeDialog);
      if (dialog && dialog.open) dialog.close();
    });
  });

  document.querySelectorAll("dialog.modal-dialog").forEach((dialog) => {
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  });

  // Lightbox prev/next + keyboard
  $("lightbox-prev").addEventListener("click", () =>
    openLightbox(lightboxIndex - 1)
  );
  $("lightbox-next").addEventListener("click", () =>
    openLightbox(lightboxIndex + 1)
  );
  document.addEventListener("keydown", (e) => {
    if (!$("lightbox-dialog").open) return;
    if (e.key === "ArrowLeft") openLightbox(lightboxIndex - 1);
    if (e.key === "ArrowRight") openLightbox(lightboxIndex + 1);
  });

  // Bottom navigation scroll anchors
  document.querySelectorAll(".nav-icon-btn[data-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopAutoScroll();
      const targetEl = $(btn.dataset.target);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // QR Code modal
  $("btn-qrcode").addEventListener("click", () => {
    stopAutoScroll();
    const qrPayload = window.location.href;
    renderQrToCanvas($("guest-qr-canvas"), qrPayload, { size: 220 });
    $("qr-dialog").showModal();
  });

  $("download-qr-btn").addEventListener("click", () => {
    const canvas = $("guest-qr-canvas");
    const link = document.createElement("a");
    const slug = guestCtx.guestName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    link.download = `qr-undangan-${slug || "tamu"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("QR Code tamu berhasil diunduh");
  });

  // Auto scroll button & manual interrupt detection
  $("btn-autoscroll").addEventListener("click", () => {
    if (autoScrollActive) {
      stopAutoScroll();
    } else {
      startAutoScroll();
    }
  });

  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((evtName) => {
    window.addEventListener(
      evtName,
      (e) => {
        if (!autoScrollActive) return;
        if (e.target && e.target.closest("#btn-autoscroll")) return;
        stopAutoScroll();
      },
      { passive: true }
    );
  });

  // Music toggle
  const musicBtn = $("btn-music");
  audioPlayer.setOnChange((playing) => {
    musicBtn.classList.toggle("is-active", playing);
    musicBtn.classList.toggle("is-spinning", playing);
    musicBtn.setAttribute("aria-pressed", String(playing));
  });

  musicBtn.addEventListener("click", () => {
    audioPlayer.toggle();
  });
}

function setupRevealObserver() {
  const revealNodes = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    revealNodes.forEach((node) => node.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.06, rootMargin: "0px 0px -16px 0px" }
  );

  revealNodes.forEach((node) => observer.observe(node));
}

function setupCoverFlow() {
  const cover = $("cover-screen");
  const openInvitation = async ({ withAudio = true, instant = false } = {}) => {
    if (instant) {
      cover.hidden = true;
    } else {
      cover.classList.add("is-dismissed");
      setTimeout(() => {
        cover.hidden = true;
      }, 700);
    }

    document.body.classList.remove("is-locked");
    $("invitation-main").setAttribute("aria-hidden", "false");
    $("bottom-nav").hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" });

    // Pastikan elemen di atas langsung muncul
    document
      .querySelectorAll("#home .reveal, .section-salam .reveal")
      .forEach((el) => el.classList.add("is-visible"));

    if (withAudio) {
      await audioPlayer.play();
    }
  };

  $("open-invitation-btn").addEventListener("click", () =>
    openInvitation({ withAudio: true, instant: false })
  );

  const params = new URLSearchParams(window.location.search);
  if (params.get("open") === "1") {
    openInvitation({ withAudio: false, instant: true });
  }
}

/* ==========================================================================
   BOOT
   ========================================================================== */

async function bootstrap() {
  if (new URLSearchParams(window.location.search).get("open") === "1") {
    $("cover-screen").hidden = true;
    document.body.classList.remove("is-locked");
  }
  const guestCtx = await resolveGuestContext();
  populateInvitationContent(guestCtx);
  startCountdown();
  await initGuestbook();
  setupControls(guestCtx);
  setupRevealObserver();
  setupCoverFlow();
}

bootstrap().catch((err) => {
  console.error("Gagal menginisialisasi undangan:", err);
});
