<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logos/oxi-dark-mode.gif">
    <source media="(prefers-color-scheme: light)" srcset="public/logos/oxi-light-mode.gif">
    <img alt="Oxiv" src="public/logos/oxi.gif" width="120" height="120">
  </picture>
</p>

<h1 align="center">Oxiv</h1>

<p align="center">
  Download original media from social platforms without watermarks.
</p>

<p align="center">
  <a href="https://oxivdl.vercel.app">Web App</a> ·
  <a href="https://github.com/zexorion/Oxiv/releases/latest">Android APK</a>
</p>

### What it does

- Streams original media directly from platform CDNs without re-encoding.
- Stateless: no database, accounts, or server-side logging. History stays in `localStorage`.
- Parses public pages with native `fetch` — no Puppeteer, Playwright, or third-party APIs.
- Packages multi-photo posts, slideshows, and albums into a ZIP in the browser using `fflate`.
- English and Arabic (RTL), dark and light themes.

### Supported platforms

- **TikTok** — Watermark-free MP4, photo slideshows, MP3 audio
- **Pinterest** — Original images, MP4 videos, carousels, boards
- **Facebook** — Reels, videos, M4A audio, photos, multi-photo posts and albums
- **X (Twitter)** — MP4 videos (multiple bitrates), GIFs, original photos
- **Instagram** — Reels, photos, multi-item carousels

### Android app

Native Android app built with Expo / React Native (`mobile/`).

- Download the latest signed `arm64-v8a` APK from [GitHub Releases](https://github.com/zexorion/Oxiv/releases/latest).
- Supports **Share → Oxiv** directly from TikTok, Instagram, Facebook, Pinterest, and X.
- Saves videos, photos, and selected carousel items straight into the `Oxiv` gallery album.
- Local-only history, English & Arabic (RTL), dark & light themes.

Release signing certificate (`SHA-256`):

```text
9F:CB:8C:C6:30:0A:21:55:5A:1E:3C:6B:14:B8:8A:27:5C:01:C3:50:DD:E0:BD:4A:EA:63:17:63:43:2C:34:FA
```

### Quick start

**Web** (requires Node.js 18.18+):

```bash
git clone https://github.com/zexorion/Oxiv.git
cd Oxiv
npm install
npm run dev
```

Open `http://localhost:3000`. Run `npm run build` for a production build.

**Mobile** (Expo):

```bash
cd mobile
npm install
npx expo start
```

### License

AGPL-3.0 — see [LICENSE](LICENSE).
