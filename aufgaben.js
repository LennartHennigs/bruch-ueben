// Aufgaben-Generatoren und Prüfungen für die Bruch-Übungs-App.
// Reine Logik ohne DOM, damit sie mit `node app/test.js` getestet werden kann.
(function (root) {
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[ri(0, arr.length - 1)];
  const ggT = (a, b) => (b ? ggT(b, a % b) : Math.abs(a));
  const kgV = (a, b) => (a / ggT(a, b)) * b;
  const num = (s) => {
    if (s === undefined || s === null) return NaN;
    const t = String(s).trim().replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  };
  const int = (s) => {
    const n = num(s);
    return Number.isInteger(n) ? n : NaN;
  };
  const eq = (a, b) => Math.abs(a - b) < 1e-9;

  // Aufgabe: { typ, text, anzeige: [{bruch:[z,n,ganze?]}|{text}], felder: [{id,label}], knoepfe?: [...], loesung }
  const TYPEN = {
    erweitern: {
      name: "Erweitern",
      neu() {
        const n = pick([2, 3, 4, 5, 6, 8, 10]);
        const z = ri(1, n - 1);
        const k = pick([2, 3, 4, 5, 6, 10]);
        return {
          text: `Erweitere mit ${k}.`,
          bruch: [z, n],
          felder: [{ id: "z", label: "Zähler" }, { id: "n", label: "Nenner" }],
          loesung: { z: z * k, n: n * k },
        };
      },
      pruefe(t, a) {
        const z = int(a.z), n = int(a.n);
        if (isNaN(z) || isNaN(n)) return { ok: false, hint: "Trage in beide Felder eine ganze Zahl ein." };
        if (z === t.loesung.z && n === t.loesung.n) return { ok: true };
        if (n === t.loesung.n) return { ok: false, hint: "Der Nenner stimmt. Multipliziere auch den Zähler mit derselben Zahl." };
        return { ok: false, hint: "Beim Erweitern multiplizierst du Zähler und Nenner mit derselben Zahl." };
      },
    },
    kuerzen: {
      name: "Kürzen",
      neu() {
        const [z0, n0] = pick([[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5], [5, 6], [3, 8], [5, 8], [7, 10], [7, 12], [4, 9], [5, 7]]);
        const k = pick([2, 3, 4, 5, 6, 8, 9]);
        return {
          text: "Kürze vollständig.",
          bruch: [z0 * k, n0 * k],
          felder: [{ id: "z", label: "Zähler" }, { id: "n", label: "Nenner" }],
          loesung: { z: z0, n: n0 },
        };
      },
      pruefe(t, a) {
        const z = int(a.z), n = int(a.n);
        if (isNaN(z) || isNaN(n) || n === 0) return { ok: false, hint: "Trage in beide Felder eine ganze Zahl ein." };
        if (z === t.loesung.z && n === t.loesung.n) return { ok: true };
        const [oz, on] = t.bruch;
        if (z * on === n * oz) {
          const g = ggT(z, n);
          return { ok: false, hint: `Der Wert stimmt, aber es geht noch weiter: Zähler und Nenner sind noch durch ${g} teilbar.` };
        }
        return { ok: false, hint: "Beim Kürzen teilst du Zähler und Nenner durch dieselbe Zahl. Finde eine Zahl, durch die beide teilbar sind." };
      },
    },
    nenner: {
      name: "Gleicher Nenner",
      neu() {
        const dens = [2, 3, 4, 5, 6, 8, 10, 12];
        let n1, n2;
        do { n1 = pick(dens); n2 = pick(dens); } while (n1 === n2 || kgV(n1, n2) > 24 || kgV(n1, n2) === Math.max(n1, n2) && ri(0, 1));
        const z1 = ri(1, n1 - 1), z2 = ri(1, n2 - 1);
        const h = kgV(n1, n2);
        return {
          text: "Bringe beide Brüche auf den kleinsten gemeinsamen Nenner.",
          bruch: [z1, n1], bruch2: [z2, n2],
          felder: [{ id: "z1", label: "Zähler 1" }, { id: "n1", label: "Nenner 1" }, { id: "z2", label: "Zähler 2" }, { id: "n2", label: "Nenner 2" }],
          loesung: { z1: z1 * (h / n1), n1: h, z2: z2 * (h / n2), n2: h },
        };
      },
      pruefe(t, a) {
        const v = ["z1", "n1", "z2", "n2"].map((k) => int(a[k]));
        if (v.some(isNaN)) return { ok: false, hint: "Trage in alle vier Felder eine ganze Zahl ein." };
        const [z1, n1, z2, n2] = v;
        const L = t.loesung;
        if (z1 === L.z1 && n1 === L.n1 && z2 === L.z2 && n2 === L.n2) return { ok: true };
        const [oz1, on1] = t.bruch, [oz2, on2] = t.bruch2;
        if (n1 !== n2) return { ok: false, hint: "Die Nenner müssen gleich sein. Suche eine Zahl, die in beiden Einmaleins-Reihen vorkommt." };
        if (z1 * on1 !== n1 * oz1 || z2 * on2 !== n2 * oz2) return { ok: false, hint: "Beim Erweitern multiplizierst du Zähler und Nenner mit derselben Zahl." };
        return { ok: false, hint: `Das geht mit einem kleineren Nenner. Gesucht ist das kgV von ${on1} und ${on2}.` };
      },
    },
    bruch2dez: {
      name: "Bruch als Dezimalzahl",
      neu() {
        const n = pick([2, 4, 5, 8, 10, 20, 25, 50]);
        const z = ri(1, n - 1);
        const g = pick([0, 0, 1, 2]);
        const wert = g + z / n;
        return {
          text: "Schreibe als Dezimalzahl.",
          bruch: [z, n, g || undefined],
          felder: [{ id: "d", label: "Dezimalzahl", dez: true }],
          loesung: { d: wert },
        };
      },
      pruefe(t, a) {
        const d = num(a.d);
        if (isNaN(d)) return { ok: false, hint: "Schreibe eine Zahl mit Komma, zum Beispiel 0,75." };
        if (eq(d, t.loesung.d)) return { ok: true };
        const [z, n] = t.bruch;
        return { ok: false, hint: `Rechne ${z} : ${n} (schriftliche Division). Oder erweitere auf den Nenner 10, 100 oder 1000.` };
      },
    },
    dez2bruch: {
      name: "Dezimalzahl als Bruch",
      neu() {
        const n = pick([2, 4, 5, 8, 10, 20, 25, 50]);
        const z = ri(1, n - 1);
        if (ggT(z, n) > 1) return TYPEN.dez2bruch.neu();
        const g = pick([0, 0, 1, 2]);
        const wert = g + z / n;
        return {
          text: "Schreibe als vollständig gekürzten Bruch (bei Zahlen über 1 mit Ganzen).",
          dez: String(wert).replace(".", ","),
          felder: [{ id: "g", label: "Ganze (leer lassen, wenn 0)" }, { id: "z", label: "Zähler" }, { id: "n", label: "Nenner" }],
          loesung: { g, z, n },
        };
      },
      pruefe(t, a) {
        const g = (a.g || "").trim() === "" ? 0 : int(a.g);
        const z = int(a.z), n = int(a.n);
        if (isNaN(g) || isNaN(z) || isNaN(n) || n === 0) return { ok: false, hint: "Trage Zähler und Nenner als ganze Zahlen ein." };
        const L = t.loesung;
        if (g === L.g && z === L.z && n === L.n) return { ok: true };
        const wert = L.g + L.z / L.n;
        if (eq(g + z / n, wert)) return { ok: false, hint: `Der Wert stimmt, aber der Bruch ist noch nicht vollständig gekürzt (Zähler und Nenner durch ${ggT(z, n)} teilbar).` };
        return { ok: false, hint: "Die Stellen hinter dem Komma sind Zehntel, Hundertstel, Tausendstel. Schreibe zuerst einen Bruch mit Nenner 10, 100 oder 1000 und kürze dann." };
      },
    },
    periodisch: {
      name: "Periodisch oder nicht?",
      neu() {
        const n = pick([3, 6, 9, 12]);
        let z;
        do { z = ri(1, n - 1); } while (ggT(z, n) > 1);
        const g = pick([0, 0, 1, 2]);
        const stellen = String(Math.floor(((z / n) * 1000) + 1e-9)).padStart(3, "0");
        return {
          text: "Schreibe die ersten 3 Stellen hinter dem Komma (abschneiden, nicht runden) und wähle, ob die Dezimalzahl abbricht oder sich wiederholt.",
          bruch: [z, n, g || undefined],
          felder: [{ id: "d", label: "Dezimalzahl mit 3 Nachkommastellen", dez: true }],
          knoepfe: [{ id: "abbr", label: "bricht ab" }, { id: "per", label: "ist periodisch" }],
          loesung: { d: g + Number(stellen) / 1000, k: "per" },
        };
      },
      pruefe(t, a) {
        const d = num(a.d);
        if (isNaN(d)) return { ok: false, hint: "Schreibe eine Zahl mit Komma, zum Beispiel 0,333." };
        if (!a.k) return { ok: false, hint: "Wähle noch: bricht ab oder ist periodisch." };
        const dOk = eq(d, t.loesung.d), kOk = a.k === t.loesung.k;
        if (dOk && kOk) return { ok: true };
        if (dOk) return { ok: false, hint: "Die Stellen stimmen. Dividiere weiter: Wenn sich ein Rest wiederholt, ist die Zahl periodisch." };
        return { ok: false, hint: "Dividiere Zähler durch Nenner mit schriftlicher Division und schreibe die ersten 3 Stellen auf." };
      },
    },
    vergleichen: {
      name: "Brüche vergleichen",
      neu() {
        const dens = [2, 3, 4, 5, 6, 8, 10, 12];
        let n1, n2, z1, z2;
        do {
          n1 = pick(dens); n2 = pick(dens);
          z1 = ri(1, n1 - 1); z2 = ri(1, n2 - 1);
        } while (n1 === n2 && z1 === z2 && ri(0, 3) > 0);
        const w = z1 * n2 - z2 * n1;
        return {
          text: "Setze <, = oder > ein.",
          bruch: [z1, n1], bruch2: [z2, n2],
          felder: [],
          knoepfe: [{ id: "<", label: "<" }, { id: "=", label: "=" }, { id: ">", label: ">" }],
          loesung: { k: w < 0 ? "<" : w > 0 ? ">" : "=" },
        };
      },
      pruefe(t, a) {
        if (!a.k) return { ok: false, hint: "Wähle eines der Zeichen." };
        if (a.k === t.loesung.k) return { ok: true };
        const [z1, n1] = t.bruch, [z2, n2] = t.bruch2;
        const h = kgV(n1, n2);
        return { ok: false, hint: `Mache beide gleichnamig: ${z1 * (h / n1)}/${h} und ${z2 * (h / n2)}/${h}. Dann vergleichst du nur die Zähler.` };
      },
    },
  };

  // Prozent-Einmaleins: einfache Brüche aus dem Kopf (Bruch <-> Prozent <-> Dezimal). Wird von der App per Karteikasten (Leitner) gesteuert.
  const KARTEN = [
    [1, 2, 1], [1, 4, 1], [3, 4, 1],
    [1, 10, 2], [1, 5, 2], [2, 5, 2], [3, 5, 2], [4, 5, 2], [3, 10, 2], [7, 10, 2], [9, 10, 2],
    [1, 3, 3], [2, 3, 3],
    [1, 8, 4], [3, 8, 4], [5, 8, 4], [7, 8, 4],
    [1, 20, 5], [1, 25, 5], [1, 50, 5],
  ].map(([z, n, stufe]) => ({ z, n, stufe, key: `${z}/${n}` }));
  const HINT = {
    2: "Die Hälfte von 100 % sind 50 %.", 4: "Ein Viertel sind 25 % (wie 25 Cent von 1 Euro), 3 Viertel sind 75 %.",
    5: "Ein Fünftel sind 20 %, denn 5 Fünftel ergeben 100 %.", 10: "Ein Zehntel sind 10 %.",
    3: "Ein Drittel sind etwa 33 %, denn 3 Drittel ergeben 100 %.", 8: "Ein Achtel sind 12,5 % (ein halbes Viertel).",
    20: "Ein Zwanzigstel sind 5 %.", 25: "Ein Fünfundzwanzigstel sind 4 %.", 50: "Ein Fünfzigstel sind 2 %.",
  };
  const pnum = (s) => num(String(s === undefined ? "" : s).replace("%", ""));
  const RICHT = ["b2p", "p2b", "b2d", "d2p", "gem"];
  TYPEN.einmaleins = {
    name: "Prozent-Einmaleins",
    eigen: true, // von der App separat angeboten
    KARTEN,
    richtungen(k) { return RICHT.filter((r) => !(k.n === 3 && r === "d2p")); },
    neu(opt = {}) {
      const k = opt.karte || pick(KARTEN);
      const r = opt.richtung || pick(TYPEN.einmaleins.richtungen(k));
      const dritt = k.n === 3, w = k.z / k.n, p = w * 100;
      const dezTxt = String(+w.toFixed(4)).replace(".", ",");
      const t = { karte: k.key, richtung: r, bruch: [k.z, k.n], felder: [], loesung: {} };
      if (r === "b2p") { t.text = "Wie viel Prozent sind das?"; t.felder = [{ id: "p", label: "Prozent", dez: true }]; t.loesung = { p }; }
      else if (r === "gem") {
        const g = pick([1, 2, 3]);
        t.text = "Das ist eine Zahl über 1. Wie viel Prozent ist der Bruchteil?"; t.bruch = [k.z, k.n, g];
        t.felder = [{ id: "p", label: "Prozent des Bruchteils", dez: true }]; t.loesung = { p };
      }
      else if (r === "p2b") { t.text = "Schreibe als Bruch (vollständig gekürzt)."; delete t.bruch; t.dez = dritt ? "33⅓ %" : `${String(p).replace(".", ",")} %`; t.felder = [{ id: "z", label: "Zähler" }, { id: "n", label: "Nenner" }]; t.loesung = { z: k.z, n: k.n }; }
      else if (r === "b2d") { t.text = dritt ? "Schreibe als Dezimalzahl (3 Nachkommastellen)." : "Schreibe als Dezimalzahl."; t.felder = [{ id: "d", label: "Dezimalzahl", dez: true }]; t.loesung = { d: w }; }
      else { t.text = "Wie viel Prozent sind das?"; delete t.bruch; t.dez = dezTxt; t.felder = [{ id: "p", label: "Prozent", dez: true }]; t.loesung = { p }; }
      t.hint = HINT[k.n];
      return t;
    },
    pruefe(t, a) {
      const [z0, n0] = [Number(t.karte.split("/")[0]), Number(t.karte.split("/")[1])];
      const dritt = n0 === 3;
      if (t.richtung === "p2b") {
        const z = int(a.z), n = int(a.n);
        if (isNaN(z) || isNaN(n) || n === 0) return { ok: false, hint: "Trage Zähler und Nenner als ganze Zahlen ein." };
        if (z === z0 && n === n0) return { ok: true };
        if (z * n0 === n * z0) return { ok: false, hint: `Der Wert stimmt, kürze noch weiter (Zähler und Nenner durch ${ggT(z, n)}).` };
        return { ok: false, hint: t.hint };
      }
      if (t.richtung === "b2d") {
        const d = num(a.d);
        if (isNaN(d)) return { ok: false, hint: "Schreibe eine Zahl mit Komma, zum Beispiel 0,75." };
        if (Math.abs(d - z0 / n0) < (dritt ? 0.004 : 1e-9)) return { ok: true };
        return { ok: false, hint: t.hint };
      }
      const p = pnum(a.p);
      if (isNaN(p)) return { ok: false, hint: "Schreibe die Prozentzahl, zum Beispiel 75." };
      if (Math.abs(p - (z0 / n0) * 100) <= (dritt ? 0.8 : 1e-6)) return { ok: true };
      return { ok: false, hint: t.hint };
    },
  };

  const api = { TYPEN, KARTEN, ggT, kgV, num, int };
  if (typeof module !== "undefined") module.exports = api;
  else root.Aufgaben = api;
})(typeof window !== "undefined" ? window : globalThis);
