// One renderer follows the title or chapter in view. The frames underneath also work from disk.
(() => {
  if (!window.THREE) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const covers = [...document.querySelectorAll('.sky')];
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true});
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({canvas, context, alpha:true, antialias:true});
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, .1, 70);
  const flurry = new THREE.BufferGeometry();
  const seeds = [];
  for (let n = 0; n < 1700; n++) seeds.push(Math.random(), Math.random(), Math.random());
  flurry.setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3));
  const uniforms = {
    seconds:{value:0}, ratio:{value:1}, wind:{value:0}, density:{value:1}
  };
  const snow = new THREE.Points(flurry, new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float seconds, ratio, wind, density;
      varying float opacity;
      void main() {
        float distance = 3. + position.z * 35.;
        vec2 span = distance * vec2(ratio,1.);
        float drift = seconds * (.36 + position.y * .26);
        vec2 offset = vec2(-1.6 * drift + sin(drift + position.z * 33.)*.38 + wind, -drift);
        vec2 xy = mod((position.xy - .5) * span + offset + .5 * span, span) - .5 * span;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(xy,-distance,1.);
        gl_PointSize = clamp(18. / distance, 1.2, 6.) * density;
        opacity = (.12 + .48 * position.x) * smoothstep(3.,8.,distance);
      }`,
    fragmentShader:`
      varying float opacity;
      void main() {
        vec2 p = gl_PointCoord - .5;
        p.y -= p.x * .4;
        float falloff = 1. - smoothstep(.04,.5,length(p * vec2(.9,1.4)));
        gl_FragColor = vec4(.91,.96,1.,opacity * falloff);
      }`
  }));
  snow.frustumCulled = false;
  scene.add(snow);

  // The two bends, from the river stations in flight.py. The paths narrow on the straight.
  const chart = new THREE.Group();
  scene.add(chart);
  const bends = [[-5100,0],[-4500,0],[-3050,-1],[-1250,1],[350,0],[4200,0]];
  for (let line = -10; line <= 10; line++) {
    const path = [];
    for (let x = -5100; x <= 4200; x += 30) {
      const n = bends.findIndex(([station]) => station >= x) || 1;
      const [a, from] = bends[n - 1], [b, to] = bends[n];
      const t = (x - a) / (b - a);
      const turn = from + (to - from) * t * t * (3 - 2 * t);
      const bank = line * (.13 + .025 * Math.sin(x / 900));
      path.push(new THREE.Vector3((x + 450)/1150, .25 * bank * bank, bank + turn * (line ? .68 : .30)));
    }
    chart.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path), new THREE.LineBasicMaterial({
      color:line ? 0xe9f3f5 : 0xff573d, transparent:true, opacity:line ? .28 : 1
    })));
  }
  chart.position.z = -9;
  chart.rotation.x = .78;
  let active, tick, last = 0, wind = 0;
  const visible = new Set();
  function draw(now) {
    if (now - last >= 32) {
      uniforms.seconds.value += Math.min(60, now - last) / 1000;
      last = now;
      uniforms.wind.value += (wind - uniforms.wind.value) * .06;
      chart.rotation.y = uniforms.wind.value * .18 - .12;
      renderer.render(scene,camera);
    }
    tick = requestAnimationFrame(draw);
  }
  function update() {
    cancelAnimationFrame(tick);
    active = covers.find(el => visible.has(el));
    if (!active || calm.matches || document.hidden || document.querySelector('dialog[open]')) {
      canvas.remove();
      return;
    }
    if (active !== canvas.parentNode) active.append(canvas);
    camera.aspect = active.clientWidth / active.clientHeight;
    camera.updateProjectionMatrix();
    chart.visible = active.parentNode.id === 'versions' && camera.aspect > 1.8;
    chart.position.x = camera.aspect * 2.05;
    uniforms.ratio.value = camera.aspect;
    uniforms.density.value = Math.min(devicePixelRatio, 1.5);
    flurry.setDrawRange(0,Math.min(1700, Math.round(active.clientWidth * active.clientHeight / 850)));
    renderer.setPixelRatio(uniforms.density.value);
    renderer.setSize(active.clientWidth, active.clientHeight, false);
    tick = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target);
    update();
  });
  covers.forEach(el => observer.observe(el));
  addEventListener('pointermove', e => { wind = e.clientX / innerWidth - .5; }, {passive:true});
  addEventListener('resize',update);
  document.addEventListener('visibilitychange',update);
  calm.addEventListener('change',update);
  const modal = new MutationObserver(update);
  for (const dialog of document.querySelectorAll('dialog')) modal.observe(dialog,{attributes:true,attributeFilter:['open']});
})();
