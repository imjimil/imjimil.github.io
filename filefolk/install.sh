#!/bin/sh
# Installs Filefolk on a Mac, or replaces an older copy:
#
#   curl -fsSL https://imjimil.github.io/filefolk/install.sh | sh
#
# It downloads the newest release from GitHub, checks that Apple notarized it and that it is signed
# by Filefolk's developer, and puts it into Applications. It never asks for your password.
# To put it somewhere else: curl ... | FILEFOLK_DIR="$HOME/Applications" sh

set -eu

releases=https://github.com/imjimil/filefolk-updates/releases
# The app's name and the developer's team at Apple. A copy signed by anybody else is refused.
signer='anchor apple generic and identifier "com.imjimil.filefolk" and certificate leaf[subject.OU] = "DWXW4WF2VQ"'

stop() { echo "Not installed: $1" >&2; exit 1; }

clean() {
  # Puts the old copy back if the new one didn't make it.
  if [ -n "${old:-}" ] && [ -e "$old" ]; then if [ -e "$app" ]; then rm -rf "$old"; else mv "$old" "$app"; fi; fi
  if [ -n "${new:-}" ]; then rm -rf "$new"; fi
  if [ -n "${mounted:-}" ]; then hdiutil detach "$work/image" -quiet || hdiutil detach "$work/image" -force -quiet || return; fi
  if [ -n "${work:-}" ]; then rm -rf "$work"; fi
}

# In a function, so half a download never runs.
main() {
  [ "$(uname -s)" = Darwin ] || stop "Filefolk is only for the Mac."
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 15 ] || stop "Filefolk needs macOS 15 or later."

  folder=${FILEFOLK_DIR:-/Applications}
  [ -d "$folder" ] || stop "there is no folder $folder."
  [ -w "$folder" ] || stop "you can't change $folder with this account. Use the download on the website instead."
  app=$folder/Filefolk.app
  # It might be copying something right now, so it isn't closed from here.
  if pgrep -f "^$app/Contents/MacOS/Filefolk" >/dev/null; then stop "Filefolk is open. Quit it and run this again."; fi

  work=$(mktemp -d)
  trap clean EXIT
  trap 'exit 1' HUP INT TERM

  newest=$(curl -fsSLI --proto '=https' -o /dev/null -w '%{url_effective}' "$releases/latest") || stop "GitHub can't be reached."
  version=${newest##*/v}
  case $version in "" | *[!0-9.]*) stop "the newest version can't be found." ;; esac

  echo "Downloading Filefolk $version"
  curl -fL --proto '=https' --progress-bar -o "$work/Filefolk.dmg" "$releases/download/v$version/Filefolk-$version.dmg" ||
    stop "the download failed."

  mkdir "$work/image"
  hdiutil attach "$work/Filefolk.dmg" -nobrowse -readonly -noautoopen -quiet -mountpoint "$work/image" || stop "the download is damaged."
  mounted=1

  echo "Checking the signature"
  new=$folder/.Filefolk-$$.app
  ditto "$work/image/Filefolk.app" "$new" || stop "there is no room, or the copy failed."
  codesign --verify --deep --strict -R "=$signer" "$new" 2>/dev/null || stop "this copy isn't signed by Filefolk's developer."
  spctl --assess --type execute "$new" 2>/dev/null || stop "Apple doesn't recognise this copy."

  if [ -e "$app" ]; then old=$folder/.Filefolk-old-$$.app; mv "$app" "$old"; fi
  mv "$new" "$app"

  echo "Filefolk $version is in $folder"
  open "$app"
}

main
