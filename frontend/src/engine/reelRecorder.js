import { travelAudio } from './audioSynth';

/**
 * Picks the best supported video MIME type (prefers native Chrome H.264 MP4 if supported,
 * falls back cleanly to high-quality VP9 / VP8 WebM).
 */
export function getBestRecorderFormat() {
  const candidates = [
    // H.264 High Profile Level 5.0 / 4.2 (CABAC + 8x8 DCT — crisp native 1080p60 MP4!)
    { mimeType: 'video/mp4;codecs=avc1.640032,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264 High)' },
    { mimeType: 'video/mp4;codecs=avc1.64002A,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264 High)' },
    { mimeType: 'video/mp4;codecs=avc1.4D002A,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264 Main)' },
    { mimeType: 'video/mp4;codecs=avc1.640028,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264 High)' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9 HD)' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM (VP8 HD)' },
    { mimeType: 'video/webm', ext: 'webm', label: 'WebM' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', ext: 'webm', label: 'WebM' };
}

/**
 * Computes an Instagram/YouTube-optimized VBR bitrate for H.264 High Profile / VP9.
 * Keeps native 1080p Full HD razor-sharp while keeping typical 20-30s Reels around ~10-20 MB!
 */
export function getExportBitrate(width, height, fps = 60) {
  const isFullHd = width * height >= 1_000_000;
  if (isFullHd) {
    return fps >= 60 ? 5_500_000 : 3_800_000;
  }
  return fps >= 60 ? 3_500_000 : 2_400_000;
}

/**
 * 60fps Frame-Locked Composite Reel Recorder:
 * Uses manual-pull captureStream(0) + videoTrack.requestFrame() whenever supported so
 * EVERY frame is captured in exact lockstep with MapLibre's WebGL render pass (zero 3:2 pulldown judder!).
 */
export class ReelRecorder {
  constructor() {
    this.compositeCanvas = null;
    this.ctx = null;
    this.videoTrack = null;
    this.useManualPull = false;
    this.mediaRecorder = null;
    this.chunks = [];
    this.isRecording = false;
    this.lastCaptureTs = 0;
    this.targetFps = 60;
    this.minFrameIntervalMs = 1000 / 60;
    this.format = getBestRecorderFormat();
  }

  start({ width, height, fps = 60, audioTrack = 'none', onComplete, onError }) {
    try {
      this.format = getBestRecorderFormat();
      this.chunks = [];
      this.lastCaptureTs = 0;
      this.targetFps = fps === 30 ? 30 : 60;
      this.minFrameIntervalMs = 1000 / this.targetFps;

      // Ensure even dimensions for hardware H.264 encoders (prevents green edges / encoder stalls!)
      const evenW = Math.max(360, Math.round(width / 2) * 2);
      const evenH = Math.max(360, Math.round(height / 2) * 2);

      const canvas = document.createElement('canvas');
      canvas.width = evenW;
      canvas.height = evenH;
      this.compositeCanvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      if (this.ctx) {
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
      }

      // Prefer manual-pull captureStream(0) + requestFrame() for zero-judder frame-locked capture!
      let videoStream = canvas.captureStream(0);
      let vTrack = videoStream.getVideoTracks()[0];
      if (vTrack && typeof vTrack.requestFrame === 'function') {
        this.useManualPull = true;
        this.videoTrack = vTrack;
      } else {
        this.useManualPull = false;
        videoStream = canvas.captureStream(this.targetFps);
        this.videoTrack = videoStream.getVideoTracks()[0] || null;
      }

      const tracks = [...videoStream.getVideoTracks()];

      if (audioTrack && audioTrack !== 'none') {
        try {
          const audioStream = travelAudio.getAudioStream();
          tracks.push(...audioStream.getAudioTracks());
        } catch {
          // Proceed video-only if audio context unavailable
        }
      }

      const combinedStream = new MediaStream(tracks);
      const bitrate = getExportBitrate(evenW, evenH, this.targetFps);

      const recorderOpts = {
        mimeType: this.format.mimeType,
        videoBitsPerSecond: bitrate,
        videoBitrateMode: 'variable',
      };
      if (tracks.length > 1) {
        recorderOpts.audioBitsPerSecond = 128_000;
      }

      let recorder;
      try {
        recorder = new MediaRecorder(combinedStream, recorderOpts);
      } catch {
        // Fallback cleanly on browsers that do not recognize videoBitrateMode
        delete recorderOpts.videoBitrateMode;
        recorder = new MediaRecorder(combinedStream, recorderOpts);
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
        }
      };

      recorder.onstop = () => {
        this.isRecording = false;
        this.videoTrack = null;
        const blob = new Blob(this.chunks, { type: this.format.mimeType });
        const url = URL.createObjectURL(blob);
        if (onComplete) {
          onComplete({
            blob,
            url,
            ext: this.format.ext,
            fps: this.targetFps,
            resolution: `${evenW}×${evenH}`,
            label: `${evenW}×${evenH} · ${this.format.label} · ${this.targetFps}fps`,
            sizeMb: Math.round((blob.size / (1024 * 1024)) * 100) / 100,
          });
        }
      };

      recorder.onerror = (ev) => {
        this.isRecording = false;
        this.videoTrack = null;
        if (onError) onError(ev.error || new Error('Recording failed.'));
      };

      this.mediaRecorder = recorder;
      this.isRecording = true;
      recorder.start(1000);
      return true;
    } catch (err) {
      this.isRecording = false;
      this.videoTrack = null;
      if (onError) onError(err);
      return false;
    }
  }

  /**
   * Frame-locked GPU blit of mapCanvas + overlayCanvas, followed by explicit requestFrame().
   */
  captureFrame(mapCanvas, overlayCanvasOrDrawFn, nowMs = performance.now()) {
    if (!this.isRecording || !this.ctx || !this.compositeCanvas) return;
    if (this.targetFps < 60 && this.lastCaptureTs && nowMs - this.lastCaptureTs < this.minFrameIntervalMs - 2) {
      return;
    }
    this.lastCaptureTs = nowMs;

    const { width, height } = this.compositeCanvas;
    const ctx = this.ctx;

    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, width, height);

    if (mapCanvas && mapCanvas.width > 0 && mapCanvas.height > 0) {
      try {
        ctx.drawImage(mapCanvas, 0, 0, width, height);
      } catch {
        // Ignore single transient draw error
      }
    }

    if (typeof overlayCanvasOrDrawFn === 'function') {
      overlayCanvasOrDrawFn(ctx, width, height);
    } else if (overlayCanvasOrDrawFn && overlayCanvasOrDrawFn.width > 0 && overlayCanvasOrDrawFn.height > 0) {
      try {
        ctx.drawImage(overlayCanvasOrDrawFn, 0, 0, width, height);
      } catch {
        // ignore
      }
    }

    // Push this exact completed frame straight to the video encoder!
    if (this.useManualPull && this.videoTrack && typeof this.videoTrack.requestFrame === 'function') {
      try {
        this.videoTrack.requestFrame();
      } catch {
        // ignore
      }
    }
  }

  stop() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.isRecording = false;
  }
}

export const reelRecorder = new ReelRecorder();
