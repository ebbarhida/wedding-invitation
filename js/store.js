import { INVITATION_CONFIG } from "./config.js";

/**
 * Lapisan Penyimpanan Data Undangan (LocalStorage + Supabase REST Adapter)
 * ------------------------------------------------------------------
 * - Jika `supabaseUrl` & `supabaseAnonKey` sudah diisi di `js/config.js`
 *   (atau disimpan via uji koneksi Admin), semua data Kehadiran/Ucapan
 *   dan Daftar Tamu otomatis tersimpan di database Supabase!
 * - Jika belum diisi, berjalan mulus menggunakan `localStorage` browser.
 */

// SHA-256 hex digest dari sandi admin
const ADMIN_PASSWORD_SHA256 =
  "616599f4a88f1e97f03601ea208895da34519f2088d502a9920b98bdb27afd54";

function safeParseJson(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text || ""));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function normalizeSupabaseUrl(url) {
  return String(url || "")
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

export function getDatabaseConfig() {
  const cfg = INVITATION_CONFIG.storage;
  const override = safeParseJson(
    localStorage.getItem(cfg.storageKeyDbOverride),
    null
  );

  const supabaseUrl = normalizeSupabaseUrl(
    override?.supabaseUrl || cfg.supabaseUrl || ""
  );
  const supabaseAnonKey = String(
    override?.supabaseAnonKey || cfg.supabaseAnonKey || ""
  ).trim();

  const isSupabaseActive = Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      (override?.mode === "supabase" || cfg.mode === "supabase" || override?.enabled)
  );

  return {
    mode: isSupabaseActive ? "supabase" : "local",
    supabaseUrl,
    supabaseAnonKey,
    hasOverride: Boolean(override?.supabaseUrl),
  };
}

export function saveDatabaseOverride(supabaseUrl, supabaseAnonKey, enabled = true) {
  const key = INVITATION_CONFIG.storage.storageKeyDbOverride;
  const cleanUrl = normalizeSupabaseUrl(supabaseUrl);
  const cleanKey = String(supabaseAnonKey || "").trim();
  if (!enabled || !cleanUrl || !cleanKey) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(
    key,
    JSON.stringify({
      mode: "supabase",
      enabled: true,
      supabaseUrl: cleanUrl,
      supabaseAnonKey: cleanKey,
    })
  );
}

function buildSupabaseHeaders(key, extra = {}) {
  const cleanKey = String(key || "").trim();
  const headers = {
    apikey: cleanKey,
    "Content-Type": "application/json",
    ...extra,
  };
  // Legacy anon key berupa JWT (eyJ...); Publishable key (sb_publishable_...) tidak boleh dikirim sebagai Bearer JWT
  if (cleanKey.startsWith("eyJ") && cleanKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return headers;
}

async function supabaseFetch(path, options = {}) {
  const db = getDatabaseConfig();
  if (!db.supabaseUrl || !db.supabaseAnonKey) {
    throw new Error("Konfigurasi Supabase belum diisi.");
  }

  const headers = buildSupabaseHeaders(db.supabaseAnonKey, options.headers);

  const res = await fetch(`${db.supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  const data = safeParseJson(text, null);

  if (!res.ok) {
    const msg =
      data?.message ||
      data?.error_description ||
      data?.hint ||
      `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return data;
}

function normalizeWish(row) {
  return {
    id: String(row.id),
    name: String(row.name || ""),
    attendance: String(row.attendance || "Hadir"),
    guestsCount: Number(row.guests_count ?? row.guestsCount ?? 1),
    relation: String(row.relation || ""),
    message: String(row.message || ""),
    isPinned: Boolean(row.is_pinned ?? row.isPinned ?? false),
    isHidden: Boolean(row.is_hidden ?? row.isHidden ?? false),
    adminReply: String(row.admin_reply ?? row.adminReply ?? ""),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
  };
}

function normalizeGuest(row) {
  return {
    id: row.id ? String(row.id) : row.code,
    code: String(row.code || ""),
    name: String(row.name || ""),
    webMessage: String(row.web_message ?? row.webMessage ?? ""),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
  };
}

function sortWishesPinnedFirst(list) {
  return [...list].sort((a, b) => {
    if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
      return a.isPinned ? -1 : 1;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

function getLocalStorageList(key, defaultList) {
  const existing = safeParseJson(localStorage.getItem(key), null);
  if (Array.isArray(existing)) {
    return existing;
  }
  localStorage.setItem(key, JSON.stringify(defaultList));
  return [...defaultList];
}

function getLocalWishesRaw() {
  const raw = getLocalStorageList(
    INVITATION_CONFIG.storage.storageKeyWishes,
    INVITATION_CONFIG.rsvp.initialWishes
  );
  return raw.map(normalizeWish);
}

function saveLocalWishesRaw(list) {
  localStorage.setItem(
    INVITATION_CONFIG.storage.storageKeyWishes,
    JSON.stringify(list)
  );
}

/* ==========================================================================
   PUBLIC INVITATION FUNCTIONS
   ========================================================================== */

export async function resolveGuestContext() {
  const params = new URLSearchParams(window.location.search);
  const guestCode = (params.get("id") || params.get("code") || "").trim();
  const rawName = (
    params.get("kpd") ||
    params.get("to") ||
    params.get("tamu") ||
    ""
  ).trim();
  const rawMessage = (params.get("pesan") || params.get("msg") || "").trim();

  let matchedGuest = null;

  if (guestCode) {
    const db = getDatabaseConfig();
    if (db.mode === "supabase") {
      try {
        const rows = await supabaseFetch(
          `guests?code=ilike.${encodeURIComponent(guestCode)}&select=code,name,web_message&limit=1`
        );
        if (Array.isArray(rows) && rows[0]) {
          matchedGuest = normalizeGuest(rows[0]);
        }
      } catch {
        // Fallback ke lokal bila offline
      }
    }

    if (!matchedGuest) {
      const savedGuests = getLocalGuests();
      matchedGuest =
        savedGuests.find(
          (item) => item.code.toLowerCase() === guestCode.toLowerCase()
        ) || null;
    }
  }

  const guestName =
    rawName ||
    matchedGuest?.name ||
    INVITATION_CONFIG.greeting.defaultGuestName;

  const customWebMessage = rawMessage || matchedGuest?.webMessage || "";

  return {
    guestCode: guestCode || matchedGuest?.code || "",
    guestName,
    customWebMessage,
    hasPersonalizedName: Boolean(rawName || matchedGuest?.name),
    hasCustomWebMessage: Boolean(customWebMessage),
    source: matchedGuest ? "guest-directory" : rawName ? "url-query" : "default",
  };
}

export async function listWishes() {
  const db = getDatabaseConfig();

  if (db.mode === "supabase") {
    const rows = await supabaseFetch(
      "wishes?is_hidden=eq.false&order=is_pinned.desc,created_at.desc&select=*"
    );
    return sortWishesPinnedFirst((rows || []).map(normalizeWish));
  }

  const wishes = getLocalWishesRaw().filter((w) => !w.isHidden);
  return sortWishesPinnedFirst(wishes);
}

export async function createWish(payload) {
  const cleanName = String(payload.name || "").trim();
  const cleanMessage = String(payload.message || "").trim();
  const attendance = String(payload.attendance || "Hadir").trim();
  const guestsCount =
    attendance === "Tidak Hadir"
      ? 0
      : Math.max(1, Math.min(20, Number(payload.guestsCount) || 1));
  const relation = String(payload.relation || "").trim();

  if (!cleanName || !cleanMessage) {
    throw new Error("Nama dan ucapan wajib diisi.");
  }

  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    const rows = await supabaseFetch("wishes", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        name: cleanName.slice(0, 80),
        attendance,
        guests_count: guestsCount,
        relation: relation.slice(0, 80),
        message: cleanMessage.slice(0, 500),
      }),
    });
    return normalizeWish(Array.isArray(rows) ? rows[0] : rows);
  }

  const newEntry = normalizeWish({
    id: `wish-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName.slice(0, 80),
    attendance,
    guestsCount,
    relation: relation.slice(0, 80),
    message: cleanMessage.slice(0, 500),
    isPinned: false,
    isHidden: false,
    adminReply: "",
    createdAt: new Date().toISOString(),
  });

  const current = getLocalWishesRaw();
  saveLocalWishesRaw([newEntry, ...current]);
  return newEntry;
}

export function computeWishStats(wishes) {
  const visible = wishes.filter((w) => !w.isHidden);
  const totalWishes = visible.length;
  const totalAttendingPeople = visible.reduce((acc, item) => {
    if (item.attendance === "Hadir") {
      return acc + Math.max(1, Number(item.guestsCount) || 1);
    }
    return acc;
  }, 0);
  const totalNotAttending = visible.filter(
    (item) => item.attendance === "Tidak Hadir"
  ).length;
  const totalMaybe = visible.filter(
    (item) => item.attendance === "Masih Ragu"
  ).length;
  const totalPinned = wishes.filter((item) => item.isPinned).length;
  const totalHidden = wishes.filter((item) => item.isHidden).length;

  return {
    totalWishes,
    totalAttendingPeople,
    totalNotAttending,
    totalMaybe,
    totalPinned,
    totalHidden,
  };
}

/* ==========================================================================
   LOCAL GUEST HELPERS (juga dipakai generator.html)
   ========================================================================== */

export function getLocalGuests() {
  return getLocalStorageList(INVITATION_CONFIG.storage.storageKeyGuests, []).map(
    normalizeGuest
  );
}

export function saveLocalGuest(guestEntry) {
  const key = INVITATION_CONFIG.storage.storageKeyGuests;
  const list = getLocalGuests();
  const cleanCode = String(guestEntry.code || "").trim().toLowerCase();
  const cleanName = String(guestEntry.name || "").trim();
  const cleanWebMessage = String(guestEntry.webMessage || "").trim();

  if (!cleanName || !cleanCode) {
    throw new Error("Nama tamu dan kode link wajib diisi.");
  }

  const record = normalizeGuest({
    code: cleanCode,
    name: cleanName,
    webMessage: cleanWebMessage,
    createdAt: new Date().toISOString(),
  });

  const filtered = list.filter(
    (item) => item.code.toLowerCase() !== cleanCode.toLowerCase()
  );
  const updated = [record, ...filtered];
  localStorage.setItem(key, JSON.stringify(updated));
  return record;
}

export function deleteLocalGuest(code) {
  const key = INVITATION_CONFIG.storage.storageKeyGuests;
  const list = getLocalGuests();
  const updated = list.filter(
    (item) => item.code.toLowerCase() !== String(code).toLowerCase()
  );
  localStorage.setItem(key, JSON.stringify(updated));
  return updated;
}

/* ==========================================================================
   ADMIN REPOSITORY FUNCTIONS (DILINDUNGI SANDI)
   ========================================================================== */

export async function verifyAdminPassword(password) {
  const hash = await sha256Hex(password);
  const localMatch = hash === ADMIN_PASSWORD_SHA256;
  if (!localMatch) return false;

  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    const ok = await supabaseFetch("rpc/verify_admin_password", {
      method: "POST",
      body: JSON.stringify({ p_password: password }),
    });
    return Boolean(ok);
  }

  return true;
}

export async function adminListWishes(password) {
  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    const rows = await supabaseFetch("rpc/admin_list_wishes", {
      method: "POST",
      body: JSON.stringify({ p_password: password }),
    });
    return sortWishesPinnedFirst((rows || []).map(normalizeWish));
  }

  return sortWishesPinnedFirst(getLocalWishesRaw());
}

export async function adminUpdateWish(password, wishId, patch) {
  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    const row = await supabaseFetch("rpc/admin_update_wish", {
      method: "POST",
      body: JSON.stringify({
        p_password: password,
        p_id: wishId,
        p_is_pinned: patch.isPinned ?? null,
        p_is_hidden: patch.isHidden ?? null,
        p_admin_reply: patch.adminReply ?? null,
        p_name: patch.name ?? null,
        p_attendance: patch.attendance ?? null,
        p_guests_count: patch.guestsCount ?? null,
        p_message: patch.message ?? null,
      }),
    });
    return normalizeWish(Array.isArray(row) ? row[0] : row);
  }

  const list = getLocalWishesRaw();
  const idx = list.findIndex((item) => item.id === wishId);
  if (idx === -1) throw new Error("Ucapan tidak ditemukan.");

  const current = list[idx];
  const updated = {
    ...current,
    ...(patch.isPinned !== undefined ? { isPinned: Boolean(patch.isPinned) } : {}),
    ...(patch.isHidden !== undefined ? { isHidden: Boolean(patch.isHidden) } : {}),
    ...(patch.adminReply !== undefined ? { adminReply: String(patch.adminReply) } : {}),
    ...(patch.name !== undefined ? { name: String(patch.name).trim() } : {}),
    ...(patch.attendance !== undefined ? { attendance: String(patch.attendance) } : {}),
    ...(patch.guestsCount !== undefined
      ? { guestsCount: Number(patch.guestsCount) }
      : {}),
    ...(patch.message !== undefined ? { message: String(patch.message).trim() } : {}),
  };
  list[idx] = updated;
  saveLocalWishesRaw(list);
  return updated;
}

export async function adminDeleteWish(password, wishId) {
  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    await supabaseFetch("rpc/admin_delete_wish", {
      method: "POST",
      body: JSON.stringify({ p_password: password, p_id: wishId }),
    });
    return true;
  }

  const list = getLocalWishesRaw();
  const filtered = list.filter((item) => item.id !== wishId);
  saveLocalWishesRaw(filtered);
  return true;
}

export async function adminListGuests(password) {
  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    const rows = await supabaseFetch("rpc/admin_list_guests", {
      method: "POST",
      body: JSON.stringify({ p_password: password }),
    });
    return (rows || []).map(normalizeGuest);
  }

  return getLocalGuests();
}

export async function adminUpsertGuest(password, guestEntry) {
  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    const row = await supabaseFetch("rpc/admin_upsert_guest", {
      method: "POST",
      body: JSON.stringify({
        p_password: password,
        p_code: guestEntry.code,
        p_name: guestEntry.name,
        p_web_message: guestEntry.webMessage || "",
      }),
    });
    return normalizeGuest(Array.isArray(row) ? row[0] : row);
  }

  return saveLocalGuest(guestEntry);
}

export async function adminDeleteGuest(password, code) {
  const db = getDatabaseConfig();
  if (db.mode === "supabase") {
    await supabaseFetch("rpc/admin_delete_guest", {
      method: "POST",
      body: JSON.stringify({ p_password: password, p_code: code }),
    });
    return true;
  }

  deleteLocalGuest(code);
  return true;
}

export async function testSupabaseConnection(
  supabaseUrl,
  supabaseAnonKey,
  adminPassword = ""
) {
  const cleanUrl = normalizeSupabaseUrl(supabaseUrl);
  const cleanKey = String(supabaseAnonKey || "").trim();
  if (!cleanUrl || !cleanKey) {
    throw new Error("Masukkan Supabase URL dan Publishable/Anon Key terlebih dahulu.");
  }

  const headers = buildSupabaseHeaders(cleanKey);

  const wishesRes = await fetch(
    `${cleanUrl}/rest/v1/wishes?select=id&limit=1`,
    { headers }
  );
  if (!wishesRes.ok) {
    const errText = await wishesRes.text();
    if (wishesRes.status === 401 || errText.includes("42501")) {
      throw new Error(
        "Tabel wishes butuh izin GRANT untuk anon. Jalankan: GRANT USAGE ON SCHEMA public TO anon, authenticated; GRANT SELECT, INSERT ON public.wishes TO anon, authenticated; GRANT SELECT ON public.guests TO anon, authenticated; di SQL Editor Supabase."
      );
    }
    throw new Error(
      `Tabel wishes gagal diakses (HTTP ${wishesRes.status}). Pastikan supabase-setup.sql sudah dijalankan.`
    );
  }

  const guestsRes = await fetch(
    `${cleanUrl}/rest/v1/guests?select=code&limit=1`,
    { headers }
  );
  if (!guestsRes.ok) {
    throw new Error(
      `Tabel guests gagal diakses (HTTP ${guestsRes.status}). Jalankan GRANT SELECT ON public.guests TO anon, authenticated; di SQL Editor Supabase.`
    );
  }

  const rpcRes = await fetch(`${cleanUrl}/rest/v1/rpc/verify_admin_password`, {
    method: "POST",
    headers,
    body: JSON.stringify({ p_password: adminPassword }),
  });
  if (!rpcRes.ok) {
    throw new Error(
      `Fungsi RPC admin gagal diakses (HTTP ${rpcRes.status}). Pastikan seluruh isi supabase-setup.sql sudah dijalankan.`
    );
  }

  return true;
}
