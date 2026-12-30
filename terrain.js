// The hills behind the home page. Scrolling walks a trail from peak to peak.
// Without WebGL 2 nothing here runs, and the page shows a flat map instead.
const canvas = document.querySelector('.land3d');
const trail = document.querySelector('.trail');
const stops = [...document.querySelectorAll('.stop')];
const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'low-power' });
if (gl) start();

function start() {
  document.documentElement.classList.add('has3d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // One hill for each stop: x, z, height, width.
  const PEAKS = [[0, -1, 2.5, 1.9], [6.2, -4.6, 2.0, 1.7], [-5.6, -6, 2.3, 1.9], [-7, 2.6, 1.7, 1.6], [5.4, 4, 2.2, 1.6]];
  const HILLS = [...PEAKS, [-1.5, 7, 0.9, 2.4], [11, 0, 1.5, 2.2], [-12, -3, 1.6, 2.4], [1.5, -11, 1.7, 2.6], [12, -10, 2, 2.6], [-12, 9, 1.4, 2.6], [11, 10, 1.4, 2.4]];
  const height = (x, z) => {
    let h = 0;
    for (const [a, b, top, w] of HILLS) h += top * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * w * w));
    return h + 0.11 * Math.sin(x * 1.1 + z * 0.7) + 0.08 * Math.sin(x * 2.1 - z * 1.6) + 0.045 * Math.cos(z * 3.1 + x * 1.9);
  };

  const N = 220;
  const SIZE = 36;
  const ground = new Float32Array((N + 1) ** 2 * 5);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = (i / N - 0.5) * SIZE;
    const z = (j / N - 0.5) * SIZE;
    ground[k++] = x; ground[k++] = height(x, z); ground[k++] = z;
    ground[k++] = (height(x - 0.02, z) - height(x + 0.02, z)) / 0.04;
    ground[k++] = (height(x, z - 0.02) - height(x, z + 0.02)) / 0.04;
  }
  const faces = new Uint32Array(N * N * 6);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i;
    faces.set([a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2], k); k += 6;
  }

  // The trail, as dots. The fourth value says how far along it is, in stops.
  const curve = (p, i, t) => {
    const at = (n) => p[Math.max(0, Math.min(p.length - 1, n))];
    return [0, 1].map((d) => {
      const [a, b, c, e] = [at(i - 1)[d], at(i)[d], at(i + 1)[d], at(i + 2)[d]];
      return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3);
    });
  };
  const route = [[-2, 9], ...PEAKS];
  const dots = [];
  for (let i = 0; i < PEAKS.length; i++) for (let s = 0; s < 46; s++) {
    const [x, z] = curve(route, i, s / 46);
    dots.push(x, height(x, z) + 0.05, z, i + s / 46);
  }

  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + source);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  };
  const land = program(
    'layout(location=0) in vec3 p; layout(location=1) in vec2 slope; uniform mat4 m; out vec3 w; out vec2 s; void main(){ w=p; s=slope; gl_Position=m*vec4(p,1.); }',
    `in vec3 w; in vec2 s; uniform vec3 eye; out vec4 c;
    float line(float v, float px){ float f=fwidth(v); return (1.-smoothstep(px-.6,px+.6,abs(fract(v-.5)-.5)/f))*(1.-smoothstep(.25,.6,f)); }
    void main(){
      vec3 n=normalize(vec3(s.x,1.,s.y));
      float sun=clamp(dot(n,normalize(vec3(-.55,.75,.35))),0.,1.);
      vec3 y=vec3(1.,.776,.16);
      vec3 col=mix(vec3(.80,.49,.0),y,smoothstep(.15,.78,sun));
      col=mix(col,vec3(1.,.88,.45),smoothstep(.82,1.,sun)*.55);
      float thin=line(w.y*7.,.7), thick=line(w.y*7./5.,1.4);
      col=mix(col,vec3(.08,.13,.24),max(thin*.42,thick*.8));
      c=vec4(mix(col,y,smoothstep(9.,21.,distance(w,eye))),1.);
    }`,
  );
  const path = program(
    'layout(location=0) in vec4 p; uniform mat4 m; uniform float size, done; out float on; void main(){ gl_Position=m*vec4(p.xyz,1.); gl_Position.z-=.012*gl_Position.w; gl_PointSize=size/gl_Position.w; on=step(p.w,done); }',
    'in float on; out vec4 c; void main(){ if(length(gl_PointCoord-.5)>.5) discard; c=mix(vec4(1.,1.,1.,1.),vec4(.08,.13,.24,1.),on); }',
  );
  const buffer = (data, size, index) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    // The land has 5 numbers for each point: where it is, and how steep. The trail has 4.
    const stride = size === 5 ? 20 : 0;
    gl.vertexAttribPointer(0, Math.min(size, 5 - Boolean(stride) * 2), gl.FLOAT, false, stride, 0);
    if (stride) {
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 12);
    }
    if (index) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    }
    return vao;
  };
  const landVao = buffer(ground, 5, faces);
  const pathVao = buffer(new Float32Array(dots), 4);
  const set = (p, name) => gl.getUniformLocation(p, name);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(1, 0.776, 0.16, 1);

  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  /** Projection times view, in columns. `shift` moves the picture sideways and up, to make room for the text. */
  const look = (eye, target, aspect, shift) => {
    const f = unit(sub(target, eye));
    const s = unit(cross(f, [0, 1, 0]));
    const u = cross(s, f);
    const k = 1 / Math.tan(0.42 * (aspect < 0.8 ? 1.25 : 1));
    const [near, far] = [0.1, 60];
    const A = (far + near) / (near - far);
    const B = (2 * far * near) / (near - far);
    const rows = [
      [...s.map((v) => (v * k) / aspect), (-dot(s, eye) * k) / aspect],
      [...u.map((v) => v * k), -dot(u, eye) * k],
      [...f.map((v) => -v * A), dot(f, eye) * A + B],
      [...f, -dot(f, eye)],
    ];
    for (const i of [0, 1, 2, 3]) { rows[0][i] += shift[0] * rows[3][i]; rows[1][i] += shift[1] * rows[3][i]; }
    return new Float32Array([0, 1, 2, 3].flatMap((c) => rows.map((r) => r[c])));
  };

  // Where the camera is at each stop. The first one sees everything.
  const views = [{ eye: [-2.5, 7.2, 13.5], target: [0.2, 0.2, -1.5] }];
  const TURN = [0.35, -0.5, 0.55, 0.9, -0.75];
  PEAKS.forEach(([x, z], i) => {
    const y = height(x, z);
    views.push({ eye: [x + Math.sin(TURN[i]) * 5.6, y + 1.9, z + Math.cos(TURN[i]) * 5.6], target: [x, y + 0.35, z] });
  });

  let waiting = false;
  const ask = () => {
    if (!waiting) { waiting = true; requestAnimationFrame(draw); }
  };

  // Vishal stands on every peak, dressed for the job.
  const TALL = 2;
  const people = stops.map((stop, i) => {
    const el = document.createElement('div');
    el.className = 'person';
    const picture = document.createElement('img');
    picture.src = `avatars/${stop.dataset.avatar}.webp`;
    picture.alt = '';
    picture.addEventListener('load', ask);
    const name = document.createElement('span');
    name.textContent = stop.dataset.peak;
    el.append(name, picture);
    canvas.after(el);
    const [x, z] = PEAKS[i];
    return { el, feet: [x, height(x, z) - 0.04, z] };
  });

  let wanted = 0;
  let shown = 0;
  let mouse = [0, 0];
  let lean = [0, 0];
  const read = () => {
    wanted = Math.max(0, Math.min(stops.length, -trail.getBoundingClientRect().top / innerHeight));
    ask();
  };

  function draw() {
    waiting = false;
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    if (calm.matches) { shown = Math.round(wanted); lean = [0, 0]; }
    else { shown += (wanted - shown) * 0.12; lean = mix(lean, mouse, 0.08); }

    // Rests at each stop for a moment.
    const i = Math.min(Math.floor(shown), views.length - 2);
    const part = Math.max(0, Math.min(1, (shown - i - 0.12) / 0.76));
    const t = part * part * (3 - 2 * part);
    const eye = mix(views[i].eye, views[i + 1].eye, t);
    const target = mix(views[i].target, views[i + 1].target, t);
    eye[1] += Math.sin(t * Math.PI) * 1.3 - lean[1] * 0.4;
    eye[0] += lean[0] * 0.8;
    const wide = w > 860;
    const near = Math.min(1, shown);
    const m = look(eye, target, w / h, wide ? [0.4, -0.05 - 0.05 * near] : [0, 0.3 + 0.08 * near]);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(land);
    gl.uniformMatrix4fv(set(land, 'm'), false, m);
    gl.uniform3fv(set(land, 'eye'), eye);
    gl.bindVertexArray(landVao);
    gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_INT, 0);
    gl.useProgram(path);
    gl.uniformMatrix4fv(set(path, 'm'), false, m);
    gl.uniform1f(set(path, 'size'), canvas.height * 0.055);
    gl.uniform1f(set(path, 'done'), i + t);
    gl.bindVertexArray(pathVao);
    gl.drawArrays(gl.POINTS, 0, dots.length / 4);

    const scale = 1 / Math.tan(0.42 * (w / h < 0.8 ? 1.25 : 1));
    people.forEach(({ el, feet }, n) => {
      const [x, y, d] = [0, 1, 3].map((r) => feet[0] * m[r] + feet[1] * m[r + 4] + feet[2] * m[r + 8] + m[r + 12]);
      const here = Math.abs(shown - n - 1) < 0.5;
      const left = ((x / d + 1) / 2) * w;
      // At the start nobody stands behind the name or half outside.
      const clear = shown > 0.5 || (left > (wide ? w * 0.52 : 40) && left < w - (wide ? 60 : 40));
      const ahead = d > 1.5 && clear && (here || shown < 0.5 || (d > 7 && left > (wide ? w * 0.45 : 0)));
      el.style.opacity = ahead ? 1 : 0;
      el.classList.toggle('named', shown < 0.35);
      el.style.zIndex = Math.round(1000 - d * 10);
      el.style.height = `${((TALL * scale) / Math.max(d, 1.5)) * (h / 2)}px`;
      el.style.transform = `translate(${left}px, ${((1 - y / d) / 2) * h}px) translate(-50%, -100%)`;
    });
    if (!calm.matches && (Math.abs(wanted - shown) > 0.0005 || Math.hypot(mouse[0] - lean[0], mouse[1] - lean[1]) > 0.002)) ask();
  }

  addEventListener('scroll', read, { passive: true });
  addEventListener('resize', read);
  calm.addEventListener('change', read);
  if (matchMedia('(hover: hover)').matches) {
    trail.addEventListener('pointermove', (e) => {
      mouse = [(e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2];
      ask();
    });
  }
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('has3d'));
  read();
}
