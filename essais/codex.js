// Scanne chaque comportement attendu, un par un, et vérifie que le codex apprend le bon fragment.
window.essaiCodex = () => {
  const J = window.__jeu,
    W = J.W,
    P = J.joueur,
    cx = J.codex,
    R = [];
  for (const k in cx.su) cx.su[k] = [];
  const commandes = { rx: 0, ry: 0, mx: 0, mz: 0, course: false, tapi: false, tir: false, scan: true };
  // qui, où dans la vallée, à quelle distance, et le comportement à scanner pour chaque fragment
  const cas = {
    raptor: [() => J.meute.L[0], 140, 9, ['calme', 'va', 'place', 'fuite']],
    trex: [() => J.famille.A, 276, 9, ['mange', 'mange', 'cherche', 'distrait']],
    juvenile: [() => J.famille.E, 276, 9, ['joue', 'suit', 'fuit']],
    carnotaure: [() => J.carno.A, 372, 9, ['rode', 'repere', 'sonne', 'distrait']],
    spinosaure: [() => J.spino.A, 203, 10, ['derive', 'derive', 'attaque', 'recule']],
    quetz: [() => J.quetz.A, 120, 14, ['tourne', 'tourne', 'pique', 'fuite']],
    sauropode: [() => J.troupeau.L[0], 118, 16, ['marche', 'marche', 'panique']],
  };
  for (const n in cas) {
    const [qui, z, d, etats] = cas[n];
    etats.forEach((etat, i) => {
      J.commence(z, 5);
      J.dieu = true; // le joueur ne peut pas être blessé pendant l'essai
      const a = qui();
      J.meute.idee = { x: P.x, z: P.z + 6, t: J.t };
      a.idee = { x: P.x + 3, z: P.z + 9 };
      a.feu = { x: P.x, z: P.z + 9, y: P.y, reste: 9 };
      a.fuit = { x: P.x, z: P.z };
      a.sf = 1;
      J.carno.pr = 9;
      if (n === 'sauropode') J.troupeau.parti = true;
      let t = 0;
      for (let k = 0; k < 90 && !cx.sait(n, i); k++) {
        // la bête est tenue devant le joueur, dans l'état voulu
        const x = P.x + Math.sin(P.cap) * d,
          zz = n === 'spinosaure' ? W.riviere(x) : P.z + Math.cos(P.cap) * d;
        a.x = x;
        a.z = zz;
        if (n === 'quetz') J.quetz.alt = P.y + 5;
        else a.y = W.hauteur(x, zz);
        if (n === 'sauropode') {
          a.pan = etat === 'panique' ? 5 : 0;
          a.k = 1;
        } else {
          a.etat = etat;
          if (etat === 'sonne') a.t = 0.1;
        }
        const v = J.scan.centre({ n, a });
        P.tang = Math.atan2(v.y - P.y - 1.66, Math.hypot(v.x - P.x, v.z - P.z));
        P.cap = Math.atan2(v.x - P.x, v.z - P.z);
        J.avance(1 / 30, commandes);
        J.cam.updateMatrixWorld();
        t += 1 / 30;
      }
      const ok = cx.sait(n, i) ? 'ok   ' : 'ÉCHEC';
      R.push(`${ok} ${n}, fragment ${i + 1}, en scannant « ${etat} » (${t.toFixed(1)} s)`);
    });
  }
  R.push(`${cx.nb} fragments débloqués`);
  return R;
};
