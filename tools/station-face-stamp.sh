#!/usr/bin/env bash
# Prints the stamp of the source the Station's face is built from: one hash over station/face and vendor/lvgl (every file's path and content).
# tools/build-station-face.sh writes it beside the built files; tools/check-station-face.sh compares it, so a face source change without a rebuilt face fails with no toolchain.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
find station/face vendor/lvgl -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1
