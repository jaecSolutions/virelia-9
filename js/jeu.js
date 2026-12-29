// Virelia-9, prototype de Fog Valley : chargement, boucle, partie, affichage.
const $ = (s) => document.querySelector(s),
  charge = $('#charge'),
  etape = (k, t) => {
    charge.style.setProperty('--k', k * 100 + '%');
    if (t) $('#etape').textContent = t;
    return new Promise((r) => setTimeout(r, 16));
  };
await etape(0.03);
const THREE = await import('./three.js'),
  O = await import('./outils.js'),
  { sin, cos, PI, abs, min, max, hypot, atan2, sqrt, borne, mel, doux, vers, angle, hz } = O;
await etape(0.1, 'Le relief');
const W = await import('./monde.js'),
  { U, ciel, lumieres, embrume, peau, heure } = await import('./brume.js');
await etape(0.16);
const { planter, pousseurs } = await import('./flore.js'),
  { chargeBete, YEUX } = await import('./betes.js'),
  { sons } = await import('./sons.js'),
  { Joueur } = await import('./joueur.js'),
  { Fusees } = await import('./fusee.js'),
  { Image_ } = await import('./image.js'),
  A = await import('./animaux.js'),
  { Codex, TOTAL } = await import('./codex.js'),
  { Scanner } = await import('./scanner.js');
const c = $('#c'),
  scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0, 0.01);
const rendu = new THREE.WebGLRenderer({ canvas: c, antialias: false, powerPreference: 'high-performance' });
rendu.toneMapping = THREE.NoToneMapping;
rendu.setPixelRatio(1);
const cam = new THREE.PerspectiveCamera(74, 1, 0.05, 260),
  img = new Image_(rendu);
const R = Object.assign(
    { sens: 1, vol: 0.8, sous: true },
    (() => {
      try {
        return JSON.parse(localStorage.getItem('virelia9') ?? '{}');
      } catch {
        return {};
      }
    })(),
  ),
  garde = () => {
    try {
      localStorage.setItem('virelia9', JSON.stringify(R));
    } catch {
      // stockage refusé par le navigateur : les réglages durent le temps de la page
    }
  };
scene.add(ciel());
const hemi = new THREE.HemisphereLight(0xc3d2d6, 0x453e30, 1.18),
  jour = new THREE.DirectionalLight(0xffe6c4, 0.62);
jour.position.set(-4.5, 4, 8.5);
scene.add(hemi, jour);
await Promise.race([
  document.fonts?.load?.('700 40px "Barlow Condensed"').catch(() => 0),
  new Promise((r) => setTimeout(r, 1500)),
]);
await etape(0.22, 'La vallée');
const monde = W.batir(scene);
await etape(0.32, 'Les hautes herbes');
const flore = planter(scene, 1);
await etape(0.4, 'Les dinosaures');
const D = {};
let nf = 0;
const noms = ['raptor', 'trex', 'juvenile', 'carnotaure', 'spinosaure', 'sauropode', 'quetz'];
const det = W.texEcaille(),
  TUILE = {
    raptor: 0.085,
    juvenile: 0.11,
    trex: 0.22,
    carnotaure: 0.17,
    spinosaure: 0.19,
    sauropode: 0.36,
    quetz: 0.06,
  };
for (const n in YEUX) document.documentElement.style.setProperty('--o-' + n, YEUX[n][0]);
await Promise.all(
  noms.map(async (n) => {
    const d = (D[n] = await chargeBete(n, 'betes/', () => etape(0.4 + (0.52 * ++nf) / 21))),
      k = d.pxm * TUILE[n];
    peau(d.mat, { det, rep: [d.larg / k, d.haut / k] });
    peau(d.mat1, { det, loin: true });
  }),
);
await etape(0.93, 'Les cris');
sons.prepare();
/* ---------- la partie ----------
   J est partagé avec tous les modules. Il est aussi exposé sur la page (window.__jeu) pour les essais automatiques. */
const J = (window.__jeu = {
  scene,
  monde,
  t: 0,
  fusees: [],
  geants: [],
  masque: 0,
  danger: 0,
  douceur: 0,
  etat: 'menu',
  stats: null,
  D,
  THREE,
  U,
  sons,
  W,
  bruit(db, x, z, q) {
    for (const b of betes) b.entend(db, x, z, q);
  },
  secoue(f) {
    J.joueur.sec = max(J.joueur.sec, f);
  },
  touche(n) {
    degat = max(degat, n > 1 ? 1 : 0.8);
    flou = 1;
  },
  lance(p, d) {
    J.stats.tirs++;
    J.fus.lance(p, d);
  },
  annonce(t, k = '') {
    if (J.etat !== 'jeu') return;
    const a = $('#annonce');
    a.textContent = t;
    a.className = 'on ' + k;
    tAnn = 3.4;
    J.journal.push([+J.t.toFixed(1), t]);
    if (k === 'vue' || k === 'ouie') J.cause = t;
  },
  sousTitre(t, b) {
    if (!t || J.etat !== 'jeu' || !R.sous) return;
    const P = J.joueur,
      dx = b.x - P.x,
      dz = b.z - P.z,
      s = -cos(P.cap) * dx + sin(P.cap) * dz,
      f = sin(P.cap) * dx + cos(P.cap) * dz,
      ou = abs(s) < abs(f) * 0.6 ? (f > 0 ? 'devant' : 'derrière') : s > 0 ? 'à droite' : 'à gauche',
      e = document.createElement('span');
    e.textContent = `${t}, ${ou}`;
    const L = $('#sous');
    for (const q of [...L.children]) if (q.textContent === e.textContent) q.remove();
    L.append(e);
    while (L.children.length > 3) L.firstChild.remove();
    setTimeout(() => {
      e.style.opacity = 0;
      setTimeout(() => e.remove(), 500);
    }, 2600);
  },
  perdu(nom) {
    fin(false, nom);
  },
});
const neuf = () => ({ tirs: 0, fuites: 0, reperes: 0, blessures: 0, scans: 0, t: 0, morts: 0 });
J.stats = neuf();
J.journal = [];
J.joueur = new Joueur(J, cam);
J.fus = new Fusees(J);
let degat = 0,
  flou = 0,
  noir = 1,
  tAnn = 0,
  tZone = 0,
  zoneI = -1,
  reprise = null,
  coeur = 0;
const betes = (J.betes = []);
J.meute = new A.Meute(J, D.raptor);
J.famille = new A.Famille(J, D.trex, D.juvenile);
J.carno = new A.Carnotaure(J, D.carnotaure);
J.spino = new A.Spinosaure(J, D.spinosaure);
J.quetz = new A.Quetzal(J, D.quetz);
J.troupeau = new A.Troupeau(J, D.sauropode);
betes.push(J.meute, J.famille, J.carno, J.spino, J.quetz, J.troupeau);
J.geants = J.troupeau.L;
const codex = (J.codex = new Codex(J, D));
J.scan = new Scanner(J, cam, codex);
const bestiaire = () => [...J.meute.L, J.famille.A, J.famille.E, J.carno.A, J.spino.A, J.quetz.A, ...J.troupeau.L];
const CONSEILS = [
  ['Lisière', 'Rejoins le poste de recherche en suivant les piquets orange'],
  ['Hautes herbes', 'Les raptors t’entendent courir à 32 m. Accroupi dans l’herbe, tu disparais'],
  ['Rivière', 'Le spinosaure chasse au bruit dans l’eau. Traverse quand il est loin'],
  ['Bois mort', 'Un T-Rex et son petit. Si le juvénile te suit, éloigne-toi sans courir'],
  ['Lande', 'Le carnotaure charge en ligne droite. Esquive de côté'],
];
/* caisses de fusées */
const caisses = [
  [104, 2.3, 1],
  [187, -2.2, 2],
  [246, 2.4, 2],
  [338, -2.3, 2],
].map(([z, dx, n]) => {
  const g = new THREE.Group(),
    x = W.chemin(z) + dx,
    o = W.matiere(0xc2491c, 0.55),
    k = W.matiere(0x22211e, 0.8);
  g.add(
    W.boite(0.52, 0.24, 0.32, o, 0, 0.12, 0),
    W.boite(0.54, 0.05, 0.34, k, 0, 0.25, 0),
    W.boite(0.1, 0.06, 0.02, k, 0, 0.17, -0.17),
  );
  for (let i = 0; i < n; i++) {
    const t = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.17, 8),
      embrume(new THREE.MeshStandardMaterial({ color: 0xff5a24, emissive: 0xff4a14, emissiveIntensity: 0.8 })),
    );
    t.rotation.z = PI / 2;
    t.position.set(0, 0.3, -0.05 + i * 0.06);
    g.add(t);
  }
  g.position.set(x, W.hauteur(x, z), z);
  g.rotation.y = z;
  scene.add(g);
  return { g, x, z, n, pris: false };
});
function commence(z = 2, f = 5, nouveau = true) {
  J.fus.vide();
  if (nouveau) {
    J.stats = neuf();
    J.journal = [];
    J.douceur = 0;
    for (const k of caisses) {
      k.pris = false;
      for (const o of k.g.children) o.visible = true;
    }
  }
  J.joueur.remet(z, f);
  for (const b of betes) b.place();
  if (z > 80) J.quetz.intro = true;
  J.joueur.cap = atan2(W.chemin(z + 6) - J.joueur.x, 6);
  degat = 0;
  flou = 0;
  zoneI = -1;
  tAnn = 0;
  $('#annonce').className = '';
  $('#sous').replaceChildren();
  J.cause = null;
  J.gagne = false;
  U.uDens.value = 0.085;
  J.zm = z;
  nuit = tombee(z);
  J.scan.remet();
  affiche('jeu');
  noir = 1;
}
let retour = 'menu',
  garde_ = null;
function affiche(e) {
  const de = J.etat;
  if (e === 'codex') {
    retour = de === 'pause' ? 'pause' : 'menu';
    garde_ = { p: cam.position.clone(), q: cam.quaternion.clone() };
    for (const q of bestiaire()) q.o.visible = q.ombre.visible = false;
  }
  J.etat = e;
  for (const [id, k] of [
    ['titre', 'menu'],
    ['pause', 'pause'],
    ['fin', 'fin'],
    ['codex', 'codex'],
  ])
    $('#' + id).classList.toggle('on', e === k);
  $('#hud').classList.toggle('on', e === 'jeu');
  J.joueur.arme.g.visible = e === 'jeu' || e === 'pause';
  J.scan.o.g.visible = false;
  if (e !== 'jeu') U.uScan.value.w = 0;
  if (de === 'codex' && e !== 'codex') {
    codex.ferme();
    jour.position.set(-4.5, 4, 8.5);
    if (garde_) {
      cam.position.copy(garde_.p);
      cam.quaternion.copy(garde_.q);
    }
    if (e === 'pause') {
      for (const q of bestiaire()) q.o.visible = q.dJ < 60 && (!J.geants.includes(q) || J.troupeau.parti);
      saute = 2;
    }
  }
  if ((e === 'menu' && de !== 'codex') || (e === 'menu' && !menuPret)) menu();
  if (e === 'menu') {
    $('#b-reprendre').hidden = !reprise;
    for (const q of J.meute.L) q.o.visible = true;
  }
  focale(e === 'codex');
  if (e === 'codex') {
    codex.ouvre();
    noir = 1;
    saute = 1;
  }
  const f = { menu: '#b-jouer', pause: '#b-suite', fin: '#b-encore', codex: '#cx-l .ici' }[e];
  if (f) $(f)?.focus({ preventScroll: true });
  else c.focus({ preventScroll: true });
  if (e !== 'jeu' && document.pointerLockElement) document.exitPointerLock();
}
let menuPret = false,
  saute = 0;
/* la nuit tombe à mesure qu'on avance dans la vallée; elle ne revient pas en arrière */
let nuit = 0.6;
const tombee = (z) => mel(mel(mel(0.1, 0.52, doux(20, 110, z)), 0.74, doux(150, 235, z)), 0.96, doux(250, 345, z));
function menu() {
  menuPret = true;
  const z = 104;
  for (const b of betes) b.place();
  J.joueur.vivant = false;
  J.joueur.z = z;
  J.joueur.x = W.chemin(z);
  J.joueur.v = 0;
  J.meute.L.forEach((r, i) => {
    r.ou(W.chemin(110) + [-2.1, -6.0, -0.4][i], [110.2, 112.4, 118][i], [2.15, 2.5, 3.0][i]);
    r.etat = 'calme';
    r.pause = true;
    r.att = 1e9;
    r.but = { x: r.x, z: r.z };
  });
  J.meute.centre = { x: W.chemin(113), z: 113 };
  J.meute.tAppel = 6;
}
function fin(ok, nom) {
  J.gagne = ok;
  J.stats.morts += ok ? 0 : 1;
  setTimeout(
    () => {
      if (J.etat !== 'jeu') return;
      const s = J.stats,
        m = Math.floor(s.t / 60),
        q = Math.floor(s.t % 60);
      $('#f-t').textContent = ok ? 'Tu es passé' : 'Tu es mort';
      $('#f-p').textContent = ok
        ? 'La porte du poste se referme derrière toi. La suite de l’acte I commence ici.'
        : `Tué par ${nom}.` + (J.cause ? ` Dernier signe : « ${J.cause} ».` : '');
      $('#f-s').replaceChildren(
        ...[
          [`${m}:${String(q).padStart(2, '0')}`, 'temps'],
          [s.reperes, 'fois repéré'],
          [s.tirs, 'fusées tirées'],
          [`${codex.nb}/${TOTAL}`, 'fragments du codex'],
        ].map(([v, l]) => {
          const d = document.createElement('div'),
            a = document.createElement('dd'),
            b = document.createElement('dt');
          a.textContent = v;
          b.textContent = l;
          d.append(b, a);
          return d;
        }),
      );
      $('#b-encore').textContent = ok ? 'Rejouer' : 'Reprendre ici';
      $('#b-debut').hidden = ok;
      affiche('fin');
    },
    ok ? 1500 : 2600,
  );
  if (ok) {
    sons.joue('porte', { g: 1 });
    J.joueur.vivant = false;
    reprise = null;
  }
}
/* ---------- commandes ---------- */
const tactile = matchMedia('(hover: none) and (pointer: coarse)').matches,
  T = {},
  cmd = { rx: 0, ry: 0, mx: 0, mz: 0, course: false, tapi: null, tir: false, scan: false };
let libre = false,
  tapi = false,
  prise = false;
const ACT = {
  KeyW: 'av',
  ArrowUp: 'av',
  KeyS: 'ar',
  ArrowDown: 'ar',
  KeyA: 'ga',
  ArrowLeft: 'ga',
  KeyD: 'dr',
  ArrowRight: 'dr',
  ShiftLeft: 'co',
  ShiftRight: 'co',
  KeyE: 'sc',
};
const prend = async () => {
    try {
      await c.requestPointerLock?.();
    } catch {
      // refusé : verrou() réessaie, puis on joue en glissant la souris
    }
  },
  attends = (ms) => new Promise((r) => setTimeout(r, ms));
let nV = 0;
async function verrou() {
  const n = ++nV;
  for (let i = 0; i < 4 && J.etat === 'jeu' && n === nV; i++) {
    await prend();
    await attends(i ? 550 : 250);
    if (document.pointerLockElement) return;
  }
  if (n === nV && J.etat === 'jeu' && !tactile) {
    libre = true;
    J.annonce('Glisse avec la souris pour regarder, F pour tirer', '');
  }
} // après Échap, le navigateur refuse le verrou pendant une seconde
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    libre = false;
    prise = true;
  } else if (prise && J.etat === 'jeu' && !libre && J.joueur.vivant) pause();
});
const pause = () => {
    if (J.etat !== 'jeu' || !J.joueur.vivant) return; // mort ou arrivé : l'écran de fin s'en vient
    affiche('pause');
    sons.pause(true);
  },
  continuer = () => {
    affiche('jeu');
    sons.pause(false);
    verrou();
  };
addEventListener('keydown', (e) => {
  if (J.etat === 'jeu') {
    const a = ACT[e.code];
    if (a) {
      T[a] = 1;
      e.preventDefault();
    }
    if (e.repeat) return;
    if (e.code === 'KeyC') tapi = !tapi;
    else if (e.code === 'KeyF') cmd.tir = true;
    else if (e.code === 'Escape' || e.code === 'KeyP') pause();
    else if (e.code === 'Space') e.preventDefault();
  } else if (J.etat === 'codex') {
    if (['ArrowDown', 'ArrowRight'].includes(e.code)) {
      codex.montre(codex.i + 1);
      e.preventDefault();
    }
    if (['ArrowUp', 'ArrowLeft'].includes(e.code)) {
      codex.montre(codex.i - 1);
      e.preventDefault();
    }
    if (e.code === 'Escape') $('#b-retour').click();
  }
});
addEventListener('keyup', (e) => {
  const a = ACT[e.code];
  if (a) T[a] = 0;
});
addEventListener('blur', () => {
  for (const k in T) T[k] = 0;
  if (J.etat === 'jeu' && J.joueur.vivant && !window.__banc) pause();
});
let glisse = false,
  gx = 0,
  gy = 0;
c.addEventListener('pointerdown', (e) => {
  gx = e.clientX;
  gy = e.clientY;
  if (J.etat !== 'jeu') {
    glisse = true;
    return;
  }
  if (e.button === 2) {
    T.sm = 1;
    return;
  }
  if (document.pointerLockElement) {
    if (e.button === 0) cmd.tir = true;
  } else if (libre) {
    glisse = true;
    prend();
  } else verrou();
});
addEventListener('pointerup', (e) => {
  if (e.button === 2) T.sm = 0;
  else glisse = false;
});
c.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointermove', (e) => {
  const dx = document.pointerLockElement ? e.movementX : e.clientX - gx,
    dy = document.pointerLockElement ? e.movementY : e.clientY - gy;
  gx = e.clientX;
  gy = e.clientY;
  if (J.etat === 'codex' && glisse) {
    codex.a -= dx * 0.006;
    codex.h = borne(codex.h + dy * 0.004, -0.05, 0.9);
    return;
  }
  if (J.etat !== 'jeu' || !(document.pointerLockElement || (libre && glisse))) return;
  const k = 0.0022 * R.sens;
  cmd.rx += borne(dx, -400, 400) * k;
  cmd.ry += borne(dy, -400, 400) * k;
});
c.addEventListener(
  'wheel',
  (e) => {
    if (J.etat === 'codex') codex.d = borne(codex.d * (1 + e.deltaY * 0.001), 0.45, 1.7);
  },
  { passive: true },
);
const M = {};
function manette(dt) {
  const g =
    [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard') ??
    [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
  if (!g) return;
  const z = (v) => (abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84),
    b = (i) => g.buttons[i]?.pressed || g.buttons[i]?.value > 0.4,
    neuf_ = (i) => {
      const v = b(i),
        r = v && !M[i];
      M[i] = v;
      return r;
    };
  const lx = z(g.axes[0]),
    ly = z(g.axes[1]),
    rx = z(g.axes[2] ?? 0),
    ry = z(g.axes[3] ?? 0);
  if (J.etat === 'jeu') {
    if (lx || ly) {
      cmd.mx = lx;
      cmd.mz = -ly;
    }
    cmd.rx += rx * abs(rx) * 3.1 * dt * R.sens;
    cmd.ry += ry * abs(ry) * 2.2 * dt * R.sens;
    if (b(6)) cmd.scan = true;
    if (b(10) || b(4)) M.c = true;
    if (hypot(lx, ly) < 0.3) M.c = false;
    if (M.c) cmd.course = true;
    if (neuf_(1)) tapi = !tapi;
    if (neuf_(7)) cmd.tir = true;
    if (neuf_(9)) pause();
  } else {
    const E = [...document.querySelectorAll('.ecran.on button:not([hidden])')],
      i = E.indexOf(document.activeElement);
    if (neuf_(15) || neuf_(13)) E[(i + 1) % E.length]?.focus();
    if (neuf_(14) || neuf_(12)) E[(i - 1 + E.length) % E.length]?.focus();
    if (neuf_(0)) document.activeElement?.click?.();
    if (neuf_(9) && J.etat === 'pause') continuer();
    if (neuf_(1) && J.etat === 'codex') $('#b-retour').click();
  }
}
/* ---------- affichage ---------- */
const arcs = $('#arcs');
for (let i = 0; i < 9; i++)
  for (const s of [-1, 1]) {
    const r = 6 + i * 11,
      p = document.createElementNS('http://www.w3.org/2000/svg', 'path'),
      a = 0.62;
    p.setAttribute(
      'd',
      `M${105 + s * r * cos(a)} ${22 - r * sin(a) * 0.62}A${r} ${r * 0.62} 0 0 ${s > 0 ? 1 : 0} ${105 + s * r * cos(a)} ${22 + r * sin(a) * 0.62}`,
    );
    p.dataset.i = i;
    arcs.append(p);
  }
let dGps = -1,
  dB = -1,
  dF = -1,
  brouille = 0;
function affichage(dt) {
  const P = J.joueur,
    m = P.v < 0.25 && P.dbA < 20 ? 0 : A.portee(P.dbA, A.SEUIL + J.masque),
    n = m < 0.5 ? 0 : borne(1 + Math.log2(m) * 1.45, 1, 9);
  if (abs(n - dB) > 0.08) {
    dB = n;
    for (const p of arcs.children) {
      const k = borne(n - p.dataset.i);
      p.setAttribute('stroke', n > 6.6 ? '#ff7038' : n > 4.4 ? '#ffc061' : '#ece7da');
      p.setAttribute('opacity', (0.1 + 0.85 * k).toFixed(2));
    }
    $('#b-t').textContent = m < 1 ? 'Silencieux' : `On t’entend à ${m > 200 ? 'plus de 200' : Math.round(m)} m`;
  }
  if (P.fusees !== dF) {
    dF = P.fusees;
    const N = max(5, dF);
    $('#fus').replaceChildren(
      ...Array.from({ length: N }, (_, i) => {
        const e = document.createElement('i');
        if (i >= dF) e.className = 'v';
        return e;
      }),
    );
    $('#fus').setAttribute('aria-label', `${dF} fusées`);
  }
  const d = Math.round(hypot(W.POSTE.x - P.x, W.POSTE.z - P.z));
  if ((brouille -= dt) < -hzB) {
    brouille = hz(0.3, 1.6);
    hzB = hz(2, 9);
  }
  const br = brouille > 0;
  $('#fleche').setAttribute(
    'transform',
    `rotate(${(-angle(atan2(W.POSTE.x - P.x, W.POSTE.z - P.z) - P.cap) * 57.3 + (br ? sin(J.t * 31) * 90 : 0)).toFixed(0)} 20 20)`,
  );
  $('#gps').style.opacity = br ? 0.55 : 1;
  const tx = br ? 'Signal brouillé' : `${d} m`;
  if (tx !== dGps) {
    dGps = tx;
    $('#g-d').textContent = tx;
  }
  const S = $('#souffle');
  S.style.opacity = P.souffle < 0.98 ? 1 : 0;
  S.firstChild.style.width = P.souffle * 100 + '%';
  S.firstChild.style.background = P.essouffle ? 'var(--feu)' : '';
  if (tAnn > 0 && (tAnn -= dt) <= 0) $('#annonce').classList.remove('on');
  if (tZone > 0 && (tZone -= dt) <= 0) $('#zone').classList.remove('on');
}
let hzB = 4;
/* ---------- boucle ---------- */
function danger() {
  const m = J.meute,
    f = J.famille,
    k = J.carno.A.etat,
    s = J.spino.A.etat,
    q = J.quetz.A.etat;
  let d = m.etat === 'traque' ? 0.72 + (m.att ? 0.28 : 0) : m.etat === 'alerte' ? 0.34 : 0;
  d = max(
    d,
    ['poursuit', 'mord', 'rugit'].includes(f.A.etat)
      ? 1
      : ['cherche', 'ecoute'].includes(f.A.etat)
        ? 0.45
        : f.E.etat === 'suit'
          ? 0.35
          : 0,
    k === 'charge' || k === 'repere' ? 0.95 : k === 'derape' ? 0.7 : 0,
    s === 'attaque' || s === 'mord' ? 1 : s === 'attire' ? 0.5 : 0,
    q === 'pique' ? 0.85 : 0,
  );
  return d;
}
J.avance = (dt, k) => {
  J.t += dt;
  const P = J.joueur;
  J.stats.t += P.vivant ? dt : 0;
  J.masque = (J.troupeau.parti && J.troupeau.proche() < 22 ? 14 : 0) + (abs(P.z - 213) < 16 ? 4 : 0);
  P.maj(dt, k);
  for (const b of betes) b.maj(dt);
  for (const q of J.meute.L) q.b.eclat = J.meute.etat === 'traque' ? 1.5 : J.meute.etat === 'alerte' ? 1.2 : 1;
  J.famille.A.b.eclat = ['rugit', 'poursuit', 'mord'].includes(J.famille.A.etat) ? 1.6 : 1;
  J.carno.A.b.eclat = ['repere', 'charge'].includes(J.carno.A.etat) ? 1.6 : 1;
  J.spino.A.b.eclat = ['attaque', 'mord'].includes(J.spino.A.etat) ? 1.6 : 1;
  J.scan.maj(dt, !!k.scan);
  J.zm = max(J.zm ?? 0, P.z);
  nuit = vers(nuit, tombee(J.zm), 0.7, dt);
  J.fus.maj(dt);
  J.danger = vers(J.danger, P.vivant ? danger() : 0, 2.2, dt);
  for (const q of caisses)
    if (!q.pris && hypot(q.x - P.x, q.z - P.z) < 1.35) {
      q.pris = true;
      P.fusees += q.n;
      for (const o of q.g.children.slice(3)) o.visible = false;
      sons.joue('clic', { g: 0.8 });
      J.annonce(q.n > 1 ? `${q.n} fusées trouvées` : 'Une fusée trouvée', 'ok');
    }
  let z = 0;
  W.ZONES.forEach((o, i) => {
    if (P.z >= o.z) z = i;
  });
  if (z !== zoneI && P.vivant) {
    zoneI = z;
    const [n, t] = CONSEILS[z];
    $('#zone b').textContent = n;
    $('#zone span').textContent = t;
    $('#zone').classList.add('on');
    tZone = 6.5;
    if (z > 0 && z > (reprise?.i ?? 0)) reprise = { i: z, z: W.ZONES[z].z + 1.5, f: max(P.fusees, 3) };
  }
  const pt = monde.poste.porte;
  if (P.vivant && !J.gagne && hypot(P.x - pt.x, P.z - pt.z) < 2.6) fin(true);
};
function focale(g) {
  cam.fov = g ? 40 : innerWidth < innerHeight ? 86 : 74;
  cam.updateProjectionMatrix();
}
let lx = 0,
  ly = 0,
  ech = 1,
  tq = 0,
  mt = 16;
function taille() {
  const w = innerWidth,
    h = innerHeight,
    r = min(devicePixelRatio || 1, 2) * ech * borne(sqrt(2.6e6 / (w * h * min(devicePixelRatio || 1, 2) ** 2)), 0.4, 1);
  lx = max(2, Math.round(w * r));
  ly = max(2, Math.round(h * r));
  rendu.setSize(lx, ly, false);
  img.taille(lx, ly);
  cam.aspect = w / h;
  focale(J.etat === 'codex');
  J.fus.pts.material.uniforms.uH.value = ly * 0.7;
}
addEventListener('resize', taille);
taille();
let mAv = 0,
  rien = 0;
function qualite(ms, dt) {
  if (ms > 250) return;
  mt += (ms - mt) * 0.05;
  if ((tq += dt) < 2.5) return;
  if (mAv) {
    rien = mt > mAv * 0.94 ? rien + 1 : 0;
    mAv = 0;
  }
  if (mt > 21 && ech > 0.5 && rien < 2) {
    mAv = mt;
    ech = max(0.5, ech * 0.86);
    flore.qualite(ech > 0.8 ? 1 : 0.62);
    taille();
    tq = 0;
  } else if (mt < 13.5 && ech < 1) {
    ech = min(1, ech * 1.08);
    flore.qualite(ech > 0.8 ? 1 : 0.62);
    taille();
    tq = -4;
  }
}
function peinture(dt) {
  const P = J.joueur,
    z = cam.position.z,
    dens =
      J.etat === 'codex'
        ? 0.017
        : mel(mel(mel(0.08, 0.088, doux(60, 90, z)), 0.098, doux(180, 205, z)), 0.072, doux(235, 260, z)) -
          0.012 * doux(325, 350, z);
  const n = J.etat === 'menu' ? 0.6 : J.etat === 'codex' ? 0.62 : nuit;
  if (J.etat === 'menu' || J.etat === 'codex') U.uDens.value = vers(U.uDens.value, dens, 30, dt);
  heure(n);
  if (J.etat !== 'codex') {
    hemi.intensity = 1.18 * Math.pow(0.25, n);
    jour.intensity = 0.62 * Math.pow(0.32, n);
    hemi.color.setRGB(mel(0.55, 0.3, n), mel(0.65, 0.46, n), mel(0.68, 0.74, n));
    jour.color.setRGB(mel(1, 0.62, n), mel(0.8, 0.76, n), mel(0.55, 1, n));
  } else codex.maj(dt, cam, jour, hemi, glisse);
  img.fin.uniforms.uE.value = mel(1.3, 1.85, n);
  U.uDens.value = vers(U.uDens.value, dens, 1.4, dt);
  U.uT.value += dt;
  U.uBase.value = vers(U.uBase.value, W.hauteur(cam.position.x, cam.position.z), 2, dt);
  cam.updateMatrixWorld();
  let i = 0;
  const ps = (x, z, r, f) => {
    if (i < 10) pousseurs[i++].set(x, z, r, f);
  };
  if (J.etat !== 'codex' && J.etat !== 'menu') ps(P.x, P.z, 0.85, 0.85);
  const L = [
    ...J.meute.L.map((r) => [r, 1.25, 1]),
    [J.famille.E, 1.5, 1],
    [J.famille.A, 2.6, 1],
    [J.carno.A, 2, 1],
    ...J.troupeau.L.map((a) => [a, 3.2 * a.ech, 1]),
  ]
    .map((q) => [...q, hypot(q[0].x - cam.position.x, q[0].z - cam.position.z)])
    .filter((q) => q[3] < 24)
    .sort((a, b) => a[3] - b[3]);
  for (const [a, r, f] of L) ps(a.x, a.z, r, f);
  if (J.etat === 'codex') ps(W.chemin(Codex.Z), Codex.Z, 6.5, 1);
  while (i < 10) pousseurs[i++].w = 0;
  monde.maj(cam.position.z, J.t);
  if (abs(cam.position.z - W.POSTE.z) < 62) {
    const q = monde.poste;
    lumieres.ajoute({ x: W.POSTE.x - 3.5, y: 13.2, z: W.POSTE.z + 2.4 }, { r: 1, g: 0.06, b: 0.03 }, 1.7 * q.clign);
    lumieres.ajoute({ x: W.POSTE.x - 1.4, y: 2.3, z: W.POSTE.z - 0.7 }, { r: 1, g: 0.58, b: 0.24 }, 0.42);
  }
  flore.maj(cam.position, cam, dt);
  degat = max(
    vers(
      degat,
      P.vie <= 1 && J.etat === 'jeu' ? 0.34 + 0.1 * sin(J.t * 4) : P.vie === 2 && J.etat === 'jeu' ? 0.1 : 0,
      1.6,
      dt,
    ),
    0,
  );
  flou = vers(flou, P.vivant || J.etat !== 'jeu' ? 0 : 0.7, 2, dt);
  noir = vers(noir, J.gagne && ['jeu', 'fin'].includes(J.etat) ? 0.92 : 0, 2.2, dt);
  const u = img.fin.uniforms;
  u.uT.value = J.t % 100;
  u.uD.value = J.etat === 'menu' || J.etat === 'codex' ? 0 : degat;
  u.uN.value = noir;
  u.uF.value = J.etat === 'menu' || J.etat === 'codex' ? 0 : flou;
  img.rend(scene, cam);
}
let av = performance.now();
function boucle(t) {
  requestAnimationFrame(boucle);
  if (window.__banc) return; // les essais font avancer le temps eux-mêmes
  const ms = t - av;
  av = t;
  const dt = borne(ms / 1000, 0, 0.05);
  lumieres.vide();
  manette(dt);
  if (J.etat === 'jeu') {
    cmd.mx = (T.dr ? 1 : 0) - (T.ga ? 1 : 0) || cmd.mx;
    cmd.mz = (T.av ? 1 : 0) - (T.ar ? 1 : 0) || cmd.mz;
    cmd.course ||= !!T.co;
    cmd.tapi = tapi;
    cmd.scan ||= !!(T.sc || T.sm);
    cmd.leve = () => {
      tapi = false;
    };
    J.avance(dt, cmd);
    affichage(dt);
    cmd.rx = cmd.ry = cmd.mx = cmd.mz = 0;
    cmd.course = false;
    cmd.tir = cmd.scan = false;
  } else if (J.etat === 'menu') {
    J.t += dt;
    J.meute.maj(dt);
    const z = 104,
      x = W.chemin(z) + 0.4 + sin(J.t * 0.1) * 0.5;
    cam.position.set(x, W.hauteur(x, z) + 1.18 + sin(J.t * 0.3) * 0.02, z);
    cam.rotation.set(0.045 + sin(J.t * 0.21) * 0.008, PI - 0.1 + sin(J.t * 0.13) * 0.05, 0);
    J.fus.maj(dt);
  } else if (J.etat === 'codex') J.t += dt;
  else {
    J.fus.maj(0);
  }
  if (J.etat !== 'pause' || saute-- > 0) {
    peinture(dt);
    if (J.etat !== 'pause') {
      qualite(ms, dt);
      sonorise(dt);
    }
  }
}
function sonorise(dt) {
  if (!sons.pret) return;
  const P = J.joueur,
    d = J.danger;
  sons.ecoute(cam);
  sons.regle('tension', J.etat === 'jeu' ? 0.04 + 0.3 * d * d : 0, null, 0.6);
  sons.regle('vent', J.etat === 'codex' ? 0.16 : 0.3, null, 1);
  const dr = abs(cam.position.z - W.riviere(cam.position.x));
  sons.regle('riviere', dr < 60 ? 0.55 : 0, [cam.position.x * 0.6, -0.6, W.riviere(cam.position.x)]);
  const dp = hypot(cam.position.x - W.POSTE.x, cam.position.z - W.POSTE.z);
  sons.regle('poste', J.etat === 'codex' ? 0 : 0.05 * doux(45, 8, dp));
  if (J.etat === 'jeu' && dp < 70 && (tB -= dt) < 0) {
    tB = 2.4;
    sons.joue('bip', { p: { x: W.POSTE.x - 3, y: 4, z: W.POSTE.z }, g: 0.32, ref: 8 });
  }
  if (P.vivant && J.etat === 'jeu' && (d > 0.5 || P.vie === 1) && (coeur -= dt) < 0) {
    coeur = mel(1.05, 0.52, max(d, P.vie === 1 ? 0.6 : 0));
    sons.joue('coeur', { g: mel(0.35, 0.85, d) });
  }
}
let tB = 1;
/* ---------- boutons ---------- */
const lie = (s, f) => {
  $(s).onclick = () => {
    sons
      .demarre()
      .then(() => sons.volume(R.vol))
      .catch(() => {});
    f();
  };
};
lie('#b-jouer', () => {
  reprise = null;
  tapi = false;
  commence();
  verrou();
});
const reprend = () => {
  tapi = false;
  J.douceur = min(2, J.douceur + 0.5);
  const r = reprise ?? { z: 2, f: 5 };
  commence(r.z, r.f, false);
  sons.pause(false);
  verrou();
};
J.reprend = reprend;
J.commence = commence;
lie('#b-reprendre', reprend);
lie('#b-encore', () => {
  if (J.gagne) {
    reprise = null;
    tapi = false;
    commence();
    verrou();
  } else reprend();
});
lie('#b-debut', () => {
  reprise = null;
  tapi = false;
  commence();
  verrou();
});
lie('#b-suite', continuer);
lie('#b-point', reprend);
for (const b of ['#b-menu', '#b-menu2'])
  lie(b, () => {
    sons.pause(false);
    affiche('menu');
  });
lie('#b-retour', () => {
  if (retour === 'pause') sons.pause(true);
  affiche(retour);
});
lie('#b-codex', () => affiche('codex'));
lie('#b-codex2', () => {
  affiche('codex');
  sons.pause(false);
});
if (document.fullscreenEnabled) {
  $('#b-plein').hidden = false;
  $('#b-plein').onclick = async () => {
    try {
      document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen();
    } catch {
      $('#b-plein').hidden = true;
    }
  };
  document.addEventListener('fullscreenchange', () => {
    $('#b-plein').textContent = document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran';
  });
}
for (const [i, k] of [
  ['#r-sens', 'sens'],
  ['#r-vol', 'vol'],
]) {
  $(i).value = R[k];
  $(i).oninput = (e) => {
    R[k] = +e.target.value;
    if (k === 'vol') sons.volume(R.vol);
    garde();
  };
}
$('#r-sous').checked = R.sous;
$('#r-sous').onchange = (e) => {
  R.sous = e.target.checked;
  garde();
};
J.peinture = peinture;
J.rendu = rendu;
J.affiche = affiche;
J.jour = jour;
J.hemi = hemi;
J.cam = cam;
J.lumieres = lumieres;
J.affichage = affichage;
await etape(0.95, 'La lumière');
for (const n of noms) {
  rendu.initTexture(D[n].mat.map);
  rendu.initTexture(D[n].mat.normalMap);
}
rendu.setRenderTarget(img.a);
try {
  await Promise.race([rendu.compileAsync(scene, cam), attends(12000)]);
} catch {
  // sans conséquence : les shaders seront compilés à la première image
}
rendu.setRenderTarget(null);
await etape(1, 'Prêt');
affiche('menu');
peinture(0.016);
peinture(0.016);
noir = 1;
// dans la page Claude du jeu, le point de reprise survit à une mise à jour; ailleurs, claude n'existe pas
const h = window.claude?.hot;
h?.snapshot?.(() => ({ reprise }));
h?.ready?.((d) => {
  if (d?.reprise) {
    reprise = d.reprise;
    $('#b-reprendre').hidden = false;
  }
});
requestAnimationFrame(boucle);
charge.style.opacity = 0;
setTimeout(() => charge.remove(), 950);
window.pret = true;
