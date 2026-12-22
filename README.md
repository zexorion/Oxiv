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

### Quick start

Requires Node.js 18.18+.

```bash
git clone https://github.com/zexorion/Oxiv.git
cd Oxiv
npm install
npm run dev
```

Open `http://localhost:3000`.

To create a production build:

```bash
npm run build
```

### License

AGPL-3.0 — see [LICENSE](LICENSE).
