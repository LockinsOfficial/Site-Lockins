/* =========================================================
   LOCKINS — le fond : la mer en tempête du backdrop de scène,
   teintée selon le chapitre
   Chaque .chapitre porte sa teinte (data-tint) : bleu par défaut,
   bordeaux pour Actualité (Back to Church), vert pour le Calendrier.
   js/main.js appelle Backdrop.to(teinte) quand on change de chapitre.

   La photo est recolorée en direct (WebGL, espace OKLab : la lumière
   et le relief de la mer restent, seule la couleur tourne). Le passage
   d'une couleur à l'autre est un effet. Celui du site : « desat » (voir plus bas).
   Les autres restent disponibles pour essai, avec ?fond=nom dans l'adresse :
     chroma  : fondu chromatique, la teinte tourne sur le cercle des
               couleurs et les couleurs se décalent un instant
     vague   : une vague traverse l'écran (vers le haut en descendant
               la page, vers le bas en remontant) et apporte la couleur
     ondes   : des ronds dans l'eau s'élargissent et la révèlent
     remous  : la couleur se répand en volutes, comme de l'encre
   Variantes du chromatique (tout l'écran change d'un coup, sans front ni vague) :
     souffle   : l'écran inspire (léger recul, flou, pénombre) et expire dans la nouvelle couleur
     houle     : l'écran ondule comme vu à travers l'eau, pendant que la couleur glisse
     grisaille : les couleurs pâlissent jusqu'au gris, puis la nouvelle teinte remonte (1,2 s)
     desat     : désaturation totale jusqu'au noir et blanc contrasté, puis la couleur revient en se ravivant (1,25 s : le temps que la constellation se forme ou se disperse)

   Site ouvert directement depuis le disque (double-clic sur index.html) :
   les photos viennent de js/backdrop-local.js (voir ce fichier).
   Sans WebGL, un calque CSS colore la mer en simple fondu
   (.backdrop::before et ::after dans css/pages.css).
   API : window.Backdrop.{to, hint, demo, fx, tint}
   ========================================================= */
(function () {
  'use strict';
  const L = window.L;
  const root = document.documentElement;
  const box = document.querySelector('.backdrop');
  if (!L || !box) return;

  // ---------- Les teintes ----------
  // hue : rotation de la teinte de la photo (radians) ; chroma : intensité de la couleur ;
  // light : lumière ; over et a : le voile coloré posé dessus (le bleu électrique d'origine) ;
  // dark : l'ombre qui assombrit le côté de l'écume ; meta : la couleur de la barre du navigateur mobile.
  const TINTS = {
    bleu:     { hue: 0,     chroma: 1,    light: 1,    over: [12, 30, 150], a: 0.2,  dark: [4, 5, 18], meta: '#0b0d26' },
    bordeaux: { hue: 1.95,  chroma: 1.3,  light: 0.76, over: [62, 10, 18],  a: 0.3,  dark: [8, 2, 4],  meta: '#12050a' }, // rouge mat et sombre, comme la pochette de Back to Church
    vert:     { hue: -2.05, chroma: 1.7,  light: 0.84, over: [6, 66, 46],   a: 0.24, dark: [2, 9, 6],  meta: '#04100b' },
    sable:    { hue: 2.75,  chroma: 0.95, light: 0.9,  over: [112, 88, 52],  a: 0.28, dark: [12, 9, 5],  meta: '#17120a' }, // Caribbean Bay
  };
  const NAMES = ['chroma', 'vague', 'ondes', 'remous', 'souffle', 'houle', 'grisaille', 'desat'];
  const FXI = { fondu: 0, chroma: 1, vague: 2, ondes: 3, remous: 4, souffle: 5, houle: 6, grisaille: 7, desat: 8 };
  const DUR = { fondu: 0.8, chroma: 1.7, vague: 2.1, ondes: 2.5, remous: 2.7, souffle: 1.9, houle: 2.1, grisaille: 1.2, desat: 1.25 };   // secondes
  const DEMO = ['bleu', 'bordeaux', 'vert'];

  // L'effet du site : la désaturation, calée sur le temps de la constellation (choisi le 2026-12-12)
  let fx = 'desat';
  const qs = /[?&]fond=(\w+)/.exec(location.search);
  if (qs && NAMES.indexOf(qs[1]) >= 0) fx = qs[1];

  const meta = document.querySelector('meta[name="theme-color"]');
  function tintRoot(t) {
    if (root.dataset.tint !== t) root.dataset.tint = t;
    if (meta) meta.setAttribute('content', TINTS[t].meta);
  }

  // ---------- État de la transition ----------
  // A → B, p de 0 à 1 ; goal = 0 rembobine (on revient sur ses pas pendant l'effet)
  let shown = TINTS[root.dataset.tint] ? root.dataset.tint : 'bleu';
  let want = shown, A = shown, B = shown, p = 1, goal = 1, playing = false, speed = 1, queued = null;
  let curFx = 'fondu', dir = 1, org = [0, 0], hint = null, hintT = 0, demo = null;

  // ---------- WebGL ----------
  const VS = 'attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}';
  const FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform sampler2D uTex;',
    'uniform vec2 uRes, uImg, uView, uO;',
    'uniform float uT, uP, uDir, uPort;',
    'uniform int uFx;',
    'uniform vec4 uA, uB;',
    'uniform vec3 uOA, uOB, uKA, uKB;',
    'const float PI = 3.14159265;',
    'float sq(float x) { return x * x; }',
    // bruit de gradient 2D et sa somme d'octaves
    'vec2 hash2(vec2 p) {',
    '  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));',
    '  return fract(sin(p) * 43758.5453) * 2.0 - 1.0;',
    '}',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),',
    '             mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);',
    '}',
    'float fbm(vec2 p) {',
    '  float v = 0.0, a = 0.5;',
    '  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.02 + vec2(3.1, 1.7); a *= 0.5; }',
    '  return v;',
    '}',
    // la photo, posée comme background-size: cover
    'vec3 photo(vec2 px) {',
    '  float s = max(uRes.x / uImg.x, uRes.y / uImg.y);',
    '  vec2 size = uImg * s;',
    '  vec2 uv = (px - (uRes - size) * 0.5) / size;',
    '  return texture2D(uTex, clamp(uv, vec2(0.0005), vec2(0.9995))).rgb;',
    '}',
    // OKLab (Björn Ottosson) : on tourne la teinte sans toucher à la lumière
    'vec3 toLab(vec3 c) {',
    '  float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;',
    '  float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;',
    '  float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;',
    '  l = pow(max(l, 1e-6), 1.0 / 3.0); m = pow(max(m, 1e-6), 1.0 / 3.0); s = pow(max(s, 1e-6), 1.0 / 3.0);',
    '  return vec3(0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,',
    '              1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,',
    '              0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s);',
    '}',
    'vec3 fromLab(vec3 c) {',
    '  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;',
    '  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;',
    '  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;',
    '  l = l * l * l; m = m * m * m; s = s * s * s;',
    '  return vec3(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,',
    '             -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,',
    '             -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);',
    '}',
    // une teinte : rotation, voile coloré, puis l'ombre côté écume (comme le --veil de base.css)
    'vec3 tint(vec3 c, vec4 T, vec3 O, vec3 K, vec2 px) {',
    '  vec3 lab = toLab(c * c);',
    '  float cs = cos(T.x), sn = sin(T.x);',
    '  lab.yz = vec2(cs * lab.y - sn * lab.z, sn * lab.y + cs * lab.z) * T.y;',
    '  lab.x *= T.z;',
    '  vec3 col = sqrt(clamp(fromLab(lab), 0.0, 1.0));',
    '  col = mix(col, O, T.w);',
    '  float v = uPort > 0.5 ? 0.3 * (1.0 - clamp(px.y / (uRes.y * 0.7), 0.0, 1.0))',
    '                        : 0.3 * clamp((px.x / uRes.x - 0.3) / 0.7, 0.0, 1.0);',
    '  return mix(col, K, v);',
    '}',
    'vec3 tintA(vec3 c, vec2 px) { return tint(c, uA, uOA, uKA, px); }',
    'vec3 tintB(vec3 c, vec2 px) { return tint(c, uB, uOB, uKB, px); }',
    'void main() {',
    '  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);',
    '  float k = uRes.y / 1000.0;',
    '  vec2 q = px / uRes.y;',
    '  float yv = (px.y / uRes.y - uView.x) / max(uView.y - uView.x, 0.001);',
    '  float p = clamp(uP, 0.0, 1.0);',
    '  vec3 glow = mix(uOB, vec3(1.0), 0.45);',
    '  vec3 col;',
    '  if (uFx == 1) {',
    // fondu chromatique
    '    float e = p * p * (3.0 - 2.0 * p);',
    '    float ab = sin(PI * p);',
    '    vec2 off = (px - uRes * 0.5) / uRes.y * ab * 26.0 * k;',
    '    vec3 c = vec3(photo(px + off).r, photo(px).g, photo(px - off).b);',
    '    col = tint(c, mix(uA, uB, e), mix(uOA, uOB, e), mix(uKA, uKB, e), px);',
    '    col *= 1.0 + 0.16 * ab * ab;',
    '  } else if (uFx == 2) {',
    // la vague
    '    float e = p * p * (3.0 - 2.0 * p);',
    '    float f = mix(1.13, -0.13, e);',
    '    float w = 0.036 * sin(q.x * 5.1 + uT * 1.6) + 0.021 * sin(q.x * 12.3 - uT * 2.4) + 0.04 * noise(vec2(q.x * 2.4, uT * 0.4));',
    '    float d = uDir > 0.0 ? yv - (f + w) : (1.0 - f + w) - yv;',
    '    float m = smoothstep(-0.003, 0.003, d);',
    '    float band = exp(-d * d / 0.0035);',
    '    vec2 disp = vec2(noise(q * 6.0 + vec2(0.0, uT * 0.9)), noise(q * 6.0 + vec2(4.0, -uT * 0.8))) * 36.0 * k * band;',
    '    disp.y -= uDir * 30.0 * k * band;',
    '    vec3 c = photo(px + disp);',
    '    col = mix(tintA(c, px), tintB(c, px), m);',
    '    float foam = exp(-sq((d - 0.008) / 0.011));',
    '    float grain = smoothstep(-0.15, 0.55, noise(q * 55.0 + vec2(0.0, uT * 1.5)) + 0.6 * noise(q * 130.0 - uT));',
    '    col = mix(col, vec3(0.93, 0.95, 1.0), foam * grain * 0.5 * (1.0 - smoothstep(0.88, 1.0, p)));',
    '    col += glow * 0.08 * exp(-sq((d + 0.025) / 0.025)) * (1.0 - p);',
    '  } else if (uFx == 3) {',
    // ronds dans l'eau
    '    vec2 v = px - uO;',
    '    float dist = length(v);',
    '    float maxR = length(max(uO, uRes - uO)) * 1.08;',
    '    float e = 1.0 - pow(1.0 - p, 2.2);',
    '    float R = maxR * e;',
    '    float ang = atan(v.y, v.x + 0.0001);',
    '    float irr = (noise(vec2(ang * 1.7, uT * 0.3)) + 0.5 * noise(vec2(ang * 5.0 + 3.0, uT * 0.5))) * 0.035 * R;',
    '    float rel = dist + irr - R;',
    '    float m = smoothstep(12.0 * k, -12.0 * k, rel);',
    '    float lam = (60.0 + 50.0 * e) * k;',
    '    float env = exp(-sq(rel / (210.0 * k))) * (1.0 - 0.8 * p);',
    '    float ph = rel / lam * 2.0 * PI;',
    '    float h = sin(ph) * env;',
    '    float sl = cos(ph) * env;',
    '    vec2 n = v / max(dist, 1.0);',
    '    vec3 c = photo(px + n * h * 20.0 * k);',
    '    col = mix(tintA(c, px), tintB(c, px), m);',
    '    float glint = pow(max(sl, 0.0), 3.0) * (0.6 + 0.8 * noise(vec2(ang * 9.0, dist / (40.0 * k))));',
    '    col += vec3(0.85, 0.9, 1.0) * glint * 0.13;',
    '    col *= 1.0 - 0.12 * max(-sl, 0.0);',
    '    col += glow * exp(-sq(rel / (9.0 * k))) * 0.12 * (1.0 - p);',
    '  } else if (uFx == 4) {',
    // remous
    '    vec2 qq = q * 1.5;',
    '    vec2 w = vec2(fbm(qq + vec2(0.0, uT * 0.07)), fbm(qq + vec2(5.2, 1.3) - uT * 0.06));',
    '    float n = fbm(qq * 1.3 + w * 1.7 + vec2(uT * 0.03, 0.0)) * 0.5 + 0.5;',
    '    float dc = length(px - uO) / length(uRes);',
    '    float field = (n - 0.5) * 0.6 + dc * 0.9;',
    '    float e = 1.0 - pow(1.0 - p, 1.6);',
    '    float thr = mix(-0.2, 1.3, e);',
    '    float m = smoothstep(thr + 0.025, thr - 0.025, field);',
    '    float edge = exp(-sq((field - thr) / 0.035));',
    '    vec2 disp = w * 70.0 * k * sin(PI * p) * (0.3 + edge);',
    '    vec3 c = photo(px + disp);',
    '    col = mix(tintA(c, px), tintB(c, px), m);',
    '    col += glow * edge * 0.2;',
    '  } else if (uFx == 5) {',
    // le souffle : tout l'écran inspire (léger recul, flou et pénombre), la couleur change au creux, puis expire
    '    float e = p * p * (3.0 - 2.0 * p);',
    '    float ab = sin(PI * p);',
    '    vec2 c0 = uRes * 0.5;',
    '    vec2 pp = c0 + (px - c0) * (1.0 - 0.045 * ab);',
    '    float r = 7.0 * k * ab;',
    '    vec3 c = (photo(pp) * 2.0 + photo(pp + vec2(r, 0.0)) + photo(pp - vec2(r, 0.0)) + photo(pp + vec2(0.0, r)) + photo(pp - vec2(0.0, r))) / 6.0;',
    '    col = tint(c, mix(uA, uB, e), mix(uOA, uOB, e), mix(uKA, uKB, e), px);',
    '    col *= 1.0 - 0.3 * ab;',
    '  } else if (uFx == 6) {',
    // la houle : tout l'écran ondule comme vu à travers l'eau, et la couleur glisse pendant ce temps
    '    float e = p * p * (3.0 - 2.0 * p);',
    '    float ab = sin(PI * p);',
    '    vec2 d = vec2(sin(q.y * 9.0 + uT * 2.2) + 0.6 * sin(q.y * 17.0 - uT * 3.1 + q.x * 3.0),',
    '                  cos(q.x * 8.0 + uT * 1.9) + 0.6 * cos(q.x * 15.0 + uT * 2.7 - q.y * 3.0)) * 10.0 * k * ab;',
    '    vec3 c = photo(px + d);',
    '    col = tint(c, mix(uA, uB, e), mix(uOA, uOB, e), mix(uKA, uKB, e), px);',
    '    col *= 1.0 + 0.07 * ab * sin(q.x * 21.0 + q.y * 13.0 + uT * 3.0);',
    '  } else if (uFx == 7) {',
    // la grisaille : les couleurs pâlissent jusqu'au gris, puis la nouvelle teinte remonte.
    // Les deux teintes sont calculées entières et fondues l'une dans l'autre sous le gris :
    // pas de rotation de la teinte entre les deux, donc aucune couleur de passage (le jaune, le vert…).
    '    float e = smoothstep(0.4, 0.6, p);',
    '    float g = smoothstep(0.0, 0.42, p) * (1.0 - smoothstep(0.58, 1.0, p));',
    '    vec3 c = photo(px);',
    '    col = mix(tintA(c, px), tintB(c, px), e);',
    '    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));',
    '    col = mix(col, vec3(lum), g);',
    '  } else if (uFx == 8) {',
    // désaturation : les couleurs s'éteignent jusqu'au noir et blanc (plus contrasté, bords assombris,
    // comme une vieille photo), la couleur change dans le gris, puis revient en se ravivant un instant,
    // avec une lueur douce au centre, avant de se poser
    '    float g = smoothstep(0.0, 0.42, p) * (1.0 - smoothstep(0.58, 1.0, p));',
    '    float e = smoothstep(0.44, 0.56, p);',
    '    float bump = smoothstep(0.56, 0.78, p) * (1.0 - smoothstep(0.78, 1.0, p));',
    '    vec3 c = photo(px);',
    '    col = mix(tintA(c, px), tintB(c, px), e);',
    '    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));',
    '    float gl2 = clamp((lum - 0.06) * 1.35 + 0.06, 0.0, 1.0);',
    '    col = mix(col, vec3(gl2), g);',
    '    float lum2 = dot(col, vec3(0.2126, 0.7152, 0.0722));',
    '    col = max(vec3(0.0), lum2 + (col - lum2) * (1.0 + 0.35 * bump));',
    '    vec2 cc = (px - uRes * 0.5) / uRes.y;',
    '    float r2 = dot(cc, cc);',
    '    col *= 1.0 - 0.35 * g * smoothstep(0.08, 0.6, r2);',
    '    col += glow * 0.07 * bump * (1.0 - smoothstep(0.0, 0.5, r2));',
    '  } else {',
    // repos, ou simple fondu (mouvement réduit)
    '    vec3 c = photo(px);',
    '    col = p >= 1.0 ? tintB(c, px) : mix(tintA(c, px), tintB(c, px), p);',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');

  const cv = document.createElement('canvas');
  cv.className = 'backdrop__gl';
  let gl = null, U = {}, tex = null, ready = false, dirty = true, portrait = false, imgW = 1, imgH = 1, srcNow = '';
  let why = '';

  function fallback(reason) {
    why = reason;
    ready = false;
    gl = null;
    box.classList.remove('is-gl');
    box.classList.add('is-css');
    if (cv.parentNode) cv.remove();
  }

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  }

  function init() {
    const pr = gl.createProgram();
    gl.attachShader(pr, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(pr, 0, 'aPos');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'link');
    gl.useProgram(pr);
    ['uTex', 'uRes', 'uImg', 'uView', 'uO', 'uT', 'uP', 'uDir', 'uPort', 'uFx', 'uA', 'uB', 'uOA', 'uOB', 'uKA', 'uKB']
      .forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(U.uTex, 0);
  }

  // La même photo que le CSS : en paysage, ou en hauteur sur un écran en hauteur.
  // Site ouvert directement depuis le disque : le navigateur refuse au WebGL les images
  // lues sur le disque ; on prend alors les mêmes photos écrites dans js/backdrop-local.js
  const local = location.protocol === 'file:';
  // Les pages anglaises (en/) sont un dossier plus bas : « ../ » devant les fichiers du site (posé par js/contenu.js)
  const ROOT = window.LOCKINS_ROOT || (/^en/i.test(document.documentElement.lang) ? '../' : '');
  const mqP = window.matchMedia('(orientation: portrait)');
  function loadTex() {
    if (!gl) return;
    const port = mqP.matches, d = window.LOCKINS_FOND || {};
    const src = local ? (port ? d.portrait : d.paysage)
      : ROOT + (port ? 'assets/img/backdrop-portrait-1000.webp' : 'assets/img/backdrop-paysage-2400.webp');
    if (!src) { fallback('file'); return; }
    if (src === srcNow) return;
    srcNow = src;
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      if (!gl || srcNow !== src) return;
      try {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      } catch (e) { fallback(local ? 'file' : 'image'); return; }   // photo refusée
      imgW = im.naturalWidth; imgH = im.naturalHeight; portrait = port;
      size();
      dirty = true;
      if (!ready) {
        ready = true;
        render(L.state.time);
        box.classList.add('is-gl');
      }
    };
    im.onerror = () => { if (!ready) fallback('image'); };
    im.src = src;
  }
  if (mqP.addEventListener) mqP.addEventListener('change', loadTex); else if (mqP.addListener) mqP.addListener(loadTex);

  // Le canvas a la taille du .backdrop (112vh) ; la photo est floue de nature :
  // inutile de dépasser ~1,7 million de pixels
  let quality = 1;
  function size() {
    if (!gl) return;
    const w = box.clientWidth || window.innerWidth, h = box.clientHeight || window.innerHeight;
    let s = Math.min(window.devicePixelRatio || 1, 1.25);
    if (w * h * s * s > 1.7e6) s = Math.sqrt(1.7e6 / (w * h));
    s *= quality;
    const cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; dirty = true; }
  }

  function setTint(u, o, kk, name) {
    const t = TINTS[name];
    gl.uniform4f(u, t.hue, t.chroma, t.light, t.a);
    gl.uniform3f(o, t.over[0] / 255, t.over[1] / 255, t.over[2] / 255);
    gl.uniform3f(kk, t.dark[0] / 255, t.dark[1] / 255, t.dark[2] / 255);
  }

  function render(time) {
    if (!gl || !ready) return;
    const r = box.getBoundingClientRect();
    const rh = r.height || 1, rw = r.width || 1;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(U.uRes, cv.width, cv.height);
    gl.uniform2f(U.uImg, imgW, imgH);
    const vTop = -r.top / rh;
    gl.uniform2f(U.uView, vTop, vTop + window.innerHeight / rh);
    gl.uniform2f(U.uO, (org[0] - r.left) / rw * cv.width, (org[1] - r.top) / rh * cv.height);
    gl.uniform1f(U.uT, time % 900);
    gl.uniform1f(U.uP, playing ? p : 1);
    gl.uniform1f(U.uDir, dir);
    gl.uniform1f(U.uPort, portrait ? 1 : 0);
    gl.uniform1i(U.uFx, playing ? FXI[curFx] : 0);
    setTint(U.uA, U.uOA, U.uKA, playing ? A : shown);
    setTint(U.uB, U.uOB, U.uKB, playing ? B : shown);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function boot() {
    try {
      const opts = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' };
      gl = cv.getContext('webgl', opts) || cv.getContext('experimental-webgl', opts);
    } catch (_) { gl = null; }
    if (!gl) { fallback('webgl'); return; }
    try {
      init();
      box.appendChild(cv);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback('webgl'); });
      size();
      loadTex();
    } catch (e) { fallback('webgl'); }
  }
  if (!local) boot();
  else {      // en attendant les photos, le calque CSS colore la mer
    const s = document.createElement('script');
    s.src = ROOT + 'js/backdrop-local.js';
    s.onload = () => { if (window.LOCKINS_FOND) boot(); else fallback('file'); };
    s.onerror = () => fallback('file');
    document.head.appendChild(s);
  }
  L.onResize(() => { size(); if (gl && ready) render(L.state.time); });

  // ---------- Les transitions ----------
  function start(t, o) {
    A = shown; B = t; p = 0; goal = 1; speed = 1; playing = true;
    curFx = L.reduced ? 'fondu' : fx;
    dir = o && o.dir < 0 ? -1 : 1;
    const h = (o && o.origin) || (hint && performance.now() - hintT < 2500 ? hint : null);
    hint = null;
    org = h ? [h[0], h[1]] : [window.innerWidth / 2, window.innerHeight / 2];
    tintRoot(B);
  }

  function settle() {
    playing = false;
    shown = goal === 1 ? B : A;
    A = B = shown; p = 1; goal = 1; speed = 1;
    dirty = true;
    tintRoot(shown);
    if (demo && demo.stage === 1 && shown === demo.to) {
      demo.stage = 2;
      demo.timer = setTimeout(() => { const d = demo; demo = null; if (d) to(d.back, { demo: true, dir: -1, origin: d.origin }); }, 900);
    }
    const next = queued || (want !== shown ? { t: want, o: {} } : null);
    queued = null;
    if (next && next.t !== shown) start(next.t, next.o);
  }

  function to(t, o) {
    o = o || {};
    if (!TINTS[t]) t = 'bleu';
    want = t;
    if (!o.demo && demo) { clearTimeout(demo.timer); demo = null; }
    if (!gl || !ready || o.instant) {      // sans WebGL : le calque CSS suit, en fondu
      playing = false; queued = null;
      shown = A = B = t; p = 1;
      tintRoot(t);
      dirty = true;
      return;
    }
    if (!playing) { if (t !== shown) start(t, o); return; }
    if (t === B) { goal = 1; speed = 1; queued = null; tintRoot(B); }
    else if (t === A) { goal = 0; speed = 1; queued = null; tintRoot(A); }
    else { queued = { t, o }; speed = 3; }      // on finit vite celle-ci, puis on enchaîne
  }

  // L'effet suit l'horloge réelle : il dure le même temps même si l'appareil peine.
  // Un appareil qui peine (moins de ~28 images/s pendant l'effet) : le fond est ensuite
  // calculé en moins de pixels (la photo est floue de nature, la différence ne se voit pas)
  let lastNow = 0, fFrames = 0, fTime = 0;
  L.on(st => {
    const now = performance.now();
    const rdt = lastNow ? Math.min(0.25, (now - lastNow) / 1000) : st.dt;
    lastNow = now;
    if (playing) {
      fFrames++; fTime += rdt;
      const step = rdt * speed / (DUR[curFx] || 1.5);
      p = goal > p ? Math.min(1, p + step) : Math.max(0, p - step);
      if (p === goal) {
        settle();
        if (!playing) {
          if (fFrames > 8 && fTime / fFrames > 0.036 && quality > 0.45) { quality *= 0.7; size(); }
          fFrames = fTime = 0;
        }
      }
      render(st.time);
    } else if (dirty && ready) {
      dirty = false;
      render(st.time);
    }
  });

  // « Essayer » : la couleur suivante, puis retour à celle du chapitre
  function runDemo(origin) {
    const back = demo ? demo.back : want;
    if (demo) clearTimeout(demo.timer);
    demo = null;
    if (playing) {      // l'essai précédent se termine net : le nouvel effet repart de zéro
      shown = goal === 1 ? B : A;
      A = B = shown; p = 1; goal = 1; speed = 1; playing = false; queued = null;
      tintRoot(shown);
      dirty = true;
    }
    if (shown !== back) { to(back, { demo: true, dir: -1, origin }); return; }  // on était sur l'autre couleur : on revient
    const other = DEMO[(DEMO.indexOf(back) + 1) % DEMO.length];
    demo = { to: other, back, stage: 1, timer: 0, origin };
    to(other, { demo: true, dir: 1, origin });
    if (!gl || !ready) {   // en CSS, le fondu se fait seul : on revient après
      demo.timer = setTimeout(() => { const d = demo; demo = null; if (d) to(d.back, { demo: true }); }, 2600);
    }
  }

  function setFx(v) { if (NAMES.indexOf(v) >= 0) fx = v; }

  window.Backdrop = {
    to,
    hint(x, y) { hint = [x, y]; hintT = performance.now(); },
    demo: runDemo,
    get fx() { return fx; },
    set fx(v) { setFx(v); },
    get tint() { return want; },
    get mode() { return ready ? 'webgl' : 'css' + (why ? ' (' + why + ')' : ''); },
    get state() { return { from: A, to: B, p: Math.round(p * 1000) / 1000, playing, effect: curFx, shown }; },
  };
})();
