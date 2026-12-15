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

<h3 align="center">
  <a href="https://github.com/khal33d-hub/ffmeg/releases/latest">⬇️ Download Morph (free)</a>
  &nbsp;·&nbsp;
  <a href="#download--install-for-everyone">How to install</a>
</h3>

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
| ✨ | **Video Effects** | Black & white, sepia, vintage, vivid, sharpen, blur, **stabilize**, de-grain, reverse, fades |
| 🎚️ | **Audio Effects** | Fade in / fade out (you pick the length), more or less bass and treble, echo (room, hall, canyon), higher or deeper pitch, remove long silences |
| 🔊 | **Fix Audio** | Even out loudness, remove background hiss, boost/lower volume, or mute |
| 🧪 | **Effects Lab** | **Every** effect your FFmpeg has (440+), grouped and searchable — see below |
| 🎧 | **Add Music** | Add a soundtrack — replace or mix with the original, auto-loop, fade out |
| 🎞️ | **Make a GIF** | High-quality GIFs with a proper color palette |
| 📸 | **Screenshots** | Grab one frame, or one every few seconds |
| 💬 | **Subtitles** | Burn in `.srt` / `.ass` / `.vtt` captions, or add them as a switchable track |
| 🏷️ | **Watermark** | Put your logo in any corner, any size and transparency |
| ℹ️ | **Media Info** | Resolution, length, codecs, bitrate and every track — in plain words |
| ⌨️ | **Custom Command** | Full FFmpeg power for experts, with `{input}`/`{output}` placeholders and ready-made recipes |

The home screen has tabs to narrow the list: **All · Essentials · Audio · Video · Edit · Create · Pro**.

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

### Effects Lab: every FFmpeg effect

The task tools above cover what most people need. The **Effects Lab** is for everything else. It reads the list of effects straight from your FFmpeg, so a newer FFmpeg simply shows more.

- **Grouped and searchable.** There are four tabs: **Audio**, **Video**, **Combine** (two files together, such as picture-in-picture, side by side, transitions, mixing sounds or a waveform video from a song) and **Generate** (make something new, like a tone, noise, colour bars or test patterns). Each tab has groups such as *Echo & space*, *Noise & repair*, *Color & light*, *Green screen & masks* and *Measure & analyse*. Effects get plain names (Echo), with FFmpeg's own name next to them (`aecho`).
- **Stack them.** Add as many effects as you like. They run top to bottom; drag to reorder and switch each one on or off.
- **Every setting.** The controls for each effect are built from FFmpeg itself: sliders for numbers, switches, dropdowns and text. Effects that support it can run only between two times.
- **Preview 10 seconds** before doing the whole file. **Save presets** of your favourite stacks.
- **Measure & analyse** effects (loudness, volume, black frames, scene changes…) show their results on the finished job (click **Results**).
- The FFmpeg command is shown, as everywhere in Morph.

A few effects need something extra that FFmpeg can't guess, such as a subtitle file, a model file (AI noise removal, speech-to-text) or a LUT. When one is missing, Morph shows FFmpeg's own message about it.

---

## Download & install (for everyone)

You don't need to know anything about code to use Morph.

### 1. Find the download

1. Open the [**Releases page**](https://github.com/khal33d-hub/ffmeg/releases/latest). (On the repository's main page, it's the **Releases** link in the right-hand column.)
2. Scroll down to **Assets** under the newest version and click the file for your computer:

| Your computer | Download this file |
|---|---|
| **Windows 10 / 11** (most people) | `Morph-Setup-1.1.0.exe` |
| **Windows**, without installing anything | `Morph-Portable-1.1.0.exe` |
| **Mac with an Apple chip** (M1, M2, M3, M4) | `Morph-1.1.0-arm64.dmg` |
| **Mac with an Intel chip** | `Morph-1.1.0-x64.dmg` |

The numbers (`1.1.0`) are the version and change with each release. Not sure which Mac you have? Click the Apple menu → **About This Mac**: it says *Chip: Apple M…* or *Processor: Intel…*. Morph needs **macOS 12 (Monterey) or newer**.

Ignore the "Source code" links: those are for developers.

**Windows:** your browser may say the file *"isn't commonly downloaded"*. This is normal for new free apps. In **Edge**, click **⋯** next to the download → **Keep** → **Show more** → **Keep anyway**. In **Chrome**, click **Keep** (or **Download anyway**).

> **Mac users:** the Mac versions are built automatically on GitHub's Macs but haven't been tested on a real Mac yet. If something doesn't work, please [open an issue](https://github.com/khal33d-hub/ffmeg/issues).

### Setup or Portable? (Windows)

Both are the same app. The difference is only how it lives on your computer:

| | **Morph-Setup** (installer) | **Morph-Portable** |
|---|---|---|
| What it is | Installs Morph like any normal program | One file that runs Morph directly, no installation |
| Start menu & desktop shortcut | ✅ Yes | ❌ No: double-click the file each time |
| Uninstall | From **Settings → Apps**, like any program | Just delete the file |
| Starts up | Fast | A little slower (it unpacks itself each time) |
| Good for | Everyday use | Trying Morph out, a USB stick, or a PC where you can't install programs |

**If you're unsure, pick Setup.**

### 2. Install it

Morph is free and isn't signed with a paid certificate, so Windows and macOS show a warning the **first time** you open it. The steps below include what to click. You only need to do this once.

#### Windows (Setup)

1. Open your **Downloads** folder and double-click `Morph-Setup-….exe`.
2. If a blue box says **"Windows protected your PC"**, click **More info**, then **Run anyway**.
3. If it asks who to install Morph for, choose **Only for me** (you then don't need an admin password).
4. Keep the suggested folder and click **Install**, then **Finish**.
5. Open Morph from the **Start** menu or the shortcut on your desktop.

#### Windows (Portable)

1. Move `Morph-Portable-….exe` wherever you like (for example, your Desktop).
2. Double-click it. If you see **"Windows protected your PC"**, click **More info**, then **Run anyway**.

#### Mac

1. Open your **Downloads** folder and double-click the `.dmg` file.
2. In the window that opens, drag **Morph** onto the **Applications** folder.
3. Open **Applications** and double-click **Morph**. Your Mac says it can't check the app. Click **Done** (or **Cancel**).
4. Open the Apple menu → **System Settings** → **Privacy & Security**. Scroll down to **Security**. Next to *"Morph was blocked…"*, click **Open Anyway**, type your Mac password, then click **Open Anyway** again.
   (On macOS 14 or older you can instead right-click Morph in Applications → **Open** → **Open**.)

**If your Mac says "Morph is damaged and can't be opened":** the file isn't damaged. macOS says this about some free apps that aren't signed by Apple. Click **Cancel** (not *Move to Bin*), then:

1. Open **Terminal** (Applications → Utilities → Terminal).
2. Copy this line, paste it into Terminal and press **Return**:

   ```
   xattr -cr /Applications/Morph.app
   ```

3. Open Morph from Applications again.

#### Nothing else to install

FFmpeg is **included**, so there's nothing else to install. If you already have FFmpeg, Morph uses yours automatically (you can change this in Settings). The first time you use **Download from Link**, Morph offers to fetch one small free helper (yt-dlp) for you with one click.

### Uninstall

- **Windows (Setup):** *Settings → Apps → Installed apps → Morph → Uninstall*.
- **Windows (Portable):** delete the `.exe` file.
- **Mac:** drag Morph from Applications to the Bin.

Your settings and any helpers Morph downloaded are kept in `%APPDATA%\Morph` (Windows) or `~/Library/Application Support/Morph` (Mac); delete that folder too for a completely clean removal.

---

## Downloading from links

The **Download from Link** tool uses [yt-dlp](https://github.com/yt-dlp/yt-dlp), a free open-source helper that understands TikTok, X, Instagram, Facebook, Reddit, Vimeo, YouTube and [1,000+ other sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md). FFmpeg then joins the picture and sound into one file.

- Paste one or many links (or press <kbd>Ctrl</kbd>+<kbd>V</kbd>, or <kbd>⌘</kbd>+<kbd>V</kbd> on a Mac, anywhere in Morph, or drag a link in from your browser). Morph shows each video's title, thumbnail and length before you download.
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

You need [Node.js](https://nodejs.org) 22.12 or newer (Electron 45 requires it).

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

### Where the built files go

Builds are written to the `dist/` folder (it's ignored by git, so they never end up in the repository):

```
dist/
├── Morph-Setup-1.0.0.exe       ← Windows installer (share this)
├── Morph-Portable-1.0.0.exe    ← Windows portable app (share this)
├── Morph-1.0.0-arm64.dmg       ← Mac, Apple chip (built on a Mac)
├── Morph-1.0.0-x64.dmg         ← Mac, Intel chip (built on a Mac)
└── win-unpacked/Morph.exe      ← the app unpacked, for quick testing only
```

To try your build without installing it, run `dist/win-unpacked/Morph.exe` (made by `npx electron-builder --win --dir`, the fastest build).

### Publishing a release

Users download Morph from the **Releases** page, so the `.exe` / `.dmg` files have to be attached to a release there. Two ways:

**Automatic (recommended).** The workflow in `.github/workflows/release.yml` builds Windows and both Mac versions on GitHub's servers and attaches them to a release for you:

```bash
# bump "version" in package.json first, then:
git tag v1.0.0
git push origin v1.0.0
```

GitHub's own computers run the tests, then build Windows, Mac (Apple chip) and Mac (Intel) at the same time, and finally put all the files on **one draft release** (about 15–20 minutes, sometimes longer if GitHub's Macs are busy; watch it under the repository's **Actions** tab). Nothing is public until you open the draft on the Releases page, write a few lines under *What's new* and click **Publish release**. If any build fails, no release is made: the red ✗ in **Actions** shows why.

**By hand (Windows only).** Run `npm run dist:win`, then on GitHub go to **Releases → Draft a new release**, create a tag such as `v1.0.0`, drag `Morph-Setup-1.0.0.exe` and `Morph-Portable-1.0.0.exe` from `dist/` into the box, and click **Publish release**.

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
│   ├── filters.js        Effects Lab: reads FFmpeg's effects, groups them, builds the filter graph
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
