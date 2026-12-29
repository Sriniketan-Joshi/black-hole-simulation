#version 300 es
// Final pass to the screen: tone map the linear HDR image (as v1's tonemap)
// and add the blurred bright parts ("bloom") with a screen blend, which
// brightens without ever pushing a channel past 1.
// Bloom is a camera effect, not part of the ray physics.
precision highp float;

uniform sampler2D uSrc;      // linear HDR image (accumulated or preview)
uniform sampler2D uBloom;    // blurred bright parts, already tone mapped
uniform vec2 uOutSize;
uniform int uDebugView;      // debug views are shown as-is
uniform float uBloomStrength;  // 0 disables bloom

out vec4 outColor;

vec3 toneMap(vec3 c) {
  vec3 mapped = 1.0 - exp(-max(c, 0.0));
  return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uOutSize;
  vec3 c = texture(uSrc, uv).rgb;
  if (uDebugView != 0) {
    outColor = vec4(c, 1.0);
    return;
  }
  vec3 base = toneMap(c);
  if (uBloomStrength > 0.0) {
    vec3 b = clamp(uBloomStrength * texture(uBloom, uv).rgb, 0.0, 1.0);
    base = 1.0 - (1.0 - base) * (1.0 - b);
  }
  outColor = vec4(base, 1.0);
}
