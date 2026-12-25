/**
 * Moving backgrounds, drawn live by the graphics card, so they never repeat and are sharp on any
 * screen. They are our own work. Words lie on top, so they are slow, calm and not too bright.
 *
 * Each scene is GLSL: vec3 scene(vec2 p, float t), where p is (0, 0) in the middle of the screen
 * and y goes from -0.5 at the bottom to 0.5 at the top, and t is in seconds.
 */
const river = `
const float SHORE = 0.07;
vec3 land(vec2 p, float t) {
  float h = clamp((p.y - SHORE) / (0.5 - SHORE), 0.0, 1.0);
  vec3 c = mix(vec3(0.93, 0.60, 0.36), vec3(0.50, 0.30, 0.44), smoothstep(0.0, 0.34, h));
  c = mix(c, vec3(0.07, 0.10, 0.27), smoothstep(0.12, 0.95, h));
  float cloud = fbm(vec2(p.x * 1.6 + t * 0.012, p.y * 7.0));
  c = mix(c, vec3(0.95, 0.55, 0.42), smoothstep(0.48, 0.85, cloud) * 0.38 * (1.0 - h));
  c += vec3(1.0, 0.62, 0.28) * exp(-length((p - vec2(0.03, SHORE + 0.02)) * vec2(1.0, 1.7)) * 5.5) * 0.5;
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    float valley = 0.35 + 0.9 * smoothstep(0.02, 0.75, abs(p.x - 0.03));
    float line = fbm(vec2(p.x * (2.1 + f * 0.9) + f * 17.3, f * 3.1)) * (0.30 - f * 0.045) * valley;
    line += (noise(vec2(p.x * (70.0 + f * 40.0), f)) - 0.5) * 0.004 * (1.0 + f);
    float hill = smoothstep(0.0015, -0.0015, p.y - SHORE - line + 0.05 + f * 0.012);
    vec3 shade = mix(vec3(0.42, 0.27, 0.40), vec3(0.035, 0.05, 0.10), (f + 0.6) / 3.6);
    shade += vec3(0.55, 0.30, 0.16) * exp(-(p.y - SHORE) * 26.0) * (0.42 - f * 0.12);
    c = mix(c, shade, hill);
  }
  return c;
}
vec3 scene(vec2 p, float t) {
  if (p.y > SHORE) return land(p, t);
  float d = SHORE - p.y;
  float z = 0.30 / (d + 0.004);
  vec2 w = vec2(p.x * z * 1.25, z);
  float calm = exp(-z * 0.085);
  // Ripples lie across the river and travel towards us.
  vec2 flow = vec2(w.x * 2.3 + sin(z * 0.8) * 0.3, z * 5.2 + t * 1.15);
  float a = fbm(flow);
  float b = fbm(flow * vec2(2.6, 2.9) + vec2(a * 1.6, t * 0.55));
  float tilt = (a - 0.48) * 1.1 + (b - 0.48) * 0.9;
  vec2 bend = vec2((b - 0.48) * 0.13, tilt * 0.30) * calm;
  vec3 water = land(vec2(p.x + bend.x, SHORE + 0.006 + abs(d * 0.62 + bend.y * (0.25 + d))), t);
  water *= mix(vec3(0.86, 0.82, 0.86), vec3(0.42, 0.50, 0.70), smoothstep(0.0, 0.55, d));
  water *= 1.0 + tilt * 1.5 * calm;
  float path = exp(-pow((p.x - 0.03) / (0.035 + d * 0.34), 2.0));
  float glint = smoothstep(0.02, 0.34, tilt);
  water += vec3(1.0, 0.64, 0.34) * path * (glint * 0.85 * calm + 0.16) * exp(-d * 1.7);
  water += vec3(0.42, 0.46, 0.68) * smoothstep(0.16, 0.42, tilt) * 0.16 * calm;
  float middle = 0.42 * sin(z * 0.33 + 0.5);
  float wide = 0.62 + 0.16 * fbm(vec2(z * 0.9, 4.0)) + 0.05 * noise(vec2(z * 7.0, 1.0));
  float edge = abs(w.x - middle) - wide;
  float blade = fbm(vec2(p.x * 95.0, p.y * 26.0 + w.x));
  vec3 bank = mix(vec3(0.018, 0.032, 0.045), vec3(0.075, 0.075, 0.075), blade);
  bank += vec3(0.45, 0.25, 0.13) * exp(-d * 16.0) * (0.25 + 0.4 * blade);
  float soft = 0.02 + 0.012 * z;
  water *= 0.55 + 0.45 * smoothstep(0.0, -0.22, edge);
  vec3 c = mix(water, bank, smoothstep(-soft, soft, edge + (blade - 0.5) * 0.09));
  return mix(c, vec3(0.72, 0.46, 0.36), exp(-d * 38.0) * 0.45);
}`;

const sea = `
const float SKY = 0.06;
vec3 air(vec2 p, float t) {
  float h = clamp((p.y - SKY) / 0.44, 0.0, 1.0);
  vec3 c = mix(vec3(0.56, 0.68, 0.68), vec3(0.14, 0.34, 0.46), smoothstep(0.0, 0.42, h));
  c = mix(c, vec3(0.025, 0.09, 0.18), smoothstep(0.2, 1.0, h));
  float cloud = fbm(vec2(p.x * 1.3 - t * 0.010, p.y * 5.0 + 3.0));
  c = mix(c, vec3(0.80, 0.78, 0.70), smoothstep(0.45, 0.9, cloud) * 0.32 * (1.0 - h * 0.7));
  return c + vec3(1.0, 0.86, 0.60) * exp(-length((p - vec2(0.0, SKY + 0.03)) * vec2(1.0, 1.4)) * 5.0) * 0.45;
}
float swell(vec2 w, float t) {
  float s = 0.0, size = 0.5;
  vec2 way = vec2(0.35, 1.0);
  for (int i = 0; i < 5; i++) {
    float wave = dot(w, way) + t * (0.55 + float(i) * 0.12) + noise(w * 0.6 + float(i) * 5.0) * 2.2;
    s += pow(0.5 + 0.5 * sin(wave), 2.4) * size;
    way = mat2(0.72, -0.69, 0.69, 0.72) * way * 1.75;
    size *= 0.55;
  }
  return s;
}
vec3 scene(vec2 p, float t) {
  if (p.y > SKY) return air(p, t);
  float d = SKY - p.y;
  float z = 0.55 / (d + 0.012);
  vec2 w = vec2(p.x * z * 1.5, z) * 1.6;
  float a = swell(w, t);
  float step = 0.02 + 0.02 * z;
  float slope = (swell(w + vec2(0.0, step), t) - a) / step;
  float side = (swell(w + vec2(step, 0.0), t) - a) / step;
  float calm = exp(-z * 0.055);
  vec3 sky = air(vec2(p.x + side * 0.05 * calm, SKY + 0.02 + d * 0.8 + abs(slope) * 0.10 * calm), t);
  float facing = clamp(0.34 + slope * 0.34 * calm, 0.0, 1.0);
  vec3 c = mix(vec3(0.012, 0.075, 0.125), sky * 0.80, facing * (0.42 + 0.58 * exp(-d * 4.0)));
  c += vec3(0.02, 0.15, 0.17) * a * 0.5 * calm;
  float shine = pow(clamp(slope * 0.55 + 0.42, 0.0, 1.0), 5.0);
  c += vec3(1.0, 0.86, 0.62) * shine * exp(-pow(p.x / (0.05 + d * 0.42), 2.0)) * 0.75;
  return mix(c, air(vec2(p.x, SKY), t), exp(-d * 42.0) * 0.75);
}`;

const heavens = `
vec3 stars(vec2 p, float size, float t, float seed) {
  vec2 g = p * size;
  vec2 id = floor(g);
  vec3 c = vec3(0.0);
  vec2 r = hash2(id + seed);
  if (r.x > 0.62) {
    vec2 at = (hash2(id + seed + 7.0) - 0.5) * 0.7;
    float far = length(fract(g) - 0.5 - at);
    float bright = pow(r.y, 5.0);
    float twinkle = 0.75 + 0.25 * sin(t * (0.5 + r.x * 1.4) + r.y * 40.0);
    c = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.88, 0.74), r.x * r.y)
      * (exp(-far * far * 190.0) + exp(-far * 13.0) * 0.16 * bright) * (0.18 + bright) * twinkle;
  }
  return c;
}
vec3 scene(vec2 p, float t) {
  vec2 q = p * rotate(-0.55);
  vec2 slow = vec2(t * 0.006, t * 0.002);
  vec2 warp = vec2(fbm(q * 2.1 + slow), fbm(q * 2.1 + 8.0 - slow));
  float dust = fbm(q * vec2(2.2, 3.4) + warp * 1.5 + slow);
  float dark = fbm(q * vec2(3.4, 6.0) - warp * 1.3 + 21.0);
  float band = exp(-pow((q.y + 0.02 + (warp.x - 0.5) * 0.22) / 0.20, 2.0));
  vec3 c = mix(vec3(0.010, 0.018, 0.055), vec3(0.030, 0.065, 0.185), 0.5 - p.y);
  c += vec3(0.20, 0.27, 0.66) * band * smoothstep(0.30, 0.90, dust) * 0.75;
  c += vec3(0.62, 0.36, 0.62) * band * band * smoothstep(0.48, 0.95, dust) * 0.55;
  c += vec3(0.95, 0.72, 0.50) * pow(band, 5.0) * smoothstep(0.45, 0.9, warp.y) * 0.16;
  c *= 1.0 - 0.62 * band * smoothstep(0.50, 0.80, dark);
  c += stars(q + slow * 0.6, 26.0, t, 1.0) * 0.95;
  c += stars(q + slow * 0.4, 55.0, t, 2.0) * 0.6 * (0.45 + band);
  c += stars(q + slow * 0.3, 105.0, t, 3.0) * 0.45 * (0.25 + band * 1.4);
  return c;
}`;

const aurora = `
float curtain(vec2 p, float t, float seed, out float up) {
  float fold = (fbm(vec2(p.x * 1.15 + t * 0.021 + seed, t * 0.018 + seed)) - 0.5) * 0.62;
  fold += 0.035 * sin(p.x * 7.0 + t * 0.16 + seed * 3.0);
  up = p.y - fold + 0.05 + seed * 0.012;
  float ray = 0.42 + 0.95 * fbm(vec2(p.x * 13.0 + fold * 9.0 + seed * 5.0, t * 0.10 + seed));
  float patch_ = smoothstep(0.26, 0.66, fbm(vec2(p.x * 1.5 - t * 0.025 + seed * 9.0, 2.0)));
  return smoothstep(-0.022, 0.022, up) * exp(-max(up, 0.0) * (5.4 - ray * 1.6)) * ray * patch_;
}
vec3 scene(vec2 p, float t) {
  vec3 c = mix(vec3(0.030, 0.115, 0.165), vec3(0.008, 0.020, 0.060), smoothstep(-0.45, 0.42, p.y));
  vec2 g = p * 62.0;
  vec2 r = hash2(floor(g));
  float star = r.x > 0.72 ? exp(-pow(length(fract(g) - 0.5 - (r - 0.5) * 0.6), 2.0) * 90.0) * pow(r.y, 3.0) : 0.0;
  c += star * 0.7 * smoothstep(-0.3, 0.1, p.y);
  for (int i = 0; i < 3; i++) {
    float up;
    float light = curtain(p + vec2(0.0, float(i) * 0.10 - 0.05), t, float(i) * 2.7 + 1.0, up);
    vec3 shade = mix(vec3(0.10, 0.90, 0.55), vec3(0.16, 0.45, 0.88), smoothstep(0.03, 0.26, up));
    shade = mix(shade, vec3(0.52, 0.24, 0.80), smoothstep(0.18, 0.46, up));
    c += shade * light * (0.62 - float(i) * 0.13);
  }
  float line = -0.40 + 0.14 * fbm(vec2(p.x * 2.4 + 5.0, 1.0)) + 0.012 * noise(vec2(p.x * 60.0, 3.0));
  float hill = smoothstep(0.002, -0.002, p.y - line);
  return mix(c, vec3(0.006, 0.016, 0.030), hill);
}`;

const rays = `
vec3 scene(vec2 p, float t) {
  vec2 from = p - vec2(-0.42, 0.74);
  float angle = atan(from.x, -from.y);
  float far = length(from);
  float beam = 0.0;
  beam += fbm(vec2(angle * 5.0 + t * 0.018, t * 0.030)) * 0.62;
  beam += fbm(vec2(angle * 13.0 - t * 0.026, 4.0 + t * 0.040)) * 0.38;
  beam = smoothstep(0.36, 0.78, beam);
  float mist = 0.55 + 0.75 * fbm(p * 2.1 + vec2(t * 0.022, -t * 0.012));
  vec3 c = mix(vec3(0.020, 0.040, 0.105), vec3(0.075, 0.135, 0.300), exp(-far * 1.25));
  c += vec3(1.0, 0.80, 0.50) * beam * mist * exp(-far * 1.75) * 0.92;
  c += vec3(1.0, 0.86, 0.62) * exp(-far * 3.6) * 0.9;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    vec2 g = p * (6.0 + f * 4.5) + vec2(t * 0.035 + f * 3.0, -t * (0.030 + f * 0.012));
    vec2 id = floor(g);
    vec2 r = hash2(id + f * 11.0);
    vec2 at = (r - 0.5) * 0.6 + 0.12 * vec2(sin(t * 0.3 + r.x * 30.0), cos(t * 0.24 + r.y * 30.0));
    float mote = exp(-pow(length(fract(g) - 0.5 - at), 2.0) * (260.0 - f * 60.0));
    c += vec3(1.0, 0.86, 0.60) * mote * (0.12 + beam * 0.95) * (0.5 + 0.5 * sin(t * 0.5 + r.y * 50.0)) * exp(-far * 0.9);
  }
  return c;
}`;

const candlelight = `
vec3 scene(vec2 p, float t) {
  float flicker = 0.93 + 0.07 * noise(vec2(t * 0.9, 2.0));
  vec3 c = mix(vec3(0.225, 0.095, 0.036), vec3(0.050, 0.021, 0.018), smoothstep(-0.55, 0.40, p.y));
  c += vec3(0.86, 0.44, 0.15) * exp(-length((p - vec2(0.0, -0.66)) * vec2(0.72, 1.0)) * 3.0) * 0.95 * flicker;
  c *= 0.82 + 0.36 * fbm(p * 1.7 + vec2(t * 0.015, -t * 0.03));
  for (int i = 0; i < 5; i++) {
    float f = float(i);
    float size = 2.1 + f * 1.15;
    vec2 g = p * size + vec2(sin(t * 0.045 + f * 2.0) * 0.35 + f * 4.7, -t * (0.022 + f * 0.007) + f * 2.3);
    vec2 id = floor(g);
    vec2 r = hash2(id + f * 19.0);
    if (r.x < 0.42) continue;
    vec2 at = (hash2(id + f * 19.0 + 5.0) - 0.5) * 0.46;
    float radius = 0.13 + 0.12 * r.y;
    float blur_ = mix(0.055, 0.016, f / 4.0);
    float far = length(fract(g) - 0.5 - at);
    float disc = smoothstep(radius + blur_, radius - blur_, far);
    disc *= 0.72 + 0.28 * smoothstep(radius * 0.45, radius, far);
    float beat = 0.62 + 0.38 * sin(t * (0.20 + r.y * 0.35) + r.x * 60.0);
    float low = smoothstep(0.42, -0.42, p.y);
    vec3 shade = mix(vec3(1.0, 0.50, 0.16), vec3(1.0, 0.78, 0.42), r.y);
    c += shade * disc * beat * (0.045 + 0.20 * low);
  }
  return c;
}`;

export const scenes: Record<string, string> = { river, sea, heavens, aurora, rays, candlelight };

export const vertexShader = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

export const fragmentShader = (scene: string) => `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time;
out vec4 result;

vec2 hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash2(i).x, hash2(i + vec2(1.0, 0.0)).x, f.x),
    mix(hash2(i + vec2(0.0, 1.0)).x, hash2(i + vec2(1.0, 1.0)).x, f.x),
    f.y);
}
mat2 rotate(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float fbm(vec2 p) {
  float sum = 0.0, part = 0.5;
  mat2 turn = rotate(0.65) * 2.03;
  for (int i = 0; i < 5; i++) {
    sum += noise(p) * part;
    p = turn * p + 13.7;
    part *= 0.5;
  }
  return sum;
}
${scene}
void main() {
  vec3 c = scene((gl_FragCoord.xy - 0.5 * size) / size.y, time);
  // A little grain hides the steps that a projector shows in a smooth sky.
  c += (hash2(gl_FragCoord.xy + fract(time) * 61.0).x - 0.5) / 128.0;
  result = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
