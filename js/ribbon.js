(() => {
  const canvas = document.querySelector('.crystal canvas');
  if (!canvas) return;

  // Closed band with a half-twist. Each cross-section is a softly bevelled rectangle.
  function band() {
    const {sin, cos, abs, sign, PI} = Math;
    const sections = 240, sides = 40;
    const points = [], indices = [];
    function surface(u, v) {
      const curve = t => sign(t) * abs(t) ** 0.44;
      const a = .32 * curve(cos(v));
      const b = .112 * curve(sin(v));
      const twist = u * .5 + .48 * sin(2*u + .15) + .42;
      const r = 1 + .07 * sin(3*u) + a*cos(twist) - b*sin(twist);
      return [r*cos(u), r*sin(u), .11*sin(2*u-.4) + a*sin(twist) + b*cos(twist)];
    }

    for (let i=0; i<=sections; i++) {
      const u = 2*PI*i/sections;
      for (let j=0; j<sides; j++) {
        const v = 2*PI*j/sides;
        const point = surface(u,v);
        const prevU = surface(u-.0001,v), prevV = surface(u,v-.0001);
        const du = surface(u+.0001,v).map((x,k) => x-prevU[k]);
        const dv = surface(u,v+.0001).map((x,k) => x-prevV[k]);
        const normal = [du[1]*dv[2]-du[2]*dv[1],du[2]*dv[0]-du[0]*dv[2],du[0]*dv[1]-du[1]*dv[0]];
        const length = Math.hypot(...normal);
        points.push(...point,...normal.map(x=>x/length),Math.abs(cos(v))**.44);
        if (i === sections) continue;
        const a = i*sides+j, b = i*sides+(j+1)%sides;
        indices.push(a,a+sides,b, b,a+sides,b+sides);
      }
    }
    return {vertices:new Float32Array(points),indices:new Uint16Array(indices)};
  }

  const vertex = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in float edge;
    uniform float t;
    out vec3 P, N;
    out float E;
    flat out float ruby;
    mat2 rot(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    // Spin in the two inclined planes, then turn the linked pair as a unit.
    vec3 orient(vec3 v, float offset) {
      v.xy = rot(mix(t+.35, -1.80-t, ruby)) * v.xy;
      v.yz = rot(mix(.52,-.625,ruby) + .105*sin(2.*t)) * v.yz;
      v.x += offset;
      v.xz = rot(.10*cos(t)) * v.xz;
      v.xy = rot(.47+.085*sin(t)) * v.xy;
      return v;
    }
    void main() {
      ruby = float(gl_InstanceID);
      P = orient(position * mix(1.,.82,ruby), mix(-.44,.63,ruby));
      N = orient(normal,0.);
      E = edge;
      gl_Position = vec4(P.xy/2.08, -P.z*.29, 1.-P.z*.07);
    }`;

  const fragment = `#version 300 es
    precision highp float;
    in vec3 P, N;
    in float E;
    flat in float ruby;
    uniform float t;
    out vec4 color;
    float strip(float x,float w) {
      return 1.0-smoothstep(0.,w+fwidth(x),abs(x));
    }
    // Long studio lights, a cool fill and a prismatic edge in reflection space.
    vec3 studio(vec3 r, float phase) {
      float x = dot(r,vec3(.16,.93,.32)) + .065*sin(phase);
      float y = dot(r,vec3(-.84,.13,.55));
      float z = dot(r,vec3(.42,-.36,.83));
      vec3 light = vec3(.11,.24,.63) * strip(x-.75,.19);
      light += vec3(.8,.96,1.)*(strip(x-.73,.042)+.55*strip(x-.61,.018));
      light += vec3(.065,.19,.91)*strip(x+.61,.18);
      light += vec3(.42,.93,1.)*strip(x+.63,.023);
      light += vec3(.26,.39,1.)*strip(y-.81,.15);
      light += vec3(.95,.94,1.)*strip(y-.86,.055);
      light += vec3(.35,.68,1.)*strip(z+.69,.095);
      light += vec3(.84,.9,1.)*strip(z+.7,.025);
      vec3 prism = .5+.5*cos(vec3(0.,2.15,4.2)+y*28.+phase);
      light += (.11+.53*prism)*strip(y+.82,.117);
      return light;
    }
    void main() {
      vec3 n=normalize(N) * (gl_FrontFacing ? 1. : -1.);
      vec3 view=normalize(vec3(0.,0.,7.)-P);
      float facing=clamp(dot(view,n),0.,1.);
      float rim=pow(1.-facing,2.);
      float phase=t*2.+P.x*.7+P.y;
      vec3 reflection=reflect(-view,n);
      vec3 refracted=refract(-view,n,.68);
      vec3 inner=normalize(refracted + vec3(.48*P.xy,.0) - .34*n);
      vec3 deep=vec3(.003,.012,.052);
      vec3 blue=vec3(.035,.25,.96);
      vec3 tint=.52+.48*cos(vec3(4.2,2.1,0.)+4.*n.y+phase);
      vec3 c=deep+blue*(.05+.14*E*E)+.038*tint;
      c+=studio(reflection,phase)*(.41+.53*rim);
      c+=studio(inner,phase)*vec3(.12,.21,.42);
      c+=rim*vec3(.11,.26,.63);
      c+=strip(E-.92,.018)*vec3(.08,.27,.68);
      c+=strip(E-.985,.009)*vec3(.42,.60,.92);
      c+=strip(facing,.15)*vec3(.6,.81,1.);
      // Share the studio highlights and keep the hot edges close to white.
      vec3 red=vec3(c.b, mix(c.r,c.g,.16), mix(c.g,c.r,.40));
      color=vec4(mix(c,.86*red,ruby),1.);
    }`;

  let gl, program, angle, count, frame, last;
  const initialAngle = 4.08; // Matches the still frame used without WebGL.
  let time = initialAngle;
  const pause = document.querySelector('.motion');
  let paused = false;
  let visible = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function setup() {
    gl = canvas.getContext('webgl2', {alpha:false, depth:true, antialias:true, powerPreference:'low-power'});
    if (!gl) return false;
    program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      program = null;
      return false;
    }
    gl.useProgram(program);
    angle = gl.getUniformLocation(program,'t');
    const {vertices,indices} = band();
    count = indices.length;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    [3,3,1].forEach((size,i)=>{
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,i*12);
    });
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.blendColor(0,0,0,.17);
    gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE);
    return true;
  }

  function draw(now) {
    if (last && !paused) time += Math.min(now-last,64) * (2*Math.PI/32000);
    last = now;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(angle,time);
    gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0,2);
    // Let the inside of the glass catch reflections through the front surface.
    gl.cullFace(gl.FRONT);
    gl.depthFunc(gl.GREATER);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0,2);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.cullFace(gl.BACK);
    if (!canvas.classList.contains('ready')) {
      canvas.classList.add('ready');
      if (pause) pause.hidden = false;
    }
    if (!paused) frame = requestAnimationFrame(draw);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (reduced.matches) {
      time = initialAngle;
      canvas.classList.remove('ready');
      if (pause) pause.hidden = true;
      return;
    }
    if (!visible || document.hidden) return;
    if (!program && !setup()) return;
    if (!gl.isContextLost()) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(([entry]) => {
    const size = Math.min(1536,Math.round(entry.contentRect.width*Math.min(1.5,devicePixelRatio)));
    if (size && size !== canvas.width) {
      canvas.width = canvas.height = size;
      gl?.viewport(0,0,size,size);
      if (paused) sync();
    }
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas.closest('.hero') || canvas);
  pause?.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-label', paused ? 'Продолжить вращение колец' : 'Остановить вращение колец');
    pause.classList.toggle('paused',paused);
    sync();
  });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    cancelAnimationFrame(frame);
    canvas.classList.remove('ready');
    if (pause) pause.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored',()=>{ program = null; sync(); });
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
})();
