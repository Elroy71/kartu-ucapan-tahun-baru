(() => {
  "use strict";

  const DEFAULTS = {
    to: "There!",
    from: "Elia Manurun",
    msg: "Selamat Tahun Baru 2027! Makasih ya buat semua cerita dan waktu di 2026. Semoga tahun ini bawa lebih banyak kabar baik, kesehatan, dan hal-hal seru buat kamu jalani."
  };

  const HOLD_DURATION_MS = 850;
  const PORTAL_DURATION_MS = 4200;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 68;
  const WISH_STORAGE_KEY = "ny2027_wishes_v1";
  const WEBHOOK_STORAGE_KEY = "ny2027_webhook_v1";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);

  const canvas = $("fxCanvas");
  const ctx = canvas.getContext("2d");

  const screens = [0, 1, 2, 3, 4].map((i) => $(`screen-${i}`));
  const dots = Array.from(document.querySelectorAll(".dot"));

  const bgMusic = $("bgMusic");
  const sfxHappyNewYear = $("sfxHappyNewYear");
  const soundToggle = $("soundToggle");
  const iconSoundOn = $("iconSoundOn");
  const iconSoundOff = $("iconSoundOff");

  const introSender = $("introSender");
  const introName = $("introName");
  const cardName = $("cardName");
  const cardSender = $("cardSender");
  const cardMessage = $("cardMessage");

  const ignitionStage = document.querySelector(".ignition-stage");
  const holdBtn = $("holdBtn");
  const holdProgress = $("holdProgress");

  const portalTimeCode = $("portalTimeCode");
  const portalCaption = $("portalCaption");

  const holoCard = $("holoCard");
  const toRocketBtn = $("toRocketBtn");

  const wishInput = $("wishInput");
  const wishFeedback = $("wishFeedback");
  const rocketHandle = $("rocketHandle");
  const rocketHint = $("rocketHint");
  const launchFallbackBtn = $("launchFallbackBtn");

  const endWishCard = $("endWishCard");
  const endWishEcho = $("endWishEcho");
  const finaleBtn = $("finaleBtn");
  const replayBtn = $("replayBtn");

  let currentScreen = 0;
  let cardData = readUrlParams();
  let lastWish = "";
  let finaleTimers = [];
  let ambientShowInterval = null;

  function readUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const to = (params.get("to") || "").trim().slice(0, 60) || DEFAULTS.to;
    const from = (params.get("from") || "").trim().slice(0, 60) || DEFAULTS.from;
    const msg = (params.get("msg") || "").trim().slice(0, 260) || DEFAULTS.msg;
    const webhook = (params.get("wh") || "").trim();
    return { to, from, msg, webhook };
  }

  function applyCardData(data) {
    cardData = data;
    introSender.textContent = data.from.toUpperCase();
    introName.textContent = data.to;
    cardName.textContent = data.to;
    cardSender.textContent = data.from;
    cardMessage.textContent = data.msg;
    document.title = `Untuk ${data.to} · Selamat Tahun Baru 2027`;
  }

  applyCardData(cardData);

  function clearFinaleTimers() {
    finaleTimers.forEach((id) => clearTimeout(id));
    finaleTimers = [];
  }

  function stopAmbientShow() {
    if (ambientShowInterval) {
      clearInterval(ambientShowInterval);
      ambientShowInterval = null;
    }
  }

  function startAmbientShow() {
    stopAmbientShow();
    if (prefersReducedMotion) return;
    ambientShowInterval = setInterval(() => {
      if (currentScreen !== 4 || document.hidden) return;
      const x = viewW * (0.12 + Math.random() * 0.76);
      const y = viewH * (0.14 + Math.random() * 0.36);
      launchShell(x, y, "random");
      if (Math.random() > 0.45) {
        setTimeout(() => {
          if (currentScreen !== 4 || document.hidden) return;
          const x2 = viewW * (0.12 + Math.random() * 0.76);
          const y2 = viewH * (0.14 + Math.random() * 0.36);
          launchShell(x2, y2, "random");
        }, 280);
      }
    }, 1500);
  }

  function goToScreen(index) {
    if (index === currentScreen) return;
    screens[currentScreen].classList.remove("active");
    currentScreen = index;
    screens[currentScreen].classList.add("active");

    dots.forEach((dot, i) => {
      dot.classList.toggle("active", i === index);
      dot.classList.toggle("done", i < index);
    });

    if (index === 1) {
      startPortal();
    } else {
      stopPortal();
    }

    if (index === 3) {
      resetRocket();
    }

    if (index === 4) {
      if (lastWish) {
        endWishEcho.textContent = `“${lastWish}”`;
        endWishCard.classList.remove("hidden");
      } else {
        endWishCard.classList.add("hidden");
      }
      if (!prefersReducedMotion) {
        triggerGrandFinale(false);
        startAmbientShow();
      }
    } else {
      clearFinaleTimers();
      stopAmbientShow();
    }
  }

  // =========================================================
  // Send 2027 Wish Silently to Dashboard & Netlify Forms
  // =========================================================
  function submitWishToDashboard(wishText) {
    if (!wishText) return;
    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      penerima: cardData.to,
      pengirim: cardData.from,
      harapan: wishText,
      waktu: new Date().toISOString()
    };

    // 1. Save locally for same-browser dashboard
    try {
      const raw = localStorage.getItem(WISH_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(list) ? [payload, ...list].slice(0, 200) : [payload];
      localStorage.setItem(WISH_STORAGE_KEY, JSON.stringify(next));
    } catch (_) {}

    // 2. Submit to Netlify Forms (works automatically when deployed on Netlify)
    if (window.location.protocol !== "file:") {
      try {
        const body = new URLSearchParams({
          "form-name": "harapan-2027",
          penerima: payload.penerima,
          pengirim: payload.pengirim,
          harapan: payload.harapan,
          waktu: payload.waktu
        });
        fetch("/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString()
        }).catch(() => {});
      } catch (_) {}
    }

    // 3. Optional external webhook URL (e.g. Google Apps Script) if provided
    let webhookUrl = cardData.webhook;
    if (!webhookUrl) {
      try {
        webhookUrl = localStorage.getItem(WEBHOOK_STORAGE_KEY) || "";
      } catch (_) {}
    }
    if (webhookUrl) {
      try {
        fetch(webhookUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }).catch(() => {});
      } catch (_) {}
    }
  }

  // =========================================================
  // Web Audio Synthesizer
  // =========================================================
  const audio = {
    ctx: null,
    muted: false,
    chargeOsc: null,
    chargeSub: null,
    chargeGain: null,
    noiseBuffer: null
  };

  function startBgMusic() {
    if (!bgMusic || audio.muted) return;
    bgMusic.volume = 0.42;
    bgMusic.muted = false;
    if (bgMusic.paused) {
      bgMusic.play().catch(() => {});
    }
  }

  function playHappyNewYear() {
    if (!sfxHappyNewYear || audio.muted) return;
    try {
      sfxHappyNewYear.muted = false;
      sfxHappyNewYear.volume = 0.92;
      sfxHappyNewYear.currentTime = 0;
      if (bgMusic && !bgMusic.paused) {
        bgMusic.volume = 0.18;
        sfxHappyNewYear.onended = () => {
          if (bgMusic && !audio.muted) bgMusic.volume = 0.42;
        };
      }
      sfxHappyNewYear.play().catch(() => {});
    } catch (_) {}
  }

  function ensureAudio() {
    if (audio.muted) return null;
    startBgMusic();
    if (!audio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio.ctx = new AC();
      createNoiseBuffer();
    }
    if (audio.ctx.state === "suspended") {
      audio.ctx.resume().catch(() => {});
    }
    return audio.ctx;
  }

  // Try starting music on load and guarantee start on first user gesture
  startBgMusic();
  const unlockMusicOnce = () => {
    startBgMusic();
    window.removeEventListener("pointerdown", unlockMusicOnce);
    window.removeEventListener("keydown", unlockMusicOnce);
  };
  window.addEventListener("pointerdown", unlockMusicOnce, { passive: true });
  window.addEventListener("keydown", unlockMusicOnce, { passive: true });

  function createNoiseBuffer() {
    if (!audio.ctx) return;
    const sampleRate = audio.ctx.sampleRate;
    const length = sampleRate * 1.4;
    const buffer = audio.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    audio.noiseBuffer = buffer;
  }

  function startChargeSound() {
    const ac = ensureAudio();
    if (!ac || audio.chargeOsc) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const sub = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + HOLD_DURATION_MS / 1000);

    sub.type = "triangle";
    sub.frequency.setValueAtTime(210, now);
    sub.frequency.exponentialRampToValueAtTime(660, now + HOLD_DURATION_MS / 1000);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.3);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    sub.start(now);
    audio.chargeOsc = osc;
    audio.chargeSub = sub;
    audio.chargeGain = gain;
  }

  function stopChargeSound() {
    if (!audio.chargeOsc || !audio.ctx) return;
    const now = audio.ctx.currentTime;
    try {
      audio.chargeGain.gain.cancelScheduledValues(now);
      audio.chargeGain.gain.setTargetAtTime(0.0001, now, 0.04);
      audio.chargeOsc.stop(now + 0.14);
      audio.chargeSub.stop(now + 0.14);
    } catch (_) {}
    audio.chargeOsc = null;
    audio.chargeSub = null;
    audio.chargeGain = null;
  }

  function playChime() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      gain.gain.setValueAtTime(0.0001, now + i * 0.075);
      gain.gain.linearRampToValueAtTime(0.05, now + i * 0.075 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 1.15);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 1.2);
    });
  }

  function playWhoosh() {
    const ac = ensureAudio();
    if (!ac || !audio.noiseBuffer) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = audio.noiseBuffer;

    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.55);
    filter.Q.value = 1.6;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + 0.7);
  }

  function playFireworkPop(soft = false) {
    const ac = ensureAudio();
    if (!ac || !audio.noiseBuffer) return;
    const now = ac.currentTime;

    const thump = ac.createOscillator();
    const tGain = ac.createGain();
    thump.type = "sine";
    thump.frequency.setValueAtTime(soft ? 110 : 145, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    tGain.gain.setValueAtTime(soft ? 0.08 : 0.16, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    thump.connect(tGain);
    tGain.connect(ac.destination);
    thump.start(now);
    thump.stop(now + 0.32);

    const src = ac.createBufferSource();
    src.buffer = audio.noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(soft ? 1200 : 1950, now);
    filter.frequency.exponentialRampToValueAtTime(350, now + 0.55);
    filter.Q.value = 0.9;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(soft ? 0.05 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (soft ? 0.42 : 0.7));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + 0.75);

    const ping = ac.createOscillator();
    const pGain = ac.createGain();
    ping.type = "sine";
    ping.frequency.setValueAtTime(980 + Math.random() * 540, now + 0.05);
    pGain.gain.setValueAtTime(0.02, now + 0.05);
    pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    ping.connect(pGain);
    pGain.connect(ac.destination);
    ping.start(now + 0.05);
    ping.stop(now + 0.48);
  }

  soundToggle.addEventListener("click", () => {
    audio.muted = !audio.muted;
    soundToggle.setAttribute("aria-pressed", String(audio.muted));
    soundToggle.setAttribute("aria-label", audio.muted ? "Nyalakan suara" : "Bisukan suara");
    iconSoundOn.classList.toggle("hidden", audio.muted);
    iconSoundOff.classList.toggle("hidden", !audio.muted);
    if (bgMusic) {
      bgMusic.muted = audio.muted;
    }
    if (sfxHappyNewYear) {
      sfxHappyNewYear.muted = audio.muted;
    }
    if (audio.muted) {
      stopChargeSound();
    } else {
      ensureAudio();
      playChime();
    }
  });

  // =========================================================
  // Animated Background + Festive Fireworks Canvas Engine
  // =========================================================
  let viewW = 0;
  let viewH = 0;
  let dpr = 1;

  const stars = [];
  const motes = [];
  const shootingStars = [];
  const shells = [];
  const sparks = [];
  const shockwaves = [];
  const chargeParticles = [];
  let lastShootingStar = 0;
  let lastSkySpark = 0;

  let portalParticles = [];
  let portalActive = false;
  let portalStartTime = 0;
  let portalTimer = null;
  let portalStage = 0;

  const GOLD_PALETTE = ["#fff8dc", "#ffe48f", "#ffd166", "#f5b041", "#ffbe55"];
  const CYAN_CORE_PALETTE = ["#ffffff", "#d8fbff", "#6df0ff", "#38e8ff"];

  function resizeCanvas() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initBackground();
    if (portalActive) {
      buildPortalParticles();
    }
  }

  function initBackground() {
    stars.length = 0;
    const starCount = Math.min(95, Math.floor((viewW * viewH) / 8500));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -0.04 - Math.random() * 0.08,
        r: Math.random() * 1.4 + 0.35,
        baseAlpha: Math.random() * 0.45 + 0.16,
        phase: Math.random() * Math.PI * 2,
        speed: 0.0012 + Math.random() * 0.0024
      });
    }

    motes.length = 0;
    const moteCount = prefersReducedMotion ? 0 : Math.min(38, Math.floor(viewW / 18));
    for (let i = 0; i < moteCount; i++) {
      motes.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        r: 1.4 + Math.random() * 2.8,
        vy: -0.22 - Math.random() * 0.3,
        vx: (Math.random() - 0.5) * 0.22,
        alpha: 0.1 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.38 ? "#7ef0ff" : "#ffd670"
      });
    }
  }

  function spawnShootingStar() {
    const startX = Math.random() * viewW * 0.85;
    const startY = Math.random() * viewH * 0.38;
    const speed = 7 + Math.random() * 5;
    shootingStars.push({
      x: startX,
      y: startY,
      vx: speed,
      vy: speed * (0.42 + Math.random() * 0.2),
      len: 75 + Math.random() * 65,
      life: 1,
      decay: 0.018 + Math.random() * 0.012
    });
  }

  function addShockwave(x, y, maxRadius, color = "rgba(166, 246, 255, 0.7)") {
    if (prefersReducedMotion) return;
    shockwaves.push({
      x,
      y,
      r: 4,
      maxR: maxRadius,
      life: 1,
      color
    });
  }

  function launchShell(targetX, targetY, style = "random", startX = null) {
    if (prefersReducedMotion) {
      detonateFirework(targetX, targetY, style);
      return;
    }

    const sx = startX ?? targetX + (Math.random() - 0.5) * 44;
    const sy = viewH + 16;
    const duration = 24 + Math.random() * 8;

    shells.push({
      x: sx,
      y: sy,
      px: sx,
      py: sy,
      sx,
      sy,
      tx: targetX,
      ty: targetY,
      t: 0,
      dur: duration,
      style
    });

    addShockwave(targetX, targetY, 24, "rgba(74, 232, 255, 0.45)");
  }

  function detonateFirework(x, y, style = "random") {
    const styles = ["chrysanthemum", "orbital", "willow", "palm", "double"];
    const chosen = style === "random" ? styles[Math.floor(Math.random() * styles.length)] : style;
    const scale = prefersReducedMotion ? 0.45 : 1;

    addShockwave(x, y, chosen === "orbital" ? 140 : 105, "rgba(255, 224, 130, 0.58)");
    if (chosen === "orbital" || chosen === "double") {
      addShockwave(x, y, 76, "rgba(109, 240, 255, 0.55)");
    }

    sparks.push({
      x,
      y,
      px: x,
      py: y,
      vx: 0,
      vy: 0,
      life: 1,
      decay: 0.075,
      size: 18 * scale,
      color: "#fff8e1",
      gravity: 0,
      drag: 1,
      isFlash: true,
      twinkle: false
    });

    if (chosen === "chrysanthemum" || chosen === "double") {
      const outerCount = Math.floor(72 * scale);
      for (let i = 0; i < outerCount; i++) {
        const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.14;
        const speed = (3.3 + Math.random() * 3.8) * scale;
        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.01 + Math.random() * 0.009,
          size: 1.8 + Math.random() * 1.5,
          color: GOLD_PALETTE[i % GOLD_PALETTE.length],
          gravity: 0.045,
          drag: 0.968,
          twinkle: Math.random() > 0.4
        });
      }
      const innerCount = Math.floor(28 * scale);
      for (let i = 0; i < innerCount; i++) {
        const angle = (Math.PI * 2 * i) / innerCount;
        const speed = (1.6 + Math.random() * 1.2) * scale;
        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.016,
          size: 1.6,
          color: CYAN_CORE_PALETTE[i % CYAN_CORE_PALETTE.length],
          gravity: 0.03,
          drag: 0.96,
          twinkle: false
        });
      }

      if (chosen === "double" && !prefersReducedMotion) {
        setTimeout(() => {
          const sx = x + (Math.random() - 0.5) * 90;
          const sy = y + (Math.random() - 0.5) * 60;
          detonateFirework(sx, sy, "orbital");
          playFireworkPop(true);
        }, 220);
      }
    } else if (chosen === "orbital") {
      const ringCount = Math.floor(58 * scale);
      const tilt = (Math.random() - 0.5) * 0.6;
      const squash = 0.62 + Math.random() * 0.36;
      for (let i = 0; i < ringCount; i++) {
        const a = (Math.PI * 2 * i) / ringCount;
        const rx = Math.cos(a) * 4.7 * scale;
        const ry = Math.sin(a) * 4.7 * squash * scale;
        const vx = rx * Math.cos(tilt) - ry * Math.sin(tilt);
        const vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx,
          vy,
          life: 1,
          decay: 0.012,
          size: 1.9,
          color: GOLD_PALETTE[i % GOLD_PALETTE.length],
          gravity: 0.026,
          drag: 0.968,
          twinkle: i % 3 === 0
        });
      }
      const coreCount = Math.floor(30 * scale);
      for (let i = 0; i < coreCount; i++) {
        const a = (Math.PI * 2 * i) / coreCount;
        const speed = (1.6 + Math.random() * 1.8) * scale;
        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 1,
          decay: 0.015,
          size: 1.6,
          color: CYAN_CORE_PALETTE[i % CYAN_CORE_PALETTE.length],
          gravity: 0.022,
          drag: 0.962,
          twinkle: true
        });
      }
    } else if (chosen === "palm") {
      const arms = Math.floor(14 * scale);
      for (let aIdx = 0; aIdx < arms; aIdx++) {
        const baseA = (Math.PI * 2 * aIdx) / arms + (Math.random() - 0.5) * 0.16;
        for (let step = 0; step < 5; step++) {
          const speed = (2.2 + step * 0.85) * scale;
          sparks.push({
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(baseA) * speed,
            vy: Math.sin(baseA) * speed - 0.4,
            life: 1,
            decay: 0.01 + step * 0.0012,
            size: 2.3 - step * 0.2,
            color: GOLD_PALETTE[step % GOLD_PALETTE.length],
            gravity: 0.052,
            drag: 0.972,
            twinkle: step > 2
          });
        }
      }
    } else {
      const count = Math.floor(76 * scale);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (1.5 + Math.random() * 4.4) * scale;
        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 0.6,
          life: 1,
          decay: 0.0072 + Math.random() * 0.0055,
          size: 1.7 + Math.random() * 1.4,
          color: GOLD_PALETTE[i % GOLD_PALETTE.length],
          gravity: 0.054,
          drag: 0.976,
          twinkle: true
        });
      }
    }

    if (sparks.length > 680) {
      sparks.splice(0, sparks.length - 680);
    }
  }

  function triggerGrandFinale(playAudio = true) {
    clearFinaleTimers();
    const shots = [
      { delay: 40, x: 0.2, y: 0.26, style: "chrysanthemum" },
      { delay: 200, x: 0.8, y: 0.24, style: "orbital" },
      { delay: 380, x: 0.5, y: 0.17, style: "double" },
      { delay: 620, x: 0.16, y: 0.34, style: "palm" },
      { delay: 800, x: 0.84, y: 0.32, style: "willow" },
      { delay: 1020, x: 0.35, y: 0.22, style: "orbital" },
      { delay: 1180, x: 0.65, y: 0.2, style: "chrysanthemum" },
      { delay: 1420, x: 0.26, y: 0.28, style: "double" },
      { delay: 1580, x: 0.74, y: 0.26, style: "palm" },
      { delay: 1840, x: 0.5, y: 0.22, style: "willow" },
      { delay: 2060, x: 0.3, y: 0.32, style: "orbital" },
      { delay: 2220, x: 0.7, y: 0.3, style: "double" }
    ];
    shots.forEach((shot) => {
      const id = setTimeout(() => {
        if (currentScreen !== 4) return;
        launchShell(viewW * shot.x, viewH * shot.y, shot.style);
        if (playAudio) playWhoosh();
      }, shot.delay);
      finaleTimers.push(id);
    });
  }

  // Portal 2026 -> 2027 text sampling
  function sampleTextPoints(text, fontSize, step) {
    const off = document.createElement("canvas");
    const offW = Math.min(viewW, 560);
    const offH = Math.ceil(fontSize * 1.45);
    off.width = offW;
    off.height = offH;
    const octx = off.getContext("2d");

    octx.clearRect(0, 0, offW, offH);
    octx.fillStyle = "#ffffff";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.font = `700 ${fontSize}px "Space Grotesk", "Syne", system-ui, sans-serif`;
    octx.fillText(text, offW / 2, offH / 2);

    const img = octx.getImageData(0, 0, offW, offH).data;
    const pts = [];
    const offsetX = (viewW - offW) / 2;
    const offsetY = viewH * 0.43 - offH / 2;

    for (let y = 0; y < offH; y += step) {
      for (let x = 0; x < offW; x += step) {
        const a = img[(y * offW + x) * 4 + 3];
        if (a > 128) {
          pts.push({ x: x + offsetX, y: y + offsetY });
        }
      }
    }
    return pts;
  }

  function buildPortalParticles() {
    const fontSize = Math.min(Math.max(viewW * 0.25, 76), 148);
    const step = viewW < 420 ? 5 : 6;
    const fromPts = sampleTextPoints("2026", fontSize, step);
    const toPts = sampleTextPoints("2027", fontSize, step);
    const total = Math.max(fromPts.length, toPts.length);

    portalParticles = [];
    for (let i = 0; i < total; i++) {
      const a = fromPts[i % fromPts.length];
      const b = toPts[i % toPts.length];
      const spiralAngle = Math.random() * Math.PI * 2;
      const spiralDist = 64 + Math.random() * Math.min(viewW, viewH) * 0.32;
      portalParticles.push({
        sx: a.x,
        sy: a.y,
        mx: viewW / 2 + Math.cos(spiralAngle) * spiralDist,
        my: viewH * 0.43 + Math.sin(spiralAngle) * spiralDist,
        tx: b.x,
        ty: b.y,
        size: 1.45 + Math.random() * 1.1
      });
    }
  }

  function startPortal() {
    portalActive = true;
    portalStage = 0;
    portalStartTime = performance.now();
    portalTimeCode.textContent = "31.12.2026 · 23:59";
    portalCaption.textContent = "Menutup 2026";
    buildPortalParticles();

    if (prefersReducedMotion) {
      clearTimeout(portalTimer);
      portalTimeCode.textContent = "01.01.2027 · 00:00";
      portalCaption.textContent = "Selamat datang, 2027";
      portalTimer = setTimeout(() => goToScreen(2), 1800);
      return;
    }

    clearTimeout(portalTimer);
    portalTimer = setTimeout(() => {
      goToScreen(2);
    }, PORTAL_DURATION_MS);
  }

  function stopPortal() {
    portalActive = false;
    clearTimeout(portalTimer);
    portalParticles = [];
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function drawPortal(now) {
    const elapsed = now - portalStartTime;
    const t = Math.min(elapsed / PORTAL_DURATION_MS, 1);

    if (t > 0.46 && portalStage === 0) {
      portalStage = 1;
      portalTimeCode.textContent = "01.01.2027 · 00:00";
      portalCaption.textContent = "Selamat datang, 2027";
      playChime();
      if (!prefersReducedMotion) {
        detonateFirework(viewW * 0.24, viewH * 0.24, "willow");
        detonateFirework(viewW * 0.76, viewH * 0.26, "orbital");
        detonateFirework(viewW * 0.5, viewH * 0.18, "palm");
      }
    }

    ctx.fillStyle = "#9ff3ff";
    for (let i = 0; i < portalParticles.length; i++) {
      const p = portalParticles[i];
      let x, y, alpha = 0.94;

      if (prefersReducedMotion) {
        x = t < 0.45 ? p.sx : p.tx;
        y = t < 0.45 ? p.sy : p.ty;
      } else if (t < 0.18) {
        x = p.sx;
        y = p.sy;
      } else if (t < 0.5) {
        const k = easeInOutCubic((t - 0.18) / 0.32);
        x = p.sx + (p.mx - p.sx) * k;
        y = p.sy + (p.my - p.sy) * k;
        alpha = 0.92 - k * 0.24;
      } else if (t < 0.8) {
        const k = easeInOutCubic((t - 0.5) / 0.3);
        x = p.mx + (p.tx - p.mx) * k;
        y = p.my + (p.ty - p.my) * k;
        alpha = 0.68 + k * 0.32;
      } else {
        x = p.tx;
        y = p.ty;
        alpha = 1;
      }

      ctx.globalAlpha = alpha;
      ctx.fillRect(x, y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function spawnChargeFilament() {
    if (prefersReducedMotion) return;
    const rect = holdBtn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.random() * Math.PI * 2;
    const dist = 125 + Math.random() * 55;
    chargeParticles.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      cx,
      cy,
      life: 1,
      color: Math.random() > 0.3 ? "#6df0ff" : "#ffd670"
    });
  }

  // Main render loop
  function tick(now) {
    ctx.clearRect(0, 0, viewW, viewH);

    // Drifting twinkling stars
    ctx.fillStyle = "#e2eeff";
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (!prefersReducedMotion) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -4) s.y = viewH + 4;
        if (s.x < -4) s.x = viewW + 4;
        if (s.x > viewW + 4) s.x = -4;
      }
      const twinkle = prefersReducedMotion ? 1 : 0.62 + 0.38 * Math.sin(now * s.speed + s.phase);
      ctx.globalAlpha = s.baseAlpha * twinkle;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating cyan & gold bokeh motes across the whole background
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y += m.vy;
      m.x += m.vx + Math.sin(now * 0.0008 + m.phase) * 0.18;
      if (m.y < -12) {
        m.y = viewH + 12;
        m.x = Math.random() * viewW;
      }
      ctx.globalAlpha = m.alpha * (0.7 + 0.3 * Math.sin(now * 0.002 + m.phase));
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Periodic shooting stars & subtle ambient sky bursts
    if (!prefersReducedMotion && !document.hidden) {
      if (now - lastShootingStar > 2600 + Math.random() * 1400) {
        spawnShootingStar();
        lastShootingStar = now;
      }
      if (currentScreen !== 1 && currentScreen !== 4 && now - lastSkySpark > 3600) {
        lastSkySpark = now;
        const bx = viewW * (0.14 + Math.random() * 0.72);
        const by = viewH * (0.12 + Math.random() * 0.24);
        detonateFirework(bx, by, Math.random() > 0.5 ? "willow" : "orbital");
      }
    }

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const st = shootingStars[i];
      st.x += st.vx;
      st.y += st.vy;
      st.life -= st.decay;
      if (st.life <= 0) {
        shootingStars.splice(i, 1);
        continue;
      }
      const norm = Math.hypot(st.vx, st.vy);
      const tx = st.x - (st.vx / norm) * st.len;
      const ty = st.y - (st.vy / norm) * st.len;
      const grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
      grad.addColorStop(0, `rgba(255, 248, 220, ${st.life * 0.9})`);
      grad.addColorStop(0.35, `rgba(109, 240, 255, ${st.life * 0.45})`);
      grad.addColorStop(1, "rgba(109, 240, 255, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (portalActive) {
      drawPortal(now);
    }

    // Additive light pass
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = chargeParticles.length - 1; i >= 0; i--) {
      const cp = chargeParticles[i];
      const dx = cp.cx - cp.x;
      const dy = cp.cy - cp.y;
      const px = cp.x;
      const py = cp.y;
      cp.x += dx * 0.14;
      cp.y += dy * 0.14;
      cp.life -= 0.055;

      if (cp.life <= 0 || Math.hypot(dx, dy) < 10) {
        chargeParticles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = cp.life * 0.85;
      ctx.strokeStyle = cp.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(cp.x, cp.y);
      ctx.stroke();
    }

    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      sh.t += 1;
      const p = Math.min(sh.t / sh.dur, 1);
      const ease = 1 - Math.pow(1 - p, 2.3);
      sh.px = sh.x;
      sh.py = sh.y;
      sh.x = sh.sx + (sh.tx - sh.sx) * ease;
      sh.y = sh.sy + (sh.ty - sh.sy) * ease;

      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = "#ffe596";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sh.px, sh.py);
      ctx.lineTo(sh.x, sh.y);
      ctx.stroke();

      if (Math.random() > 0.18) {
        sparks.push({
          x: sh.x,
          y: sh.y,
          px: sh.x,
          py: sh.y,
          vx: (Math.random() - 0.5) * 0.8,
          vy: 0.6 + Math.random() * 0.9,
          life: 0.58,
          decay: 0.032,
          size: 1.3,
          color: "#ffd166",
          gravity: 0.02,
          drag: 0.96,
          twinkle: false
        });
      }

      if (p >= 1) {
        detonateFirework(sh.tx, sh.ty, sh.style);
        playFireworkPop(false);
        shells.splice(i, 1);
      }
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * 0.14;
      sw.life -= 0.045;
      if (sw.life <= 0) {
        shockwaves.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = sw.life * 0.65;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.life -= p.decay;

      if (p.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      const flicker = p.twinkle && Math.random() > 0.62 ? 0.3 : 1;
      ctx.globalAlpha = Math.max(0, p.life * flicker);

      if (p.isFlash) {
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.2);
        grad.addColorStop(0, "rgba(255, 250, 230, 0.95)");
        grad.addColorStop(0.4, "rgba(255, 214, 112, 0.45)");
        grad.addColorStop(1, "rgba(255, 214, 112, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;

    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(tick);

  // Touch fireworks on open sky
  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    if (currentScreen === 2) return;

    if (currentScreen === 4) {
      playWhoosh();
      const ty = Math.min(e.clientY, viewH * 0.68);
      launchShell(e.clientX, ty, "double");
      setTimeout(() => {
        const ox = Math.max(40, Math.min(viewW - 40, e.clientX + (Math.random() - 0.5) * 140));
        const oy = Math.max(60, ty + (Math.random() - 0.5) * 70);
        launchShell(ox, oy, "palm");
      }, 140);
    } else {
      detonateFirework(e.clientX, e.clientY, "orbital");
      playFireworkPop(true);
    }
  });

  // =========================================================
  // Screen 1: Ignition Core
  // =========================================================
  let holding = false;
  let holdStart = 0;
  let holdRaf = 0;
  let lastFilamentTime = 0;

  function setHoldProgress(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    holdProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped));
  }

  function finishHold() {
    holding = false;
    cancelAnimationFrame(holdRaf);
    holdBtn.classList.remove("holding");
    ignitionStage.classList.remove("charging");
    stopChargeSound();
    setHoldProgress(1);

    const rect = holdBtn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    addShockwave(cx, cy, 240, "rgba(109, 240, 255, 0.8)");
    playWhoosh();
    playHappyNewYear();
    launchShell(viewW * 0.5, viewH * 0.24, "double", cx);

    setTimeout(() => {
      setHoldProgress(0);
      goToScreen(1);
    }, 520);
  }

  function updateHold(now) {
    if (!holding) return;
    const progress = (now - holdStart) / HOLD_DURATION_MS;
    setHoldProgress(progress);

    if (now - lastFilamentTime > 48) {
      spawnChargeFilament();
      lastFilamentTime = now;
    }

    if (progress >= 1) {
      finishHold();
      return;
    }
    holdRaf = requestAnimationFrame(updateHold);
  }

  function beginHold(e) {
    if (currentScreen !== 0 || holding) return;
    e.preventDefault();
    ensureAudio();
    requestGyroPermission();
    holding = true;
    holdStart = performance.now();
    lastFilamentTime = holdStart;
    holdBtn.classList.add("holding");
    ignitionStage.classList.add("charging");
    startChargeSound();
    holdRaf = requestAnimationFrame(updateHold);
  }

  function cancelHold() {
    if (!holding) return;
    const elapsed = performance.now() - holdStart;
    holding = false;
    cancelAnimationFrame(holdRaf);
    holdBtn.classList.remove("holding");
    ignitionStage.classList.remove("charging");
    stopChargeSound();
    setHoldProgress(0);

    if (elapsed < 350) {
      const sub = holdBtn.querySelector(".hold-sub");
      if (sub) {
        sub.textContent = "tahan 1 detik";
        setTimeout(() => {
          sub.textContent = "nyalakan 2027";
        }, 1200);
      }
    }
  }

  holdBtn.addEventListener("pointerdown", beginHold);
  holdBtn.addEventListener("pointerup", cancelHold);
  holdBtn.addEventListener("pointercancel", cancelHold);
  holdBtn.addEventListener("pointerleave", cancelHold);
  holdBtn.addEventListener("contextmenu", (e) => e.preventDefault());

  holdBtn.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && currentScreen === 0) {
      e.preventDefault();
      ensureAudio();
      finishHold();
    }
  });

  // =========================================================
  // Screen 3: Horizon Pass Card Tilt (Touch + Gyroscope)
  // =========================================================
  let tilting = false;
  let gyroEnabled = false;
  let gyroBound = false;
  let smoothRx = 0;
  let smoothRy = 0;
  let baseBeta = null;

  function onDeviceOrientation(e) {
    if (prefersReducedMotion || tilting || currentScreen !== 2) return;
    if (e.gamma === null || e.beta === null) return;

    if (baseBeta === null) {
      baseBeta = e.beta;
    }

    const maxTilt = 14;
    const rawRy = Math.max(-maxTilt, Math.min(maxTilt, (e.gamma / 30) * maxTilt));
    const deltaBeta = e.beta - baseBeta;
    const rawRx = Math.max(-maxTilt, Math.min(maxTilt, -(deltaBeta / 28) * maxTilt));

    smoothRx += (rawRx - smoothRx) * 0.16;
    smoothRy += (rawRy - smoothRy) * 0.16;

    const gx = 50 + (smoothRy / maxTilt) * 38;
    const gy = 38 - (smoothRx / maxTilt) * 36;

    holoCard.style.setProperty("--rx", `${smoothRx.toFixed(2)}deg`);
    holoCard.style.setProperty("--ry", `${smoothRy.toFixed(2)}deg`);
    holoCard.style.setProperty("--gx", `${gx.toFixed(1)}%`);
    holoCard.style.setProperty("--gy", `${gy.toFixed(1)}%`);
  }

  function bindGyroListener() {
    if (gyroBound) return;
    gyroBound = true;
    gyroEnabled = true;
    window.addEventListener("deviceorientation", onDeviceOrientation, true);
  }

  function requestGyroPermission() {
    if (gyroEnabled || typeof DeviceOrientationEvent === "undefined") return;
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission()
        .then((state) => {
          if (state === "granted") {
            baseBeta = null;
            bindGyroListener();
          }
        })
        .catch(() => {});
    } else {
      bindGyroListener();
    }
  }

  // Auto-bind on Android/desktop browsers that don't require permission
  if (
    typeof DeviceOrientationEvent !== "undefined" &&
    typeof DeviceOrientationEvent.requestPermission !== "function"
  ) {
    bindGyroListener();
  }

  function updateCardTilt(clientX, clientY) {
    const rect = holoCard.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const maxTilt = prefersReducedMotion ? 0 : 12;
    const ry = (px - 0.5) * 2 * maxTilt;
    const rx = (0.5 - py) * 2 * maxTilt;
    holoCard.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    holoCard.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    holoCard.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    holoCard.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
  }

  function resetCardTilt() {
    tilting = false;
    holoCard.classList.remove("tilting");
    holoCard.style.setProperty("--rx", "0deg");
    holoCard.style.setProperty("--ry", "0deg");
    holoCard.style.setProperty("--gx", "50%");
    holoCard.style.setProperty("--gy", "32%");
  }

  holoCard.addEventListener("pointerdown", (e) => {
    requestGyroPermission();
    tilting = true;
    holoCard.classList.add("tilting");
    holoCard.setPointerCapture(e.pointerId);
    updateCardTilt(e.clientX, e.clientY);
  });

  holoCard.addEventListener("pointermove", (e) => {
    if (!tilting && e.pointerType !== "mouse") return;
    updateCardTilt(e.clientX, e.clientY);
  });

  holoCard.addEventListener("pointerup", resetCardTilt);
  holoCard.addEventListener("pointercancel", resetCardTilt);
  holoCard.addEventListener("pointerleave", resetCardTilt);

  toRocketBtn.addEventListener("click", () => {
    ensureAudio();
    goToScreen(3);
  });

  // =========================================================
  // Screen 4: Wish Rocket & Silent Delivery
  // =========================================================
  let rocketDragging = false;
  let rocketStartY = 0;
  let rocketOffsetY = 0;
  let rocketLaunched = false;

  function resetRocket() {
    rocketLaunched = false;
    rocketDragging = false;
    rocketOffsetY = 0;
    rocketHandle.classList.remove("dragging", "launched");
    rocketHandle.style.transform = "";
    rocketHint.textContent = "Geser roket ke atas";
    wishFeedback.textContent = "";
    wishFeedback.classList.remove("show");
  }

  function launchRocket() {
    if (rocketLaunched) return;
    rocketLaunched = true;
    rocketDragging = false;
    ensureAudio();
    playWhoosh();

    lastWish = wishInput.value.trim();
    if (lastWish) {
      wishFeedback.textContent = `“${lastWish}”`;
      wishFeedback.classList.add("show");
      submitWishToDashboard(lastWish);
    }

    rocketHandle.classList.remove("dragging");
    rocketHandle.style.transform = "";
    rocketHandle.classList.add("launched");
    rocketHint.textContent = "Meluncur ke langit 2027...";
    wishInput.blur();

    const rect = rocketHandle.getBoundingClientRect();
    launchShell(viewW * 0.5, viewH * 0.2, "double", rect.left + rect.width / 2);

    setTimeout(() => {
      launchShell(viewW * 0.24, viewH * 0.28, "palm");
      launchShell(viewW * 0.76, viewH * 0.26, "willow");
    }, 460);

    setTimeout(() => {
      goToScreen(4);
    }, 1500);
  }

  rocketHandle.addEventListener("pointerdown", (e) => {
    if (rocketLaunched) return;
    e.preventDefault();
    ensureAudio();
    rocketDragging = true;
    rocketStartY = e.clientY;
    rocketHandle.classList.add("dragging");
    rocketHandle.setPointerCapture(e.pointerId);
  });

  rocketHandle.addEventListener("pointermove", (e) => {
    if (!rocketDragging || rocketLaunched) return;
    const dy = e.clientY - rocketStartY;
    rocketOffsetY = Math.max(-135, Math.min(0, dy));
    rocketHandle.style.transform = `translateY(${rocketOffsetY}px)`;
    if (rocketOffsetY <= -78) {
      launchRocket();
    }
  });

  function endRocketDrag() {
    if (!rocketDragging || rocketLaunched) return;
    rocketDragging = false;
    rocketHandle.classList.remove("dragging");
    rocketHandle.style.transform = "";
  }

  rocketHandle.addEventListener("pointerup", endRocketDrag);
  rocketHandle.addEventListener("pointercancel", endRocketDrag);
  rocketHandle.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowUp") {
      e.preventDefault();
      launchRocket();
    }
  });

  launchFallbackBtn.addEventListener("click", launchRocket);

  // =========================================================
  // Screen 5: Grand Sky Finale & Replay (no reply, no creator)
  // =========================================================
  finaleBtn.addEventListener("click", () => {
    ensureAudio();
    triggerGrandFinale(true);
  });

  replayBtn.addEventListener("click", () => {
    ensureAudio();
    setHoldProgress(0);
    goToScreen(0);
  });
})();
