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

function getRundownIconSvg(iconName) {
  switch (iconName) {
    case "rings":
      return createSvgElement(
        "0 0 24 24",
        '<circle cx="9" cy="13" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="15" cy="13" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 5l1.2 1.8L12 8.5l-1.2-1.7L12 5z" fill="currentColor"/>',
        "timeline-icon"
      );
    case "music":
      return createSvgElement(
        "0 0 24 24",
        '<path d="M9 18V5l12-2v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
        "timeline-icon"
      );
    case "cheers":
      return createSvgElement(
        "0 0 24 24",
        '<path d="M8 21h8M12 15v6M6 3h12l-1.5 7a4.5 4.5 0 0 1-9 0L6 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        "timeline-icon"
      );
    case "welcome":
    default:
      return createSvgElement(
        "0 0 24 24",
        '<path d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 5.65-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        "timeline-icon"
      );
  }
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
  $("groom-ig-handle").textContent = `@${groom.instagramHandle}`;
  $("groom-ig-link").href = groom.instagramUrl;

  $("bride-role-label").textContent = bride.roleLabel;
  $("bride-photo").src = bride.photo;
  $("bride-nickname").textContent = bride.nickname;
  $("bride-fullname").textContent = bride.fullName;
  $("bride-parents").textContent = bride.parents;
  $("bride-address").textContent = bride.address;
  $("bride-ig-handle").textContent = `@${bride.instagramHandle}`;
  $("bride-ig-link").href = bride.instagramUrl;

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

  // Stories & Rundown
  renderStories();
  renderRundown();

  // Gifts
  $("gifts-intro").textContent = cfg.gifts.intro;
  $("gifts-toggle-note").textContent = cfg.gifts.toggleNote;
  $("gifts-protocol-notice").textContent = cfg.gifts.protocolNotice;
  renderBankCards();
  renderPhysicalGiftModal();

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

    const mapLink = createEl("a", "event-map-link", "Maps Lokasi Acara");
    mapLink.href = ev.mapsUrl;
    mapLink.target = "_blank";
    mapLink.rel = "noopener noreferrer";
    actions.appendChild(mapLink);

    const calUrl = buildGoogleCalendarUrl(ev);
    if (calUrl) {
      const calLink = createEl("a", "event-cal-link", "+ Simpan Kalender");
      calLink.href = calUrl;
      calLink.target = "_blank";
      calLink.rel = "noopener noreferrer";
      actions.appendChild(calLink);
    }

    block.appendChild(actions);
    container.appendChild(block);
  });
}

function renderStories() {
  const container = $("story-cards");
  container.textContent = "";

  INVITATION_CONFIG.stories.forEach((story) => {
    const card = createEl("article", "story-card reveal");

    const media = createEl("div", "story-card-media");
    const img = createEl("img");
    img.src = story.image;
    img.alt = story.title;
    img.loading = "lazy";
    media.appendChild(img);
    if (story.year) {
      media.appendChild(createEl("span", "story-year-badge", story.year));
    }

    card.appendChild(media);
    card.appendChild(createEl("h3", "story-card-title", story.title));
    card.appendChild(createEl("p", "story-card-text", story.text));
    container.appendChild(card);
  });
}

function renderRundown() {
  const container = $("rundown-timeline");
  container.textContent = "";

  INVITATION_CONFIG.rundown.forEach((item, index) => {
    const row = createEl("div", "timeline-row reveal");
    const isEven = index % 2 === 0;

    const infoCol = createEl(
      "div",
      isEven ? "timeline-col--left" : "timeline-col--right"
    );
    infoCol.appendChild(createEl("h3", "timeline-event-title", item.title));
    infoCol.appendChild(createEl("p", "timeline-event-desc", item.description));

    const timeCol = createEl(
      "div",
      isEven ? "timeline-col--right" : "timeline-col--left"
    );
    const timeBox = createEl("div", "timeline-time-box");
    const timeLabel = createEl("span", "timeline-time-label", item.time);
    const iconSvg = getRundownIconSvg(item.icon);

    if (isEven) {
      timeBox.appendChild(timeLabel);
      timeBox.appendChild(iconSvg);
    } else {
      timeBox.appendChild(iconSvg);
      timeBox.appendChild(timeLabel);
    }
    timeCol.appendChild(timeBox);

    if (isEven) {
      row.appendChild(infoCol);
      row.appendChild(timeCol);
    } else {
      row.appendChild(timeCol);
      row.appendChild(infoCol);
    }

    row.appendChild(createEl("span", "timeline-dot"));
    container.appendChild(row);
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

function renderPhysicalGiftModal() {
  const gift = INVITATION_CONFIG.gifts.physicalGift;
  $("gift-recipient").textContent = gift.recipient;
  $("gift-address").textContent = gift.address;

  const list = $("gift-wishlist");
  list.textContent = "";
  gift.wishlist.forEach((item) => {
    list.appendChild(createEl("li", "", item));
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
  const container = $("video-embed-container");
  container.textContent = "";
  $("video-caption").textContent = INVITATION_CONFIG.media.videoCaption;

  const embedUrl = (INVITATION_CONFIG.media.youtubeEmbedUrl || "").trim();
  if (embedUrl) {
    const iframe = createEl("iframe");
    iframe.src = embedUrl;
    iframe.title = INVITATION_CONFIG.media.videoCaption;
    iframe.loading = "lazy";
    iframe.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    container.appendChild(iframe);
    return;
  }

  const placeholder = createEl("div", "video-placeholder");
  placeholder.style.backgroundImage = `url('${INVITATION_CONFIG.media.saveDatePhotoBack}')`;
  const inner = createEl("div", "video-placeholder-inner");
  const playCircle = createEl("div", "video-play-circle");
  playCircle.appendChild(
    createSvgElement(
      "0 0 24 24",
      '<polygon points="8,5 19,12 8,19" fill="currentColor"/>'
    )
  );
  inner.appendChild(playCircle);
  inner.appendChild(
    createEl(
      "p",
      "",
      "Tambahkan link embed YouTube di js/config.js untuk menampilkan video prewedding."
    )
  );
  placeholder.appendChild(inner);
  container.appendChild(placeholder);
}

function renderGallery() {
  const grid = $("gallery-grid");
  grid.textContent = "";

  INVITATION_CONFIG.gallery.forEach((item, index) => {
    const btn = createEl("button", "gallery-tile");
    btn.type = "button";
    btn.setAttribute("aria-label", `Perbesar foto: ${item.caption}`);
    const img = createEl("img");
    img.src = item.src;
    img.alt = item.caption;
    img.loading = "lazy";
    btn.appendChild(img);
    btn.addEventListener("click", () => openLightbox(index));
    grid.appendChild(btn);
  });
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

  // Physical gift modal
  $("open-physical-gift-btn").addEventListener("click", () => {
    $("gift-dialog").showModal();
  });

  $("copy-address-btn").addEventListener("click", async () => {
    const ok = await copyText(INVITATION_CONFIG.gifts.physicalGift.address);
    if (ok) showToast("Alamat pengiriman berhasil disalin");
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
