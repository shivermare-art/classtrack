// Run with: node --test tests/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { assetMeta, latestUrl, loadRelease } from "../assets/js/release.js";

const API = "https://api.github.com/repos/shivermare-art/classtrack/releases/latest";
const WIN = "ClassTrack-Windows-x64-setup.exe";
const MAC = "ClassTrack-macOS-AppleSilicon.dmg";

const json = (body, ok = true) => ({ ok, json: async () => body });

function fakeFetch(routes) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    const route = routes[url];
    if (route === undefined) throw new Error(`unexpected request: ${url}`);
    if (route instanceof Error) throw route;
    return route;
  };
  fn.calls = calls;
  return fn;
}

test("download links use the fixed latest URL", () => {
  assert.equal(latestUrl(WIN), `https://github.com/shivermare-art/classtrack/releases/latest/download/${WIN}`);
});

test("release.json is used without asking the API", async () => {
  const fetchFn = fakeFetch({
    "release.json": json({ tag_name: "desktop-v1.3.2", published_at: "2026-12-01T10:00:00Z", assets: [{ name: WIN, size: 84_400_000 }] }),
  });
  const release = await loadRelease(fetchFn);
  assert.deepEqual(fetchFn.calls, ["release.json"]);
  assert.equal(release.version, "1.3.2");
  assert.equal(release.date.toISOString(), "2026-12-01T10:00:00.000Z");
  assert.equal(assetMeta(release, WIN), "Version 1.3.2 · 84 MB");
});

test("an asset missing from the release info shows the version without a size", async () => {
  const release = await loadRelease(fakeFetch({ "release.json": json({ tag_name: "v1.3.2", assets: [{ name: WIN, size: 84_400_000 }] }) }));
  assert.equal(assetMeta(release, MAC), "Version 1.3.2");
});

test("release info without assets or with unusable sizes still gives the version", async () => {
  const release = await loadRelease(fakeFetch({ "release.json": json({ tag_name: "v1.3.2", assets: [{ name: WIN }, null] }) }));
  assert.equal(release.date, null);
  assert.equal(assetMeta(release, WIN), "Version 1.3.2");
  const bare = await loadRelease(fakeFetch({ "release.json": json({ tag_name: "v2.0.0" }) }));
  assert.equal(assetMeta(bare, WIN), "Version 2.0.0");
});

for (const [label, route] of [
  ["missing", json(null, false)],
  ["without tag_name", json({})],
  ["null", json(null)],
  ["unparseable", { ok: true, json: async () => { throw new SyntaxError("bad json"); } }],
  ["unreachable", new TypeError("network")],
]) {
  test(`release.json ${label} falls back to the API`, async () => {
    const fetchFn = fakeFetch({ "release.json": route, [API]: json({ tag_name: "v1.4.0", assets: [{ name: MAC, size: 120_000_000, browser_download_url: "https://example.invalid/x" }] }) });
    const release = await loadRelease(fetchFn);
    assert.deepEqual(fetchFn.calls, ["release.json", API]);
    assert.equal(release.version, "1.4.0");
    assert.equal(assetMeta(release, MAC), "Version 1.4.0 · 120 MB");
  });
}

test("no release info at all gives null", async () => {
  assert.equal(await loadRelease(fakeFetch({ "release.json": json(null, false), [API]: json(null, false) })), null);
  assert.equal(await loadRelease(fakeFetch({ "release.json": new TypeError("network"), [API]: new TypeError("network") })), null);
});
