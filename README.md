# ClassTrack downloads

The download website for ClassTrack, attendance and parent alerts for coaching institutes and home tutors: https://shivermare-art.github.io/classtrack/

Installers are attached to this repository's [Releases](https://github.com/shivermare-art/classtrack/releases).
The program's source code is kept in a separate private repository; this repository holds only the website and the published installers.

## The website

Plain HTML, CSS and JavaScript with no build step.

- `index.html`: the page.
- `assets/js/platform.js`: device detection and the "wrong download" checks (pure functions).
- `assets/js/site.js`: wires detection, the latest release and the warning dialog into the page.
- `assets/js/release.js`: the fixed download links and the latest release information (version, date, file sizes).
- `connect/index.html`: where a phone types the 8-character phone code shown by ClassTrack 1.2.0 under **Connect phones**.
  Later versions went back to a QR code, so nothing on the site links here; the page stays so that 1.2.0 installs keep working until they update.
- `assets/js/connect.js`: turns the code back into the computer's local address (pure functions); `assets/js/connect-page.js` wires it into the page and opens `http://<ip>:<port>/`.
  The code is the address itself, so nothing is looked up online. The rules match the app's `backend/app/core/connect_code.py`.
- `tests/platform.test.mjs`: detection tests over real browser user agents.
- `tests/release.test.mjs`: checks the release information comes from `release.json` first and from the GitHub API only as a fallback.
- `tests/connect.test.mjs`: decodes the same example codes as the app's tests and checks that typos are caught.
- `tests/connect-caret.test.mjs`: checks the caret stays where the person is typing while the code is formatted.

Run the tests with `node --test tests/*.test.mjs`.

The page shows the latest version and file sizes from `release.json`, which the Pages workflow writes from the latest release when it publishes the site (the app repository's `publish_release.py` re-runs it after each release); it asks the GitHub API only if that file is missing or has no version, because the API allows 60 requests an hour per network.
That information is used only for the version, date and file sizes: a download is never hidden or disabled because of it, and a file missing from it just shows no size.
Download links use fixed asset names (`ClassTrack-macOS-AppleSilicon.dmg`, `ClassTrack-macOS-Intel.dmg`, `ClassTrack-Windows-x64-setup.exe`), so publishing a new release updates the site without editing it.

Preview locally:

```bash
python3 -m http.server 8642
```

Pushes to `main` run the tests and deploy to GitHub Pages (`.github/workflows/pages.yml`).

### Railway

The same site also runs on Railway from the `Dockerfile` (settings in `railway.json`): Caddy serves the files (`railway/Caddyfile`), and `railway/start.sh` refreshes `release.json` every 10 minutes, so a new release appears there without a redeploy.
It copies the file from the GitHub Pages site (set `RELEASE_JSON_URL` to use another address) and asks GitHub's API only if that fails.
Failed refreshes are logged, and while there is no file yet it retries every 30 seconds.
Pages, scripts, styles and `release.json` are served with `Cache-Control: no-cache`; fonts and images are cached for an hour.
Deploy with `railway up` from this folder, or connect the repository in Railway to deploy every push to `main`.
Run it locally with `docker build -t classtrack-site . && docker run -p 8080:8080 classtrack-site`.

Inter font: SIL Open Font License, see `assets/fonts/OFL.txt`.
