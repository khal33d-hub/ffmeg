<p align="center">
  <img src="build/icon.png" width="112" alt="Morph logo" />
</p>

<h1 align="center">Morph</h1>
<p align="center"><b>A friendly, beautiful face for FFmpeg.</b><br/>
Convert, compress, trim and transform video, audio and images — or save videos from TikTok, X and 1,000+ sites. No command line, no jargon.</p>

<p align="center">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-7c5cff" />
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Intel%20%26%20Apple%20Silicon-c056ff" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-ff6a9a" />
</p>

<p align="center">
  <img src="docs/home.png" alt="Morph home screen" width="820" />
</p>

---

## What can it do?

Drop a file in, pick what you want, press the big button. That's it.

| | Tool | What it does |
|---|---|---|
| ⬇️ | **Download from Link** | Paste a TikTok, X (Twitter), Instagram, Facebook, Reddit, YouTube… link and save the video (MP4) or just the sound (MP3/M4A) |
| 🔁 | **Convert** | MP4, MOV, MKV, WebM, AVI, MP3, M4A, WAV, FLAC, OGG, Opus, GIF, JPG, PNG, WebP |
| 🗜️ | **Compress** | Make videos smaller — pick a quality, or type a target size like *“under 25 MB”* |
| ✂️ | **Trim & Cut** | Drag handles on a timeline to keep just the part you want |
| 🎵 | **Extract Audio** | Save the sound from a video as MP3, WAV, FLAC… |
| 📐 | **Resize & Crop** | 4K → 360p, or reshape for TikTok (9:16), Instagram (1:1, 4:5), YouTube (16:9) with crop, bars or a blurred background |
| 🔄 | **Rotate & Flip** | Fix sideways phone videos, mirror selfies |
| ⏩ | **Change Speed** | 0.25× slow-mo to 8× timelapse, voices keep their natural pitch |
| 🧩 | **Join Files** | Put clips back-to-back (drag to reorder) — different sizes are handled for you |
| ✨ | **Effects & Filters** | Black & white, sepia, vintage, vivid, sharpen, blur, **stabilize**, de-grain, reverse, fades |
| 🔊 | **Fix Audio** | Even out loudness, remove background hiss, boost/lower volume, or mute |
| 🎧 | **Add Music** | Add a soundtrack — replace or mix with the original, auto-loop, fade out |
| 🎞️ | **Make a GIF** | High-quality GIFs with a proper color palette |
| 📸 | **Screenshots** | Grab one frame, or one every few seconds |
| 💬 | **Subtitles** | Burn in `.srt` / `.ass` / `.vtt` captions, or add them as a switchable track |
| 🏷️ | **Watermark** | Put your logo in any corner, any size and transparency |
| ℹ️ | **Media Info** | Resolution, length, codecs, bitrate and every track — in plain words |
| ⌨️ | **Custom Command** | Full FFmpeg power for experts, with `{input}`/`{output}` placeholders and ready-made recipes |

Plus:

- **Batch processing** – add 50 files, convert them all in one go.
- **Live progress** with time left, speed, and a progress bar on the taskbar / dock.
- **See the command** – every tool shows the exact FFmpeg command it will run. Great for learning.
- **Dark & light themes**, smooth animations (with a *reduced motion* option), drag & drop everywhere.
- **Private** – everything happens on your computer. Nothing is uploaded anywhere.
- **Notifications** when a long job finishes in the background.
- **Sets itself up** – no FFmpeg or yt-dlp on the computer? Morph offers a one-click install (see below).

<p align="center">
  <img src="docs/trim.png" alt="Trim tool" width="49%" />
  <img src="docs/resize-light.png" alt="Resize tool in light theme" width="49%" />
</p>

---

## Install (for everyone)

Go to the [**Releases**](../../releases) page and download:

| Your computer | Download |
|---|---|
| Windows | `Morph-Setup-x.y.z.exe` (installer) or `Morph-Portable-x.y.z.exe` (no install) |
| Mac with Apple chip (M1/M2/M3/M4) | `Morph-x.y.z-arm64.dmg` |
| Mac with Intel chip | `Morph-x.y.z-x64.dmg` |

FFmpeg is **included** — you don't need to install anything else. If you already have FFmpeg installed, Morph uses yours automatically (you can change this in Settings).

### “Windows protected your PC” / “Apple cannot check it for malicious software”

Morph is free and isn't signed with a paid certificate, so your computer will warn you the first time:

- **Windows:** click **More info → Run anyway**.
- **macOS:** open the app from Finder with **right-click → Open → Open**. (Or go to *System Settings → Privacy & Security* and click **Open Anyway**.)

You only need to do this once.

---

## Downloading from links

The **Download from Link** tool uses [yt-dlp](https://github.com/yt-dlp/yt-dlp), a free open-source helper that understands TikTok, X, Instagram, Facebook, Reddit, Vimeo, YouTube and [1,000+ other sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md). FFmpeg then joins the picture and sound into one file.

- Paste one or many links (or press <kbd>Ctrl</kbd>+<kbd>V</kbd> anywhere in Morph, or drag a link in from your browser). Morph shows each video's title, thumbnail and length before you download.
- Files go to your **Downloads** folder (change it in Settings). Video is saved as H.264/AAC MP4 so it plays on any phone or computer.
- Private, age-restricted or login-only posts can't be downloaded. Some sites may block certain networks or regions; YouTube sometimes needs extra steps that yt-dlp documents.
- **Only download things you have the right to.** Respect the site's terms and the creator's copyright.

## One-click setup of FFmpeg and yt-dlp

Morph uses copies that are already on your computer when it can find them (on `PATH`, Homebrew, WinGet, Scoop, Chocolatey…). If something is missing, it offers to install it for you, just for Morph, with no admin rights:

| Helper | Downloaded from | How it's checked |
|---|---|---|
| **FFmpeg + ffprobe** | official [`ffmpeg-static` release](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) for your system | SHA-256 from GitHub's release metadata |
| **yt-dlp** | latest [yt-dlp release](https://github.com/yt-dlp/yt-dlp/releases/latest) (single file, no Python needed) | SHA-256 from yt-dlp's own `SHA2-256SUMS` |

A file whose checksum doesn't match is deleted and never run. They are stored in Morph's data folder (`%APPDATA%\Morph\bin` on Windows, `~/Library/Application Support/Morph/bin` on Mac). Because websites change often, Morph's own copy of yt-dlp checks for a newer version every few days, and you can update it any time in **Settings → Engines**.

Release builds of Morph already include FFmpeg, so most people will only ever be asked about yt-dlp.

---

## Run from source (for developers)

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/khal33d-hub/ffmeg.git
cd ffmeg
npm install      # also downloads a bundled copy of FFmpeg
npm start        # launch the app
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run dev` | Start with DevTools open |
| `npm test` | Generate sample media and run **every tool** through FFmpeg (47 checks) |
| `npm run test:download` | Pretend to be a fresh computer: install FFmpeg + yt-dlp into `test-output/bin`, then download test links (pass your own links as arguments) |
| `npm run smoke` | Launch the app invisibly and save a screenshot to `test-output/` |
| `npm run icon` | Re-render `build/icon.png` from `build/icon.svg` |
| `npm run dist:win` | Build the Windows installer + portable `.exe` into `dist/` |
| `npm run dist:mac` | Build the macOS `.dmg` + `.zip` into `dist/` (run on a Mac) |

### Publishing a release

The GitHub Actions workflow in `.github/workflows/release.yml` builds Windows and macOS (Intel + Apple Silicon) installers automatically:

```bash
# bump "version" in package.json first, then:
git tag v1.0.0
git push origin v1.0.0
```

A few minutes later the installers appear on the Releases page.

---

## How it works

```
src/
├── main/                 ← Electron "back end" (Node.js)
│   ├── main.js           window, settings, IPC, notifications
│   ├── preload.js        the only bridge the UI can use (safe, sandboxed)
│   ├── engine.js         finds FFmpeg / yt-dlp, reads media info, runs jobs with live progress
│   ├── installer.js      one-click, checksum-verified install of FFmpeg and yt-dlp
│   ├── tools.js          ★ every tool: its options + the FFmpeg arguments it builds
│   └── jobs.js           queue: batches, cancel, cleanup, output naming
└── renderer/             ← the UI (plain HTML/CSS/JS, no framework)
    ├── index.html
    ├── styles.css
    ├── icons.js
    └── app.js
```

### Adding a new tool

Open `src/main/tools.js` and add an object to the `TOOLS` list. The UI is generated from it automatically:

```js
{
  id: 'grayscale', name: 'Black & White', category: 'Edit', icon: 'sparkles', color: '#999',
  tagline: 'Remove all color', description: 'Turns your video black and white.',
  keywords: ['gray', 'mono'], accepts: ['video'], multi: 'batch', verb: 'Convert',
  fields: [
    { id: 'strength', type: 'slider', label: 'Strength', min: 0, max: 100, default: 100, unit: '%' },
  ],
  plan: ({ input }) => ({ ext: 'mp4', suffix: 'bw' }),
  args: ({ input, output, opts }) => ['-i', input, '-vf', `hue=s=${1 - opts.strength / 100}`, output],
}
```

Field types: `choice`, `slider`, `toggle`, `number`, `text`, `file`, `range` (timeline), `time`, `recipes`. Use `showIf` to show a field only for certain choices and `advanced: true` to tuck it under *More options*. Then add a case to `scripts/test-tools.js` and run `npm test`.

---

## Security

- The UI runs sandboxed with `contextIsolation` on and Node.js off; it can only call the functions in `preload.js`.
- FFmpeg is started directly (never through a shell), so file names can't inject commands.
- The page has a strict Content-Security-Policy: no remote scripts and no network requests. The only thing it loads from the internet is the preview thumbnail of a link you pasted.
- Helpers Morph installs are downloaded over HTTPS from their official GitHub releases and checked against SHA-256 checksums before they are used.

## License

Morph is [MIT licensed](LICENSE). FFmpeg is a separate project by the [FFmpeg developers](https://ffmpeg.org), licensed under the LGPL/GPL; release builds include an FFmpeg binary from [`ffmpeg-static`](https://github.com/eugeneware/ffmpeg-static). yt-dlp is a separate project ([Unlicense](https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE)); Morph downloads it on request and does not ship it. Morph is not affiliated with the FFmpeg or yt-dlp projects.
