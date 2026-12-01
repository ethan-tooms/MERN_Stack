#!/usr/bin/env bash
# Converts swing videos recorded in HEVC (H.265) to H.264, in place.
#
# Why: the phone app records HEVC. Chrome on many Windows PCs can't draw HEVC video, so the
# web app plays the sound but shows no picture. H.264 plays in every browser.
#
# What it does, for each .mp4 / .mov in the video folder:
#   - skips files that are already H.264 (or anything that isn't HEVC)
#   - re-encodes HEVC to H.264 (+ AAC audio), upright (the phone's rotation is applied),
#     with the index at the front of the file so playback starts straight away
#   - replaces the file under the SAME name, so the database (videoUrl) needs no change
#   - keeps the original in a backup folder until you delete it
#
# Usage (on the droplet, as root):
#   apt install -y ffmpeg
#   bash convert-hevc-videos.sh --dry-run     # list what would be converted, change nothing
#   bash convert-hevc-videos.sh               # convert
#
# Options (environment variables):
#   VIDEO_DIR   folder with the videos   (default /opt/pinpoint-api/uploads/videos)
#   BACKUP_DIR  where originals are kept (default /opt/pinpoint-api/uploads/videos-hevc-backup)
#   OWNER       owner for converted files (default deploy)

set -euo pipefail

VIDEO_DIR="${VIDEO_DIR:-/opt/pinpoint-api/uploads/videos}"
BACKUP_DIR="${BACKUP_DIR:-/opt/pinpoint-api/uploads/videos-hevc-backup}"
OWNER="${OWNER:-deploy}"
DRY_RUN=false
[[ "${1:-}" == "--dry-run" ]] && DRY_RUN=true

for tool in ffmpeg ffprobe; do
  command -v "$tool" >/dev/null || { echo "Missing $tool. Install it with: apt install -y ffmpeg"; exit 1; }
done
[[ -d "$VIDEO_DIR" ]] || { echo "No video folder at $VIDEO_DIR"; exit 1; }

shopt -s nullglob nocaseglob
files=("$VIDEO_DIR"/*.mp4 "$VIDEO_DIR"/*.mov)
shopt -u nocaseglob

converted=0 skipped=0 failed=0
echo "Video folder: $VIDEO_DIR (${#files[@]} files)"
$DRY_RUN && echo "Dry run: nothing will be changed."

for f in "${files[@]}"; do
  name="$(basename "$f")"
  codec="$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of default=nw=1:nk=1 "$f" || true)"
  if [[ "$codec" != "hevc" ]]; then
    echo "skip     $name (${codec:-no video stream})"
    skipped=$((skipped + 1))
    continue
  fi
  if $DRY_RUN; then
    echo "convert  $name"
    converted=$((converted + 1))
    continue
  fi

  # Same container as the original name, so the server keeps sending the same Content-Type.
  case "${name,,}" in
    *.mov) fmt=mov ;;
    *) fmt=mp4 ;;
  esac
  tmp="$VIDEO_DIR/.converting-$name"

  # libx264 CRF 21 ≈ visually the same as the 4 Mbps HEVC original; yuv420p for browser support.
  # ffmpeg applies the phone's rotation while re-encoding and writes the result upright.
  if ffmpeg -nostdin -v error -y -i "$f" \
       -map 0:v:0 -map 0:a:0? \
       -c:v libx264 -preset medium -crf 21 -pix_fmt yuv420p -profile:v high -tag:v avc1 \
       -c:a aac -b:a 128k \
       -movflags +faststart -f "$fmt" "$tmp"; then
    mkdir -p "$BACKUP_DIR"
    cp -p "$f" "$BACKUP_DIR/$name"
    mv -f "$tmp" "$f"
    chown "$OWNER": "$f" 2>/dev/null || true
    echo "done     $name ($(du -h "$BACKUP_DIR/$name" | cut -f1) -> $(du -h "$f" | cut -f1))"
    converted=$((converted + 1))
  else
    rm -f "$tmp"
    echo "FAILED   $name (original left as it was)"
    failed=$((failed + 1))
  fi
done

echo
if $DRY_RUN; then
  echo "Would convert $converted, skip $skipped."
else
  echo "Converted $converted, skipped $skipped, failed $failed."
  [[ $converted -gt 0 ]] && echo "Originals are in $BACKUP_DIR. Check the videos on the site, then delete that folder to free the space."
fi
