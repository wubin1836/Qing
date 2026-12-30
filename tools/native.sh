#!/bin/sh
set -eu
mkdir -p build/native
for arch in x86_64 arm64; do
  dst="$arch"
  if [ "$arch" = x86_64 ]; then dst=x64; fi
  xcrun clang -Wno-incompatible-pointer-types -O2 -arch "$arch" -mmacosx-version-min=14 -fobjc-arc -fblocks native/Window.m -framework AppKit -framework ApplicationServices -framework ScreenCaptureKit -framework Vision -framework CoreGraphics -framework Foundation -o "build/native/Agent-$dst"
done
