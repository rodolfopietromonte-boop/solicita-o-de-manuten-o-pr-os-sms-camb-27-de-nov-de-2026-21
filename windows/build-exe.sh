#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"
OUT_EXE="${1:-$BUILD_DIR/Manutencao-SMS-Cambe-Setup.exe}"

mkdir -p "$BUILD_DIR"

echo "1) Compiling silent Windows launcher (ManutencaoSMSCambe.exe)..."
(cd "$SCRIPT_DIR" && makensis -V2 launcher.nsi)

echo "2) Compiling Windows installer (Manutencao-SMS-Cambe-Setup.exe)..."
(cd "$SCRIPT_DIR" && makensis -V2 installer.nsi)

if [ "$OUT_EXE" != "$BUILD_DIR/Manutencao-SMS-Cambe-Setup.exe" ]; then
  mkdir -p "$(dirname "$OUT_EXE")"
  cp "$BUILD_DIR/Manutencao-SMS-Cambe-Setup.exe" "$OUT_EXE"
fi

ls -lh "$OUT_EXE"
echo "Windows installer ready: $OUT_EXE"
