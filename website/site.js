/* The front page's first screen: asleep under fog, the Call lifts it, she wakes. One canvas draws the picture, her eyes,
   the fog, the ring and (at night) the moss lights. The picture stays an <img> underneath: without script or WebGL the page is awake. */
(function () {
  var root = document.documentElement, pic = document.getElementById('pic'), btn = document.getElementById('call');
  var img = pic.querySelector('img'), canvas = pic.querySelector('.stage');
  var night = root.dataset.time === 'night';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;   /* motion off: awake, no fog, no Call */
  var callAt = -1, start = performance.now(), gl = null, prog = null, U = {}, tex = {}, ready = false;
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5), Q = 1;   /* Q: the canvas steps down in size on a slow screen */
  var stir = [], visible = true, W = 0, H = 0;

  /* the picture's own numbers (2400 x 1350): face box that differs between the eye frames, the leaf tips that show through the fog, the moss lights */
  var BOX = night ? [630, 450, 480, 320] : [540, 400, 640, 480];
  var PEEKS = [[0.330, 0.222, 0.075], [0.268, 0.292, 0.058], [0.392, 0.290, 0.058], [0.556, 0.410, 0.085], [0.668, 0.585, 0.075]];
  var LIGHTS = [[255, 851], [1186, 942], [259, 1024], [1184, 1106], [348, 1168], [755, 1170], [1587, 1216]];
  var PERIOD = [4.6, 6.1, 5.2, 6.8, 4.2, 5.7, 6.4];   /* seconds: 4 to 7, one each */
  var PHASE = [0.12, 0.58, 0.83, 0.31, 0.70, 0.04, 0.47];

  function sm(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  /* her eyes, from design's times: wake at 1250 ms (closed, half 250, open 250), one blink at 2350 (120 ms, lids shut 80), then she looks at you by 2800 */
  function eyes(t) {
    var c = 1, h = 0;
    if (still) return [0, 0];
    if (t < 1250) return [1, 0];
    if (night) c = 1 - sm((t - 1250) / 250);
    else if (t < 1500) { c = 1; h = sm((t - 1250) / 250); }
    else if (t < 1750) { c = 0; h = 1 - sm((t - 1500) / 250); }
    else c = 0;
    if (t >= 2350 && t < 2470) { var b = t - 2350; c = b < 20 ? b / 20 : b < 100 ? 1 : (120 - b) / 20; h = 0; }
    return [c, h];
  }
  function zoom(t) { return still || t < 0 ? 1 : 1 + 0.018 * sm((t - 2500) / 300); }

  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'uniform vec2 uRes,uBtn;uniform vec4 uCover,uBox;uniform sampler2D uBase,uClosed,uHalf;uniform vec2 uEye;',
    'uniform float uTime,uCall,uZoom,uNight,uMaxR,uFog,uDpr;uniform vec3 uFogC;uniform vec3 uStir[8];',
    'uniform float uGlow[7];uniform vec2 uGlowC[7];uniform vec3 uPeek[5];',
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}',
    'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}',
    'void main(){',
    ' vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
    ' vec2 iuv=(p-uCover.zw)/uCover.xy;',
    ' vec2 zo=vec2(.37,.40);iuv=zo+(iuv-zo)/uZoom;',
    ' vec3 col=texture2D(uBase,iuv).rgb;',
    ' vec2 fu=(iuv-uBox.xy)/uBox.zw;float inb=step(0.,fu.x)*step(fu.x,1.)*step(0.,fu.y)*step(fu.y,1.);fu=clamp(fu,0.,1.);',
    ' vec4 cl=texture2D(uClosed,fu);vec4 hf=texture2D(uHalf,fu);',
    ' col=mix(col,cl.rgb,cl.a*uEye.x*inb);col=mix(col,hf.rgb,hf.a*uEye.y*inb);',
    ' for(int i=0;i<7;i++){vec2 d=(iuv-uGlowC[i])*vec2(2400.,1350.);float g=1.-clamp(length(d)/60.,0.,1.);col+=vec3(.90,.96,.42)*g*g*uGlow[i]*.8*uNight;}',
    ' float dens=0.;float n2=.5;',
    ' if(uFog>0.){',
    '  vec2 q=p/uRes.y*2.2;float t=uTime;',
    '  float u=0.;vec2 dn=vec2(0.);',
    '  if(uCall>=0.){vec2 dir=p-uBtn;float r=length(dir);u=clamp(r/uMaxR,0.,1.);dn=dir/(r+1.);q-=dn*(1.-exp(-uCall/700.))*.9*(1.-.5*u);}',
    '  float n1=fbm(q*.9+vec2(t*.020,t*.006));n2=fbm(q*1.8+vec2(-t*.030,t*.010)+7.3);float n3=fbm(q*3.4+vec2(t*.045,-t*.012)+19.1);',
    '  float D=clamp(1.04+.50*(n1-.5)+.34*(n2-.5)+.18*(n3-.5),0.,1.);',
    '  float pk=0.;for(int i=0;i<5;i++){float d=length((iuv-uPeek[i].xy)*vec2(1.778,1.));pk=max(pk,1.-smoothstep(0.,uPeek[i].z,d+(n2-.5)*.05));}',
    '  D*=1.-.90*pk*pk*(3.-2.*pk);',
    '  float clear=0.,wl=0.;',
    '  if(uCall>=0.){float at=300.+900.*u;clear=smoothstep(at-260.,at,uCall);wl=mix(.7,.12,smoothstep(1200.,3500.,uCall));}',
    '  float wisp=smoothstep(.50,.75,fbm(q*1.5+vec2(t*.03,-t*.015)+3.));',
    '  dens=mix(D,wisp*wl,clear);',
    '  float st=0.;for(int i=0;i<8;i++){float age=uStir[i].z;if(age>=0.){float d=length(p-uStir[i].xy)/(.17*min(uRes.x,uRes.y));st=max(st,exp(-age*1.5)*smoothstep(0.,.12,age)*(1.-smoothstep(.15,1.,d)));}}',
    '  dens*=1.-.88*st;',
    '  col=mix(col,uFogC*(.86+.26*n2),dens*uFog);',
    '  if(uCall>=0.&&uCall<1000.){float R=uMaxR*(1.-pow(1.-min(uCall/900.,1.),3.));float rr=abs(length(p-uBtn)-R);float w=(18.-10.*uCall/1000.)*uDpr;float k=(1.-smoothstep(0.,w,rr))*(1.-uCall/1000.);col=mix(col,vec3(.35,.92,.86),k*.85);}',
    ' }',
    ' col+=(h(p)-.5)/255.;',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function texture(unit, image) {
    var t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function load(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }

  function size() {
    var w = pic.clientWidth, h = pic.clientHeight;
    W = Math.max(1, Math.round(w * DPR * Q)); H = Math.max(1, Math.round(h * DPR * Q));
    canvas.width = W; canvas.height = H; if (gl) gl.viewport(0, 0, W, H);
  }

  function setup() {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('no webgl');
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uBtn', 'uCover', 'uBox', 'uBase', 'uClosed', 'uHalf', 'uEye', 'uTime', 'uCall', 'uZoom', 'uNight', 'uMaxR', 'uFog', 'uDpr', 'uFogC', 'uStir', 'uGlow', 'uGlowC', 'uPeek']
      .forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(U.uBase, 0); gl.uniform1i(U.uClosed, 1); gl.uniform1i(U.uHalf, 2);
    gl.uniform4f(U.uBox, BOX[0] / 2400, BOX[1] / 1350, BOX[2] / 2400, BOX[3] / 1350);
    gl.uniform1f(U.uNight, night ? 1 : 0);
    var fc = night ? [92, 108, 140] : [244, 241, 232]; gl.uniform3f(U.uFogC, fc[0] / 255, fc[1] / 255, fc[2] / 255);
    gl.uniform2fv(U.uGlowC, new Float32Array(LIGHTS.reduce(function (o, l) { return o.concat([l[0] / 2400, l[1] / 1350]); }, [])));
    gl.uniform3fv(U.uPeek, new Float32Array(PEEKS.reduce(function (o, p) { return o.concat(p); }, [])));
  }

  function frame(now) {
    if (!ready || !visible || document.hidden) return;
    var t = callAt < 0 ? -1 : now - callAt, ia = 16 / 9;
    if (t >= 4200) root.classList.add('cue-on');   /* the cue never comes before she has looked at you */
    var iw = Math.max(W, H * ia), ih = iw / ia;
    gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uDpr, DPR * Q);
    gl.uniform4f(U.uCover, iw, ih, (W - iw) * 0.30, (H - ih) * 0.5);
    var r = btn.getBoundingClientRect(), pr = pic.getBoundingClientRect();
    var bx = (r.left + r.width / 2 - pr.left) * DPR * Q, by = (r.top + r.height / 2 - pr.top) * DPR * Q;
    gl.uniform2f(U.uBtn, bx, by);
    gl.uniform1f(U.uMaxR, Math.max(Math.hypot(bx, by), Math.hypot(W - bx, by), Math.hypot(bx, H - by), Math.hypot(W - bx, H - by)));
    var e = eyes(t); gl.uniform2f(U.uEye, still ? 0 : e[0], night ? 0 : e[1]);
    gl.uniform1f(U.uZoom, zoom(t)); gl.uniform1f(U.uCall, t);
    gl.uniform1f(U.uTime, (now - start) / 1000 + 30); gl.uniform1f(U.uFog, still ? 0 : 1);
    var s = new Float32Array(24), i, n = 0;
    for (i = stir.length - 1; i >= 0 && n < 8; i--) {
      var age = (now - stir[i][2]) / 1000;
      if (age > 3) break;
      s[n * 3] = stir[i][0]; s[n * 3 + 1] = stir[i][1]; s[n * 3 + 2] = age; n++;
    }
    for (; n < 8; n++) s[n * 3 + 2] = -1;
    gl.uniform3fv(U.uStir, s);
    var g = new Float32Array(7), secs = (now - start) / 1000;
    for (i = 0; i < 7; i++) g[i] = still ? 0.4 : 0.12 + 0.88 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (secs / PERIOD[i] + PHASE[i])));
    gl.uniform1fv(U.uGlow, g);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  var lastT = 0, sumT = 0, nT = 0;
  function loop() {
    var n = performance.now();
    if (lastT && n - lastT < 200) { sumT += n - lastT; if (++nT === 30) { if (sumT / nT > 24 && Q > 0.55) { Q *= 0.8; size(); } sumT = nT = 0; } }   /* slower than 40 frames a second: draw smaller */
    lastT = n; frame(n);
    if (!still && ready) requestAnimationFrame(loop);
  }

  /* the finger or pointer stirs the fog: a soft clearing that closes again */
  function stirAt(e) {
    if (!ready || still) return;
    var pr = pic.getBoundingClientRect(), x = (e.clientX - pr.left) * DPR * Q, y = (e.clientY - pr.top) * DPR * Q, last = stir[stir.length - 1];
    if (last && Math.hypot(x - last[0], y - last[1]) < 10 * DPR * Q) return;
    var now = performance.now(); while (stir.length && now - stir[0][2] > 3000) stir.shift();
    stir.push([x, y, now]);
  }
  pic.addEventListener('pointermove', stirAt, { passive: true });
  pic.addEventListener('pointerdown', stirAt, { passive: true });

  /* the Call: tap, click, Enter or Space on the button, or the C key (the game's own Call key) */
  function lift() {
    if (!root.classList.contains('asleep')) return;
    var focused = document.activeElement === btn;
    root.classList.remove('asleep'); root.classList.add('awake');
    btn.disabled = true; callAt = performance.now();
    if (focused) document.getElementById('play').focus({ preventScroll: true });
  }
  btn.addEventListener('click', lift);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) lift();
  });

  function giveUp() { root.classList.remove('asleep'); root.classList.remove('gl'); }   /* no WebGL: the page is awake */

  try {
    setup(); size();
    var pre = night ? 'night-' : '';
    var done = img.complete && img.naturalWidth ? Promise.resolve() : new Promise(function (r) { img.addEventListener('load', r); img.addEventListener('error', r); });
    done.then(function () {
      var m = /-(\d+)\.webp/.exec(img.currentSrc || ''), w = m ? m[1] : '1280';
      return Promise.all([
        load(img.currentSrc || img.src),
        load('assets/' + (night ? 'night-face-closed-' : 'face-closed-') + w + '.webp'),
        night ? null : load('assets/face-half-' + w + '.webp')
      ]);
    }).then(function (l) {
      texture(0, l[0]); texture(1, l[1]); texture(2, l[2] || l[1]);
      ready = true; root.classList.add('gl');
      if (still) frame(performance.now()); else requestAnimationFrame(loop);
    }).catch(giveUp);
    if (window.ResizeObserver) new ResizeObserver(function () { size(); if (ready && still) frame(performance.now()); }).observe(pic);
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible && ready && still) frame(performance.now()); }, { threshold: 0 }).observe(pic);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; root.classList.remove('gl'); root.classList.remove('asleep'); });
  } catch (e) { giveUp(); }
})();
