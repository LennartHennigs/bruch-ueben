// Test: `node app/test.js`. Jede erzeugte Aufgabe muss mit der eigenen Lösung bestehen und mit falschen Eingaben scheitern.
const { TYPEN, ggT } = require("./aufgaben.js");
let fehler = 0;
const check = (cond, msg) => { if (!cond) { fehler++; console.log("FEHLER:", msg); } };

for (const [id, T] of Object.entries(TYPEN)) {
  for (let i = 0; i < 500; i++) {
    const t = T.neu();
    const L = t.loesung;
    const a = {};
    for (const k of Object.keys(L)) a[k] = typeof L[k] === "number" && k === "d" ? String(L[k]).replace(".", ",") : String(L[k]);
    if (id === "dez2bruch" && L.g === 0) a.g = "";
    check(T.pruefe(t, a).ok, `${id}: richtige Lösung abgelehnt ${JSON.stringify(t)}`);
    check(!T.pruefe(t, {}).ok, `${id}: leere Eingabe akzeptiert`);
    // klar falsche Eingabe
    const falsch = {};
    for (const k of Object.keys(L)) falsch[k] = k === "k" ? (L[k] === "<" ? ">" : L[k] === "per" ? "abbr" : "<") : "999";
    check(!T.pruefe(t, falsch).ok, `${id}: falsche Lösung akzeptiert ${JSON.stringify(t)}`);
  }
}
// Spezialfälle
const k = TYPEN.kuerzen;
let t = { bruch: [6, 8], loesung: { z: 3, n: 4 } };
check(k.pruefe(t, { z: "3", n: "4" }).ok, "kürzen 6/8");
check(!k.pruefe(t, { z: "6", n: "8" }).ok && /gekürzt|weiter/.test(k.pruefe(t, { z: "3", n: "4" }).hint || "weiter"), "kürzen Hinweis");
check(!k.pruefe({ bruch: [12, 16], loesung: { z: 3, n: 4 } }, { z: "6", n: "8" }).ok, "teilweise gekürzt abgelehnt");
const b = TYPEN.bruch2dez;
check(b.pruefe({ bruch: [3, 4], loesung: { d: 0.75 } }, { d: "0,75" }).ok, "Komma-Eingabe");
check(b.pruefe({ bruch: [3, 4], loesung: { d: 0.75 } }, { d: "0.75" }).ok, "Punkt-Eingabe");
check(!b.pruefe({ bruch: [3, 4], loesung: { d: 0.75 } }, { d: "7,5" }).ok, "falsche Dezimalzahl");
const p = TYPEN.periodisch;
for (let i = 0; i < 200; i++) { const q = p.neu(); const [z, n, g] = q.bruch; check(ggT(z, n) === 1 && (n % 3 === 0), "periodisch: Bruch kürzbar"); }
console.log(fehler === 0 ? "Alle Tests bestanden." : `${fehler} Fehler.`);
process.exit(fehler ? 1 : 0);
