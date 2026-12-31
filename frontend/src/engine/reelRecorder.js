import { travelAudio } from './audioSynth';

/**
 * Picks the best supported video MIME type (prefers native Chrome MP4 if supported,
 * falls back cleanly to high-quality VP9 / VP8 WebM).
 */
export function getBestRecorderFormat() {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264)' },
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
 * Composite Reel Recorder:
 * Merges the live MapLibre WebGL canvas + the 2D HUD/Vehicle/Polaroid/Outro overlay canvas
 * + optional Web Audio synth soundtrack into a single smooth HD video stream.
 */
export class ReelRecorder {
  constructor() {
    this.compositeCanvas = null;
    this.ctx = null;
    this.mediaRecorder = null;
    this.chunks = [];
    this.isRecording = false;
    this.format = getBestRecorderFormat();
  }

  start({ width, height, audioTrack = 'none', onComplete, onError }) {
    try {
      this.format = getBestRecorderFormat();
      this.chunks = [];

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(360, Math.round(width));
      canvas.height = Math.max(360, Math.round(height));
      this.compositeCanvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });

      const videoStream = canvas.captureStream(30);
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
      const recorder = new MediaRecorder(combinedStream, {
        mimeType: this.format.mimeType,
        videoBitsPerSecond: 6_500_000,
      });

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
        }
      };

      recorder.onstop = () => {
        this.isRecording = false;
        const blob = new Blob(this.chunks, { type: this.format.mimeType });
        const url = URL.createObjectURL(blob);
        if (onComplete) {
          onComplete({
            blob,
            url,
            ext: this.format.ext,
            label: this.format.label,
            sizeMb: Math.round((blob.size / (1024 * 1024)) * 100) / 100,
          });
        }
      };

      recorder.onerror = (ev) => {
        this.isRecording = false;
        if (onError) onError(ev.error || new Error('Recording failed.'));
      };

      this.mediaRecorder = recorder;
      this.isRecording = true;
      recorder.start(150);
      return true;
    } catch (err) {
      this.isRecording = false;
      if (onError) onError(err);
      return false;
    }
  }

  captureFrame(mapCanvas, drawOverlayFn) {
    if (!this.isRecording || !this.ctx || !this.compositeCanvas) return;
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

    if (drawOverlayFn) {
      drawOverlayFn(ctx, width, height);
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
