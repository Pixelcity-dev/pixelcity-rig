<p align="center">
  <img src="src-tauri/icons/128x128.png" width="96" height="96" alt="Pixelcity Rig icon">
</p>

<h1 align="center">Pixelcity Rig</h1>

<p align="center">
  GPU control, diagnostics and game tuning for Linux.<br>
  Built by <a href="https://pixelcity.dev">Pixelcity</a>.
</p>

<p align="center">
  <a href="https://lab.pixelcity.dev/rig/"><strong>Download</strong></a>
  · <a href="https://lab.pixelcity.dev/rig/latest.json">Update feed</a>
  · <a href="LICENSE">MIT</a>
</p>

Pixelcity Rig is a native Tauri desktop application for NVIDIA GPUs on Linux. It puts live
telemetry, power and cooling controls, clock locking, driver checks, Steam launch profiles and
system readiness in one place, without an account, telemetry, or a web app wrapped in a window.

It is independent software. It does **not** contain NVIDIA code, copy NVIDIA App assets, or pretend
that Windows-only driver features exist on Linux.

Source lives here. The published bundles are built from this repository and hosted at
**<https://lab.pixelcity.dev/rig/>**.

## What is new in 1.1.0

- **Push-based live telemetry.** A Rust sampler reads `nvidia-smi` once per tick and emits a
  `gpu-live` event. The UI no longer owns a polling loop, so there is one reader, no overlapping
  timers and no duplicate `nvidia-smi` processes.
- **Clock lock.** Pin the graphics clock to a min/max range with `nvidia-smi -lgc`, and unlock it
  again with `-rgc`. Uses the same narrow helper as the other writes.
- **In-app update reminders.** The app checks `lab.pixelcity.dev/rig/latest.json` at launch and at
  most every six hours, then shows a dismissible banner. It never downloads or installs an update
  by itself.
- **Visibility-aware sampling.** When the window is hidden, the backend pauses the stream. History
  is a fixed 60-sample ring, so memory does not grow with uptime.
- **Configurable cadence.** 1 s, 2 s or 5 s, applied in the backend rather than only in the UI.
- **Deep-linkable pages.** `#dashboard`, `#control`, `#graphics`, `#settings` and the rest open the
  matching page.

## Install

### Download a build

| Format | Use it for | File |
| --- | --- | --- |
| AppImage | Any glibc distribution, no install, no root | `Pixelcity-Rig-1.1.0-x86_64.AppImage` |
| deb | Debian, Ubuntu, derivatives | `pixelcity-rig_1.1.0_amd64.deb` |
| rpm | Fedora, openSUSE, derivatives | `pixelcity-rig-1.1.0-1.x86_64.rpm` |

```bash
chmod +x Pixelcity-Rig-1.1.0-x86_64.AppImage
./Pixelcity-Rig-1.1.0-x86_64.AppImage
```

The AppImage is the recommended path. It needs `nvidia-utils` for `nvidia-smi`; `nvidia-settings`
is needed only for fan and clock-offset controls. Verify the download against
[`SHA256SUMS`](https://lab.pixelcity.dev/rig/downloads/SHA256SUMS).

### Arch Linux

```bash
sudo pacman -S --needed \
  base-devel webkit2gtk-4.1 libappindicator-gtk3 librsvg patchelf \
  nvidia-utils nvidia-settings polkit sudo

# Optional, required for the Graphics page:
sudo pacman -S --needed mangohud gamemode
```

The proprietary or open NVIDIA kernel driver must already be installed and working.

### Build from source

```bash
npm install
npm run tauri build
```

The desktop bundles are written to:

```text
src-tauri/target/release/bundle/appimage/
src-tauri/target/release/bundle/deb/
src-tauri/target/release/bundle/rpm/
```

For development:

```bash
npm run tauri dev
```

See [`docs/RELEASING.md`](docs/RELEASING.md) for the release, checksum, site and VPS procedure.

## What is included

| Area | What Pixelcity Rig does |
| --- | --- |
| Dashboard | Live GPU model, driver, VRAM, utilization, temperature, board power, fan, PCIe link, clocks and active compute processes |
| GPU Control | Power limit, persistence mode, manual fan target, automatic fan, core/memory clock offsets, graphics clock lock and tuning reset |
| Graphics | Persistent MangoHud/GameMode profile with overlay detail, frame limit, VSync and generated Steam launch options |
| Drivers | Installed NVIDIA driver, latest Linux release from NVIDIA, Arch package version, update command and download link |
| Games | Steam library scan across extra library folders, play-time metadata, launch-option copy action and GeForce NOW launch |
| System | OS, kernel, session, CPU, RAM, GPU PCI identity, CUDA, driver package, IOMMU, Secure Boot and TPM |
| Settings | Appearance, live cadence, update checks, data-source disclosure and Pixelcity attribution |

The app reads local system state. The only network requests are:

1. NVIDIA's public Linux driver feed, for the driver version check.
2. `https://lab.pixelcity.dev/rig/latest.json`, for update reminders.

Both are plain HTTPS GETs with no account, machine identifier, query string or analytics payload.

## Live telemetry and memory

The backend owns the sampling loop:

```text
Rust thread → nvidia-smi → gpu-live event → React window
```

- One `nvidia-smi` query per tick. The compute-process list refreshes on every fifth tick.
- The frontend stores at most 60 samples and drops the oldest.
- `document.visibilitychange` pauses the stream while the window is hidden.
- The cadence is an `AtomicU64`; the pause flag is an `AtomicBool`. No async runtime is needed for a
  local sampler.
- If a read fails, the last good sample stays on screen and the error is surfaced; the stream keeps
  trying.

This does not make WebKitGTK small. It does keep the application's own memory bounded and removes
redundant work: one reader instead of a UI timer, no growing history, and no sampling in the
background. Measure a build with:

```bash
/usr/bin/time -v ./Pixelcity-Rig-1.1.0-x86_64.AppImage
```

## Clock lock

Clock lock uses the NVIDIA driver's own mechanism:

```bash
nvidia-smi -i 0 -lgc 210,1800   # hold the graphics clock in this range
nvidia-smi -i 0 -rgc           # restore automatic boost
```

The UI clamps the range to the GPU's reported clock ceiling and validates `min <= max`. The Linux
driver does not expose whether a lock is currently active, so the app does not invent a state
indicator; **Unlock clock** always restores automatic behaviour. A reboot also clears the lock.
Some vBIOSes reject locks and the driver's error is shown unchanged.

## Update reminders

```json
{
  "version": "1.1.0",
  "publishedAt": "2026-11-26",
  "notes": "Live telemetry, clock locking, and in-app update checks.",
  "url": "https://lab.pixelcity.dev/rig/#downloads"
}
```

- Checked at launch and at most every six hours; cached in
  `~/.config/pixelcity-rig/update-check.json`.
- A newer version shows a dismissible banner. Dismissal is stored locally.
- **Check now** in Settings forces a fresh request.
- Nothing is downloaded in the background and nothing is installed automatically.
- If the feed is offline, the app keeps working and reports the failure only in Settings.

## Privacy and control

- No account, sign-in, license key or cloud project.
- No analytics, crash upload, advertising ID or device fingerprint.
- No remote command channel. GPU writes happen locally through `nvidia-smi` / `nvidia-settings`.
- No telemetry is stored outside `~/.config/pixelcity-rig`.
- The source is MIT licensed, so the privacy claims can be checked rather than trusted.

## Passwordless GPU controls

By default, GPU writes go through `pkexec` and ask for authorization. To remove the prompt, install
the narrow helper once. It is restricted to one user and one root-owned script.

```bash
pkexec /bin/sh "$PWD/packaging/install-passwordless.sh" "$USER"
```

The installer writes:

```text
/usr/local/libexec/pixelcity-rig-helper
/etc/sudoers.d/pixelcity-rig-$USER
```

**Upgrading from 1.0.0:** run the installer once more. The old helper predates `clock-lock` and
`clock-unlock`; until it is replaced, clock lock falls back to a single `pkexec` authorization and
every existing control stays passwordless.

It removes the old Nova Control helper and sudoers rule if they exist. The rule grants no general
`sudo` access and does not allow direct execution of `nvidia-smi` or `nvidia-settings`. The helper
accepts only:

```text
check  power  persistence  fan  fan-auto  offsets  clock-lock  clock-unlock  reset
```

Every numeric argument is validated before anything runs.

Revoke it at any time:

```bash
sudo rm -f /etc/sudoers.d/pixelcity-rig-$USER /usr/local/libexec/pixelcity-rig-helper
```

The app falls back to `pkexec` and prompts again after the helper is removed.

## Graphics profile

The Graphics page writes two files under the user's config directory:

```text
~/.config/pixelcity-rig/graphics.json  # saved profile
~/.config/pixelcity-rig/MangoHud.conf  # generated MangoHud config
```

The generated launch options look like:

```text
env MANGOHUD_CONFIGFILE="$HOME/.config/pixelcity-rig/MangoHud.conf" mangohud gamemoderun %command%
```

Pixelcity Rig does not modify Steam configuration. The options are copied to the clipboard and
pasted into the game's Steam properties. MangoHud and GameMode must be installed separately.

## NVIDIA App coverage

NVIDIA App is a Windows application built around proprietary driver interfaces and NVIDIA services.
A Linux application cannot expose its complete feature set. The table below is the product boundary,
not a roadmap promise.

| NVIDIA App feature | Pixelcity Rig status |
| --- | --- |
| GPU dashboard and live telemetry | **Implemented** with `nvidia-smi`; push-based in 1.1 |
| Driver version and update check | **Implemented**; installation stays with the distribution |
| Game library | **Implemented for Steam**; other launchers are not scanned |
| Global graphics settings | **Implemented with Linux tools** through MangoHud and GameMode |
| Per-game optimized settings | **Partial**: the app generates one launch profile that can be copied per game; it does not edit Steam's files |
| Performance overlay | **Implemented through MangoHud**, with a separate managed config |
| Frame-rate limit / VSync | **Implemented through MangoHud** where the game and Proton support it |
| Power limit, fan target, clock offsets | **Implemented** where the NVIDIA Linux driver exposes them |
| Graphics clock lock | **Implemented** with `nvidia-smi -lgc` / `-rgc` |
| Automatic tuning and voltage/frequency curve | **Unavailable** through the public Linux interface |
| DLSS overrides, frame generation, Reflex, RTX HDR, RTX Video Super Resolution | **Unavailable**; these are Windows/driver features with no public Linux control surface |
| ShadowPlay, Instant Replay, Broadcast, game filters | **Unavailable**; use OBS, GPU Screen Recorder, Spectacle or a system capture tool |
| Display, colour, G-SYNC, DSR and Surround controls | **Not duplicated**; use KDE System Settings / `nvidia-settings` |
| NVIDIA account, rewards and app updates | **Not applicable**; Pixelcity Rig has no account system and updates with the package |
| GeForce NOW | **Launcher integration** when the Flatpak is installed |

This is the honest version of "full control": every control Pixelcity Rig shows is wired to a real
local backend, and unavailable features are named as unavailable instead of rendered as dead
switches.

## How the backend works

- `nvidia-smi` supplies telemetry, power, persistence, fan speed, clock lock and process data.
- `nvidia-settings` supplies core/memory offsets and manual fan control through X11/XWayland.
- `/proc`, `/sys`, `lspci`, `uname`, `pacman` and NVIDIA's public Linux feed supply system and driver facts.
- Steam `appmanifest_*.acf` and `libraryfolders.vdf` files supply the game library.
- MangoHud and GameMode are wrappers, not reimplementations.

Numeric values are validated in Rust. The privileged helper is a shell script with an allow-list of
operations and argument ranges. No shell string is constructed from an arbitrary frontend command.

## Troubleshooting

### Fan or clock settings say nvidia-settings is unavailable

These controls need `nvidia-settings` and an X11 or XWayland display. A pure Wayland session may not
expose these settings. Power limit, persistence and clock lock use `nvidia-smi` and can still work.

### A write says permission denied

Install the passwordless helper, or keep `polkit`/`pkexec` installed and approve the prompt. A
`nvidia-settings` process can exit successfully after printing a permission error; the backend treats
that as a failure.

### Clock lock is rejected

Not every vBIOS accepts `-lgc`. Try a range below the reported ceiling, or use power limit and clock
offsets instead. The exact driver error is shown in the app.

### Driver check is offline

The installed version still comes from `nvidia-smi`. The update check only needs NVIDIA's public feed.

### Update check is offline

The app continues normally. The latest published version stays available at
<https://lab.pixelcity.dev/rig/>. Use **Check now** in Settings to retry.

### The overlay does not appear

Confirm `mangohud` is installed, the launch options are pasted into the correct game, and the game is
launched by Steam. Check the generated config path is readable. MangoHud support varies by graphics
API and Proton version.

### Secure Boot or TPM is reported incorrectly

The app reads firmware state from `/sys/firmware/efi` and `mokutil`. A locked-down kernel or missing
`mokutil` can leave these fields unknown.

## Development checks

```bash
npm run check
npm run lint
cargo test --manifest-path src-tauri/Cargo.toml
npx astryx doctor --built dist
```

The app uses Tauri 2, React 19, TypeScript, Astryx components and the Heroicons outline set.

## Project layout

```text
src/                 React UI, live-event hook and local API bridge
src-tauri/src/       Rust commands, sampler and privileged helper integration
src-tauri/icons/     Generated desktop icon set
packaging/           Optional passwordless helper and installer
site/                Static Rig, Iris and Lab pages served at lab.pixelcity.dev
public/              Pixelcity Rig source icon
docs/                Release and deployment notes
```

## License and trademarks

MIT. See [LICENSE](LICENSE). Copyright 2026 Pixelcity.

NVIDIA, GeForce and GeForce NOW are trademarks of NVIDIA Corporation. Pixelcity Rig is not
affiliated with or endorsed by NVIDIA. MangoHud, GameMode and Steam are trademarks of their
respective owners.
