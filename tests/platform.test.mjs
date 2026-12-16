// Run with: node --test tests/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { detect, mismatch, recommended } from "../assets/js/platform.js";

const UA = {
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidReduced: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidSamsung:
    "Mozilla/5.0 (Linux; Android 13; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36",
  androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  androidTablet:
    "Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  ipadOS: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  macChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  windowsFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  chromebook:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  linux: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
};

test("Android phones are detected in every common browser", () => {
  for (const ua of [UA.androidChrome, UA.androidReduced, UA.androidSamsung, UA.androidFirefox]) {
    const d = detect({ userAgent: ua, maxTouchPoints: 5 });
    assert.equal(d.os, "android", ua);
    assert.equal(d.device, "phone", ua);
  }
});

test("userAgentData wins when present", () => {
  const tablet = detect({ userAgent: UA.androidTablet, uaData: { platform: "Android", mobile: false }, maxTouchPoints: 5 });
  assert.deepEqual([tablet.os, tablet.device], ["android", "tablet"]);
  // Reports disagree (UA says Mobile, userAgentData says not): still a phone.
  const phone = detect({ userAgent: UA.androidReduced, uaData: { platform: "Android", mobile: false }, maxTouchPoints: 5 });
  assert.deepEqual([phone.os, phone.device], ["android", "phone"]);
  // Even if the UA string were frozen to something generic, userAgentData.platform identifies Android.
  const frozen = detect({ userAgent: "Mozilla/5.0", uaData: { platform: "Android", mobile: true } });
  assert.deepEqual([frozen.os, frozen.device], ["android", "phone"]);
  const w = detect({ userAgent: "", uaData: { platform: "Windows", mobile: false } });
  assert.equal(w.os, "windows");
});

test("Android tablets, iPhones and iPads", () => {
  assert.deepEqual(pick(detect({ userAgent: UA.androidTablet, maxTouchPoints: 10 })), ["android", "tablet"]);
  assert.deepEqual(pick(detect({ userAgent: UA.iphoneSafari, maxTouchPoints: 5 })), ["ios", "phone"]);
  assert.deepEqual(pick(detect({ userAgent: UA.iphoneChrome, maxTouchPoints: 5 })), ["ios", "phone"]);
  // iPadOS sends a Mac user agent; touch points tell them apart.
  assert.deepEqual(pick(detect({ userAgent: UA.ipadOS, platform: "MacIntel", maxTouchPoints: 5 })), ["ios", "tablet"]);
  assert.deepEqual(pick(detect({ userAgent: UA.ipadOS, platform: "MacIntel", maxTouchPoints: 1 })), ["ios", "tablet"]);
  assert.deepEqual(pick(detect({ userAgent: UA.macSafari, platform: "MacIntel", maxTouchPoints: 0 })), ["mac", "computer"]);
});

test("computers", () => {
  for (const ua of [UA.windowsChrome, UA.windowsEdge, UA.windowsFirefox]) assert.equal(detect({ userAgent: ua }).os, "windows");
  assert.equal(detect({ userAgent: UA.macChrome, platform: "MacIntel" }).os, "mac");
  assert.equal(detect({ userAgent: UA.chromebook }).os, "chromeos");
  assert.equal(detect({ userAgent: UA.linux }).os, "linux");
  assert.equal(detect({ userAgent: "curl/8" }).os, "unknown");
});

test("Mac detected but no download offered", () => {
  assert.equal(detect({ userAgent: UA.macChrome, arch: "arm" }).os, "mac");
  assert.equal(detect({ userAgent: UA.macChrome, arch: "x86" }).os, "mac");
  assert.equal(detect({ userAgent: UA.macSafari }).os, "mac");
  assert.equal(recommended(detect({ userAgent: UA.macChrome, arch: "x86" })), null);
  assert.equal(recommended(detect({ userAgent: UA.macSafari })), null);
});

test("Android phone choosing the iPhone version is warned, and pointed to Android", () => {
  const d = detect({ userAgent: UA.androidChrome, maxTouchPoints: 5 });
  const m = mismatch("iphone", d);
  assert.ok(m);
  assert.match(m.title, /iPhone/);
  assert.match(m.message, /Android phone/);
  assert.equal(m.suggest, "android");
  assert.equal(mismatch("android", d), null);
});

test("iPhone choosing the Android version is warned", () => {
  const d = detect({ userAgent: UA.iphoneSafari, maxTouchPoints: 5 });
  const m = mismatch("android", d);
  assert.equal(m.suggest, "iphone");
  assert.match(m.message, /an iPhone/);
  assert.equal(mismatch("iphone", d), null);
});

test("iPad counts as Apple for the phone steps", () => {
  const d = detect({ userAgent: UA.ipadOS, platform: "MacIntel", maxTouchPoints: 5 });
  assert.equal(mismatch("iphone", d), null);
  assert.equal(mismatch("android", d).suggest, "iphone");
  assert.ok(mismatch("windows", d), "an iPad cannot install the Windows program");
});

test("phones trying to download computer programs are warned", () => {
  for (const ua of [UA.androidChrome, UA.iphoneSafari]) {
    const d = detect({ userAgent: ua, maxTouchPoints: 5 });
    for (const target of ["windows"]) {
      const m = mismatch(target, d);
      assert.ok(m, `${target} on ${ua}`);
      assert.match(m.title, /computers/);
    }
  }
});

test("computers: wrong operating system", () => {
  const win = detect({ userAgent: UA.windowsChrome });
  assert.equal(mismatch("windows", win), null);

  const macUnknown = detect({ userAgent: UA.macSafari });
  assert.equal(mismatch("windows", macUnknown).suggest, null);

  assert.equal(mismatch("windows", detect({ userAgent: UA.chromebook })).suggest, null);
});

test("computers may read the phone steps (an admin setting up teachers)", () => {
  const win = detect({ userAgent: UA.windowsChrome });
  assert.equal(mismatch("iphone", win), null);
  assert.equal(mismatch("android", win), null);
});

test("unknown devices never get a warning", () => {
  const d = detect({ userAgent: "" });
  for (const t of ["windows", "iphone", "android"]) assert.equal(mismatch(t, d), null);
});

function pick(d) {
  return [d.os, d.device];
}
