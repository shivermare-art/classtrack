// Device detection and "wrong download" checks for the ClassTrack download page.
// Pure functions (no DOM access) so they can be unit-tested: see tests/platform.test.mjs.

/** Download targets offered on the page. */
export const TARGETS = {
  windows: { label: "Windows", kind: "computer", os: "windows" },
  iphone: { label: "iPhone and iPad", kind: "phone", os: "ios" },
  android: { label: "Android", kind: "phone", os: "android" },
};

const OS_NAMES = {
  windows: "Windows computer",
  ios: "iPhone",
  ipad: "iPad",
  android: "Android phone",
  "android-tablet": "Android tablet",
  chromeos: "Chromebook",
  linux: "Linux computer",
  unknown: "device",
};

/**
 * Work out what the visitor is using.
 *
 * Input mirrors what browsers expose: `navigator.userAgent`, `navigator.platform`,
 * `navigator.maxTouchPoints`, and `navigator.userAgentData` (Chromium only; may be undefined).
 * `arch` comes from `userAgentData.getHighEntropyValues(["architecture"])` when available.
 *
 * Returns { os, device, arch, name } where
 *   os:     windows | mac | ios | android | chromeos | linux | unknown
 *   device: computer | phone | tablet
 *   arch:   arm | x86 | null (null = could not tell; only Chromium reports it)
 */
export function detect({ userAgent = "", platform = "", maxTouchPoints = 0, uaData = null, arch = null } = {}) {
  const ua = userAgent;
  const uaPlatform = (uaData && uaData.platform) || "";
  let os = "unknown";
  let device = "computer";

  // Order matters: Android UAs contain "Linux", iPadOS pretends to be a Mac, Windows Phone is gone.
  if (/Android/i.test(ua) || uaPlatform === "Android") {
    os = "android";
    // Android phones include "Mobile" in the user agent; tablets do not. Either signal means phone, so
    // a browser whose two reports disagree (emulators, privacy tools) is still treated as a phone.
    const mobile = /Mobile/i.test(ua) || (uaData && uaData.mobile === true);
    device = mobile ? "phone" : "tablet";
  } else if (/iPhone|iPod/i.test(ua)) {
    os = "ios";
    device = "phone";
  } else if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 0)) {
    // iPadOS 13+ sends a desktop Mac user agent; only touch support gives it away (no Mac has a
    // touchscreen, so any touch point means iPad).
    os = "ios";
    device = "tablet";
  } else if (/CrOS/i.test(ua) || uaPlatform === "Chrome OS") {
    os = "chromeos";
  } else if (/Windows/i.test(ua) || uaPlatform === "Windows" || /^Win/i.test(platform)) {
    os = "windows";
  } else if (/Macintosh|Mac OS X/i.test(ua) || uaPlatform === "macOS" || /^Mac/i.test(platform)) {
    os = "mac";
  } else if (/Linux/i.test(ua) || uaPlatform === "Linux") {
    os = "linux";
  }

  let cpu = null;
  if (arch === "arm" || arch === "x86") cpu = arch;

  let name = OS_NAMES[os];
  if (os === "ios" && device === "tablet") name = OS_NAMES.ipad;
  if (os === "android" && device === "tablet") name = OS_NAMES["android-tablet"];
  if (os === "mac") name = "Mac";
  return { os, device, arch: cpu, name };
}

/** The download that fits this visitor best, or null when nothing fits (e.g. Linux). */
export function recommended(d) {
  if (d.os === "windows") return "windows";
  if (d.os === "ios") return "iphone";
  if (d.os === "android") return "android";
  return null;
}

function article(word) {
  return /^[AEIOU]/i.test(word) ? "an" : "a";
}

/**
 * Is `target` the wrong choice for this visitor?
 *
 * Returns null when it is fine (or when we cannot tell), otherwise
 *   { title, message, suggest } where `suggest` is the target that fits, or null.
 */
export function mismatch(target, d) {
  const t = TARGETS[target];
  if (!t || d.os === "unknown") return null;
  const suggest = recommended(d);
  const youHave = `${article(d.name)} ${d.name}`;

  if (t.kind === "phone") {
    if (d.device === "computer") {
      // Reading the phone steps on a computer is normal (e.g. an admin preparing for teachers).
      return null;
    }
    if (t.os !== d.os) {
      return {
        title: `This is the ${t.label} version`,
        message:
          `You are using ${youHave}. The ${t.label} steps will not work on it. ` +
          `Use the ${TARGETS[suggest].label} steps instead.`,
        suggest,
      };
    }
    return null;
  }

  // Computer programs.
  if (d.device !== "computer") {
    return {
      title: "This program is for computers",
      message:
        `You are using ${youHave}. The ${t.label} program cannot be installed on it. ` +
        `ClassTrack runs on a Windows computer at your institute or home, ` +
        `and phones connect to it over Wi-Fi.`,
      suggest,
    };
  }
  if (d.os !== "windows") {
    return {
      title: `This is the ${t.label} version`,
      message: `You are using ${youHave}. ClassTrack is available for Windows only, so this download will not install here.`,
      suggest: null,
    };
  }
  return null;
}
