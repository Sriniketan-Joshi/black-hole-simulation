#version 300 es
// Bloom, step 1: keep only the bright parts of the image, at half resolution.
// Like v1's tonemap(): threshold applied after tone mapping, rescaled to 0..1.
precision highp float;

uniform sampler2D uSrc;    // linear HDR image (any size; linearly filtered)
uniform vec2 uOutSize;     // this pass's size in pixels
uniform float uThreshold;  // v1: 0.45

out vec4 outColor;

vec3 toneMap(vec3 c) {
  vec3 mapped = 1.0 - exp(-max(c, 0.0));
  return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uOutSize;
  vec3 c = toneMap(texture(uSrc, uv).rgb);
  outColor = vec4(max(c - uThreshold, 0.0) / (1.0 - uThreshold), 1.0);
}
