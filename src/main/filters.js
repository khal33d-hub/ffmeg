'use strict';
/**
 * filters.js — the Effects Lab.
 *
 * Reads every filter the user's FFmpeg has (`ffmpeg -filters`), sorts them into
 * plain-English groups, reads each filter's settings on demand
 * (`ffmpeg -h filter=NAME`) and turns a list of chosen effects into one
 * FFmpeg filter graph.
 *
 * Nothing here is hard-wired to one FFmpeg version: a newer FFmpeg simply shows
 * more effects. The groups and friendly names below are Morph's own; anything
 * not named here still appears, under "Technical" (or "Other").
 */
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

/* ---------- groups (per tab) ---------- */
const TABS = [
  { id: 'audio', label: 'Audio', groups: [
    ['loud', 'Volume & loudness', 'volume'], ['tone', 'Tone & EQ', 'sliders'], ['space', 'Echo & space', 'wave'],
    ['time', 'Time & pitch', 'gauge'], ['noise', 'Noise & repair', 'zap'], ['channels', 'Channels & stereo', 'headphones'],
    ['fun', 'Character & fun', 'sparkles'], ['measure', 'Measure & analyse', 'info'], ['tech', 'Technical', 'code'],
  ] },
  { id: 'video', label: 'Video', groups: [
    ['color', 'Color & light', 'sun'], ['blur', 'Blur & sharpen', 'sparkles'], ['shape', 'Shape & position', 'crop'],
    ['clean', 'Stabilize & clean up', 'zap'], ['text', 'Text, shapes & logos', 'stamp'], ['time', 'Time & motion', 'gauge'],
    ['keys', 'Green screen & masks', 'layers'], ['art', 'Artistic', 'heart'], ['measure', 'Measure & analyse', 'info'],
    ['tech', 'Technical', 'code'],
  ] },
  { id: 'combine', label: 'Combine', groups: [
    ['two', 'Two videos together', 'layers'], ['mix', 'Mix sounds', 'music'], ['visual', 'Sound to picture', 'wave'],
    ['compare', 'Compare quality', 'info'], ['other', 'Other', 'code'],
  ] },
  { id: 'generate', label: 'Generate', groups: [
    ['sound', 'Sounds & tones', 'music'], ['picture', 'Colors & patterns', 'image'], ['other', 'Other', 'code'],
  ] },
];

/* ---------- friendly names: "filter|Name|What it does" per group ---------- */
const NAMES = {
  'audio.loud': `
volume|Volume|Louder or quieter
loudnorm|Even loudness (broadcast)|Same loudness as TV and streaming (EBU R128)
dynaudnorm|Smooth loud and quiet parts|Evens out a recording that jumps in volume
speechnorm|Even out speech|Keeps voices at a steady level
acompressor|Compressor|Tames loud peaks, lifts the rest
alimiter|Limiter|Stops the sound going over a level
compand|Compand|Classic compressor/expander curve
mcompand|Multiband compressor|Compress bass, mids and highs separately
adrc|Dynamic range control|Squeeze or widen the loud/quiet range
agate|Noise gate|Silences quiet hiss between sounds
acontrast|Punchier sound|Simple loudness contrast
apsyclip|Soft limiter (psychoacoustic)|Loud without harsh clipping
asoftclip|Soft clipper|Warm saturation instead of hard clipping
adynamicsmooth|Smooth volume changes|Gentle automatic level smoothing`,
  'audio.tone': `
bass|Bass|More or less low end
treble|Treble|Brighter or softer highs
equalizer|EQ band|Boost or cut one frequency band
superequalizer|18-band equalizer|Full graphic EQ
firequalizer|Precise equalizer|EQ from a frequency/gain list
highpass|Cut low rumble|Removes everything below a frequency
lowpass|Cut high hiss|Removes everything above a frequency
bandpass|Keep one band|Only lets one frequency range through
bandreject|Remove one band|Removes one frequency range
lowshelf|Low shelf|Lift or lower all the lows
highshelf|High shelf|Lift or lower all the highs
tiltshelf|Tilt|Tilt the sound darker or brighter
allpass|All-pass|Phase change, volume unchanged
biquad|Custom filter (biquad)|Build a filter from coefficients
adynamicequalizer|Dynamic EQ|EQ that only acts when needed
aexciter|Exciter|Adds sparkle and presence
asubboost|Sub-bass boost|Deeper, fuller sub-bass
virtualbass|Virtual bass|Bass you can hear on small speakers
crystalizer|Crisper sound|Sharpens a dull recording
aemphasis|Emphasis curve|Vinyl/CD/radio emphasis
atilt|Spectral tilt|Tilt the whole spectrum
asubcut|Remove sub-bass|Cuts very low rumble
asupercut|Remove ultrasonic|Cuts sound above hearing
asuperpass|Super pass|Steep band-pass
asuperstop|Super stop|Steep band-stop
dialoguenhance|Clearer dialogue|Lifts voices in a surround mix`,
  'audio.space': `
aecho|Echo|Repeats the sound, like a canyon
chorus|Chorus|Thick, doubled sound
flanger|Flanger|Swooshing, jet-plane sound
aphaser|Phaser|Swirling, spacey sound
stereowiden|Wider stereo|Makes the stereo image wider
haas|Room effect (Haas)|Places a mono sound in space
surround|Surround upmix|Turn stereo into 5.1
extrastereo|Extra stereo|Exaggerates left/right difference
crossfeed|Headphone crossfeed|Less tiring stereo on headphones
bs2b|Headphone stereo (BS2B)|Speaker-like stereo on headphones
earwax|Earwax|Classic headphone widening
sofalizer|3D sound (SOFA)|Binaural 3D audio from a SOFA file
apulsator|Auto-pan|Moves the sound left and right
adecorrelate|Decorrelate|Spreads a mono sound wider
compensationdelay|Speaker distance delay|Align speakers at different distances`,
  'audio.time': `
afade|Fade in / out|Smooth start or end
atempo|Speed (keep pitch)|Faster or slower, same pitch
asetrate|Speed and pitch together|Like a record played faster
rubberband|Pitch and tempo (high quality)|Change pitch or tempo separately
areverse|Play backwards|Reverse the sound
atrim|Cut a part|Keep only part of the sound
apad|Add silence|Silence at the end
adelay|Delay|Start each channel later
aloop|Loop|Repeat a section
afreqshift|Frequency shift|Shift every frequency (robot voices)
aphaseshift|Phase shift|Shift the phase`,
  'audio.noise': `
afftdn|Remove background noise|Steady hiss, hum and fan noise
anlmdn|Remove noise (smart)|Non-local-means noise reduction
arnndn|AI noise removal|Needs a model file
afwtdn|Remove noise (wavelet)|Wavelet noise reduction
adeclick|Remove clicks|Clicks and pops from vinyl
adeclip|Fix clipping|Repairs distorted peaks
deesser|Soften harsh S sounds|De-esser for voice
silenceremove|Remove silences|Cut pauses and dead air
dcshift|Remove DC offset|Centre a lopsided waveform
hdcd|HDCD decode|Decode HDCD CDs`,
  'audio.channels': `
pan|Remix channels|Mono, swap left/right, custom mix
channelmap|Reorder channels|Move channels around
stereotools|Stereo tools|Mid/side, balance, phase`,
  'audio.fun': `
acrusher|Bit crusher (lo-fi)|Retro, crunchy digital sound
tremolo|Tremolo|Volume wobble
vibrato|Vibrato|Pitch wobble
afftfilt|Spectral effects|Change sound with formulas
aeval|Custom formula|Write the sound as an expression`,
  'audio.measure': `
astats|Audio statistics|Peak, RMS, DC and more
volumedetect|Measure volume|Mean and max volume
silencedetect|Find silences|Lists every silent part
drmeter|Dynamic range meter|DR value of the track
replaygain|ReplayGain|Track gain value
aspectralstats|Spectral statistics|Frequency statistics
ebur128|Loudness meter (EBU R128)|Integrated loudness and range
whisper|Speech to text (Whisper)|Needs a Whisper model file`,

  'video.color': `
eq|Brightness, contrast, saturation|The basic picture controls
colortemperature|Color temperature|Warmer or cooler
curves|Curves (presets)|Vintage, cross-process and more
vibrance|Vibrance|Boost dull colors only
exposure|Exposure|Brighter or darker, like a camera
monochrome|Black and white|Tunable black and white
hue|Hue and saturation|Shift colors, more or less color
huesaturation|Hue/saturation by color|Adjust one color range
colorbalance|Color balance|Shadows, mids and highlights
colorchannelmixer|Channel mixer|Mix red, green and blue
colorcontrast|Color contrast|Contrast between color pairs
colorcorrect|Color correct|Lift shadows/highlights color
colorize|Tint|Wash the picture in one color
colorlevels|Levels|Black and white points
selectivecolor|Selective color|Adjust reds, blues, greens…
lut3d|Apply a LUT|Use a .cube color grade file
negate|Invert colors|Photo negative
grayworld|Auto white balance|Gray-world correction
greyedge|Auto white balance (edges)|Grey-edge correction
normalize|Auto levels|Stretch to full range
histeq|Equalize histogram|Even out brightness
tonemap|HDR to SDR|Make HDR look right on normal screens
colorhold|Keep one color|Everything else goes gray
chromahold|Keep one color (chroma)|Chroma-based color pop
hsvhold|Keep one color (HSV)|HSV-based color pop
pseudocolor|False color|Exposure false-color view
lutrgb|RGB formula|Per-channel RGB expression
lutyuv|YUV formula|Per-channel YUV expression
vignette|Vignette|Darker corners`,
  'video.blur': `
gblur|Blur|Soft gaussian blur
boxblur|Box blur|Fast, strong blur
avgblur|Average blur|Simple average blur
smartblur|Smart blur|Blur that keeps edges
dblur|Motion blur (direction)|Blur in one direction
bilateral|Skin smoothing (bilateral)|Smooths but keeps edges
sab|Shape-adaptive blur|Edge-aware blur
yaepblur|Edge-preserving blur|Another edge-aware blur
unsharp|Sharpen|Crisper details
cas|Contrast-adaptive sharpen|Natural-looking sharpening
convolution|Custom kernel|Your own 3×3 to 7×7 matrix
median|Median|Removes specks
tmedian|Median over time|Removes flicker specks`,
  'video.shape': `
crop|Crop|Cut the edges
scale|Resize|Change the size
pad|Add borders|Letterbox or pad to size
rotate|Rotate by angle|Any angle
transpose|Rotate 90°|Quarter turns
hflip|Mirror|Flip left-right
vflip|Flip upside down|Flip top-bottom
perspective|Fix perspective|Straighten a slanted shot
lenscorrection|Fix lens distortion|Barrel / pincushion
lensfun|Lens correction (database)|Needs lensfun data
v360|360° video|Convert 360 formats
zoompan|Zoom and pan|Ken Burns style moves
scroll|Scroll|Scroll the picture
shear|Shear|Slant the picture
fillborders|Fill borders|Repair black edges
tile|Tile frames|Put several frames in a grid
untile|Untile|Split a grid back into frames
swaprect|Swap areas|Swap two rectangles
stereo3d|3D format|Convert 3D video layouts`,
  'video.clean': `
deshake|Stabilize|Fix shaky footage
hqdn3d|Clean grain|Fast denoise
nlmeans|Strong denoise|Slow, high quality
atadenoise|Denoise (adaptive)|Temporal denoise
fftdnoiz|Denoise (FFT)|Frequency-domain denoise
dctdnoiz|Denoise (DCT)|DCT denoise
owdenoise|Denoise (wavelet)|Wavelet denoise
vaguedenoiser|Denoise (vague)|Wavelet denoise
removegrain|Remove grain|Spatial denoise modes
chromanr|Color noise removal|Removes color speckles
deband|Remove banding|Smooth color steps
gradfun|Smooth gradients|Fix banded skies
deblock|Remove blockiness|Fix blocky compression
deflicker|Remove flicker|Even out brightness flicker
dedot|Remove dot crawl|Analog artefact fix
yadif|Deinterlace|Remove interlace lines
bwdif|Deinterlace (better)|Higher-quality deinterlace
w3fdif|Deinterlace (BBC)|Another deinterlacer
delogo|Remove a logo|Blur out a corner logo
mpdecimate|Drop duplicate frames|Removes frozen frames
photosensitivity|Reduce flashing|Safer for sensitive viewers`,
  'video.text': `
drawtext|Text|Write text on the video
drawbox|Box|Draw a rectangle
drawgrid|Grid|Draw a grid
subtitles|Burn subtitles|From a subtitle file
ass|Burn styled subtitles|From an .ass file
qrencode|QR code|Draw a QR code
cover_rect|Cover an area|Hide a rectangle`,
  'video.time': `
fade|Fade in / out|From or to black
setpts|Speed (timestamps)|Faster or slower picture
fps|Frame rate|Change frames per second
framerate|Smooth frame rate|Blend to a new frame rate
minterpolate|Smooth slow motion|Motion-interpolated frames
reverse|Play backwards|Reverse the video
trim|Cut a part|Keep only part
loop|Loop|Repeat frames
tpad|Freeze start or end|Hold the first/last frame
tblend|Blend frames|Mix each frame with the next
tmix|Motion blur (mix frames)|Average several frames
lagfun|Light trails|Bright parts leave trails
framestep|Keep every Nth frame|Time-lapse
shuffleframes|Shuffle frames|Reorder frames
random|Random frames|Random frame order`,
  'video.keys': `
chromakey|Green screen|Remove a background color
colorkey|Color key|Remove one exact color
lumakey|Luma key|Remove dark or bright parts
hsvkey|HSV key|Key by hue
backgroundkey|Background key|Remove a static background
despill|Remove green spill|Clean green edges
alphaextract|Extract transparency|Alpha as grayscale`,
  'video.art': `
edgedetect|Sketch (edge detect)|Line-drawing look
pixelize|Pixelate|Big blocky pixels
noise|Film grain|Add noise/grain
elbg|Posterize|Fewer colors
geq|Custom pixel formula|Write the picture as an expression
rgbashift|RGB split (glitch)|Shift color channels
chromashift|Chroma shift|Shift color planes
kirsch|Edges (Kirsch)|Edge filter
prewitt|Edges (Prewitt)|Edge filter
roberts|Edges (Roberts)|Edge filter
sobel|Edges (Sobel)|Edge filter
scharr|Edges (Scharr)|Edge filter
dilation|Dilate|Grow bright areas
erosion|Erode|Grow dark areas
inflate|Inflate|Soft grow
deflate|Deflate|Soft shrink
epx|Pixel-art upscale (EPX)|Scale pixel art
hqx|Pixel-art upscale (hqx)|Scale pixel art
xbr|Pixel-art upscale (xBR)|Scale pixel art
super2xsai|Pixel-art upscale (2xSaI)|Scale pixel art
amplify|Amplify changes|Exaggerates motion
fftfilt|Frequency filter|Formula in frequency space
shufflepixels|Shuffle pixels|Scramble blocks`,
  'video.measure': `
blackdetect|Find black parts|Lists black sections
blackframe|Find black frames|Lists black frames
cropdetect|Find black bars|Suggests a crop
freezedetect|Find frozen parts|Lists frozen video
scdet|Find scene changes|Lists cuts
signalstats|Signal statistics|Broadcast-style stats
histogram|Histogram|Show the histogram
waveform|Waveform monitor|Show a waveform monitor
vectorscope|Vectorscope|Show a vectorscope
ciescope|CIE scope|Show the color gamut
oscilloscope|Oscilloscope|Show a line's values
datascope|Pixel values|Show pixel numbers
pixscope|Pixel scope|Inspect pixels
showinfo|Frame info|Log every frame
bbox|Find content box|Bounding box
blurdetect|Measure blur|How blurry it is
blockdetect|Measure blockiness|Compression blocks
idet|Detect interlacing|Is it interlaced?
vfrdet|Detect variable frame rate|Is the frame rate steady?
entropy|Measure detail|Entropy
siti|Spatial/temporal info|SI/TI
thumbnail|Pick best frame|Most representative frame
graphmonitor|Graph monitor|Show filter queues`,

  'combine.two': `
overlay|Picture-in-picture|Put the second video on top of the first
hstack|Side by side|Videos next to each other
vstack|Top and bottom|Videos above each other
xstack|Grid of videos|Videos in a grid
xfade|Transition|Crossfade, wipe, slide and more
blend|Blend|Mix two videos (screen, multiply…)
mix|Mix videos|Average several videos
alphamerge|Use as transparency|Second video becomes the mask
maskedmerge|Masked merge|Merge two with a third as mask
haldclut|Apply Hald CLUT|Color grade from a Hald image
paletteuse|Use a palette|Map colors to a palette image
displace|Displace|Warp with two maps
remap|Remap|Remap pixels with two maps
interleave|Interleave|Alternate frames
xmedian|Median of videos|Pick the median pixel
varblur|Variable blur|Blur amount from a second video
lut2|Two-video formula|Combine pixels with an expression`,
  'combine.mix': `
amix|Mix sounds|Play tracks together
amerge|Merge into channels|Stereo from two monos
acrossfade|Crossfade|Fade one sound into another
join|Join channels|Combine into multichannel
sidechaincompress|Ducking|Music dips under the voice
sidechaingate|Sidechain gate|Gate one sound with another
ainterleave|Interleave sound|Alternate audio frames
amultiply|Multiply|Ring-modulate two sounds
afir|Convolution reverb|Use an impulse response file`,
  'combine.visual': `
showwaves|Waveform video|Animated waveform
showwavespic|Waveform picture|One image of the whole track
showspectrum|Spectrum video|Scrolling frequency view
showspectrumpic|Spectrum picture|One image of the frequencies
showcqt|Music visualizer (CQT)|Piano-roll style bars
showfreqs|Frequency bars|Live frequency bars
showvolume|Volume meter|Animated level meter
avectorscope|Stereo scope|Left/right vectorscope
ahistogram|Audio histogram|Level histogram
showcwt|Wavelet view|Continuous wavelet view
a3dscope|3D scope|3D audio scope
abitscope|Bit scope|Bits in use
adrawgraph|Draw a graph|Graph from metadata
showspatial|Spatial view|Stereo spatial view
agraphmonitor|Graph monitor|Show filter queues`,
  'combine.compare': `
psnr|PSNR|Picture quality vs original
ssim|SSIM|Structural similarity
libvmaf|VMAF|Netflix quality score
xpsnr|XPSNR|Perceptual PSNR
msad|MSAD|Mean absolute difference
vif|VIF|Visual information fidelity
corr|Correlation|Correlation of two videos
identity|Identical?|Identity check
ssim360|SSIM for 360°|360 video SSIM
apsnr|Audio PSNR|Sound quality vs original
asdr|Audio SDR|Signal-to-distortion
asisdr|Audio SI-SDR|Scale-invariant SDR`,

  'generate.sound': `
sine|Tone (beep)|A pure tone
anoisesrc|Noise|White, pink or brown noise
anullsrc|Silence|Silent audio
aevalsrc|Sound from a formula|Write the sound as an expression
flite|Text to speech|Speak some text`,
  'generate.picture': `
color|Solid color|A plain color video
testsrc|Test pattern|Classic test card
testsrc2|Test pattern 2|Moving test card
smptebars|Color bars|SMPTE bars
smptehdbars|HD color bars|SMPTE HD bars
pal75bars|PAL bars 75%|PAL color bars
pal100bars|PAL bars 100%|PAL color bars
rgbtestsrc|RGB test|RGB test pattern
yuvtestsrc|YUV test|YUV test pattern
gradients|Gradient|Animated color gradient
mandelbrot|Mandelbrot|Fractal zoom
life|Game of Life|Conway's Life
cellauto|Cellular automaton|1D automaton patterns
sierpinski|Sierpinski|Fractal pattern
zoneplate|Zone plate|Test pattern
perlin|Perlin noise|Cloudy noise
colorspectrum|Color spectrum|All hues
colorchart|Color chart|Color checker
allrgb|All RGB colors|Every RGB color
allyuv|All YUV colors|Every YUV color
mptestsrc|MPlayer test|Test patterns
qrencodesrc|QR code|A QR code image
haldclutsrc|Hald CLUT|Identity CLUT image`,
};

/* Filters that are plumbing, need a live device/network, or can't sit in a simple chain. */
const HIDE = new Set(`buffer abuffer buffersink abuffersink nullsink anullsink null anull copy acopy split asplit
movie amovie ddagrab gfxcapture vsrc_amf openclsrc avsynctest sendcmd asendcmd zmq azmq realtime arealtime
bench abench latency alatency perms aperms noformat pixdesctest fsync streamselect astreamselect concat segment
asegment extractplanes channelsplit acrossover anequalizer aiir aphasemeter feedback scale2ref spectrumsynth
ladspa lv2 frei0r frei0r_src headphone afirsrc afdelaysrc afireqsrc hilbert sinc nullsrc
vidstabdetect vidstabtransform`.split(/\s+/));
const HW = /_(cuda|vulkan|opencl|qsv|vaapi|d3d11|d3d12|amf|npp|videotoolbox|vt|ni|rkrga|metal|nvenc)$|^hw/;
/** Filters with a variable number of inputs, and the option that sets how many. */
const MULTI_IN = { hstack: 'inputs', vstack: 'inputs', xstack: 'inputs', mix: 'inputs', amix: 'inputs', amerge: 'inputs', join: 'inputs', interleave: 'nb_inputs', ainterleave: 'nb_inputs', xmedian: 'inputs' };
const FIXED_IN = { acrossfade: 2, afir: 2, premultiply: 2, unpremultiply: 2, limitdiff: 2 };
const MIN_IN = { xmedian: 3 };
/** Variable-output filters that give a single output with their default settings. */
const ONE_OUT = new Set(['select', 'aselect', 'ebur128']);

/* Friendlier names for the settings of the most used effects. */
const OPT_LABELS = {
  aecho: { in_gain: 'Input level', out_gain: 'Echo level', delays: 'Delay (ms)', decays: 'Fade of each echo' },
  volume: { volume: 'Volume (1 = unchanged, or e.g. 6dB)' },
  pan: { args: 'Channel mix' },
  afade: { type: 'Fade in or out', start_time: 'Starts at (seconds)', duration: 'Length (seconds)', curve: 'Curve shape' },
  fade: { type: 'Fade in or out', start_time: 'Starts at (seconds)', duration: 'Length (seconds)', color: 'Fade color' },
  eq: { contrast: 'Contrast (1 = unchanged)', brightness: 'Brightness (0 = unchanged)', saturation: 'Saturation (1 = unchanged)', gamma: 'Gamma (1 = unchanged)' },
  colortemperature: { temperature: 'Temperature (Kelvin)', mix: 'Mix', pl: 'Keep brightness' },
  atempo: { tempo: 'Speed (1 = unchanged)' },
  bass: { gain: 'Boost (dB)', frequency: 'Frequency (Hz)' },
  treble: { gain: 'Boost (dB)', frequency: 'Frequency (Hz)' },
  drawtext: { text: 'Text', fontsize: 'Size', fontcolor: 'Color', x: 'Left position (x)', y: 'Top position (y)', box: 'Background box', boxcolor: 'Box color' },
  gblur: { sigma: 'Amount' },
  unsharp: { la: 'Sharpen amount' },
  highpass: { frequency: 'Cut below (Hz)' },
  lowpass: { frequency: 'Cut above (Hz)' },
  overlay: { x: 'Left position (x)', y: 'Top position (y)' },
  xfade: { transition: 'Transition style', duration: 'Length (seconds)', offset: 'Starts at (seconds)' },
  sine: { frequency: 'Pitch (Hz)', beep_factor: 'Beep every second (multiplier)' },
  color: { color: 'Color', size: 'Size', rate: 'Frame rate' },
};

/*
 * Starting values for effects that do nothing (or refuse to start) until you
 * tell them what to do. You can change them all; they just make the effect
 * work the moment you add it.
 */
const STARTERS = {
  chorus: { in_gain: 0.5, out_gain: 0.9, delays: '50|60|40', decays: '0.4|0.32|0.3', speeds: '0.25|0.4|0.3', depths: '2|2.3|1.3' },
  drawtext: { text: 'Your text here', fontsize: 64, fontcolor: 'white', x: '(w-text_w)/2', y: 'h-text_h-60', box: '1', boxcolor: 'black@0.45', boxborderw: '16' },
  pan: { args: 'mono|c0=0.5*c0+0.5*c1' },
  channelmap: { map: 'FR-FL|FL-FR', channel_layout: 'stereo' },
  aeval: { exprs: 'val(ch)*0.5', c: 'same' },
  aevalsrc: { exprs: '0.4*sin(440*2*PI*t)' },
  flite: { text: 'Hello from Morph' },
  geq: { lum: 'lum(X,Y)', cb: '128', cr: '128' },
  delogo: { x: '20', y: '20', w: '220', h: '90' },
  colormatrix: { src: 'bt601', dst: 'bt709' },
  drawbox: { x: '40', y: '40', w: '300', h: '160', color: 'white@0.6', t: 'fill' },
  crop: { w: 'iw/2', h: 'ih/2' },
  scale: { w: '1280', h: '-2' },
  pad: { w: 'iw+80', h: 'ih+80', x: '40', y: '40', color: 'white' },
  rotate: { angle: 'PI/12' },
  overlay: { x: 'W-w-20', y: '20' },
  xfade: { transition: 'fade', duration: '1', offset: '2' },
  setpts: { expr: '0.5*PTS' },
  atempo: { tempo: '1.25' },
  volume: { volume: '1.5' },
  afade: { type: 'in', duration: '3' },
  fade: { type: 'in', duration: '1' },
  trim: { start: '0', end: '5' },
  atrim: { start: '0', end: '5' },
  equalizer: { frequency: '1000', width_type: 'o', width: '1', gain: '4' },
  asetrate: { sample_rate: '52920' },
  rubberband: { pitch: '1.25' },
  zoompan: { z: 'min(zoom+0.0015,1.5)', d: '1', s: 'hd720' },
};

const LOOKUP = {};
for (const [key, text] of Object.entries(NAMES)) {
  const [tab, group] = key.split('.');
  for (const line of text.trim().split('\n')) {
    const [name, label, desc] = line.split('|');
    LOOKUP[name] = { tab, group, label, desc };
  }
}

/* ---------- running FFmpeg for information ---------- */
function ffText(bin, args) {
  return new Promise((resolve, reject) => {
    execFile(bin, ['-hide_banner', ...args], { windowsHide: true, maxBuffer: 16 * 1024 * 1024, timeout: 20000 }, (err, out, errOut) => {
      const text = String(out || '') + String(errOut || '');
      if (err && !text.trim()) reject(err); else resolve(text);
    });
  });
}

const kindOf = (c) => (c === 'A' ? 'audio' : c === 'V' ? 'video' : null);

/** Where a filter belongs, from its "A->A" style signature. null = hidden. */
function classify(name, ins, outs) {
  if (HIDE.has(name) || HW.test(name)) return null;
  if (outs === '|') return null; // sinks
  let out = kindOf(outs);
  if (outs === 'N') out = ONE_OUT.has(name) ? kindOf(ins[0]) : null;
  if (!out) return null;
  if (ins === '|') return { tab: 'generate', inKind: null, inputs: 0, out };
  if (ins === 'N') {
    if (MULTI_IN[name]) return { tab: 'combine', inKind: out, inputs: 'N', inputsOpt: MULTI_IN[name], out };
    if (FIXED_IN[name]) return { tab: 'combine', inKind: out, inputs: FIXED_IN[name], out };
    if (name === 'premultiply_dynamic') return null;
    return { tab: out, inKind: out, inputs: 1, out };
  }
  const inKind = kindOf(ins[0]);
  if (!inKind || ![...ins].every((c) => c === ins[0])) return null;
  if (ins.length > 1) return { tab: 'combine', inKind, inputs: ins.length, out };
  if (inKind !== out) return { tab: 'combine', inKind, inputs: 1, out };
  return { tab: inKind, inKind, inputs: 1, out };
}

const LINE = /^\s*([A-Z.]{2,3})\s+(\S+)\s+([AVN|]+)->([AVN|]+)\s+(.*)$/;

function parseList(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const [, flags, name, ins, outs, desc] = m;
    const c = classify(name, ins, outs);
    if (!c) continue;
    const meta = LOOKUP[name];
    const tab = c.tab;
    const tabDef = TABS.find((t) => t.id === tab);
    const fallback = tabDef.groups.some((g) => g[0] === 'tech') ? 'tech' : 'other';
    const group = meta && meta.tab === tab ? meta.group : fallback;
    out.push({
      name, tab, group, label: meta ? meta.label : name, desc: meta ? meta.desc : desc.trim(), ff: desc.trim(),
      named: !!meta, starter: STARTERS[name] || null, timeline: flags.includes('T'), inKind: c.inKind, inputs: c.inputs, inputsOpt: c.inputsOpt || null, out: c.out,
    });
  }
  return out;
}

let listCache = { bin: null, list: null };
async function list(bin) {
  if (!bin) throw new Error('FFmpeg isn’t set up yet.');
  if (listCache.bin === bin && listCache.list) return listCache.list;
  const items = parseList(await ffText(bin, ['-filters']));
  listCache = { bin, list: items };
  return items;
}

/** The catalog the Lab shows: tabs → groups → effects, in Morph's order. */
async function catalog(bin) {
  const items = await list(bin);
  const tabs = TABS.map((t) => {
    const mine = items.filter((f) => f.tab === t.id);
    const order = (f) => { const keys = Object.keys(LOOKUP); const i = keys.indexOf(f.name); return i < 0 ? 1e6 : i; };
    const groups = t.groups.map(([id, label, icon]) => ({
      id, label, icon,
      items: mine.filter((f) => f.group === id).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)),
    })).filter((g) => g.items.length);
    return { id: t.id, label: t.label, count: mine.length, groups };
  });
  return { tabs, total: items.length };
}

/* ---------- one filter's settings ---------- */
const OPT = /^ {2,4}(\S+)\s+<([\w]+)>\s+(\S+)\s*(.*)$/;
const CONST = /^ {5,}(\S+)\s+(\S+)\s+([.A-Za-z]{6,})\s*(.*)$/;

const BIG = /MAX|MIN|inf/i;
function num(s) { if (s == null || BIG.test(s)) return null; const n = Number(s); return Number.isFinite(n) ? n : null; }

function humanize(help, name) {
  let s = (help || '').replace(/\s*\((from|default)[^)]*\)/g, '').trim();
  s = s.replace(/^(set|sets|specify|specifies|select|choose|enable|define)\s+(the\s+|a\s+|an\s+)?/i, (m, v) => (/enable/i.test(v) ? 'Enable ' : ''));
  if (!s) s = name.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function parseHelp(text, name) {
  const lines = text.split(/\r?\n/);
  const descLine = lines.findIndex((l) => /^Filter\s+\S+/.test(l));
  const desc = descLine >= 0 ? (lines[descLine + 1] || '').trim() : '';
  const options = [];
  let cur = null;
  let inOpts = false;
  for (const line of lines) {
    if (/AVOptions:\s*$/.test(line)) { inOpts = true; continue; }
    if (!inOpts) continue;
    if (!line.trim()) { cur = null; continue; }
    const c = cur && CONST.exec(line);
    if (c && line.startsWith('     ')) { cur.consts.push({ name: c[1], value: c[2], help: c[4].trim() }); continue; }
    const m = OPT.exec(line);
    if (!m) continue;
    const [, oname, type, , rest] = m;
    const range = /\(from (\S+) to (\S+)\)/.exec(rest);
    const def = /\(default (.*)\)\s*$/.exec(rest);
    let defVal = def ? def[1].trim() : null;
    if (defVal && /^".*"$/.test(defVal)) defVal = defVal.slice(1, -1);
    const help = rest.replace(/\s*\(from [^)]*\)/, '').replace(/\s*\(default .*\)\s*$/, '').trim();
    const prev = options[options.length - 1];
    // FFmpeg lists short aliases right after the long name, with the same description.
    if (prev && prev.help === help && prev.type === type) { prev.aliases.push(oname); cur = null; continue; }
    cur = { name: oname, type, help, label: humanize(help, oname), min: range ? num(range[1]) : null, max: range ? num(range[2]) : null, def: defVal, consts: [], aliases: [] };
    options.push(cur);
  }
  return { name, desc, options, timeline: /support for timeline/.test(text) };
}

const helpCache = new Map();
async function help(bin, name) {
  if (!/^[\w]+$/.test(name)) throw new Error('Unknown effect');
  const items = await list(bin);
  const f = items.find((x) => x.name === name);
  if (!f) throw new Error(`Your FFmpeg doesn’t have the “${name}” effect.`);
  const key = `${bin}\n${name}`;
  if (!helpCache.has(key)) {
    const h = parseHelp(await ffText(bin, ['-h', `filter=${name}`]), name);
    const nice = OPT_LABELS[name] || {};
    for (const o of h.options) if (nice[o.name]) o.label = nice[o.name];
    helpCache.set(key, { ...h, filter: f });
  }
  return helpCache.get(key);
}

/* ---------- building the filter graph ---------- */
// FFmpeg reads a graph in two passes, so a value is escaped twice:
// once inside the option (\ ' :) and once for the whole graph (\ ' [ ] , ;).
const escValue = (v) => String(v).replace(/[\\':]/g, (m) => '\\' + m);
const escGraph = (s) => s.replace(/[\\'[\],;]/g, (m) => '\\' + m);

function cleanValue(v) {
  const s = typeof v === 'boolean' ? (v ? '1' : '0') : String(v ?? '');
  if (s.length > 2000 || /[\u0000-\u001f]/.test(s)) throw new Error('One of the effect settings has text that FFmpeg can’t read.');
  return s;
}

/** "name=k=v:k=v", escaped for use inside a filter graph. */
function filterText(name, params) {
  const parts = Object.entries(params).map(([k, v]) => `${k}=${escValue(v)}`);
  return escGraph(parts.length ? `${name}=${parts.join(':')}` : name);
}

/**
 * Turn the chosen effects into FFmpeg arguments.
 *  chain: [{ name, params: {opt: value}, on, from, to }]
 *  inputs/infos: the files (none when the first effect generates)
 * Returns { pre, graph, maps, out: {video, audio}, videoTouched, audioTouched, generate }
 */
async function buildGraph(bin, chain, inputs, infos, { length = 10 } = {}) {
  const steps = (Array.isArray(chain) ? chain : []).filter((s) => s && s.on !== false);
  if (!steps.length) throw new Error('Add an effect from the list first.');
  if (steps.length > 60) throw new Error('That’s a lot of effects. Use 60 or fewer.');
  const parts = [];
  const pre = [];
  let n = 0;
  const label = (k) => `[${k}${n++}]`;
  const cur = { video: null, audio: null };
  const touched = { video: false, audio: false };
  let generate = false;

  const first = await help(bin, String(steps[0].name));
  if (first.filter.tab === 'generate') {
    generate = true;
    const secs = Math.max(0.1, Math.min(36000, Number(length) || 10));
    const p = await paramsFor(bin, steps[0]);
    pre.push('-f', 'lavfi', '-t', String(secs), '-i', filterText(first.name, p));
    cur[first.filter.out] = `0:${first.filter.out === 'video' ? 'v' : 'a'}:0`;
    steps.shift();
  } else {
    if (!inputs.length) throw new Error('Add a file to put the effects on.');
    inputs.forEach((p) => pre.push('-i', p));
    const info = infos[0] || {};
    if (info.hasVideo || info.kind === 'image') cur.video = '0:v:0';
    if (info.hasAudio) cur.audio = '0:a:0';
  }
  const ref = (s) => `[${s}]`;

  for (const step of steps) {
    const h = await help(bin, String(step.name));
    const f = h.filter;
    if (f.tab === 'generate') throw new Error(`“${f.label}” makes something new, so it has to be the first effect.`);
    const params = await paramsFor(bin, step);
    if (h.timeline && (step.from != null || step.to != null) && f.inputs === 1) {
      const a = Number(step.from) || 0;
      const b = step.to == null || step.to === '' ? null : Number(step.to);
      params.enable = b == null ? `gte(t,${a})` : `between(t,${a},${b})`;
    }
    const inKind = f.inKind;
    const src = cur[inKind];
    if (!src) throw new Error(`“${f.label}” works on ${inKind === 'audio' ? 'sound' : 'video'}, and there’s none to work on.`);
    let ins = [ref(src)];
    if (f.inputs === 'N' || f.inputs > 1) {
      const need = f.inputs === 'N' ? Math.max(MIN_IN[f.name] || 2, inputs.length) : f.inputs;
      if (inputs.length < need) throw new Error(`“${f.label}” needs ${need} files. Add ${need - inputs.length} more.`);
      for (let i = 1; i < need; i++) {
        const has = inKind === 'audio' ? infos[i] && infos[i].hasAudio : infos[i] && (infos[i].hasVideo || infos[i].kind === 'image');
        if (!has) throw new Error(`File ${i + 1} has no ${inKind === 'audio' ? 'sound' : 'picture'} for “${f.label}”.`);
        ins.push(`[${i}:${inKind === 'audio' ? 'a' : 'v'}:0]`);
      }
      if (f.inputsOpt) params[f.inputsOpt] = String(need);
    }
    const out = label(f.out === 'audio' ? 'a' : 'v');
    if (inKind !== f.out && /pic$/.test(f.name)) {
      // A single picture of the whole sound: the sound itself isn't kept.
      cur[inKind] = null;
    } else if (inKind !== f.out) {
      // Sound → picture: keep the sound as well.
      const keep = label('a');
      const feed = label('a');
      parts.push(`${ins[0]}asplit${keep}${feed}`);
      ins = [feed];
      cur.audio = keep.slice(1, -1);
      touched.audio = true;
    }
    parts.push(`${ins.join('')}${filterText(f.name, params)}${out}`);
    cur[f.out] = out.slice(1, -1);
    touched[f.out] = true;
  }

  const map = (k) => (cur[k] ? ['-map', cur[k].includes(':') ? cur[k] : `[${cur[k]}]`] : []);
  return {
    pre, graph: parts.join(';'), maps: [...map('video'), ...map('audio')], videoMap: map('video'), generate,
    out: { video: !!cur.video, audio: !!cur.audio },
    touched,
  };
}

/** Only the settings FFmpeg knows for this filter, cleaned. */
async function paramsFor(bin, step) {
  const h = await help(bin, String(step.name));
  const known = new Set(h.options.flatMap((o) => [o.name, ...o.aliases]));
  const out = {};
  for (const [k, v] of Object.entries(step.params || {})) {
    if (!known.has(k)) throw new Error(`“${h.filter.label}” has no setting called “${k}”.`);
    if (v === '' || v == null) continue;
    out[k] = cleanValue(v);
  }
  // A plain % in text means “insert something” to FFmpeg; keep %{…} codes and escape any other %.
  if (h.name === 'drawtext' && out.text) out.text = out.text.replace(/%(?!\{)/g, '\\%');
  // Text needs a font; FFmpeg on Windows has no default one, so pick a system font.
  if (h.name === 'drawtext' && !out.fontfile && !out.font && defaultFont()) out.fontfile = defaultFont();
  return out;
}

let fontCache;
function defaultFont() {
  if (fontCache !== undefined) return fontCache;
  const candidates = process.platform === 'win32'
    ? [path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', 'arial.ttf'), path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', 'segoeui.ttf')]
    : process.platform === 'darwin'
      ? ['/System/Library/Fonts/Supplemental/Arial.ttf', '/Library/Fonts/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc']
      : ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/TTF/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf'];
  const hit = candidates.find((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } });
  fontCache = hit ? hit.replace(/\\/g, '/') : null;
  return fontCache;
}

/** FFmpeg's own complaint about an effect, e.g. "Echo: Number of delays 2 differs from number of decays 1." */
function explain(log) {
  const line = String(log || '').split(/\r?\n/).find((l) => /^\[Parsed_[a-z0-9_]+_\d+ @/i.test(l) && !/^\[Parsed_[^\]]+\]\s*$/.test(l));
  if (!line) return null;
  const m = /^\[Parsed_([a-z0-9_]+?)_\d+ @ [^\]]+\]\s*(.+)$/i.exec(line);
  if (!m) return null;
  const meta = LOOKUP[m[1]];
  return `${meta ? meta.label : m[1]}: ${m[2].trim()}`;
}

module.exports = { explain, catalog, help, buildGraph, list, parseList, parseHelp, filterText, escValue, escGraph, TABS, LOOKUP };
