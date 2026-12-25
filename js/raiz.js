// Modo Raíz: elemento, estilo y pose (SPEC.md §6 bis). Puro: sin DOM, con rng inyectable.
//
// Los elementos salen de un mazo: ninguno se repite hasta que hayan salido todos.
// mazo es el arreglo de ids que ya salieron en la vuelta actual.
(function (root) {
  root.SEMILLA = root.SEMILLA || {};
  const S = root.SEMILLA;

  const EJES = ["raiz", "pose", "estilo", "zona"];

  function porId(lista, id) { return lista.find((t) => t.id === id) || null; }

  function elegir(pool, peso, rng) {
    let total = 0;
    for (const t of pool) total += peso(t);
    let x = rng() * total;
    for (const t of pool) { x -= peso(t); if (x < 0) return t; }
    return pool[pool.length - 1] || null;
  }
  const uno = () => 1;

  // Si hay alternativa, evita repetir el término anterior.
  function sin(pool, id) {
    const resto = pool.filter((t) => t.id !== id);
    return resto.length ? resto : pool;
  }

  function posesDe(elemento) { return S.raizGrupos[elemento.grupo]; }

  // Saca una carta. Con la pose bloqueada, solo sirven los elementos que la admiten.
  function sacar(mazo, pose, anterior, rng) {
    const sirven = S.raizElementos.filter((e) => !pose || posesDe(e).includes(pose));
    let salidos = mazo;
    if (salidos.length >= S.raizElementos.length) salidos = []; // vuelta completa: se baraja
    let pool = sirven.filter((e) => !salidos.includes(e.id));
    if (!pool.length) pool = sirven; // la pose bloqueada agotó los suyos: repite sin barajar
    const e = elegir(sin(pool, anterior), (t) => S.config.raizPesos[t.familia] || 1, rng);
    return { e, mazo: salidos.includes(e.id) ? salidos : salidos.concat(e.id) };
  }

  // previa: semilla actual (o null). bloqueos: ejes bloqueados.
  // ajustes: soporte, mazo, ahora y soloEje. Devuelve { semilla, mazo }.
  function generar(previa, bloqueos, ajustes, rng) {
    const a = ajustes || {};
    const prev = (previa && previa.terminos) || {};
    const bloq = new Set(bloqueos || []);
    // Conserva lo bloqueado y, al tocar un chip, todo lo demás.
    const queda = (eje) => prev[eje] != null && (bloq.has(eje) || (!!a.soloEje && a.soloEje !== eje));
    const conocidos = new Set(S.raizElementos.map((e) => e.id));
    let mazo = [...new Set(a.mazo || [])].filter((id) => conocidos.has(id));

    const terminos = {};
    let elemento = queda("raiz") ? porId(S.raizElementos, prev.raiz) : null;
    if (!elemento) {
      const pose = bloq.has("pose") && porId(S.raizPoses, prev.pose) ? prev.pose : null;
      const r = sacar(mazo, pose, prev.raiz, rng);
      elemento = r.e;
      mazo = r.mazo;
    }
    terminos.raiz = elemento.id;

    const poses = posesDe(elemento).map((id) => porId(S.raizPoses, id));
    terminos.pose = queda("pose") && (bloq.has("pose") || posesDe(elemento).includes(prev.pose))
      ? prev.pose
      : elegir(sin(poses, prev.pose), uno, rng).id;

    terminos.estilo = queda("estilo") ? prev.estilo
      : elegir(a.soloEje === "estilo" ? sin(S.raizEstilos, prev.estilo) : S.raizEstilos, (t) => t.peso || 1, rng).id;

    if (queda("zona")) terminos.zona = prev.zona;
    else if (a.soporte === "piel") terminos.zona = elegir(sin(S.zonas, prev.zona), uno, rng).id;

    const ahora = a.ahora != null ? a.ahora : Date.now();
    return {
      semilla: {
        id: ahora.toString(36) + "-" + Math.floor(rng() * 1e9).toString(36),
        fecha: new Date(ahora).toISOString(),
        modo: { soporte: a.soporte === "piel" ? "piel" : "lienzo", intencion: "raiz", nivel: null, densidad: null, elementos: null },
        terminos,
      },
      mazo,
    };
  }

  function relanzarEje(semilla, eje, bloqueos, ajustes, rng) {
    return generar(semilla, bloqueos, Object.assign({}, ajustes, { soloEje: eje }), rng);
  }

  S.raiz = { EJES, generar, relanzarEje };
})(typeof window !== "undefined" ? window : globalThis);
