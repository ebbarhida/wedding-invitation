import { INVITATION_CONFIG } from "./config.js";
import { getLocalGuests, saveLocalGuest, deleteLocalGuest } from "./store.js";
import { renderQrToCanvas } from "./qrcode.js";

const $ = (id) => document.getElementById(id);

let toastTimer = null;

function showToast(msg) {
  const el = $("gen-toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2400);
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

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildInvitationUrl() {
  const name = $("gen-name").value.trim() || "Tamu Undangan";
  const mode = $("gen-mode").value;
  const webMsg = $("gen-web-message").value.trim();
  const code = $("gen-code").value.trim() || slugify(name) || "tamu";

  const base = new URL("index.html", window.location.href);
  if (mode === "code") {
    base.searchParams.set("id", code);
  } else {
    base.searchParams.set("kpd", name);
    if (webMsg) base.searchParams.set("pesan", webMsg);
  }
  return base.toString();
}

function buildWhatsAppMessage(name, link) {
  const couple = INVITATION_CONFIG.couple.displayTitle;
  const dateLabel = INVITATION_CONFIG.couple.weddingDateLabel;
  return [
    `Assalamu'alaikum Warahmatullahi Wabarakatuh`,
    ``,
    `Yth. *${name}*,`,
    `Tanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara pernikahan kami:`,
    ``,
    `*${couple}*`,
    `Hari/Tanggal: ${dateLabel}`,
    ``,
    `Informasi lengkap acara & pengiriman doa restu dapat diakses melalui tautan berikut:`,
    `${link}`,
    ``,
    `Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir. Terima kasih.`,
  ].join("\n");
}

function refreshOutput() {
  const name = $("gen-name").value.trim() || "Tamu Undangan";
  const mode = $("gen-mode").value;
  $("gen-code-wrap").hidden = mode !== "code";

  if (!$("gen-code").dataset.dirty) {
    $("gen-code").value = slugify(name);
  }

  const url = buildInvitationUrl();
  $("generated-url-box").textContent = url;
  $("preview-link-btn").href = url;
  $("gen-qr-label").textContent = name;

  const waText = buildWhatsAppMessage(name, url);
  $("wa-template").value = waText;
  $("send-wa-btn").href = `https://wa.me/?text=${encodeURIComponent(waText)}`;

  renderQrToCanvas($("gen-qr-canvas"), url, { size: 190 });
}

function renderSavedGuests() {
  const list = getLocalGuests();
  const container = $("saved-guests-list");
  container.textContent = "";

  if (!list.length) {
    const empty = document.createElement("p");
    empty.textContent =
      "Belum ada tamu tersimpan. Gunakan formulir di atas untuk menyimpan daftar tamu.";
    empty.style.fontSize = "0.86rem";
    empty.style.color = "#6b6356";
    container.appendChild(empty);
    return;
  }

  list.forEach((guest) => {
    const row = document.createElement("div");
    row.className = "guest-row";

    const info = document.createElement("div");
    const title = document.createElement("p");
    title.className = "guest-row-title";
    title.textContent = guest.name;

    const sub = document.createElement("p");
    sub.className = "guest-row-sub";
    sub.textContent = guest.webMessage
      ? `Kode: ${guest.code} • Pesan: "${guest.webMessage}"`
      : `Kode: ${guest.code}`;

    info.appendChild(title);
    info.appendChild(sub);

    const actions = document.createElement("div");
    actions.className = "btn-row";

    const openLink = document.createElement("a");
    openLink.className = "btn-outline";
    const u = new URL("index.html", window.location.href);
    u.searchParams.set("id", guest.code);
    openLink.href = u.toString();
    openLink.target = "_blank";
    openLink.rel = "noopener noreferrer";
    openLink.textContent = "Buka (?id)";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn-outline";
    copyBtn.textContent = "Salin Link";
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(u.toString());
      if (ok) showToast(`Link untuk ${guest.name} disalin`);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-outline";
    delBtn.textContent = "Hapus";
    delBtn.addEventListener("click", () => {
      deleteLocalGuest(guest.code);
      renderSavedGuests();
      showToast("Tamu dihapus dari daftar lokal");
    });

    actions.appendChild(openLink);
    actions.appendChild(copyBtn);
    actions.appendChild(delBtn);

    row.appendChild(info);
    row.appendChild(actions);
    container.appendChild(row);
  });
}

function init() {
  $("gen-couple-title").textContent = INVITATION_CONFIG.couple.displayTitle;

  ["gen-name", "gen-mode", "gen-web-message", "gen-code"].forEach((id) => {
    $(id).addEventListener("input", () => {
      if (id === "gen-code") $(id).dataset.dirty = "1";
      refreshOutput();
    });
    $(id).addEventListener("change", refreshOutput);
  });

  $("guest-gen-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("gen-name").value.trim();
    const code = $("gen-code").value.trim() || slugify(name);
    const webMessage = $("gen-web-message").value.trim();

    if (!name || !code) {
      showToast("Nama tamu wajib diisi");
      return;
    }

    saveLocalGuest({ code, name, webMessage });
    renderSavedGuests();
    refreshOutput();
    showToast(`Data tamu "${name}" disimpan lokal`);
  });

  $("copy-link-btn").addEventListener("click", async () => {
    const ok = await copyText($("generated-url-box").textContent);
    if (ok) showToast("Link undangan disalin");
  });

  $("copy-wa-btn").addEventListener("click", async () => {
    const ok = await copyText($("wa-template").value);
    if (ok) showToast("Pesan WhatsApp disalin");
  });

  $("gen-download-qr").addEventListener("click", () => {
    const canvas = $("gen-qr-canvas");
    const link = document.createElement("a");
    link.download = `qr-tamu-${slugify($("gen-name").value) || "undangan"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("QR Code tamu diunduh");
  });

  refreshOutput();
  renderSavedGuests();
}

init();
