// Modo Raíz (SPEC.md §6 bis).
const test = require("node:test");
const assert = require("node:assert/strict");
const { cargarDatos, cargar, mulberry32 } = require("./util");

cargarDatos();
const S = cargar("js/frase.js", "js/generador.js", "js/raiz.js");
const Z = S.raiz;
const TOTAL = S.raizElementos.length;
const el = (id) => S.raizElementos.find((e) => e.id === id);
const admite = (t) => S.raizGrupos[el(t.raiz).grupo].includes(t.pose);
const frase = (t) => S.frase.construir({ modo: { intencion: "raiz" }, terminos: t });

test("raíz: datos completos y referencias válidas", () => {
  const poses = new Set(S.raizPoses.map((p) => p.id));
  assert.equal(new Set(S.raizElementos.map((e) => e.id)).size, TOTAL, "ids únicos");
  assert.equal(new Set(S.raizElementos.map((e) => frase({ raiz: e.id }))).size, TOTAL, "frases únicas");
  for (const e of S.raizElementos) {
    assert.ok(S.raizGrupos[e.grupo], e.id);
    assert.ok(/^[mf]$/.test(e.genero) && /^[sp]$/.test(e.numero), e.id);
    assert.ok(S.config.raizPesos[e.familia], e.id);
  }
  for (const g of Object.values(S.raizGrupos)) for (const p of g) assert.ok(poses.has(p), p);
  for (const e of S.raizEstilos) assert.ok(S.estilos.some((x) => x.id === e.id), e.id);
  assert.equal(S.raizElementos.filter((e) => e.familia === "tarot").length, 22);
});

test("raíz: frases", () => {
  assert.equal(frase({ raiz: "pantera", pose: "al-acecho", estilo: "tradicional" }), "Una pantera al acecho, en tradicional.");
  assert.equal(frase({ raiz: "arcano-el-ermitano", pose: "de-perfil", estilo: "blackwork" }), "El Ermitaño de perfil, en blackwork.");
  assert.equal(frase({ raiz: "pareja-calavera-y-rosa", pose: "de-frente", estilo: "neotradicional" }),
    "Una calavera de frente con una rosa, en neotradicional.");
  assert.equal(frase({ raiz: "pareja-aguila-y-serpiente", pose: "con-las-alas-abiertas", estilo: "tradicional" }),
    "Un águila con las alas abiertas y una serpiente, en tradicional.");
  assert.equal(frase({ raiz: "dados", pose: "visto-desde-abajo", estilo: "oriental" }), "Unos dados vistos desde abajo, en oriental.");
  assert.equal(frase({ raiz: "ancla", pose: "visto-desde-abajo", estilo: "tradicional" }), "Un ancla vista desde abajo, en tradicional.");
  for (const e of S.raizElementos) for (const p of S.raizGrupos[e.grupo]) {
    const f = frase({ raiz: e.id, pose: p, estilo: "tradicional", zona: "codo" });
    assert.ok(/^[A-ZÁÉÍÓÚ]/.test(f) && !/undefined|null| {2}|con .* con las/.test(f), f);
  }
});

test("raíz: el mazo no repite hasta completar la vuelta y luego baraja", () => {
  const rng = mulberry32(1);
  let mazo = [], previa = null;
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const vistos = new Set();
    for (let i = 1; i <= TOTAL; i++) {
      const r = Z.generar(previa, [], { mazo, soporte: i % 2 ? "piel" : "lienzo" }, rng);
      const t = r.semilla.terminos;
      if (previa) assert.notEqual(t.raiz, previa.terminos.raiz);
      vistos.add(t.raiz);
      assert.equal(vistos.size, i, "repetido: " + t.raiz);
      assert.equal(r.mazo.length, i);
      assert.ok(admite(t), t.raiz + " / " + t.pose);
      assert.equal(!!t.zona, i % 2 === 1);
      ({ mazo } = r);
      previa = r.semilla;
    }
  }
});

test("raíz: bloqueos y chips", () => {
  const rng = mulberry32(2);
  let mazo = [];
  for (let i = 0; i < 3000; i++) {
    const r = Z.generar(null, [], { mazo, soporte: "piel" }, rng);
    mazo = r.mazo;
    const s = r.semilla, ejes = Object.keys(s.terminos);
    const bloq = ejes.filter(() => rng() < 0.4);
    const q = Z.generar(s, bloq, { mazo, soporte: "piel" }, rng);
    for (const e of bloq) assert.equal(q.semilla.terminos[e], s.terminos[e], e);
    assert.ok(admite(q.semilla.terminos));
    if (bloq.includes("raiz")) assert.deepEqual(q.mazo, mazo, "sin carta nueva, el mazo no avanza");
    const eje = ejes[i % ejes.length];
    const c = Z.relanzarEje(s, eje, [], { mazo, soporte: "piel" }, rng).semilla.terminos;
    assert.notEqual(c[eje], s.terminos[eje], eje);
    for (const e of ejes) if (e !== eje && !(eje === "raiz" && e === "pose")) assert.equal(c[e], s.terminos[e], e);
    assert.ok(admite(c));
  }
});

test("raíz: pasar de un modo a otro conserva el estilo bloqueado", () => {
  const rng = mulberry32(3);
  const a = S.generador.generar(null, [], {}, rng);
  const b = Z.generar(a, ["estilo"], { mazo: ["no-existe"] }, rng);
  assert.equal(b.semilla.terminos.estilo, a.terminos.estilo);
  assert.equal(b.mazo.length, 1);
  const c = S.generador.generar(b.semilla, ["estilo"], {}, rng);
  assert.equal(c.terminos.estilo, a.terminos.estilo);
  assert.ok(!c.terminos.raiz && !c.terminos.pose);
});
