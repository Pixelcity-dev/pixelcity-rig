# Releasing Pixelcity Rig

Source is public on GitHub. Release bundles are built from this tree and hosted on the Pixelcity VPS
at `https://lab.pixelcity.dev/rig/`. Nothing binary is committed to git.

## 1. Bump the version

Change the same version in all four places:

```text
package.json
src-tauri/Cargo.toml
src-tauri/tauri.conf.json
src/lib/brand.ts        # APP_VERSION
```

Update `site/rig/latest.json` to the new version, date and a one-line note. This file is what the
installed app reads for update reminders.

## 2. Check and build

```bash
npm run check
npm run lint
cargo test --manifest-path src-tauri/Cargo.toml
npm run build
npm run tauri build
```

The bundles are written to:

```text
src-tauri/target/release/bundle/appimage/
src-tauri/target/release/bundle/deb/
src-tauri/target/release/bundle/rpm/
```

## 3. Stage the downloads

The published names are stable and URL-safe:

```bash
VERSION=1.1.0
cd /path/to/pixelcity-rig

cp "src-tauri/target/release/bundle/appimage/Pixelcity Rig_${VERSION}_amd64.AppImage" \
   "site/rig/downloads/Pixelcity-Rig-${VERSION}-x86_64.AppImage"
cp "src-tauri/target/release/bundle/deb/Pixelcity Rig_${VERSION}_amd64.deb" \
   "site/rig/downloads/pixelcity-rig_${VERSION}_amd64.deb"
cp "src-tauri/target/release/bundle/rpm/Pixelcity Rig-${VERSION}-1.x86_64.rpm" \
   "site/rig/downloads/pixelcity-rig-${VERSION}-1.x86_64.rpm"

cd site/rig/downloads
sha256sum Pixelcity-Rig-${VERSION}-x86_64.AppImage \
          pixelcity-rig_${VERSION}_amd64.deb \
          pixelcity-rig-${VERSION}-1.x86_64.rpm > SHA256SUMS
```

`site/rig/downloads/*` is ignored by git. The files are deployed to the VPS, not committed.

## 4. Deploy the site

The site is a static nginx container under `/opt/pixelcity-rig-site` on `root@pixelcity.dev`:

```text
/opt/pixelcity-rig-site/
  compose.yaml
  nginx.conf
  html/            # everything under site/
```

Run:

```bash
./scripts/deploy-site.sh
```

The script copies `site/` to `html/`, copies the nginx and compose files, then runs
`docker compose up -d`. It assumes the shared `pixelcity_net` Docker network and the existing Caddy
container.

## 5. Caddy route

The block below belongs **outside** the main `pixelcity.dev` site block in
`/opt/caddy/Caddyfile`. Caddy issues the certificate automatically; `lab.pixelcity.dev` already
resolves to the host.

```caddyfile
http://lab.pixelcity.dev {
    redir https://lab.pixelcity.dev{uri} permanent
}

lab.pixelcity.dev {
    encode zstd gzip
    import accesslog

    header {
        Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
        -Server
    }

    reverse_proxy pixelcity-rig-site:80 {
        header_down -Server
        header_down -Via
    }
}
```

Validate and reload:

```bash
docker exec caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker exec caddy caddy reload --config /etc/caddy/Caddyfile
```

Rollback: restore the timestamped `/opt/caddy/Caddyfile.bak-*` and reload.

## 6. Verify

```bash
curl -sI https://lab.pixelcity.dev/rig/ | head
curl -s https://lab.pixelcity.dev/rig/latest.json
curl -sI https://lab.pixelcity.dev/rig/downloads/Pixelcity-Rig-1.1.0-x86_64.AppImage | head
curl -s https://lab.pixelcity.dev/rig/downloads/SHA256SUMS
```

Download one artifact and check it:

```bash
curl -fsSLO https://lab.pixelcity.dev/rig/downloads/SHA256SUMS
curl -fsSLO https://lab.pixelcity.dev/rig/downloads/Pixelcity-Rig-1.1.0-x86_64.AppImage
sha256sum -c SHA256SUMS --ignore-missing
```

## 7. Local install (optional)

```bash
install -Dm755 "site/rig/downloads/Pixelcity-Rig-${VERSION}-x86_64.AppImage" \
  "$HOME/.local/bin/pixelcity-rig"
install -Dm644 src-tauri/icons/128x128@2x.png \
  "$HOME/.local/share/icons/hicolor/256x256/apps/pixelcity-rig.png"
```

The per-user desktop entry is:

```ini
[Desktop Entry]
Type=Application
Name=Pixelcity Rig
Comment=GPU control, diagnostics and game tuning for Linux.
Exec=/home/USER/.local/bin/pixelcity-rig
Icon=pixelcity-rig
Terminal=false
Categories=Utility;
StartupWMClass=pixelcity-rig
```

Run `update-desktop-database ~/.local/share/applications` and
`gtk-update-icon-cache -f -t ~/.local/share/icons/hicolor` after changing it.

## Notes

- The app checks `latest.json` at launch and at most every six hours. Publish the manifest before
  publishing the link to a new build.
- The VPS container does not need a restart when only `html/` changes; nginx serves the mounted
  files directly.
- No analytics, access tokens or user identifiers belong in the site or the manifest.
