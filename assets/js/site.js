import { TARGETS, detect, mismatch, recommended } from "./platform.js";
import { RELEASES, assetMeta, latestUrl, loadRelease } from "./release.js";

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

function applyRelease(release) {
  for (const a of document.querySelectorAll("[data-asset]")) {
    const name = a.dataset.asset;
    const meta = a.parentElement.querySelector("[data-meta]");
    a.href = latestUrl(name);
    if (release) meta.textContent = assetMeta(release, name);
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
  if (!a) {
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
    if (!el) return;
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
