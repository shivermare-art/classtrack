import { TARGETS, detect, mismatch, recommended } from "./platform.js";

// Installers are attached to GitHub Releases of this repository under fixed names, so
// ".../releases/latest/download/<name>" always points at the newest version.
const REPO = "shivermare-art/classtrack";
const RELEASES = `https://github.com/${REPO}/releases`;
const latestUrl = (asset) => `${RELEASES}/latest/download/${asset}`;

// ------------------------------------------------------------------ detection

async function visitor() {
  const nav = navigator;
  const uaData = nav.userAgentData || null;
  let arch = null;
  if (uaData && typeof uaData.getHighEntropyValues === "function") {
    try {
      const v = await uaData.getHighEntropyValues(["architecture"]);
      arch = v.architecture || null;
    } catch {
      /* not allowed or not supported: processor stays unknown */
    }
  }
  return detect({
    userAgent: nav.userAgent || "",
    platform: nav.platform || "",
    maxTouchPoints: nav.maxTouchPoints || 0,
    uaData: uaData ? { platform: uaData.platform, mobile: uaData.mobile } : null,
    arch,
  });
}

// ------------------------------------------------------------------ release info

function formatSize(bytes) {
  return `${Math.round(bytes / 1e6)} MB`;
}

// release.json is written when the site is published (see .github/workflows/pages.yml), so visitors
// do not use up GitHub's API limit of 60 requests an hour per network. The API is the fallback.
async function fetchRelease() {
  try {
    const r = await fetch("release.json", { cache: "no-cache" });
    if (r.ok) return await r.json();
  } catch {
    /* not published yet: ask GitHub */
  }
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  return r.ok ? r.json() : null;
}

async function loadRelease() {
  try {
    const rel = await fetchRelease();
    if (!rel || !rel.tag_name) return null;
    return {
      version: (rel.tag_name || "").replace(/^v|^desktop-v/, ""),
      date: rel.published_at ? new Date(rel.published_at) : null,
      assets: new Map((rel.assets || []).map((a) => [a.name, a])),
    };
  } catch {
    return null; // offline or rate-limited: the fixed "latest" links still work
  }
}

function applyRelease(release) {
  for (const a of document.querySelectorAll("[data-asset]")) {
    const name = a.dataset.asset;
    const meta = a.parentElement.querySelector("[data-meta]");
    a.href = latestUrl(name);
    if (!release) continue;
    const asset = release.assets.get(name);
    if (asset) {
      a.href = asset.browser_download_url;
      meta.textContent = `Version ${release.version} · ${formatSize(asset.size)}`;
    } else {
      // Not built for this release yet: never send people to a missing file.
      a.setAttribute("aria-disabled", "true");
      a.removeAttribute("href");
      a.textContent = "Coming soon";
      meta.textContent = "Not available in this version yet";
    }
  }
  const line = document.querySelector("[data-release-line]");
  if (release && release.version && line) {
    const when = release.date ? ` (${release.date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })})` : "";
    line.textContent = `Latest version: ${release.version}${when}.`;
  }
  document.querySelector("[data-all-releases]").href = RELEASES;
}

// ------------------------------------------------------------------ actions

function startDownload(target) {
  const a = document.querySelector(`[data-target="${target}"][data-asset]`);
  if (!a || a.getAttribute("aria-disabled") === "true") {
    document.getElementById("download").scrollIntoView();
    return;
  }
  window.location.href = a.href;
}

function showPhoneSteps(target) {
  for (const t of ["iphone", "android"]) {
    const open = t === target;
    document.getElementById(`steps-${t}`).hidden = !open;
    document.querySelector(`.pick[data-target="${t}"]`).setAttribute("aria-expanded", String(open));
  }
  document.getElementById(`steps-${target}`).scrollIntoView({ block: "nearest" });
}

function go(target) {
  if (TARGETS[target].kind === "phone") showPhoneSteps(target);
  else startDownload(target);
}

function actionLabel(target) {
  const t = TARGETS[target];
  return t.kind === "phone" ? `Show the ${t.label} steps` : `Download for ${t.label}`;
}

function confirmMismatch(target, problem) {
  const dialog = document.getElementById("mismatch");
  document.getElementById("mismatch-title").textContent = problem.title;
  document.getElementById("mismatch-text").textContent = problem.message;
  const suggest = document.getElementById("mismatch-suggest");
  const anyway = document.getElementById("mismatch-anyway");

  suggest.hidden = !problem.suggest;
  if (problem.suggest) {
    // A phone asking for a computer program is best served by the phone steps.
    suggest.textContent = actionLabel(problem.suggest);
    suggest.onclick = () => {
      dialog.close();
      go(problem.suggest);
    };
  }
  anyway.textContent = TARGETS[target].kind === "phone" ? "Show these steps anyway" : "Download anyway";
  anyway.onclick = () => {
    dialog.close();
    go(target);
  };
  if (typeof dialog.showModal === "function") dialog.showModal();
  else if (window.confirm(`${problem.title}\n\n${problem.message}\n\nContinue anyway?`)) go(target);
}

function wireClicks(device) {
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-target]");
    if (!el || el.getAttribute("aria-disabled") === "true") return;
    const target = el.dataset.target;
    const problem = mismatch(target, device);
    if (problem) {
      e.preventDefault();
      confirmMismatch(target, problem);
    } else if (TARGETS[target].kind === "phone") {
      e.preventDefault();
      showPhoneSteps(target);
    }
    // Matching computer downloads follow their link normally.
  });
}

// ------------------------------------------------------------------ personalize

function personalize(device) {
  const best = recommended(device);
  const note = document.querySelector("[data-device-note]");
  if (device.os !== "unknown") {
    note.hidden = false;
    note.innerHTML = "";
    note.append("You are on ");
    const b = document.createElement("b");
    b.textContent = `${/^[AEIOU]/i.test(device.name) ? "an" : "a"} ${device.name}`;
    note.append(b);
    if (device.device !== "computer") note.append(`. ClassTrack installs on a computer; your ${device.device} connects to it.`);
    else if (!best) note.append(". ClassTrack is available for Windows and Mac.");
  }

  if (best) {
    const t = TARGETS[best];
    if (t.kind === "computer") {
      const card = document.querySelector(`[data-card="${best}"]`);
      card.classList.add("is-recommended");
      card.querySelector(".dl-badge").hidden = false;
      // Put the recommended download first on small screens, where cards stack.
      card.parentElement.prepend(card);
      for (const cta of document.querySelectorAll("[data-hero-cta]")) {
        cta.href = "#download";
        cta.textContent = cta.classList.contains("btn-small") ? "Download" : `Download for ${best === "windows" ? "Windows" : "Mac"}`;
      }
    } else {
      document.querySelector(`.pick[data-target="${best}"] .pick-badge`).hidden = false;
      for (const cta of document.querySelectorAll("[data-hero-cta]")) {
        cta.href = "#phones";
        cta.textContent = cta.classList.contains("btn-small") ? "Get it" : `Set up on your ${device.os === "ios" ? (device.device === "tablet" ? "iPad" : "iPhone") : "phone"}`;
      }
    }
  }
}

// ------------------------------------------------------------------ boot

// Links work immediately (fixed "latest" URLs); release details fill in when GitHub answers.
const releasePromise = loadRelease();
applyRelease(null);
const device = await visitor();
personalize(device);
wireClicks(device);
document.documentElement.dataset.device = `${device.os}-${device.device}`;
const release = await releasePromise;
if (release) applyRelease(release);
