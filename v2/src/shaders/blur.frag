#version 300 es
// Bloom, step 2: Gaussian blur, run twice (horizontal, then vertical).
// A 2D Gaussian equals two 1D Gaussians, which is much cheaper.
precision highp float;

uniform sampler2D uSrc;
uniform vec2 uOutSize;   // pixels
uniform vec2 uDir;       // (1, 0) or (0, 1)
uniform float uSigma;    // standard deviation in pixels of this pass

out vec4 outColor;

void main() {
  vec2 texel = 1.0 / uOutSize;
  vec2 uv = gl_FragCoord.xy * texel;
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  for (int i = -12; i <= 12; i++) {
    float x = float(i);
    float w = exp(-0.5 * x * x / (uSigma * uSigma));
    sum += w * texture(uSrc, uv + uDir * texel * x).rgb;
    wsum += w;
  }
  outColor = vec4(sum / wsum, 1.0);
}
