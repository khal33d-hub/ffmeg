<p align="center">
  <img src="build/icon.png" width="112" alt="Morph logo" />
</p>

<h1 align="center">Morph</h1>
<p align="center"><b>A desktop app for FFmpeg.</b><br/>
Convert, compress, trim and edit video, audio and images, or save videos from TikTok, X and 1,000+ other sites. You don't need the command line.</p>

<p align="center">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-7c5cff" />
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Intel%20%26%20Apple%20Silicon-c056ff" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-ff6a9a" />
</p>

<h3 align="center">
  <a href="https://github.com/khal33d-hub/ffmeg/releases/latest">Download Morph (free)</a>
  &nbsp;·&nbsp;
  <a href="#download-and-install">How to install</a>
</h3>

<p align="center">
  <img src="docs/home.png" alt="Morph home screen in the Plain design" width="820" />
</p>

---

## What can it do?

Drop a file in, pick a tool, choose your options and press the big button.

| Tool | What it does |
|---|---|
| Download from Link | Paste a link from TikTok, X (Twitter), Instagram, Facebook, Reddit, YouTube or another site. Save the video as MP4, or only the sound as MP3 or M4A. |
| Convert | Change a file to MP4, MOV, MKV, WebM, AVI, MP3, M4A, WAV, FLAC, OGG, Opus, GIF, JPG, PNG or WebP. |
| Compress | Make videos smaller. Pick a quality, or type a target size, for example 25 MB. |
| Trim & Cut | Drag two handles on a timeline to keep only the part you want. |
| Extract Audio | Save the sound of a video as MP3, WAV, FLAC and other formats. |
| Resize & Crop | Change the size from 4K down to 360p. Reshape for TikTok (9:16), Instagram (1:1, 4:5) or YouTube (16:9) with a crop, black bars or a blurred background. |
| Rotate & Flip | Fix sideways phone videos and mirror selfies. |
| Change Speed | Play from 0.25× (slow motion) to 8× (timelapse). Voices keep their normal pitch. |
| Join Files | Put clips one after another. Drag to change the order. Morph handles clips of different sizes. |
| Video Effects | Black and white, sepia, vintage, vivid, sharpen, blur, stabilise, remove grain, reverse and fades. |
| Audio Effects | Fade in and fade out with a length you choose, more or less bass and treble, echo (room, hall or canyon), higher or deeper pitch, and removal of long silences. |
| Fix Audio | Even out the loudness, remove background hiss, change the volume or mute. |
| Effects Lab | Use any of the 440+ effects in your copy of FFmpeg, in groups that you can search. See [Effects Lab](#effects-lab-every-ffmpeg-effect). |
| Add Music | Add a soundtrack. Replace the original sound or mix the two. Morph can repeat the music and fade it out. |
| Make a GIF | Make high-quality GIFs with a colour palette made for each clip. |
| Screenshots | Save one frame, or one frame every few seconds. |
| Subtitles | Burn `.srt`, `.ass` or `.vtt` captions into the picture, or add them as a track that viewers can turn on. |
| Watermark | Put your logo in any corner, at any size and transparency. |
| Media Info | See the resolution, length, codecs, bitrate and every track, in plain words. |
| Custom Command | Write your own FFmpeg options with `{input}` and `{output}` placeholders, or start from a recipe. |

The home screen puts the tools in four groups: Everyday, Sound, Picture, and Make and more. Type in the search box, or press `/`, to find a tool by name.

Other features:

- Add 50 files and process them all in one go.
- See the time left, the speed and a progress bar on the taskbar or dock.
- Each tool shows the exact FFmpeg command it will run, so you can learn FFmpeg from it.
- Choose one of two designs in Settings. **Plain** is the default: calm, with a numbered list of tools. **Control panel** shows all 20 tools as tiles on one screen, for people who already know video editing.
- Each design has a light and a dark theme. You can also reduce the animations.
- Drag and drop files anywhere in the window.
- Your files stay on your computer. Morph does not upload them.
- Get a notification when a long job finishes in the background.
- If FFmpeg or yt-dlp is missing, Morph installs it with one click. See [one-click setup](#one-click-setup-of-ffmpeg-and-yt-dlp).

<p align="center">
  <img src="docs/home-panel.png" alt="Home screen in the Control panel design" width="49%" />
  <img src="docs/compress-panel-dark.png" alt="Compress tool in the Control panel design, dark theme" width="49%" />
</p>
<p align="center">
  <img src="docs/trim.png" alt="Trim tool in the Plain design" width="49%" />
  <img src="docs/effects.png" alt="Effects Lab in the Plain design" width="49%" />
</p>

### Effects Lab: every FFmpeg effect

The task tools above cover what most people need. The Effects Lab is for everything else. It reads the list of effects from your copy of FFmpeg, so a newer FFmpeg shows more effects.

- **Groups and search.** There are four tabs: Audio, Video, Combine and Generate. Combine uses two files together, for example picture-in-picture, side by side, transitions, mixed sounds or a waveform video from a song. Generate makes something new, for example a tone, noise, colour bars or a test pattern.
- Each tab has groups, for example *Echo & space*, *Noise & repair*, *Color & light*, *Green screen & masks* and *Measure & analyse*.
- Each effect has a plain name, for example Echo, with the FFmpeg name next to it, for example `aecho`.
- **Stacks.** Add as many effects as you like. They run from top to bottom. Drag them to change the order, and turn each one on or off.
- **All settings.** Morph makes the controls for each effect from FFmpeg's own data: sliders for numbers, switches, lists and text boxes. Some effects can run only between two times that you choose.
- **Preview.** Preview 10 seconds before you process the whole file. Save your favourite stacks as presets.
- **Results.** The *Measure & analyse* effects, for example loudness, volume, black frames and scene changes, show their results on the finished job. Click **Results** to see them.
- Each stack shows its FFmpeg command, like every other tool in Morph.

Some effects need an extra file that FFmpeg can't guess: a subtitle file, a model file for AI noise removal or speech-to-text, or a LUT. If the file is missing, Morph shows the FFmpeg error message about it.

---

## Download and install

You don't need to know anything about code to use Morph.

### 1. Find the download

1. Open the [Releases page](https://github.com/khal33d-hub/ffmeg/releases/latest). On the main page of the repository, it is the **Releases** link in the right-hand column.
2. Scroll down to **Assets** under the newest version, and click the file for your computer.

| Your computer | Download this file |
|---|---|
| Windows 10 or 11 (most people) | `Morph-Setup-1.2.0.exe` |
| Windows, without installing anything | `Morph-Portable-1.2.0.exe` |
| Mac with an Apple chip (M1, M2, M3, M4) | `Morph-1.2.0-arm64.dmg` |
| Mac with an Intel chip | `Morph-1.2.0-x64.dmg` |

The number `1.2.0` is the version. It changes with each release.

To find which Mac you have, open the Apple menu and click **About This Mac**. It shows *Chip: Apple M…* or *Processor: Intel…*. Morph needs macOS 12 (Monterey) or newer.

Ignore the "Source code" links. They are for developers.

**Windows:** your browser may say that the file "isn't commonly downloaded". Browsers say this about most new free apps. In Edge, click **⋯** next to the download, then **Keep**, then **Show more**, then **Keep anyway**. In Chrome, click **Keep** or **Download anyway**.

> **Mac users:** GitHub builds the Mac versions automatically, but nobody has tested them on a real Mac yet. If something doesn't work, please [open an issue](https://github.com/khal33d-hub/ffmeg/issues).

### Setup or Portable? (Windows)

Both files contain the same app. They install it in different ways.

| | Morph-Setup (installer) | Morph-Portable |
|---|---|---|
| What it is | Installs Morph like any other program | One file that runs Morph with no installation |
| Start menu and desktop shortcut | Yes | No. Double-click the file each time. |
| Uninstall | In Windows Settings, under **Apps** | Delete the file |
| Start-up time | Fast | Slower, because it unpacks itself each time |
| Good for | Everyday use | Trying Morph, a USB stick, or a PC where you can't install programs |

If you're not sure, choose Setup.

### 2. Install it

Morph is free and isn't signed with a paid certificate. So Windows and macOS show a warning the first time you open it. The steps below say what to click. You only need to do this once.

#### Windows (Setup)

1. Open your **Downloads** folder and double-click `Morph-Setup-….exe`.
2. If a blue box says "Windows protected your PC", click **More info**, then **Run anyway**.
3. If the installer asks who to install Morph for, choose **Only for me**. You then don't need an admin password.
4. Keep the suggested folder and click **Install**, then **Finish**.
5. Open Morph from the **Start** menu or from the shortcut on your desktop.

#### Windows (Portable)

1. Move `Morph-Portable-….exe` to any folder, for example your Desktop.
2. Double-click it. If you see "Windows protected your PC", click **More info**, then **Run anyway**.

#### Mac

1. Open your **Downloads** folder and double-click the `.dmg` file.
2. In the window that opens, drag **Morph** onto the **Applications** folder.
3. Open **Applications** and double-click **Morph**. Your Mac says that it can't check the app. Click **Done** or **Cancel**.
4. Open the Apple menu, then **System Settings**, then **Privacy & Security**. Scroll down to **Security**. Next to "Morph was blocked…", click **Open Anyway**. Type your Mac password, then click **Open Anyway** again.

On macOS 14 or older, you can instead right-click Morph in Applications, click **Open**, then click **Open** again.

**If your Mac says "Morph is damaged and can't be opened":** the file isn't damaged. macOS says this about some free apps that Apple has not signed. Click **Cancel**, not *Move to Bin*. Then do these steps:

1. Open **Terminal**. It is in Applications, in the Utilities folder.
2. Copy this line, paste it into Terminal and press **Return**:

   ```
   xattr -cr /Applications/Morph.app
   ```

3. Open Morph from Applications again.

#### Nothing else to install

Morph includes FFmpeg. If FFmpeg is already on your computer, Morph uses that copy. You can change this in Settings. The first time you use Download from Link, Morph offers to install one more free helper, yt-dlp, with one click.

### Uninstall

- **Windows (Setup):** open Windows Settings, then **Apps**, then **Installed apps**. Find Morph and click **Uninstall**.
- **Windows (Portable):** delete the `.exe` file.
- **Mac:** drag Morph from Applications to the Bin.

Morph keeps your settings and the helpers it downloaded in `%APPDATA%\Morph` on Windows, or `~/Library/Application Support/Morph` on a Mac. Delete that folder too if you want to remove everything.

---

## Downloading from links

The Download from Link tool uses [yt-dlp](https://github.com/yt-dlp/yt-dlp), a free open-source helper. yt-dlp reads links from TikTok, X, Instagram, Facebook, Reddit, Vimeo, YouTube and [1,000+ other sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md). FFmpeg then joins the picture and the sound into one file.

- Paste one link or many. You can also press <kbd>Ctrl</kbd>+<kbd>V</kbd> anywhere in Morph, or <kbd>⌘</kbd>+<kbd>V</kbd> on a Mac, or drag a link in from your browser.
- Morph shows the title, thumbnail and length of each video before you download it.
- Files go to your **Downloads** folder. You can change the folder in Settings.
- Morph saves videos as MP4 with H.264 video and AAC sound, so they play on any phone or computer.
- Morph can't download private, age-restricted or login-only posts. Some sites block some networks or countries. YouTube sometimes needs extra steps, which the yt-dlp documentation explains.
- Only download videos that you have the right to download. Respect the site's terms and the creator's copyright.

## One-click setup of FFmpeg and yt-dlp

Morph first looks for copies that are already on your computer: on `PATH`, or from Homebrew, WinGet, Scoop or Chocolatey. If a helper is missing, Morph offers to install it. It installs the helper for Morph only, with no admin rights.

| Helper | Downloaded from | How Morph checks it |
|---|---|---|
| FFmpeg and ffprobe | The official [`ffmpeg-static` release](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) for your system | SHA-256 checksum from GitHub's release data |
| yt-dlp | The latest [yt-dlp release](https://github.com/yt-dlp/yt-dlp/releases/latest), one file with no Python needed | SHA-256 checksum from yt-dlp's own `SHA2-256SUMS` file |

If a checksum doesn't match, Morph deletes the file and never runs it. Morph keeps the helpers in its data folder: `%APPDATA%\Morph\bin` on Windows, or `~/Library/Application Support/Morph/bin` on a Mac.

Websites change often, so Morph checks for a newer yt-dlp every 3 days. You can also update it in Settings, under **Engines**.

Release builds of Morph include FFmpeg, so most people only see the offer for yt-dlp.

---

## Run from source (for developers)

You need [Node.js](https://nodejs.org) 22.12 or newer, because Electron 45 requires it.

```bash
git clone https://github.com/khal33d-hub/ffmeg.git
cd ffmeg
npm install      # also downloads a bundled copy of FFmpeg
npm start        # starts the app
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with DevTools open. |
| `npm test` | Makes sample media and runs every tool through FFmpeg (47 checks). |
| `npm run test:download` | Acts like a new computer: installs FFmpeg and yt-dlp into `test-output/bin`, then downloads test links. You can give your own links as arguments. |
| `npm run smoke` | Starts the app without a visible window and saves a screenshot to `test-output/`. |
| `npm run icon` | Makes `build/icon.png` again from `build/icon.svg`. |
| `npm run dist:win` | Builds the Windows installer and the portable `.exe` into `dist/`. |
| `npm run dist:mac` | Builds the macOS `.dmg` and `.zip` into `dist/`. Run it on a Mac. |

### Where the built files go

Builds go into the `dist/` folder. Git ignores this folder, so builds never go into the repository.

```
dist/
├── Morph-Setup-1.2.0.exe       Windows installer, to share
├── Morph-Portable-1.2.0.exe    Windows portable app, to share
├── Morph-1.2.0-arm64.dmg       Mac with Apple chip, built on a Mac
├── Morph-1.2.0-x64.dmg         Mac with Intel chip, built on a Mac
└── win-unpacked/Morph.exe      the unpacked app, for quick tests only
```

To try a build without installing it, run `dist/win-unpacked/Morph.exe`. The fastest build that makes it is `npx electron-builder --win --dir`.

### Publishing a release

Users download Morph from the **Releases** page, so the `.exe` and `.dmg` files must be attached to a release there. There are two ways to do this.

**Automatic (recommended).** The workflow in `.github/workflows/release.yml` builds Windows and both Mac versions on GitHub's servers and attaches them to a draft release:

```bash
# change "version" in package.json first, then:
git tag v1.2.0
git push origin v1.2.0
```

GitHub runs the tests, then builds Windows, Mac (Apple chip) and Mac (Intel) at the same time. It checks that each Mac app has a valid ad-hoc signature. Then it puts all the files on one draft release. This takes about 15 to 20 minutes, or longer if GitHub's Macs are busy. You can watch it on the **Actions** tab.

Nothing is public until you open the draft on the Releases page, write a few lines under *What's new* and click **Publish release**. If a build fails, GitHub makes no release. The failed run on the **Actions** tab shows the cause.

**By hand (Windows only).** Run `npm run dist:win`. On GitHub, open **Releases** and click **Draft a new release**. Create a tag such as `v1.2.0`. Drag `Morph-Setup-1.2.0.exe` and `Morph-Portable-1.2.0.exe` from `dist/` into the box, and click **Publish release**.

---

## How it works

```
src/
├── main/                 Electron back end (Node.js)
│   ├── main.js           window, settings, IPC, notifications
│   ├── preload.js        the only bridge the UI can use (sandboxed)
│   ├── engine.js         finds FFmpeg and yt-dlp, reads media info, runs jobs with live progress
│   ├── installer.js      one-click install of FFmpeg and yt-dlp, with checksum checks
│   ├── tools.js          every tool: its options and the FFmpeg arguments it builds
│   ├── filters.js        Effects Lab: reads the FFmpeg effects, groups them, builds the filter graph
│   └── jobs.js           the job queue: batches, cancel, clean-up, output file names
└── renderer/             the UI (plain HTML, CSS and JavaScript, no framework)
    ├── index.html
    ├── styles.css
    ├── icons.js
    └── app.js
```

### Adding a new tool

Open `src/main/tools.js` and add an object to the `TOOLS` list. Morph makes the UI for the tool from this object:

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

The field types are `choice`, `slider`, `toggle`, `number`, `text`, `file`, `range` (a timeline), `time` and `recipes`. Use `showIf` to show a field only for some choices. Use `advanced: true` to put a field under *More options*. Then add a test case to `scripts/test-tools.js` and run `npm test`.

---

## Security

- The UI runs in a sandbox, with `contextIsolation` on and Node.js off. It can only call the functions in `preload.js`.
- Morph starts FFmpeg directly, never through a shell, so a file name can't inject a command.
- The main process accepts only known settings, and only web links for yt-dlp.
- The page has a strict Content Security Policy: no remote scripts and no network requests. The only item it loads from the internet is the thumbnail of a link that you pasted.
- Morph downloads helpers over HTTPS from their official GitHub releases and checks their SHA-256 checksums before it uses them.

## License

Morph has an [MIT licence](LICENSE).

FFmpeg is a separate project by the [FFmpeg developers](https://ffmpeg.org), under the LGPL or GPL licence. Release builds include an FFmpeg program from [`ffmpeg-static`](https://github.com/eugeneware/ffmpeg-static).

yt-dlp is a separate project under the [Unlicense](https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE). Morph downloads it when you ask, and does not include it.

Morph is not affiliated with the FFmpeg or yt-dlp projects.
