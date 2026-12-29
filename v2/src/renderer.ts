/**
 * GPU frame pipeline: off-screen targets, progressive accumulation and bloom.
 *
 *   trace (preview, half resolution)  ─┐
 *   trace (full resolution, sample n) ─┴─> HDR image ─> bright pass (1/2 res)
 *        blends into a running average        │          ─> blur H ─> blur V
 *                                             └──────────> display (tone map + bloom) ─> screen
 *
 * All off-screen images are RGBA16F: they hold values above 1 (HDR) and can be
 * linearly filtered, which the upscaling and blur passes rely on.
 */

import { createProgram, uniformLocations } from './gl';
import vertexSrc from './shaders/fullscreen.vert?raw';
import brightSrc from './shaders/bright.frag?raw';
import blurSrc from './shaders/blur.frag?raw';
import displaySrc from './shaders/display.frag?raw';

export interface Target {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  w: number;
  h: number;
}

/** Texture unit reserved for the previous accumulation image in the trace pass. */
export const PREV_TEXTURE_UNIT = 2;

export class Renderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly vao: WebGLVertexArrayObject;
  private readonly bright: WebGLProgram;
  private readonly blur: WebGLProgram;
  private readonly display: WebGLProgram;
  private readonly ub;
  private readonly ul;
  private readonly ud;

  private accum: [Target, Target] | null = null;
  private preview: Target | null = null;
  private bloomA: Target | null = null;
  private bloomB: Target | null = null;
  private readIndex = 0; // accum[readIndex] holds the latest average

  width = 0;
  height = 0;

  constructor(gl: WebGL2RenderingContext) {
    if (!gl.getExtension('EXT_color_buffer_float')) {
      throw new Error('This browser cannot render to floating-point images (EXT_color_buffer_float), which v2 needs.');
    }
    this.gl = gl;
    this.vao = gl.createVertexArray()!;
    this.bright = createProgram(gl, vertexSrc, brightSrc);
    this.blur = createProgram(gl, vertexSrc, blurSrc);
    this.display = createProgram(gl, vertexSrc, displaySrc);
    this.ub = uniformLocations(gl, this.bright, ['uSrc', 'uOutSize', 'uThreshold'] as const);
    this.ul = uniformLocations(gl, this.blur, ['uSrc', 'uOutSize', 'uDir', 'uSigma'] as const);
    this.ud = uniformLocations(gl, this.display, ['uSrc', 'uBloom', 'uOutSize', 'uDebugView', 'uBloomStrength'] as const);
  }

  private makeTarget(w: number, h: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`Off-screen image not usable (status 0x${status.toString(16)})`);
    return { tex, fb, w, h };
  }

  private freeTarget(t: Target | null): void {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fb);
  }

  /** (Re)allocate targets for a canvas of w x h pixels. Returns true if anything changed. */
  resize(w: number, h: number): boolean {
    if (w === this.width && h === this.height) return false;
    for (const t of [...(this.accum ?? []), this.preview, this.bloomA, this.bloomB]) this.freeTarget(t);
    this.width = w;
    this.height = h;
    this.accum = [this.makeTarget(w, h), this.makeTarget(w, h)];
    this.preview = this.makeTarget(Math.max(1, Math.ceil(w / 2)), Math.max(1, Math.ceil(h / 2)));
    const bw = Math.max(1, Math.ceil(w / 2));
    const bh = Math.max(1, Math.ceil(h / 2));
    this.bloomA = this.makeTarget(bw, bh);
    this.bloomB = this.makeTarget(bw, bh);
    return true;
  }

  /**
   * Prepare a preview trace: binds the half-resolution target. The caller then
   * draws the trace program with uBlend = 1. Returns the target size.
   */
  beginPreview(): Target {
    const gl = this.gl;
    const t = this.preview!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, t.w, t.h);
    // The trace program samples a "previous" image even when it ignores it;
    // bind one that is not the render target (WebGL forbids feedback loops).
    gl.activeTexture(gl.TEXTURE0 + PREV_TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this.accum![0].tex);
    return t;
  }

  /**
   * Prepare one full-resolution sample: binds the write target and the latest
   * average as the "previous" image. The trace shader outputs
   * mix(previous, newSample, uBlend) with uBlend = 1 / (n + 1).
   */
  beginSample(): Target {
    const gl = this.gl;
    const write = this.accum![1 - this.readIndex];
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.fb);
    gl.viewport(0, 0, write.w, write.h);
    gl.activeTexture(gl.TEXTURE0 + PREV_TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this.accum![this.readIndex].tex);
    return write;
  }

  /** Call after drawing a sample: the newly written image becomes the latest. */
  endSample(): void {
    this.readIndex = 1 - this.readIndex;
  }

  private drawQuad(): void {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  /**
   * Bloom + tone mapping to the screen, from the preview image or the latest
   * accumulated image.
   */
  present(fromPreview: boolean, debugView: number, bloomStrength: number): void {
    const gl = this.gl;
    const src = fromPreview ? this.preview! : this.accum![this.readIndex];
    const useBloom = bloomStrength > 0 && debugView === 0;

    if (useBloom) {
      const a = this.bloomA!;
      const b = this.bloomB!;
      // Bright pass
      gl.useProgram(this.bright);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb);
      gl.viewport(0, 0, a.w, a.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(this.ub.uSrc, 0);
      gl.uniform2f(this.ub.uOutSize, a.w, a.h);
      gl.uniform1f(this.ub.uThreshold, 0.45);
      this.drawQuad();
      // Blur: sigma 3.5 px at half resolution ~ v1's 7 px radius at full.
      gl.useProgram(this.blur);
      gl.uniform2f(this.ul.uOutSize, a.w, a.h);
      gl.uniform1f(this.ul.uSigma, 3.5);
      gl.uniform1i(this.ul.uSrc, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb);
      gl.bindTexture(gl.TEXTURE_2D, a.tex);
      gl.uniform2f(this.ul.uDir, 1, 0);
      this.drawQuad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb);
      gl.bindTexture(gl.TEXTURE_2D, b.tex);
      gl.uniform2f(this.ul.uDir, 0, 1);
      this.drawQuad();
    }

    gl.useProgram(this.display);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomA!.tex);
    gl.uniform1i(this.ud.uSrc, 0);
    gl.uniform1i(this.ud.uBloom, 1);
    gl.uniform2f(this.ud.uOutSize, this.width, this.height);
    gl.uniform1i(this.ud.uDebugView, debugView);
    gl.uniform1f(this.ud.uBloomStrength, useBloom ? bloomStrength : 0);
    this.drawQuad();
  }
}
