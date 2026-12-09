# ClassTrack downloads

The download website for ClassTrack, attendance and parent alerts for coaching institutes and home tutors: https://shivermare-art.github.io/classtrack/

Installers are attached to this repository's [Releases](https://github.com/shivermare-art/classtrack/releases).
The program's source code is kept in a separate private repository; this repository holds only the website and the published installers.

## The website

Plain HTML, CSS and JavaScript with no build step.

- `index.html`: the page.
- `assets/js/platform.js`: device detection and the "wrong download" checks (pure functions).
- `assets/js/site.js`: wires detection, the latest release and the warning dialog into the page.
- `connect/index.html`: where a phone types the 8-character phone code shown by ClassTrack 1.2.0 under **Connect phones**.
  Later versions went back to a QR code, so nothing on the site links here; the page stays so that 1.2.0 installs keep working until they update.
- `assets/js/connect.js`: turns the code back into the computer's local address (pure functions); `assets/js/connect-page.js` wires it into the page and opens `http://<ip>:<port>/`.
  The code is the address itself, so nothing is looked up online. The rules match the app's `backend/app/core/connect_code.py`.
- `tests/platform.test.mjs`: detection tests over real browser user agents.
- `tests/connect.test.mjs`: decodes the same example codes as the app's tests and checks that typos are caught.
- `tests/connect-caret.test.mjs`: checks the caret stays where the person is typing while the code is formatted.

Run the tests with `node --test tests/*.test.mjs`.

The page reads the latest release from the GitHub API to show the version and file sizes, and disables a download that the release does not contain.
Download links use fixed asset names (`ClassTrack-macOS-AppleSilicon.dmg`, `ClassTrack-macOS-Intel.dmg`, `ClassTrack-Windows-x64-setup.exe`), so publishing a new release updates the site without editing it.

Preview locally:

```bash
python3 -m http.server 8642
```

Pushes to `main` run the tests and deploy to GitHub Pages (`.github/workflows/pages.yml`).

Inter font: SIL Open Font License, see `assets/fonts/OFL.txt`.
