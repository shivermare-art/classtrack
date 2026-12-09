// Installers are attached to GitHub Releases of this repository under fixed names, so
// ".../releases/latest/download/<name>" always points at the newest version.
export const REPO = "shivermare-art/classtrack";
export const RELEASES = `https://github.com/${REPO}/releases`;
export const latestUrl = (asset) => `${RELEASES}/latest/download/${asset}`;

function formatSize(bytes) {
  return `${Math.round(bytes / 1e6)} MB`;
}

// release.json is written when the site is published on GitHub Pages (see .github/workflows/pages.yml)
// and kept up to date by railway/start.sh on Railway, so visitors do not use up GitHub's API limit of
// 60 requests an hour per network. The API is the fallback.
async function fetchRelease(fetchFn) {
  try {
    const r = await fetchFn("release.json", { cache: "no-cache" });
    if (r.ok) {
      const rel = await r.json();
      if (rel && rel.tag_name) return rel;
    }
  } catch {
    /* not published yet or unreadable: ask GitHub */
  }
  const r = await fetchFn(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  return r.ok ? r.json() : null;
}

// Version, date and file sizes only: download links never depend on this.
export async function loadRelease(fetchFn = fetch) {
  try {
    const rel = await fetchRelease(fetchFn);
    if (!rel || !rel.tag_name) return null;
    const sizes = new Map();
    for (const a of Array.isArray(rel.assets) ? rel.assets : []) {
      if (a && typeof a.name === "string" && Number.isFinite(a.size)) sizes.set(a.name, a.size);
    }
    return {
      version: rel.tag_name.replace(/^v|^desktop-v/, ""),
      date: rel.published_at ? new Date(rel.published_at) : null,
      sizes,
    };
  } catch {
    return null; // offline or rate-limited: the fixed "latest" links still work
  }
}

export function assetMeta(release, name) {
  const size = release.sizes.get(name);
  return size === undefined ? `Version ${release.version}` : `Version ${release.version} · ${formatSize(size)}`;
}
