import { INVITATION_CONFIG } from "./config.js";
import {
  getDatabaseConfig,
  saveDatabaseOverride,
  testSupabaseConnection,
  verifyAdminPassword,
  adminListWishes,
  adminUpdateWish,
  adminDeleteWish,
  adminListGuests,
  adminUpsertGuest,
  adminDeleteGuest,
  computeWishStats,
} from "./store.js";

const $ = (id) => document.getElementById(id);
const SESSION_PW_KEY = "undangan_admin_session_pw_v1";

let currentPassword = "";
let wishesCache = [];
let guestsCache = [];
let editingWishId = null;
let replyingWishId = null;
let pendingDeleteAction = null;
let toastTimer = null;

function showToast(msg) {
  const el = $("admin-toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2600);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  ta.remove();
  return ok;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/* ==========================================================================
   DATABASE STATUS & SNIPPET
   ========================================================================== */

function updateDbStatusUi() {
  const db = getDatabaseConfig();
  const pill = $("db-status-pill");
  const text = $("db-status-text");

  if (db.mode === "supabase") {
    pill.classList.add("db-pill--live");
    text.textContent = "Terhubung ke Database Supabase";
  } else {
    pill.classList.remove("db-pill--live");
    text.textContent = "Mode Lokal (localStorage)";
  }

  $("db-supabase-url").value = db.supabaseUrl || "";
  $("db-supabase-key").value = db.supabaseAnonKey || "";

  const snippet = [
    "  storage: {",
    `    mode: "${db.supabaseUrl && db.supabaseAnonKey ? "supabase" : "local"}",`,
    `    supabaseUrl: "${db.supabaseUrl || "https://PROJECT_ID.supabase.co"}",`,
    `    supabaseAnonKey: "${db.supabaseAnonKey || "PASTE_ANON_PUBLIC_KEY_DI_SINI"}",`,
    `    storageKeyWishes: "undangan_nikah_wishes_v1",`,
    `    storageKeyGuests: "undangan_nikah_guests_v1",`,
    `    storageKeyDbOverride: "undangan_nikah_db_override_v1",`,
    "  },",
  ].join("\n");
  $("config-snippet-box").textContent = snippet;
}

/* ==========================================================================
   RENDER WISHES & STATS
   ========================================================================== */

function renderStats() {
  const s = computeWishStats(wishesCache);
  $("stat-total-wishes").textContent = String(s.totalWishes);
  $("stat-attending-people").textContent = String(s.totalAttendingPeople);
  $("stat-maybe-absent").textContent = String(s.totalMaybe + s.totalNotAttending);
  $("stat-pinned").textContent = String(s.totalPinned);
  $("stat-hidden").textContent = String(s.totalHidden);
}

function renderWishes() {
  renderStats();
  const container = $("admin-wishes-list");
  container.textContent = "";

  const q = $("wish-search-input").value.trim().toLowerCase();
  const filter = $("wish-filter-select").value;

  const filtered = wishesCache.filter((w) => {
    if (filter === "pinned" && !w.isPinned) return false;
    if (filter === "hidden" && !w.isHidden) return false;
    if (
      ["Hadir", "Masih Ragu", "Tidak Hadir"].includes(filter) &&
      w.attendance !== filter
    ) {
      return false;
    }
    if (q) {
      const hay = `${w.name} ${w.message} ${w.relation}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    container.appendChild(
      createEl("p", "wish-meta", "Tidak ada data ucapan yang cocok.")
    );
    return;
  }

  filtered.forEach((wish) => {
    const card = createEl(
      "article",
      `admin-wish-card${wish.isPinned ? " is-pinned" : ""}${
        wish.isHidden ? " is-hidden-item" : ""
      }`
    );

    const top = createEl("div", "wish-top");
    const titleGroup = createEl("div", "wish-title-group");
    titleGroup.appendChild(createEl("h3", "wish-name", wish.name));

    const attClass =
      wish.attendance === "Hadir"
        ? "badge-hadir"
        : wish.attendance === "Tidak Hadir"
        ? "badge-tidak"
        : "badge-ragu";
    const attText =
      wish.attendance === "Hadir" && wish.guestsCount > 0
        ? `${wish.attendance} (${wish.guestsCount} org)`
        : wish.attendance;
    titleGroup.appendChild(createEl("span", `badge ${attClass}`, attText));

    if (wish.isPinned) {
      titleGroup.appendChild(createEl("span", "badge badge-pin", "Di-Pin"));
    }
    if (wish.isHidden) {
      titleGroup.appendChild(
        createEl("span", "badge badge-hidden", "Disembunyikan")
      );
    }

    top.appendChild(titleGroup);

    const metaParts = [formatDate(wish.createdAt)];
    if (wish.relation) metaParts.push(wish.relation);
    const meta = createEl("p", "wish-meta", metaParts.filter(Boolean).join(" • "));
    const msg = createEl("p", "wish-message", wish.message);

    card.appendChild(top);
    card.appendChild(meta);
    card.appendChild(msg);

    if (wish.adminReply) {
      const reply = createEl("div", "wish-reply-preview");
      reply.appendChild(createEl("strong", "", "Balasan Mempelai: "));
      reply.appendChild(document.createTextNode(wish.adminReply));
      card.appendChild(reply);
    }

    const actions = createEl("div", "wish-actions");

    const pinBtn = createEl(
      "button",
      `btn btn-sm ${wish.isPinned ? "btn-pin-active" : "btn-outline"}`,
      wish.isPinned ? "Lepas Pin" : "Pin ke Atas"
    );
    pinBtn.type = "button";
    pinBtn.addEventListener("click", () => handleTogglePin(wish));

    const replyBtn = createEl(
      "button",
      "btn btn-sm btn-outline",
      wish.adminReply ? "Edit Balasan" : "Balas"
    );
    replyBtn.type = "button";
    replyBtn.addEventListener("click", () => openReplyModal(wish));

    const editBtn = createEl("button", "btn btn-sm btn-outline", "Edit");
    editBtn.type = "button";
    editBtn.addEventListener("click", () => openEditModal(wish));

    const hideBtn = createEl(
      "button",
      "btn btn-sm btn-outline",
      wish.isHidden ? "Tampilkan" : "Sembunyikan"
    );
    hideBtn.type = "button";
    hideBtn.addEventListener("click", () => handleToggleHidden(wish));

    const delBtn = createEl("button", "btn btn-sm btn-danger", "Hapus");
    delBtn.type = "button";
    delBtn.addEventListener("click", () => openDeleteWishModal(wish));

    actions.appendChild(pinBtn);
    actions.appendChild(replyBtn);
    actions.appendChild(editBtn);
    actions.appendChild(hideBtn);
    actions.appendChild(delBtn);

    card.appendChild(actions);
    container.appendChild(card);
  });
}

async function handleTogglePin(wish) {
  try {
    await adminUpdateWish(currentPassword, wish.id, {
      isPinned: !wish.isPinned,
    });
    await loadAllAdminData();
    showToast(
      !wish.isPinned
        ? `Ucapan "${wish.name}" di-pin ke atas`
        : `Pin ucapan "${wish.name}" dilepas`
    );
  } catch (err) {
    showToast(err.message || "Gagal memperbarui pin");
  }
}

async function handleToggleHidden(wish) {
  try {
    await adminUpdateWish(currentPassword, wish.id, {
      isHidden: !wish.isHidden,
    });
    await loadAllAdminData();
    showToast(
      !wish.isHidden
        ? `Ucapan "${wish.name}" disembunyikan`
        : `Ucapan "${wish.name}" ditampilkan kembali`
    );
  } catch (err) {
    showToast(err.message || "Gagal memperbarui visibilitas");
  }
}

function openReplyModal(wish) {
  replyingWishId = wish.id;
  $("reply-guest-meta").textContent = `${wish.name}: "${wish.message}"`;
  $("reply-text-input").value = wish.adminReply || "";
  $("reply-dialog").showModal();
}

function openEditModal(wish) {
  editingWishId = wish.id;
  $("edit-wish-name").value = wish.name;
  $("edit-wish-attendance").value = wish.attendance;
  $("edit-wish-guests").value = String(wish.guestsCount ?? 1);
  $("edit-wish-message").value = wish.message;
  $("edit-wish-dialog").showModal();
}

function openDeleteWishModal(wish) {
  $("delete-dialog-text").textContent = `Yakin ingin menghapus ucapan dari "${wish.name}" secara permanen?`;
  pendingDeleteAction = async () => {
    await adminDeleteWish(currentPassword, wish.id);
    await loadAllAdminData();
    showToast(`Ucapan "${wish.name}" berhasil dihapus`);
  };
  $("delete-dialog").showModal();
}

function exportCsv() {
  const headers = [
    "Nama",
    "Kehadiran",
    "Jumlah Tamu",
    "Kategori",
    "Ucapan",
    "Di-Pin",
    "Disembunyikan",
    "Balasan Admin",
    "Waktu",
  ];
  const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const rows = wishesCache.map((w) =>
    [
      w.name,
      w.attendance,
      w.guestsCount,
      w.relation,
      w.message,
      w.isPinned ? "Ya" : "Tidak",
      w.isHidden ? "Ya" : "Tidak",
      w.adminReply,
      w.createdAt,
    ]
      .map(escapeCell)
      .join(",")
  );
  const csv = "\uFEFF" + [headers.map(escapeCell).join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "daftar-kehadiran-ucapan.csv";
  link.click();
  showToast("File CSV kehadiran berhasil diunduh");
}

/* ==========================================================================
   RENDER GUESTS
   ========================================================================== */

function renderGuests() {
  const container = $("admin-guests-list");
  container.textContent = "";

  if (!guestsCache.length) {
    container.appendChild(
      createEl(
        "p",
        "wish-meta",
        "Belum ada tamu terdaftar. Tambahkan di sebelah kiri untuk membuat link ?id=kode-tamu."
      )
    );
    return;
  }

  guestsCache.forEach((guest) => {
    const card = createEl("div", "guest-card");
    const info = createEl("div");
    info.appendChild(createEl("p", "wish-name", guest.name));
    const detail = guest.webMessage
      ? `Kode: ?id=${guest.code} • Pesan: "${guest.webMessage}"`
      : `Kode: ?id=${guest.code}`;
    info.appendChild(createEl("p", "wish-meta", detail));

    const actions = createEl("div", "wish-actions");
    const inviteUrl = new URL("index.html", window.location.href);
    inviteUrl.searchParams.set("id", guest.code);

    const openA = createEl("a", "btn btn-sm btn-outline", "Buka");
    openA.href = inviteUrl.toString();
    openA.target = "_blank";
    openA.rel = "noopener noreferrer";

    const copyBtn = createEl("button", "btn btn-sm btn-outline", "Salin Link");
    copyBtn.type = "button";
    copyBtn.addEventListener("click", async () => {
      if (await copyText(inviteUrl.toString())) {
        showToast(`Link untuk ${guest.name} disalin`);
      }
    });

    const editBtn = createEl("button", "btn btn-sm btn-outline", "Edit");
    editBtn.type = "button";
    editBtn.addEventListener("click", () => {
      $("admin-guest-name").value = guest.name;
      $("admin-guest-code").value = guest.code;
      $("admin-guest-code").dataset.dirty = "1";
      $("admin-guest-message").value = guest.webMessage || "";
    });

    const delBtn = createEl("button", "btn btn-sm btn-danger", "Hapus");
    delBtn.type = "button";
    delBtn.addEventListener("click", () => {
      $("delete-dialog-text").textContent = `Hapus data tamu "${guest.name}" (${guest.code})?`;
      pendingDeleteAction = async () => {
        await adminDeleteGuest(currentPassword, guest.code);
        await loadAllAdminData();
        showToast(`Data tamu "${guest.name}" dihapus`);
      };
      $("delete-dialog").showModal();
    });

    actions.appendChild(openA);
    actions.appendChild(copyBtn);
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    card.appendChild(info);
    card.appendChild(actions);
    container.appendChild(card);
  });
}

/* ==========================================================================
   LOAD & AUTH
   ========================================================================== */

async function loadAllAdminData() {
  updateDbStatusUi();
  const [wishes, guests] = await Promise.all([
    adminListWishes(currentPassword),
    adminListGuests(currentPassword),
  ]);
  wishesCache = wishes;
  guestsCache = guests;
  renderWishes();
  renderGuests();
}

async function enterDashboard(password) {
  const valid = await verifyAdminPassword(password);
  if (!valid) {
    throw new Error("Sandi admin salah. Silakan coba lagi.");
  }

  currentPassword = password;
  sessionStorage.setItem(SESSION_PW_KEY, password);
  $("login-view").hidden = true;
  $("admin-dashboard").hidden = false;
  await loadAllAdminData();
}

function lockDashboard() {
  currentPassword = "";
  sessionStorage.removeItem(SESSION_PW_KEY);
  $("admin-dashboard").hidden = true;
  $("login-view").hidden = false;
  $("admin-password-input").value = "";
  $("login-error").hidden = true;
}

function setupEvents() {
  $("login-couple-title").textContent = INVITATION_CONFIG.couple.displayTitle;
  $("dash-couple-title").textContent = INVITATION_CONFIG.couple.displayTitle;

  // Toggle password visibility
  $("toggle-pw-btn").addEventListener("click", () => {
    const input = $("admin-password-input");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    $("toggle-pw-btn").textContent = show ? "Sembunyi" : "Lihat";
  });

  // Login submit
  $("admin-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = $("login-error");
    const btn = $("login-submit-btn");
    errEl.hidden = true;
    btn.disabled = true;
    btn.textContent = "Memeriksa...";

    try {
      await enterDashboard($("admin-password-input").value);
    } catch (err) {
      errEl.textContent = err.message || "Gagal masuk ke admin.";
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "Masuk ke Dashboard";
    }
  });

  $("logout-btn").addEventListener("click", lockDashboard);

  // Tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document
        .querySelectorAll(".tab-btn")
        .forEach((b) => b.classList.toggle("is-active", b === btn));
      ["wishes", "guests", "database"].forEach((t) => {
        $(`tab-${t}`).hidden = t !== target;
      });
    });
  });

  // Wishes controls
  $("wish-search-input").addEventListener("input", renderWishes);
  $("wish-filter-select").addEventListener("change", renderWishes);
  $("refresh-wishes-btn").addEventListener("click", async () => {
    await loadAllAdminData();
    showToast("Data berhasil dimuat ulang");
  });
  $("export-csv-btn").addEventListener("click", exportCsv);

  // Reply modal submit
  $("reply-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!replyingWishId) return;
    try {
      await adminUpdateWish(currentPassword, replyingWishId, {
        adminReply: $("reply-text-input").value.trim(),
      });
      $("reply-dialog").close();
      await loadAllAdminData();
      showToast("Balasan admin berhasil disimpan");
    } catch (err) {
      showToast(err.message || "Gagal menyimpan balasan");
    }
  });

  // Edit wish modal submit
  $("edit-wish-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!editingWishId) return;
    const attendance = $("edit-wish-attendance").value;
    const count =
      attendance === "Tidak Hadir"
        ? 0
        : Math.max(1, Number($("edit-wish-guests").value) || 1);

    try {
      await adminUpdateWish(currentPassword, editingWishId, {
        name: $("edit-wish-name").value.trim(),
        attendance,
        guestsCount: count,
        message: $("edit-wish-message").value.trim(),
      });
      $("edit-wish-dialog").close();
      await loadAllAdminData();
      showToast("Perubahan ucapan disimpan");
    } catch (err) {
      showToast(err.message || "Gagal menyimpan perubahan");
    }
  });

  // Delete confirmation
  $("confirm-delete-btn").addEventListener("click", async () => {
    if (typeof pendingDeleteAction === "function") {
      try {
        await pendingDeleteAction();
      } catch (err) {
        showToast(err.message || "Gagal menghapus data");
      }
      pendingDeleteAction = null;
    }
    $("delete-dialog").close();
  });

  // Dialog close buttons & backdrop
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dlg = $(btn.dataset.close);
      if (dlg?.open) dlg.close();
    });
  });

  // Guest form
  $("admin-guest-name").addEventListener("input", () => {
    if (!$("admin-guest-code").dataset.dirty) {
      $("admin-guest-code").value = slugify($("admin-guest-name").value);
    }
  });
  $("admin-guest-code").addEventListener("input", () => {
    $("admin-guest-code").dataset.dirty = "1";
  });

  $("admin-guest-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await adminUpsertGuest(currentPassword, {
        name: $("admin-guest-name").value.trim(),
        code: $("admin-guest-code").value.trim(),
        webMessage: $("admin-guest-message").value.trim(),
      });
      $("admin-guest-name").value = "";
      $("admin-guest-code").value = "";
      delete $("admin-guest-code").dataset.dirty;
      $("admin-guest-message").value = "";
      await loadAllAdminData();
      showToast("Data tamu berhasil disimpan");
    } catch (err) {
      showToast(err.message || "Gagal menyimpan data tamu");
    }
  });

  // Database Tab: Copy SQL, Test & Activate, Reset
  $("copy-sql-btn").addEventListener("click", async () => {
    try {
      const res = await fetch("supabase-setup.sql");
      const sql = await res.text();
      if (await copyText(sql)) {
        showToast("Isi supabase-setup.sql berhasil disalin");
      }
    } catch {
      showToast("Buka file supabase-setup.sql lalu salin manual");
    }
  });

  $("copy-config-snippet-btn").addEventListener("click", async () => {
    if (await copyText($("config-snippet-box").textContent)) {
      showToast("Potongan kode js/config.js disalin");
    }
  });

  $("db-config-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = $("db-supabase-url").value.trim();
    const key = $("db-supabase-key").value.trim();
    const btn = $("test-db-btn");
    btn.disabled = true;
    btn.textContent = "Menguji koneksi...";

    try {
      await testSupabaseConnection(url, key, currentPassword);
      saveDatabaseOverride(url, key, true);
      await loadAllAdminData();
      showToast("Berhasil terhubung ke database Supabase!");
    } catch (err) {
      showToast(err.message || "Koneksi ke Supabase gagal");
    } finally {
      btn.disabled = false;
      btn.textContent = "Uji & Aktifkan Database";
    }
  });

  $("reset-db-btn").addEventListener("click", async () => {
    saveDatabaseOverride("", "", false);
    await loadAllAdminData();
    showToast("Kembali ke mode lokal (localStorage)");
  });
}

async function boot() {
  setupEvents();
  const savedPw = sessionStorage.getItem(SESSION_PW_KEY);
  if (savedPw) {
    try {
      await enterDashboard(savedPw);
    } catch {
      sessionStorage.removeItem(SESSION_PW_KEY);
    }
  }
}

boot();
