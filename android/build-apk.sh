#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$SCRIPT_DIR/app/src/main"
BUILD_DIR="$SCRIPT_DIR/build"
SDK_DIR="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/opt/android-sdk}}"
BUILD_TOOLS="$SDK_DIR/build-tools/35.0.0"
ANDROID_JAR="$SDK_DIR/platforms/android-35/android.jar"

OUT_APK="${1:-$BUILD_DIR/manutencao-sms-cambe.apk}"
KEYSTORE="${ANDROID_KEYSTORE:-$BUILD_DIR/debug.keystore}"

rm -rf "$BUILD_DIR/res.zip" "$BUILD_DIR/compiled" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$BUILD_DIR/app-unsigned.apk" "$BUILD_DIR/app-aligned.apk"
mkdir -p "$BUILD_DIR/compiled" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"

echo "1) Compiling Android resources (aapt2 compile)..."
"$BUILD_TOOLS/aapt2" compile --dir "$APP_DIR/res" -o "$BUILD_DIR/res.zip"

echo "2) Linking resources & manifest (aapt2 link)..."
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/app-unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$APP_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  "$BUILD_DIR/res.zip"

echo "3) Compiling Java sources (javac)..."
javac -source 11 -target 11 \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD_DIR/classes" \
  "$BUILD_DIR/gen/br/gov/pr/cambe/saude/manutencao/R.java" \
  "$APP_DIR/java/br/gov/pr/cambe/saude/manutencao/MainActivity.java"

echo "4) Converting bytecode to DEX (d8)..."
find "$BUILD_DIR/classes" -name "*.class" > "$BUILD_DIR/classes.list"
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --output "$BUILD_DIR/dex" @"$BUILD_DIR/classes.list"

echo "5) Adding classes.dex to APK..."
(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/app-unsigned.apk" classes.dex)

echo "6) Aligning APK (zipalign)..."
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/app-unsigned.apk" "$BUILD_DIR/app-aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  echo "7) Generating local signing keystore..."
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias smscambe \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass android -keypass android \
    -dname "CN=Manutencao SMS Cambe, OU=Saude, O=Prefeitura de Cambe, L=Cambe, ST=PR, C=BR"
fi

echo "8) Signing APK (apksigner)..."
mkdir -p "$(dirname "$OUT_APK")"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:android \
  --key-pass pass:android \
  --out "$OUT_APK" \
  "$BUILD_DIR/app-aligned.apk"

echo "9) Verifying APK signature..."
"$BUILD_TOOLS/apksigner" verify "$OUT_APK"

ls -lh "$OUT_APK"
echo "APK ready: $OUT_APK"
