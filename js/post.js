// Post-processing: bloom for flames and lamps, then a horror pass (grain, vignette,
// chromatic fringe with fear, the crystal sphere of Dhammakaya meditation, fades).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const Horror = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uFear: { value: 0 }, uMed: { value: 0 }, uFade: { value: 0 },
    uDamage: { value: 0 }, uAspect: { value: 1 }, uWhite: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uFear, uMed, uFade, uDamage, uAspect, uWhite; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 uv = vUv + c * r2 * uFear * 0.12 * sin(uTime * 1.3);
      float ab = 0.0012 + uFear * 0.007;
      vec3 col = vec3(texture2D(tDiffuse, uv + c * ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - c * ab).b);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(l) * vec3(0.95, 1.0, 1.08), clamp(uFear * 0.45 + uMed * 0.7, 0.0, 1.0));
      col *= 1.0 - uMed * 0.8;
      vec2 q = c * vec2(uAspect, 1.0); float d = length(q);
      float pulse = 0.9 + 0.1 * sin(uTime * 1.6);
      float rim = smoothstep(0.085, 0.078, d) * smoothstep(0.06, 0.08, d);
      float body = smoothstep(0.082, 0.07, d);
      float core = exp(-dot(q - vec2(-0.02, 0.025), q - vec2(-0.02, 0.025)) * 1400.0);
      vec3 crystal = vec3(0.8, 0.9, 1.0) * (rim * 0.9 + body * 0.12 + core * 1.3) * pulse + vec3(0.5, 0.65, 1.0) * exp(-d * 9.0) * 0.18;
      col += crystal * uMed;
      col *= 1.0 - smoothstep(0.3, 0.95, sqrt(r2) * 1.3) * (0.6 + uFear * 0.3);
      col += vec3(0.35, 0.0, 0.02) * uDamage * smoothstep(0.15, 0.75, sqrt(r2));
      col += (hash(vUv * vec2(1931.0, 1093.0) + fract(uTime * 7.31)) - 0.5) * (0.045 + uFear * 0.07);
      col = mix(col, vec3(1.0, 0.97, 0.9), uWhite);
      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Post {
  constructor(renderer, scene, camera, quality) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    const s = new THREE.Vector2(innerWidth, innerHeight);
    this.bloom = new UnrealBloomPass(s.clone().multiplyScalar(0.5), 0.55, 0.6, 0.85);
    this.bloom.enabled = quality > 0;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.horror = new ShaderPass(Horror);
    this.composer.addPass(this.horror);
    this.u = this.horror.uniforms;
  }
  setSize(w, h) { this.composer.setSize(w, h); this.bloom.setSize(w * 0.5, h * 0.5); this.u.uAspect.value = w / h; }
  render() { this.composer.render(); }
}
