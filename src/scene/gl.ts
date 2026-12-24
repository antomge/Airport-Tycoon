import type { ElementId } from '../sim/types.ts';
import { LIGHT_MAX, LUT_WIDTH, type Manifest, type MapArt, type SpriteRect } from './format.ts';
import type { Sink, SpriteOptions } from './actors.ts';

/**
 * Rendu WebGL2. Les images contiennent des numéros de couleur, pas des couleurs :
 * la palette du jour, du crépuscule ou de la nuit est appliquée en dernier.
 *  1. décor + objets → deux textures à la taille de la carte (refait seulement quand un objet change)
 *  2. ombres mobiles, 3. personnages et véhicules, avec la profondeur du décor
 *  4. mise en couleur, 5. agrandissement par un nombre entier
 */
export interface Images { map: TexImageSource; light: TexImageSource; patches: TexImageSource; patchLight: TexImageSource; atlas: TexImageSource; lut: TexImageSource }
export interface Frame {
  /** coin haut gauche de la vue, en pixels de la carte */
  x: number;
  y: number;
  scale: number;
  /** part du jour, du crépuscule et de la nuit, de somme 1 */
  ambience: readonly [number, number, number];
}

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const int EMPTY = 16383, OBJECT = 64, SHADED = 128;
int codeOf(ivec4 c) { return c.r + (c.g & 63) * 256; }
ivec4 bytes(sampler2D t, ivec2 p) { return ivec4(texelFetch(t, p, 0) * 255. + .5); }
`;
const FULL = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

const STATIC = `${HEAD}
uniform sampler2D uCode, uLight, uPatch, uPatchLight;
uniform ivec4 uAt; uniform ivec2 uFrom;
layout(location = 0) out vec4 code; layout(location = 1) out vec4 light;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), q = p - uAt.xy;
  code = texelFetch(uCode, p, 0); light = texelFetch(uLight, p, 0); code.a = light.a = 1.;
  if (q.x < 0 || q.y < 0 || q.x >= uAt.z || q.y >= uAt.w) return;
  ivec4 a = bytes(uCode, p), b = bytes(uPatch, uFrom + q);
  vec3 l = texelFetch(uPatchLight, uFrom + q, 0).rgb;
  bool object = (a.g & OBJECT) != 0;
  if (codeOf(b) != EMPTY && (b.g & OBJECT) != 0) {
    if (!object || b.b >= a.b) { code = vec4(vec3(b.rgb) / 255., 1.); light = vec4(l, 1.); }
    return;
  }
  if (codeOf(b) != EMPTY && !object && (a.g & SHADED) == 0) code = vec4(vec3(b.rgb) / 255., 1.);
  light.rgb += l * (1. - light.rgb); // les lampes s'ajoutent sans jamais brûler l'image
}`;

const SPRITE_V = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aRect; layout(location = 1) in vec2 aFrom; layout(location = 2) in vec4 aInfo; layout(location = 3) in float aPlane;
uniform vec2 uView, uOrigin;
flat out vec4 vInfo; flat out float vPlane; out vec2 vAt;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = aRect.xy + c * aRect.zw - uOrigin;
  vAt = aFrom + c * aRect.zw; vInfo = aInfo; vPlane = aPlane;
  gl_Position = vec4(p / uView * 2. - 1., 0., 1.);
}`;
const SHADOW_F = `${HEAD}
uniform sampler2D uStatic, uAtlas; uniform ivec2 uMapAt;
flat in vec4 vInfo; in vec2 vAt; out vec4 o;
void main() {
  if (codeOf(bytes(uAtlas, ivec2(vAt))) == EMPTY) discard;
  ivec4 s = bytes(uStatic, min(ivec2(gl_FragCoord.xy) + uMapAt, textureSize(uStatic, 0) - 1));
  if ((s.g & SHADED) != 0 || abs(float(s.b) / 2. - 4. - vInfo.x) > 1.6) discard;
  o = vec4(1.);
}`;
const SPRITE_F = `${HEAD}
uniform sampler2D uStatic, uAtlas; uniform ivec2 uMapAt; uniform ivec3 uLivery;
flat in vec4 vInfo; flat in float vPlane; in vec2 vAt; out vec4 o;
const int BAYER[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
void main() {
  ivec4 c = bytes(uAtlas, ivec2(vAt)); int code = codeOf(c);
  if (code == EMPTY) discard;
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (vInfo.z < 1. && vInfo.z * 16. <= float(BAYER[(p.y & 3) * 4 + (p.x & 3)]) + .5) discard;
  float z = float(c.b) / 4. - 4. + vInfo.x + vInfo.y, ground = float(bytes(uStatic, min(p + uMapAt, textureSize(uStatic, 0) - 1)).b) / 2. - 4.;
  if (z <= ground) discard;
  gl_FragDepth = clamp(.5 - z / 1000., 0., 1.);
  int ramp = code / 5;
  if (ramp == uLivery.x || ramp == uLivery.y) code += int(vInfo.w + .5) * 5;
  o = vec4(float(code & 255) / 255., float(code >> 8) / 255., vPlane * clamp(z, 0., 63.) * 4. / 255., 1.); // bleu : hauteur, pour les avions
}`;
/**
 * La lumière est celle du sol. Passagers et véhicules la prennent telle quelle ; un avion, lui, passe au-dessus des balises.
 * On lit donc le sol à l'aplomb de l'aile, en ne gardant que les grandes nappes : le minimum de cinq points efface une balise,
 * pas un projecteur. Puis la lumière s'éteint avec l'altitude.
 */
const COLOR = `${HEAD}
uniform sampler2D uStatic, uLight, uDynamic, uShadow, uLut; uniform ivec2 uMapAt, uMapSize; uniform vec3 uAmbience;
out vec4 o;
vec3 lightAt(ivec2 q) { return texelFetch(uLight, clamp(q, ivec2(0), uMapSize - 1), 0).rgb; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), m = clamp(p + uMapAt, ivec2(0), uMapSize - 1);
  ivec4 sprite = bytes(uDynamic, p);
  int code = codeOf(sprite);
  if (code == EMPTY) {
    code = codeOf(bytes(uStatic, m));
    if (texelFetch(uShadow, p, 0).r > .5) { int t = code % 5; code += clamp(t - 1, 0, 1) - t; }
  }
  vec3 light = lightAt(m), c = vec3(0.);
  if (sprite.b > 0) {
    float z = float(sprite.b) / 4.;
    ivec2 foot = m + ivec2(0, int(z)), d = ivec2(min(z, 10.) * vec2(1., .5));
    light = min(min(lightAt(foot), min(lightAt(foot + d), lightAt(foot - d))), min(lightAt(foot + d * ivec2(1, -1)), lightAt(foot + d * ivec2(-1, 1))));
    light *= 1. - smoothstep(14., 36., z);
  }
  light *= ${LIGHT_MAX.toFixed(2)};
  ivec2 at = ivec2(code % 1024, code / 1024 * 6);
  for (int a = 0; a < 3; a++) if (uAmbience[a] > 0.) c += uAmbience[a] * (texelFetch(uLut, at + ivec2(0, a), 0).rgb + texelFetch(uLut, at + ivec2(0, a + 3), 0).rgb * light);
  o = vec4(min(c, vec3(1.)), 1.);
}`;
const SCALE = `${HEAD}
uniform sampler2D uColor; uniform ivec2 uShift; uniform int uScale, uHeight;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.x, float(uHeight) - gl_FragCoord.y);
  o = vec4(texelFetch(uColor, (p + uShift) / uScale, 0).rgb, 1.);
}`;

const STRIDE = 11;
interface Target { frame: WebGLFramebuffer; textures: WebGLTexture[]; depth: WebGLRenderbuffer | null; w: number; h: number }
type Program = { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };

/** liste de rectangles à dessiner, réutilisée d'une image à l'autre */
class Batch {
  data = new Float32Array(STRIDE * 256);
  n = 0;
  push(x: number, y: number, r: SpriteRect, z: number, bias: number, alpha: number, livery: number, plane: number): void {
    if ((this.n + 1) * STRIDE > this.data.length) { const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more; }
    // une centaine d'appels par image : on écrit case par case, sans tableau intermédiaire
    const d = this.data, i = this.n++ * STRIDE;
    d[i] = x + r.ox; d[i + 1] = y + r.oy; d[i + 2] = r.w; d[i + 3] = r.h; d[i + 4] = r.x; d[i + 5] = r.y; d[i + 6] = z; d[i + 7] = bias; d[i + 8] = alpha; d[i + 9] = livery; d[i + 10] = plane;
  }
}

export class Renderer implements Sink {
  private readonly gl: WebGL2RenderingContext;
  private readonly manifest: Manifest;
  private readonly art: MapArt;
  private readonly tex: Record<keyof Images, WebGLTexture>;
  private readonly programs: Record<'still' | 'shadow' | 'sprite' | 'color' | 'scale', Program>;
  private readonly buffer: WebGLBuffer;
  private readonly quads: WebGLVertexArrayObject;
  private readonly empty: WebGLVertexArrayObject;
  private readonly still: [Target, Target];
  private front = 0;
  private mask!: Target;
  private moving!: Target;
  private color!: Target;
  /** table de couleurs d'origine, relue une fois : on la recopie avec les rampes échangées */
  private readonly palette: { px: Uint8Array; h: number };
  private readonly shadows = new Batch();
  private readonly sprites = new Batch();

  constructor(gl: WebGL2RenderingContext, manifest: Manifest, art: MapArt, images: Images) {
    this.gl = gl;
    this.manifest = manifest;
    this.art = art;
    while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()); // oublie les erreurs d'avant
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const tex = {} as Record<keyof Images, WebGLTexture>;
    for (const [name, img] of Object.entries(images) as [keyof Images, TexImageSource][]) { tex[name] = this.texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); }
    this.tex = tex;
    this.programs = { still: this.program(FULL, STATIC), shadow: this.program(SPRITE_V, SHADOW_F), sprite: this.program(SPRITE_V, SPRITE_F), color: this.program(FULL, COLOR), scale: this.program(FULL, SCALE) };
    this.buffer = gl.createBuffer();
    this.empty = gl.createVertexArray();
    this.quads = gl.createVertexArray();
    gl.bindVertexArray(this.quads);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    [[4, 0], [2, 4], [4, 6], [1, 10]].forEach(([size, offset], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size!, gl.FLOAT, false, STRIDE * 4, offset! * 4);
      gl.vertexAttribDivisor(i, 1);
    });
    this.palette = this.read(tex.lut);
    this.still = [this.target(art.w, art.h, 2, false), this.target(art.w, art.h, 2, false)];
    this.resize(1, 1);
    gl.disable(gl.BLEND);
    gl.disable(gl.DITHER);
    const error = gl.getError();
    if (error && error !== gl.CONTEXT_LOST_WEBGL) throw new Error(`WebGL : erreur ${error}`);
  }

  private read(lut: WebGLTexture): { px: Uint8Array; h: number } {
    const { gl } = this, rows = Object.values(this.manifest.decor).flatMap((d) => Object.values(d)).flat().reduce((a, b) => Math.max(a, b), 0), h = (Math.floor((rows * 5 + 4) / LUT_WIDTH) + 1) * 6, px = new Uint8Array(LUT_WIDTH * h * 4), frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lut, 0);
    gl.readPixels(0, 0, LUT_WIDTH, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.deleteFramebuffer(frame);
    return { px, h };
  }
  /** Repeint les avions et le terminal : chaque rampe à remplacer prend les couleurs d'une autre, à toute heure. Aucun coût ensuite. */
  dress(swaps: readonly number[]): void {
    const { gl, palette: { px, h } } = this, next = px.slice(), at = (code: number, row: number) => ((Math.floor(code / LUT_WIDTH) * 6 + row) * LUT_WIDTH + code % LUT_WIDTH) * 4;
    for (let i = 0; i < swaps.length; i += 2) for (let tone = 0; tone < 5; tone++) for (let row = 0; row < 6; row++) { const from = at(swaps[i + 1]! * 5 + tone, row); next.set(px.subarray(from, from + 4), at(swaps[i]! * 5 + tone, row)); }
    gl.bindTexture(gl.TEXTURE_2D, this.tex.lut);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LUT_WIDTH, h, gl.RGBA, gl.UNSIGNED_BYTE, next);
  }

  private texture(): WebGLTexture {
    const { gl } = this, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  private target(w: number, h: number, count: number, depth: boolean): Target {
    const { gl } = this, frame = gl.createFramebuffer(), textures = Array.from({ length: count }, () => { const t = this.texture(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); return t; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    let buffer: WebGLRenderbuffer | null = null;
    if (depth) {
      buffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, buffer);
    }
    return { frame, textures, depth: buffer, w, h };
  }
  private free(t: Target | undefined): void {
    if (!t) return;
    const { gl } = this;
    gl.deleteFramebuffer(t.frame);
    t.textures.forEach((x) => gl.deleteTexture(x));
    if (t.depth) gl.deleteRenderbuffer(t.depth);
  }
  private program(vs: string, fs: string): Program {
    const { gl } = this, id = gl.createProgram();
    const shaders = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([type, src]) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(id, s);
      return s;
    });
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Shader : ${shaders.map((s) => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(id)}`);
    shaders.forEach((s) => gl.deleteShader(s));
    const cache = new Map<string, WebGLUniformLocation | null>();
    return { id, at: (name) => { if (!cache.has(name)) cache.set(name, gl.getUniformLocation(id, name)); return cache.get(name)!; } };
  }
  private use(p: Program, to: Target | null, samplers: Record<string, WebGLTexture>): void {
    const { gl } = this;
    gl.useProgram(p.id);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    if (to) gl.viewport(0, 0, to.w, to.h); else gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    Object.entries(samplers).forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.at(name), i); });
  }
  private full(): void { this.gl.bindVertexArray(this.empty); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  /** taille de la vue en pixels dessinés */
  resize(w: number, h: number): void {
    if (this.color && this.color.w === w && this.color.h === h) return;
    [this.mask, this.moving, this.color].forEach((t) => this.free(t));
    this.mask = this.target(w, h, 1, false);
    this.moving = this.target(w, h, 1, true);
    this.color = this.target(w, h, 1, false);
  }

  /** recompose le décor avec le stade de chaque élément (0 = absent) */
  compose(stages: Partial<Record<ElementId, number>>): void {
    const { gl, tex } = this, p = this.programs.still;
    gl.disable(gl.DEPTH_TEST);
    const pass = (code: WebGLTexture, light: WebGLTexture, at: readonly number[], from: readonly number[]) => {
      const to = this.still[1 - this.front as 0 | 1];
      this.use(p, to, { uCode: code, uLight: light, uPatch: tex.patches, uPatchLight: tex.patchLight });
      gl.uniform4i(p.at('uAt'), at[0]!, at[1]!, at[2]!, at[3]!);
      gl.uniform2i(p.at('uFrom'), from[0]!, from[1]!);
      this.full();
      this.front = 1 - this.front;
    };
    pass(tex.map, tex.light, [0, 0, 0, 0], [0, 0]);
    for (const [id, list] of Object.entries(this.art.elements)) {
      const r = list[(stages[id as ElementId] ?? 0) - 1], [code, light] = this.still[this.front as 0 | 1].textures;
      if (r) pass(code!, light!, [r.px, r.py, r.w, r.h], [r.x, r.y]);
    }
  }

  sprite(name: string, x: number, y: number, z: number, o: SpriteOptions = {}): void {
    const r = this.manifest.sprites[name];
    if (r) this.sprites.push(Math.round(x - y + this.art.ox), Math.round((x + y) / 2 - z + this.art.oy), r, z, o.bias ?? 0, o.alpha ?? 1, o.livery ?? 0, o.plane ? 1 : 0);
  }
  shadow(name: string, x: number, y: number, z: number, base: number): void {
    const r = this.manifest.sprites[name];
    if (r) this.shadows.push(Math.round(x - y + this.art.ox), Math.round((x + y) / 2 - z + this.art.oy), r, base, 0, 1, 0, 0);
  }

  private batch(b: Batch, p: Program, to: Target, x: number, y: number): void {
    const { gl } = this;
    this.use(p, to, { uStatic: this.still[this.front as 0 | 1].textures[0]!, uAtlas: this.tex.atlas });
    if (!b.n) return;
    gl.uniform2f(p.at('uView'), to.w, to.h);
    gl.uniform2f(p.at('uOrigin'), x, y);
    gl.uniform2i(p.at('uMapAt'), x, y);
    const { livery } = this.manifest;
    gl.uniform3i(p.at('uLivery'), livery.main, livery.band, livery.count);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.n * STRIDE), gl.STREAM_DRAW);
    gl.bindVertexArray(this.quads);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n);
    b.n = 0;
  }

  /** dessine une image ; `actors` ajoute ce qui bouge */
  frame(f: Frame, actors: (out: Sink) => void): void {
    const { gl, programs, art } = this;
    const px = Math.round(f.x * f.scale), py = Math.round(f.y * f.scale), x = Math.floor(px / f.scale), y = Math.floor(py / f.scale);
    this.resize(Math.ceil(gl.drawingBufferWidth / f.scale) + 1, Math.ceil(gl.drawingBufferHeight / f.scale) + 1);
    this.shadows.n = this.sprites.n = 0;
    actors(this);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mask.frame);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.batch(this.shadows, programs.shadow, this.mask, x, y);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.moving.frame);
    gl.clearColor(1, 63 / 255, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.batch(this.sprites, programs.sprite, this.moving, x, y);
    gl.disable(gl.DEPTH_TEST);
    const [code, light] = this.still[this.front as 0 | 1].textures, c = programs.color, s = programs.scale;
    this.use(c, this.color, { uStatic: code!, uLight: light!, uDynamic: this.moving.textures[0]!, uShadow: this.mask.textures[0]!, uLut: this.tex.lut });
    gl.uniform2i(c.at('uMapAt'), x, y);
    gl.uniform2i(c.at('uMapSize'), art.w, art.h);
    gl.uniform3f(c.at('uAmbience'), ...f.ambience);
    this.full();
    this.use(s, null, { uColor: this.color.textures[0]! });
    gl.uniform2i(s.at('uShift'), px - x * f.scale, py - y * f.scale);
    gl.uniform1i(s.at('uScale'), f.scale);
    gl.uniform1i(s.at('uHeight'), gl.drawingBufferHeight);
    this.full();
  }

  destroy(): void {
    const { gl } = this;
    [...this.still, this.mask, this.moving, this.color].forEach((t) => this.free(t));
    Object.values(this.tex).forEach((t) => gl.deleteTexture(t));
    Object.values(this.programs).forEach((p) => gl.deleteProgram(p.id));
    gl.deleteBuffer(this.buffer);
    gl.deleteVertexArray(this.quads);
    gl.deleteVertexArray(this.empty);
  }
}
