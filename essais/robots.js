// Robots d'essai : chacun joue selon une stratégie, pour régler la difficulté.
window.robot = (strat, z0 = 2, f0 = 5, z1 = 999, tmax = 420, douceur = 0) => {
  const J = __jeu,
    W = J.W,
    P = J.joueur,
    h = 1 / 30;
  J.commence(z0, f0, true);
  J.douceur = douceur;
  const k = { rx: 0, ry: 0, mx: 0, mz: 0, course: false, tapi: false, tir: false };
  let t = 0,
    cache = 0,
    tueur = null,
    attend = 0,
    esq = 0,
    coteE = 1,
    bloq = 0,
    zmax = z0;
  const ev = [];
  const p0 = J.perdu;
  J.perdu = (n) => {
    tueur = n;
  };
  let err = null;
  const versP = (x, z) => {
      P.cap = Math.atan2(x - P.x, z - P.z);
    },
    tireSur = (o, haut = 0) => {
      const s = P.cap,
        tg = P.tang;
      P.cap = Math.atan2(o.x - P.x, o.z - P.z);
      const d = Math.hypot(o.x - P.x, o.z - P.z);
      P.tang = haut || Math.max(-0.6, -1.2 / Math.max(d, 1.5));
      P.cam.rotation.set(P.tang, P.cap + Math.PI, 0);
      P.cam.updateMatrixWorld();
      k.tir = true;
      return () => {
        P.cap = s;
        P.tang = tg;
      };
    };
  try {
    while (t < tmax && !tueur && !J.gagne && P.z < z1) {
      t += h;
      k.tir = false;
      k.course = false;
      k.tapi = false;
      k.mz = 1;
      k.mx = 0;
      let cz = P.z + 5,
        cx = W.chemin(cz);
      if (P.z > 418) {
        cx = W.POSTE.x;
        cz = W.POSTE.z;
        if (Math.hypot(cx - P.x, cz - P.z) < 9) {
          cx = J.monde.poste.porte.x;
          cz = J.monde.poste.porte.z;
        }
      }
      let rend = null;
      const M = J.meute,
        att = M.att,
        A = J.famille.A,
        E = J.famille.E,
        C = J.carno.A,
        S = J.spino.A,
        Q = J.quetz.A;
      // « marche » avance tout droit, sans rien faire d'autre
      if (strat === 'course') k.course = true;
      else if (strat === 'tapi') k.tapi = true;
      else if (strat === 'prudent' || strat === 'fusee') {
        const L = M.L.filter((r) => !['fuite', 'curieux'].includes(r.etat)),
          pr = L.reduce((a, r) => (r.dJ < a.dJ ? r : a), { dJ: 99 });
        if (P.z > 60 && P.z < 200) {
          if (att && att.dJ < 8 && P.rech <= 0 && P.fusees > 0 && ['charge'].includes(att.etat)) {
            rend = tireSur({ x: P.x + (att.x - P.x) * 0.5, z: P.z + (att.z - P.z) * 0.5 });
            k.mz = 0;
          } else if (strat === 'prudent' && M.etat !== 'calme' && !att && cache < 30) {
            cache += h;
            k.tapi = true;
            if (P.couv < 0.5) {
              const c = W.chemin(P.z),
                s = P.x >= c ? 1 : -1;
              cx = c + s * 5;
              cz = P.z + 1.5;
            } else {
              k.mz = M.etat === 'traque' ? 1 : pr.dJ < 9 ? 0 : 1;
              cx = P.x + (W.chemin(P.z + 8) - W.chemin(P.z));
              cz = P.z + 8;
            }
          } else if (Q.etat === 'pique') {
            k.tapi = true;
          } else if (M.etat === 'calme') {
            cache = Math.max(0, cache - h * 0.5);
            if (pr.dJ < 14) k.tapi = true;
          }
          for (const g of J.geants)
            if (g.o.visible && Math.hypot(g.x - P.x, g.z - P.z) < 9 && g.z > P.z - 3) {
              k.mz = 0;
            }
        } else if (P.z > 196 && P.z < 224) {
          const zr = W.riviere(P.x);
          if (P.z < zr - 7 && attend < 50 && (S.dJ < 26 || ['attire', 'guette', 'attaque'].includes(S.etat))) {
            attend += h;
            k.mz = 0;
            k.tapi = true;
          }
          if (['attaque'].includes(S.etat) && S.dJ < 9 && P.rech <= 0 && P.fusees > 0) {
            rend = tireSur({ x: P.x + (S.x - P.x) * 0.6, z: P.z + (S.z - P.z) * 0.6 });
          }
          if (S.etat === 'attaque' && P.z > zr - 1) k.course = true;
        } else if (P.z > 240 && P.z < 336) {
          const c = W.CARCASSE,
            s = -Math.sign(c.x - W.chemin(c.z)) || 1;
          if (Math.abs(P.z - c.z) < 26) {
            cx = W.chemin(P.z + 5) + s * 9;
            cz = P.z + 5;
          }
          if (Math.abs(P.z - c.z) < 24) {
            k.tapi = true;
            if (A.etat === 'mange' && A.lv && A.dJ < 20) k.mz = 0;
          }
          if (['poursuit'].includes(A.etat) && P.rech <= 0 && P.fusees > 0 && A.dJ > 5) {
            rend = tireSur({ x: P.x - 14 * s, z: P.z - 16 }, 0.22);
          }
          if (['poursuit', 'mord'].includes(A.etat)) {
            k.course = true;
            k.tapi = false;
          }
          if (E.etat === 'suit') {
            k.tapi = false;
          }
        } else if (P.z > 330) {
          const d = C.dJ;
          if (C.etat === 'charge' && d < 13 && d > 1) {
            const a = Math.atan2(C.x - P.x, C.z - P.z);
            if (esq <= 0) {
              coteE = Math.random() < 0.5 ? 1 : -1;
            }
            esq = 0.5;
            const b = a + (coteE * Math.PI) / 2;
            cx = P.x + Math.sin(b) * 5;
            cz = P.z + Math.cos(b) * 5;
            k.course = true;
          } else esq -= h;
          if (C.etat === 'repere' && P.rech <= 0 && P.fusees > 2 && d < 9)
            rend = tireSur({ x: P.x + (C.x - P.x) * 0.6, z: P.z + (C.z - P.z) * 0.6 });
          if (Q.etat === 'pique' && C.etat !== 'charge') k.tapi = true;
          if (C.etat === 'sonne') k.course = true;
        }
      }
      if (!rend) versP(cx, cz);
      if (P.v < 0.2 && k.mz) {
        bloq += h;
        if (bloq > 1.5) {
          P.cap += (Math.floor(bloq) % 2 ? 1 : -1) * 1.3;
        }
        if (bloq > 14) {
          ev.push('bloqué z' + P.z.toFixed(1) + ' x' + (P.x - W.chemin(P.z)).toFixed(1));
          break;
        }
      } else bloq = Math.max(0, bloq - h * 0.5);
      J.avance(h, k);
      rend?.();
      zmax = Math.max(zmax, P.z);
      if (!isFinite(P.x + P.z + P.y)) throw new Error('NaN joueur');
    }
  } catch (e) {
    err = String(e.stack ?? e).slice(0, 700);
  }
  J.perdu = p0;
  const s = J.stats;
  return {
    ok: !!J.gagne,
    z: +zmax.toFixed(0),
    t: +t.toFixed(0),
    par: tueur,
    rep: s.reperes,
    tirs: s.tirs,
    bl: s.blessures,
    fu: P.fusees,
    vie: P.vie,
    ev,
    err,
    j: J.journal.slice(-14),
  };
};
window.lot = (n, ...a) => {
  const R = [];
  for (let i = 0; i < n; i++) R.push(window.robot(...a));
  return R;
};
