// Moonless night sky over Pathum Thani (the 15th waning night has no moon) with the
// orange light dome of Bangkok to the south, stars, and a dawn transition from the east.
import * as THREE from 'three';

export function buildSky(ctx) {
  const { scene, renderer } = ctx;
  const uniforms = { uDawn: { value: 0 }, uDay: { value: 0 }, uTime: { value: 0 }, uStars: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform float uDawn, uDay, uTime, uStars;
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vDir); float y = max(d.y, -0.2);
        vec3 zen = vec3(0.006, 0.009, 0.018), hor = vec3(0.05, 0.045, 0.05);
        vec3 col = mix(hor, zen, smoothstep(0.0, 0.55, y));
        // Bangkok light dome to the south (+z), Rangsit/Talad Thai glow to the west
        float south = pow(max(0.0, d.z), 3.0), west = pow(max(0.0, -d.x * 0.8 + d.z * 0.2), 4.0);
        float lowb = exp(-max(y, 0.0) * 9.0);
        col += vec3(0.16, 0.085, 0.035) * south * lowb + vec3(0.06, 0.04, 0.025) * west * lowb;
        // stars
        vec3 sp = floor(d * 420.0); float s = h(sp); float tw = 0.6 + 0.4 * sin(uTime * 2.0 + s * 50.0);
        col += vec3(0.75, 0.8, 1.0) * step(0.9975, s) * smoothstep(0.05, 0.35, y) * tw * 0.7 * uStars * (1.0 - uDawn);
        // dawn from the east (+x)
        float east = pow(max(0.0, d.x * 0.9 + 0.1), 2.0);
        vec3 dawn = mix(vec3(0.35, 0.42, 0.6), vec3(1.0, 0.55, 0.25), exp(-max(y, 0.0) * 5.0) * east);
        dawn = mix(dawn, vec3(0.55, 0.65, 0.85), smoothstep(0.2, 0.9, y));
        col = mix(col, dawn, uDawn);
        // clear daylight (explore mode): blue sky, pale horizon haze, the sun high in the south-east
        vec3 day = mix(vec3(0.66, 0.75, 0.88), vec3(0.17, 0.35, 0.74), smoothstep(-0.02, 0.6, y));
        float sd = max(dot(d, normalize(vec3(0.33, 0.85, 0.42))), 0.0);
        day += vec3(1.0, 0.95, 0.85) * (pow(sd, 900.0) * 8.0 + pow(sd, 12.0) * 0.22);
        col = mix(col, day, uDay);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  // environment map for metals (gold dome, steel roofs, water)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat);
  envScene.add(envSky);
  // a few warm points (distant lit windows / city) to give gold some sparkle
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.7, 0.3) });
  for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), warm); const a = (i / 18) * Math.PI * 2; b.position.set(Math.cos(a) * 90, 2 + (i % 3), Math.sin(a) * 90); envScene.add(b); }
  let envRT = null;
  const updateEnv = () => {
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
  };
  updateEnv();

  const hemi = new THREE.HemisphereLight(0x3a4660, 0x16120e, 0.55);
  scene.add(hemi);
  const glow = new THREE.DirectionalLight(0xff9a50, 0.06); // city glow from the south
  glow.position.set(-200, 120, 800);
  scene.add(glow);
  const sun = new THREE.DirectionalLight(0xffb070, 0);
  sun.position.set(1000, 60, 200);
  scene.add(sun);

  return { sky, uniforms, updateEnv, hemi, glow, sun };
}
