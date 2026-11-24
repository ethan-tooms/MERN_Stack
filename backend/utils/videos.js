// Swing video storage. Video files live on the server's disk (never in MongoDB);
// each shot keeps only its videoUrl and videoBytes.
//
// The phone records each swing once, already compressed (HEVC 1080p at about 4 Mbps,
// 10 s max, so about 5 MB), so the server stores the file as it arrives without
// re-encoding it. These limits keep the disk from filling up:
//   - one file at most MAX_VIDEO_BYTES
//   - each user at most USER_QUOTA_BYTES of videos in total
//   - no uploads at all while the disk has less than MIN_FREE_DISK_BYTES free
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MB = 1024 * 1024;
const MAX_VIDEO_BYTES = 15 * MB;
const USER_QUOTA_BYTES = 500 * MB;
const MIN_FREE_DISK_BYTES = 2 * 1024 * MB;

// Served by server.js at this path (under /api so Apache sends it to the backend).
const VIDEO_URL_PREFIX = '/api/videos/';

// The types the phone sends, and the file extension each is saved with
const VIDEO_TYPES = { 'video/mp4': '.mp4', 'video/quicktime': '.mov' };

// Read when used, not when loaded, so tests can point it at a temporary folder.
// The deploy (rsync) skips backend/uploads/, so saved videos survive deploys.
const videoDir = () => process.env.VIDEO_DIR || path.join(__dirname, '..', 'uploads', 'videos');

const ensureVideoDir = () => fs.promises.mkdir(videoDir(), { recursive: true });

// Bytes the server can still write to the disk that holds the videos
const freeDiskBytes = async () => {
    const stats = await fs.promises.statfs(videoDir());
    return stats.bavail * stats.bsize;
};

// A random file name, so a video's URL can't be guessed from a shot id
const newVideoName = (mimetype) => `${crypto.randomUUID()}${VIDEO_TYPES[mimetype]}`;

// MP4 and QuickTime (.mov) files both start with an 'ftyp' box: bytes 4-7 spell 'ftyp'.
// Checked so a file sent with a video Content-Type but other contents is refused.
const looksLikeVideo = async (file) => {
    const handle = await fs.promises.open(file, 'r');
    try {
        const head = Buffer.alloc(8);
        const { bytesRead } = await handle.read(head, 0, 8, 0);
        return bytesRead === 8 && head.toString('latin1', 4, 8) === 'ftyp';
    } finally {
        await handle.close();
    }
};

const urlForVideo = (name) => `${VIDEO_URL_PREFIX}${name}`;

// The file behind a stored videoUrl. basename() keeps it inside the video folder.
const fileForVideoUrl = (url) =>
    typeof url === 'string' && url.startsWith(VIDEO_URL_PREFIX)
        ? path.join(videoDir(), path.basename(url.slice(VIDEO_URL_PREFIX.length)))
        : null;

// Deletes a video file. A file that's already gone is fine.
const removeVideoFile = async (file) => {
    if (file) await fs.promises.rm(file, { force: true });
};
const removeVideo = (url) => removeVideoFile(fileForVideoUrl(url));

module.exports = {
    MAX_VIDEO_BYTES,
    USER_QUOTA_BYTES,
    MIN_FREE_DISK_BYTES,
    VIDEO_TYPES,
    videoDir,
    ensureVideoDir,
    freeDiskBytes,
    newVideoName,
    looksLikeVideo,
    urlForVideo,
    removeVideo,
    removeVideoFile
};
