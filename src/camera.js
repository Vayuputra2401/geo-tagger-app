// Camera stream helper for a <video> element.

export class Camera {
  constructor(video) {
    this.video = video;
    this.stream = null;
    this.facing = 'environment';
  }

  get active() { return !!this.stream; }

  /** Open the camera. facing: 'environment' (back) or 'user' (front). Throws if access is refused. */
  async start(facing = this.facing) {
    this.stop();
    this.facing = facing;
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false
    });
    this.video.srcObject = this.stream;
    this.video.setAttribute('playsinline', '');
    this.video.muted = true;
    try { await this.video.play(); } catch (e) { /* autoplay may need a gesture; the stream is still live */ }
    return this.stream;
  }

  flip() { return this.start(this.facing === 'user' ? 'environment' : 'user'); }

  stop() {
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
  }

  /** The current frame at the stream's full size, as an ImageBitmap. */
  async grab() {
    const v = this.video, c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    return createImageBitmap(c);
  }
}
