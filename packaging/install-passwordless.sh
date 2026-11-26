#!/bin/sh
set -eu

if [ "$(id -u)" -ne 0 ]; then
    echo "Run this installer as root: pkexec /bin/sh $0 <username>" >&2
    exit 1
fi

user=${1:-}
case "$user" in
    ''|*[!A-Za-z0-9._-]*)
        echo "Usage: pkexec /bin/sh $0 <username>" >&2
        exit 2
        ;;
esac
if ! id "$user" >/dev/null 2>&1; then
    echo "No such user: $user" >&2
    exit 2
fi

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
helper="$script_dir/pixelcity-rig-helper"
if [ ! -f "$helper" ]; then
    echo "Missing helper: $helper" >&2
    exit 1
fi

install -Dm755 "$helper" /usr/local/libexec/pixelcity-rig-helper

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
{
    printf '# Pixelcity Rig: passwordless GPU controls for one user.\n'
    printf 'Defaults:%s !requiretty\n' "$user"
    printf '%s ALL=(root) NOPASSWD: /usr/local/libexec/pixelcity-rig-helper\n' "$user"
} > "$tmp"

visudo -cf "$tmp"
install -Dm440 "$tmp" "/etc/sudoers.d/pixelcity-rig-$user"

# Remove the old Nova helper after the new rule is in place.
rm -f "/etc/sudoers.d/nova-control-$user" /usr/local/libexec/nova-control-helper

echo "Installed passwordless Pixelcity Rig GPU controls for $user."
echo "Remove with: rm -f /etc/sudoers.d/pixelcity-rig-$user /usr/local/libexec/pixelcity-rig-helper"
