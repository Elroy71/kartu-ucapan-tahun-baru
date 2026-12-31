(() => {
  "use strict";

  const STORAGE_KEY = "ny2027_generator_v2";
  const LEGACY_STORAGE_KEY = "ny2027_generator_v1";
  const WISH_STORAGE_KEY = "ny2027_wishes_v1";

  const DEFAULT_SENDER = "Elia Manurun";
  const DEFAULT_CARD_MSG =
    "Selamat Tahun Baru 2027! Makasih ya buat semua cerita dan waktu di 2026. Semoga tahun ini bawa lebih banyak kabar baik, kesehatan, dan hal-hal seru buat kamu jalani.";
  const DEFAULT_WA_TEMPLATE =
    "Hai {nama},\n\nMenyambut Tahun Baru 2027, aku bikin kartu ucapan kecil buatmu. Buka sebentar ya:\n{link}\n\nSalam,\n{pengirim}";

  const $ = (sel) => document.querySelector(sel);
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toastEl = $("#toast");
  let toastTimer = null;

  let genState = {
    sender: DEFAULT_SENDER,
    namesRaw: "",
    cardMsg: DEFAULT_CARD_MSG,
    waTemplate: DEFAULT_WA_TEMPLATE,
    entries: []
  };

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2300);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cardBaseUrl() {
    const path = window.location.pathname.replace(/studio(\.html)?$/i, "");
    const normalized = path.endsWith("/") ? path : `${path}/`;
    return `${window.location.origin}${normalized}`;
  }

  function buildCardUrl(name, from, cardMsg) {
    const params = new URLSearchParams();
    if (name) params.set("to", name);
    if (from) params.set("from", from);
    const trimmedMsg = (cardMsg || "").trim();
    if (trimmedMsg && trimmedMsg !== DEFAULT_CARD_MSG) {
      params.set("msg", trimmedMsg);
    }
    return `${cardBaseUrl()}?${params.toString()}`;
  }

  function loadGenState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          genState.sender = String(parsed.sender || DEFAULT_SENDER);
          genState.namesRaw = String(parsed.namesRaw || "");
          genState.cardMsg = String(parsed.cardMsg || DEFAULT_CARD_MSG);
          genState.waTemplate = String(parsed.waTemplate || DEFAULT_WA_TEMPLATE);
          genState.entries = Array.isArray(parsed.entries)
            ? parsed.entries.map((item) => ({
                id: item.id || `${Date.now()}`,
                name: String(item.name || ""),
                from: String(item.from || DEFAULT_SENDER),
                cardMsg: String(item.cardMsg || DEFAULT_CARD_MSG),
                url: buildCardUrl(item.name, item.from || DEFAULT_SENDER, item.cardMsg),
                sent: Boolean(item.sent)
              }))
            : [];
          return;
        }
      }

      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        if (legacy && typeof legacy === "object") {
          genState.namesRaw = String(legacy.namesRaw || "");
          genState.waTemplate = String(legacy.waTemplate || DEFAULT_WA_TEMPLATE);
          if (Array.isArray(legacy.entries)) {
            genState.entries = legacy.entries.map((item) => ({
              ...item,
              from: DEFAULT_SENDER
            }));
          }
          saveGenState();
        }
      }
    } catch (_) {}
  }

  function saveGenState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(genState));
    } catch (_) {}
  }

  function parseNamesList(raw) {
    return raw
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter(Boolean);
  }

  function updateNameCountBadge() {
    const count = parseNamesList($("#input-names").value).length;
    $("#name-count-badge").textContent = `${count} nama`;
  }

  function buildWaMessage(entry) {
    return (genState.waTemplate || DEFAULT_WA_TEMPLATE)
      .trim()
      .replace(/\{nama\}/g, entry.name)
      .replace(/\{pengirim\}/g, entry.from)
      .replace(/\{link\}/g, entry.url);
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {}
    document.body.removeChild(ta);
    return ok;
  }

  function renderGeneratedList() {
    const section = $("#generated-results");
    const listEl = $("#recipient-list");
    const entries = genState.entries;

    if (!entries.length) {
      section.classList.add("hidden");
      listEl.innerHTML = "";
      return;
    }

    section.classList.remove("hidden");
    const sentCount = entries.filter((e) => e.sent).length;
    $("#results-count").textContent = `${entries.length} Kartu Siap`;
    $("#results-sent-pill").textContent = `${sentCount} / ${entries.length} dibuka di WA`;
    $("#results-progress-fill").style.width = `${Math.round((sentCount / entries.length) * 100)}%`;

    listEl.innerHTML = entries
      .map((entry, idx) => {
        const num = String(idx + 1).padStart(2, "0");
        const url = buildCardUrl(entry.name, entry.from, entry.cardMsg);
        entry.url = url;
        const waHref = `https://wa.me/?text=${encodeURIComponent(buildWaMessage(entry))}`;
        const sentBadge = entry.sent ? `<span class="sent-badge">✓ Terkirim</span>` : "";
        const queryPart = url.includes("?") ? `?${url.split("?")[1]}` : url;

        return `
          <div class="recipient-item ${entry.sent ? "is-sent" : ""}" data-idx="${idx}">
            <div class="recipient-top">
              <div class="recipient-name-wrap">
                <span class="recipient-num">${num}</span>
                <span class="recipient-name">${escapeHtml(entry.name)}</span>
              </div>
              <div class="recipient-top-right">
                ${sentBadge}
                <button type="button" class="item-btn-del" data-action="delete" data-idx="${idx}" aria-label="Hapus ${escapeHtml(entry.name)}" title="Hapus">&times;</button>
              </div>
            </div>
            <a class="recipient-url" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(url)}">${escapeHtml(queryPart)}</a>
            <div class="recipient-actions">
              <a class="item-btn-wa" href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" data-action="wa" data-idx="${idx}">${entry.sent ? "Kirim Lagi" : "Kirim WA"}</a>
              <button type="button" class="item-btn-sec" data-action="copy" data-idx="${idx}">Salin</button>
              <a class="item-btn-sec" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Lihat</a>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function loadWishes() {
    try {
      const raw = localStorage.getItem(WISH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function formatWishTime(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (_) {
      return "";
    }
  }

  function renderWishesDashboard() {
    const wishes = loadWishes();
    const countPill = $("#wishes-count-pill");
    const emptyEl = $("#wishes-empty");
    const listEl = $("#wishes-list");

    countPill.textContent = `${wishes.length} harapan`;
    emptyEl.classList.toggle("hidden", wishes.length > 0);

    if (!wishes.length) {
      listEl.innerHTML = "";
      return;
    }

    listEl.innerHTML = wishes
      .map((item) => {
        const timeText = formatWishTime(item.waktu);
        return `
          <div class="recipient-item">
            <div class="recipient-top">
              <div class="recipient-name-wrap">
                <span class="recipient-name">${escapeHtml(item.penerima || "Teman")}</span>
              </div>
              <span class="wish-entry-time">${escapeHtml(timeText)}</span>
            </div>
            <p class="wish-entry-text">“${escapeHtml(item.harapan || "")}”</p>
          </div>
        `;
      })
      .join("");
  }

  function initGeneratorView() {
    loadGenState();
    $("#input-sender").value = genState.sender;
    $("#input-names").value = genState.namesRaw;
    $("#input-card-msg").value = genState.cardMsg;
    $("#input-wa-template").value = genState.waTemplate || DEFAULT_WA_TEMPLATE;

    updateNameCountBadge();
    renderGeneratedList();
    renderWishesDashboard();

    if (window.location.protocol === "file:") {
      $("#local-file-tip").classList.remove("hidden");
    }
  }

  $("#input-sender").addEventListener("input", () => {
    genState.sender = $("#input-sender").value;
    saveGenState();
  });

  $("#input-names").addEventListener("input", () => {
    genState.namesRaw = $("#input-names").value;
    updateNameCountBadge();
    saveGenState();
  });

  $("#input-card-msg").addEventListener("input", () => {
    genState.cardMsg = $("#input-card-msg").value;
    saveGenState();
  });

  $("#input-wa-template").addEventListener("input", () => {
    genState.waTemplate = $("#input-wa-template").value;
    saveGenState();
    if (genState.entries.length) renderGeneratedList();
  });

  $("#btn-fill-sample").addEventListener("click", () => {
    if (!$("#input-sender").value.trim()) {
      $("#input-sender").value = DEFAULT_SENDER;
      genState.sender = DEFAULT_SENDER;
    }
    $("#input-names").value = "Budi Santoso\nKo Hendra\nCi Mei Ling";
    genState.namesRaw = $("#input-names").value;
    updateNameCountBadge();
    saveGenState();
    showToast("Contoh nama terisi");
  });

  $("#btn-reset-card-msg").addEventListener("click", () => {
    $("#input-card-msg").value = DEFAULT_CARD_MSG;
    genState.cardMsg = DEFAULT_CARD_MSG;
    saveGenState();
    showToast("Kata-kata kartu dikembalikan ke bawaan");
  });

  $("#btn-reset-template").addEventListener("click", () => {
    $("#input-wa-template").value = DEFAULT_WA_TEMPLATE;
    genState.waTemplate = DEFAULT_WA_TEMPLATE;
    saveGenState();
    if (genState.entries.length) renderGeneratedList();
    showToast("Templat WA dikembalikan ke bawaan");
  });

  $("#generator-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const sender = $("#input-sender").value.trim();
    const names = parseNamesList($("#input-names").value);
    const cardMsg = $("#input-card-msg").value.trim() || DEFAULT_CARD_MSG;
    const errEl = $("#gen-error");

    if (!sender) {
      errEl.textContent = "Mohon isi nama pengirim terlebih dahulu.";
      errEl.classList.remove("hidden");
      $("#input-sender").focus();
      return;
    }

    if (!names.length) {
      errEl.textContent = "Mohon masukkan minimal satu nama penerima (satu nama per baris).";
      errEl.classList.remove("hidden");
      $("#input-names").focus();
      return;
    }

    errEl.classList.add("hidden");

    genState.sender = sender;
    genState.cardMsg = cardMsg;
    genState.waTemplate = $("#input-wa-template").value.trim() || DEFAULT_WA_TEMPLATE;

    const existingByKey = new Map(
      genState.entries.map((item, idx) => [item.name.trim().toLowerCase(), idx])
    );

    let addedCount = 0;
    let updatedCount = 0;

    names.forEach((name, i) => {
      const key = name.trim().toLowerCase();
      const newUrl = buildCardUrl(name, sender, cardMsg);

      if (existingByKey.has(key)) {
        const idx = existingByKey.get(key);
        const existing = genState.entries[idx];
        genState.entries[idx] = {
          ...existing,
          name,
          from: sender,
          cardMsg,
          url: newUrl
        };
        updatedCount += 1;
      } else {
        const newEntry = {
          id: `${Date.now()}-${i}`,
          name,
          from: sender,
          cardMsg,
          url: newUrl,
          sent: false
        };
        existingByKey.set(key, genState.entries.length);
        genState.entries.push(newEntry);
        addedCount += 1;
      }
    });

    $("#input-names").value = "";
    genState.namesRaw = "";
    updateNameCountBadge();

    saveGenState();
    renderGeneratedList();

    if (addedCount > 0 && updatedCount > 0) {
      showToast(`${addedCount} kartu ditambahkan, ${updatedCount} diperbarui`);
    } else if (addedCount > 0) {
      showToast(`${addedCount} kartu baru ditambahkan ke daftar`);
    } else {
      showToast(`${updatedCount} kartu di daftar diperbarui`);
    }

    setTimeout(() => {
      $("#generated-results").scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start"
      });
    }, 80);
  });

  $("#recipient-list").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const entry = genState.entries[Number(btn.dataset.idx)];
    if (!entry) return;

    if (btn.dataset.action === "wa") {
      entry.sent = true;
      saveGenState();
      setTimeout(() => renderGeneratedList(), 120);
    } else if (btn.dataset.action === "copy") {
      const ok = await copyText(buildCardUrl(entry.name, entry.from, entry.cardMsg));
      if (ok) {
        btn.textContent = "Tersalin";
        btn.classList.add("is-copied");
        showToast(`Link untuk ${entry.name} tersalin`);
        setTimeout(() => {
          btn.textContent = "Salin";
          btn.classList.remove("is-copied");
        }, 1700);
      } else {
        showToast("Gagal menyalin link");
      }
    } else if (btn.dataset.action === "delete") {
      const idx = Number(btn.dataset.idx);
      const removed = genState.entries.splice(idx, 1)[0];
      saveGenState();
      renderGeneratedList();
      if (removed) showToast(`${removed.name} dihapus dari daftar`);
    }
  });

  $("#btn-copy-all").addEventListener("click", async () => {
    if (!genState.entries.length) return;
    const text = genState.entries
      .map((e) => `${e.name}: ${buildCardUrl(e.name, e.from, e.cardMsg)}`)
      .join("\n");
    const ok = await copyText(text);
    showToast(ok ? "Semua link berhasil disalin" : "Gagal menyalin semua link");
  });

  $("#btn-reset-sent").addEventListener("click", () => {
    genState.entries.forEach((e) => {
      e.sent = false;
    });
    saveGenState();
    renderGeneratedList();
    showToast("Status pengiriman direset");
  });

  $("#btn-clear-all").addEventListener("click", () => {
    genState.entries = [];
    saveGenState();
    renderGeneratedList();
    showToast("Daftar link dihapus");
  });

  $("#btn-refresh-wishes").addEventListener("click", () => {
    renderWishesDashboard();
    showToast("Daftar harapan diperbarui");
  });

  $("#btn-clear-wishes").addEventListener("click", () => {
    try {
      localStorage.removeItem(WISH_STORAGE_KEY);
    } catch (_) {}
    renderWishesDashboard();
    showToast("Daftar harapan dibersihkan");
  });

  let lastWishCount = loadWishes().length;

  function syncWishesIfChanged(notify = false) {
    const wishes = loadWishes();
    if (wishes.length !== lastWishCount) {
      const gained = wishes.length > lastWishCount;
      lastWishCount = wishes.length;
      renderWishesDashboard();
      if (notify && gained) {
        showToast("Ada harapan 2027 baru masuk!");
      }
    }
  }

  window.addEventListener("storage", (e) => {
    if (e.key === WISH_STORAGE_KEY) {
      syncWishesIfChanged(true);
    }
  });

  window.addEventListener("focus", () => syncWishesIfChanged(false));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncWishesIfChanged(false);
  });

  setInterval(() => {
    if (!document.hidden) syncWishesIfChanged(true);
  }, 2000);

  initGeneratorView();
})();
