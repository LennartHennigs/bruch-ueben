// Oberfläche. Fortschritt nur lokal im Browser (localStorage), keine Daten verlassen das Gerät,
// außer die Eltern teilen die erzeugte Auswertung selbst.
(function () {
  const { TYPEN, KARTEN } = window.Aufgaben;
  const $ = (id) => document.getElementById(id);
  const KEY = "brueche-ueben-v2";
  const INTERVALL = [0, 1, 2, 4, 8, 16]; // Tage bis zur nächsten Wiederholung je Box 1..5
  const NEU_PRO_TAG = 3;
  // Kein hartes Zeitlimit. Nach PAUSE_MIN Minuten aktivem Üben kommt ein freundlicher Hinweis (zwischen zwei Aufgaben).
  // Einstellbar über die Adresse: ?pause=20 (Minuten), ?pause=0 schaltet den Hinweis aus.
  const PARAMS = new URLSearchParams(location.search);
  const PAUSE_MIN = PARAMS.has("pause") ? Math.max(0, parseFloat(PARAMS.get("pause")) || 0) : 15;
  const NACHLAUF_MIN = 10; // danach höchstens alle 10 weiteren Minuten

  const TAGESZIEL = 10; // Aufgaben pro Tag; zählt das Machen, nicht das Richtigsein
  let stand = { typen: {}, fehl: {}, karten: {}, tage: {}, score: {}, pausen: {}, neu: { datum: "", n: 0 }, log: [] };
  try { stand = Object.assign(stand, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* leer starten */ }
  const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify(stand)); } catch (e) { /* privater Modus */ } };

  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const plusTage = (datum, n) => { const d = new Date(datum + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const median = (a) => { if (!a || !a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

  let sitzungMs = 0, naechsterHinweis = PAUSE_MIN * 60000;
  let modus = null, aufgabe = null, knopf = null, reihe = 0, wiederholen = [], gezaehlt = false, startZeit = 0, letzteAktion = 0, letzteKarte = null;
  const fehlerHeute = new Set();

  function aktiv() { // Nur Zeit zwischen Aktionen zählen (max. 90 s je Schritt), so zählt Pausieren nicht mit.
    const jetzt = Date.now();
    if (letzteAktion) { const dt = Math.min(jetzt - letzteAktion, 90000); stand.tage[heute()] = (stand.tage[heute()] || 0) + dt; sitzungMs += dt; }
    letzteAktion = jetzt;
  }

  function bruchHtml(b) {
    const [z, n, g] = b;
    return `${g ? `<span class="ganze">${g}</span>` : ""}<span class="bruch"><span>${z}</span><span>${n}</span></span>`;
  }

  // ---------- Karteikasten Prozent-Einmaleins
  function faelligeKarten() {
    const t = heute();
    return KARTEN.filter((k) => stand.karten[k.key] && stand.karten[k.key].faellig <= t);
  }
  function neueKarten() {
    if (stand.neu.datum !== heute()) stand.neu = { datum: heute(), n: 0 };
    return Math.min(NEU_PRO_TAG - stand.neu.n, KARTEN.filter((k) => !stand.karten[k.key]).length);
  }
  function naechsteKarte() {
    const due = faelligeKarten().filter((k) => k.key !== letzteKarte);
    const pool = due.length ? due : faelligeKarten();
    if (pool.length) {
      const tiefste = Math.min(...pool.map((k) => stand.karten[k.key].box));
      const kand = pool.filter((k) => stand.karten[k.key].box === tiefste);
      return kand[Math.floor(Math.random() * kand.length)];
    }
    if (neueKarten() > 0) { stand.neu.n++; return KARTEN.find((k) => !stand.karten[k.key]); }
    return null;
  }
  function kartenErgebnis(key, ok, ms) {
    const c = stand.karten[key] || (stand.karten[key] = { box: 0, ok: 0, fehl: 0, faellig: heute(), ms: [] });
    if (ok) {
      c.ok++;
      if (ms) c.ms = [...c.ms, Math.min(ms, 60000)].slice(-5);
      c.box = fehlerHeute.has(key) ? 1 : Math.min(Math.max(c.box, 1) + 1, 5); // neue Karte: 0 -> 2
      fehlerHeute.delete(key);
      c.faellig = plusTage(heute(), INTERVALL[c.box]);
    } else {
      c.fehl++; c.box = 1; fehlerHeute.add(key);
      c.faellig = heute(); // kommt noch heute wieder, in anderer Richtung
    }
  }
  const fakt = (key) => {
    const [z, n] = key.split("/").map(Number), w = z / n;
    return n === 3 ? `${z}/${n} ≈ ${Math.round(w * 100)} % ≈ 0,${z === 1 ? "333" : "667"}…` : `${z}/${n} = ${String(+(w * 100).toFixed(1)).replace(".", ",")} % = ${String(+w.toFixed(4)).replace(".", ",")}`;
  };

  // ---------- Tagesscore und kleine Belohnungen (nur Gewinne, nichts geht verloren)
  const diffTage = (a, b) => Math.round((new Date(a + "T12:00:00") - new Date(b + "T12:00:00")) / 86400000);
  function serie() { // Tage mit erreichtem Ziel; ein freier Tag in Folge unterbricht nicht
    const tage = Object.keys(stand.score).filter((d) => stand.score[d].n >= TAGESZIEL).sort();
    let s = 0, prev = null;
    for (let i = tage.length - 1; i >= 0; i--) {
      if (prev === null) { if (diffTage(heute(), tage[i]) > 2) break; s = 1; }
      else if (diffTage(prev, tage[i]) <= 2) s++; else break;
      prev = tage[i];
    }
    return s;
  }
  function abzeichen() {
    const sicher = (k, b) => stand.karten[k] && stand.karten[k].box >= b;
    const richtig = Object.values(stand.score).reduce((a, s) => a + s.ok, 0);
    const zieltage = Object.values(stand.score).filter((s) => s.n >= TAGESZIEL).length;
    const liste = [
      [richtig >= 1, "Erste richtige Aufgabe"], [richtig >= 50, "50 richtige Aufgaben"], [richtig >= 100, "100 richtige Aufgaben"],
      [zieltage >= 1, "Tagesziel geschafft"], [zieltage >= 3, "3 Tage Ziel"], [zieltage >= 5, "5 Tage Ziel"],
      [sicher("1/2", 3) && sicher("1/4", 3) && sicher("3/4", 3), "Halbe und Viertel sitzen"],
      [sicher("1/3", 3) && sicher("2/3", 3), "Drittel sitzen"],
      [KARTEN.filter((k) => sicher(k.key, 4)).length >= 10, "10 Karten sicher"],
    ];
    return liste.filter((x) => x[0]).map((x) => x[1]);
  }
  function scoreKarte() {
    const sc = stand.score[heute()] || { n: 0, ok: 0 };
    const sicher = KARTEN.filter((k) => stand.karten[k.key] && stand.karten[k.key].box >= 4).length;
    let kette = "";
    for (let i = 13; i >= 0; i--) {
      const d = plusTage(heute(), -i), s = stand.score[d];
      kette += s && s.n >= TAGESZIEL ? "★" : s && s.n ? "☆" : "·";
    }
    const sr = serie(), ab = abzeichen();
    const el = $("score");
    el.textContent = "";
    const zeile = (html) => { const d = document.createElement("div"); d.className = "zeile"; d.innerHTML = html; el.appendChild(d); };
    zeile(`<strong>Heute</strong>: ${sc.n} Aufgaben, ${sc.ok} richtig`);
    zeile(`<div class="balken"><span style="width:${Math.min(100, Math.round(100 * sc.n / TAGESZIEL))}%"></span></div><small>Tagesziel: ${TAGESZIEL} Aufgaben ${sc.n >= TAGESZIEL ? "★ geschafft!" : ""}</small>`);
    zeile(`<small>Meine Sternenkette (14 Tage): <span class="kette">${kette}</span>${sr > 1 ? ` · Serie: ${sr} Tage` : ""}</small>`);
    zeile(`<small>Prozent-Einmaleins: <strong>${sicher}</strong> von ${KARTEN.length} Karten sicher</small>`);
    if (ab.length) zeile(`<small>Abzeichen: ${ab.map((x) => `<span class="chip">${x}</span>`).join(" ")}</small>`);
  }

  // ---------- Menü
  function menue() {
    scoreKarte(); $("menuHinweis").hidden = !$("menuHinweis").textContent || $("menuHinweis").hidden;
    const m = $("menu");
    m.innerHTML = "";
    const knopfMit = (cls, titel, klein, fn, aus) => {
      const b = document.createElement("button");
      b.className = cls; b.disabled = !!aus;
      b.innerHTML = `<span>${titel}</span><small>${klein}</small>`;
      b.onclick = fn; m.appendChild(b);
    };
    const f = faelligeKarten().length, nk = neueKarten();
    knopfMit("typ voll", "Prozent-Einmaleins (täglich 2 Minuten)", f + nk ? `${f} fällig · ${nk} neu` : "heute geschafft ★", () => start("einmaleins"), !(f + nk));
    knopfMit("typ", "Alles gemischt", "", () => start("gemischt"));
    const offen = Object.entries(stand.fehl).filter(([, n]) => n > 0);
    knopfMit("typ", "Meine Fehler üben", offen.length ? `${offen.length} Thema${offen.length > 1 ? "en" : ""}` : "keine offenen Fehler", () => start("fehler"), !offen.length);
    for (const [id, T] of Object.entries(TYPEN)) {
      if (T.eigen) continue;
      const s = stand.typen[id] || { ok: 0, ges: 0 };
      knopfMit("typ", T.name, s.ges ? `${s.ok} von ${s.ges} richtig` : "neu", () => start(id));
    }
  }

  function start(m) {
    modus = m; reihe = 0; wiederholen = []; letzteKarte = null; letzteAktion = 0; sitzungMs = 0; naechsterHinweis = PAUSE_MIN * 60000; aktiv();
    $("start").hidden = true; $("uebung").hidden = false;
    $("fussnote").textContent = "Dein Fortschritt bleibt nur auf diesem Gerät gespeichert.";
    sterne(); naechste();
  }
  function sterne() { $("sterne").textContent = "★".repeat(Math.min(reihe, 5)) + "☆".repeat(Math.max(0, 5 - reihe)); }
  const typenOhneEigen = () => Object.keys(TYPEN).filter((k) => !TYPEN[k].eigen);

  function fertig(text) {
    aufgabe = null;
    $("text").textContent = text; $("anzeige").innerHTML = ""; $("felder").innerHTML = ""; $("knoepfe").innerHTML = "";
    $("rueck").hidden = true; $("weiter").hidden = true; $("pruefen").hidden = true;
    speichern();
  }

  function pauseHinweis() {
    const p = stand.pausen[heute()] || (stand.pausen[heute()] = { hinweis: 0, pause: 0 });
    p.hinweis++; speichern();
    $("pauseMin").textContent = Math.round(sitzungMs / 60000);
    $("pause").hidden = false;
    $("pauseMachen").focus();
    $("pauseMachen").onclick = () => { p.pause++; $("pause").hidden = true; speichern(); $("zurueck").click(); const m = $("menuHinweis"); m.textContent = "Gute Pause! Komm gern später wieder. ☺"; m.hidden = false; };
    $("pauseWeiter").onclick = () => { $("pause").hidden = true; naechsterHinweis = sitzungMs + NACHLAUF_MIN * 60000; naechste(); };
  }

  function naechste() {
    if (PAUSE_MIN > 0 && sitzungMs >= naechsterHinweis && $("pause").hidden) { pauseHinweis(); return; }
    let id, opt = {};
    if (modus === "einmaleins") {
      const k = naechsteKarte();
      if (!k) { fertig("Für heute geschafft. Bis morgen! ★"); return; }
      letzteKarte = k.key; id = "einmaleins";
      const c = stand.karten[k.key], rs = TYPEN.einmaleins.richtungen(k).filter((r) => !c || r !== c.richt);
      opt = { karte: k, richtung: rs[Math.floor(Math.random() * rs.length)] };
    } else if (modus === "fehler") {
      const offen = Object.keys(stand.fehl).filter((t) => stand.fehl[t] > 0 && TYPEN[t] && !TYPEN[t].eigen);
      if (!offen.length) { fertig("Keine offenen Fehler mehr. Gut gemacht! ★"); return; }
      id = offen[Math.floor(Math.random() * offen.length)];
    } else {
      const ids = typenOhneEigen();
      id = modus === "gemischt" ? ids[Math.floor(Math.random() * ids.length)] : modus;
      if (wiederholen.length && Math.random() < 0.5) id = wiederholen.shift();
    }
    aufgabe = { id, ...TYPEN[id].neu(opt) };
    knopf = null; gezaehlt = false; startZeit = Date.now();
    $("text").textContent = aufgabe.text;
    let a = "";
    if (aufgabe.dez) a = `<span>${aufgabe.dez}</span>`;
    if (aufgabe.bruch) a += bruchHtml(aufgabe.bruch);
    if (aufgabe.bruch2) a += `<span>${aufgabe.id === "vergleichen" ? "?" : "und"}</span>` + bruchHtml(aufgabe.bruch2);
    $("anzeige").innerHTML = a;
    $("felder").innerHTML = aufgabe.felder.map((f) =>
      `<label>${f.label}<input id="f_${f.id}" class="${f.dez || f.label.length > 12 ? "breit" : ""}" inputmode="${f.dez ? "decimal" : "numeric"}" autocomplete="off"></label>`).join("");
    $("knoepfe").innerHTML = (aufgabe.knoepfe || []).map((k) => `<button data-k="${k.id}">${k.label}</button>`).join("");
    $("knoepfe").querySelectorAll("button").forEach((b) => b.onclick = () => {
      knopf = b.dataset.k;
      $("knoepfe").querySelectorAll("button").forEach((x) => x.classList.toggle("an", x === b));
    });
    $("rueck").hidden = true; $("weiter").hidden = true; $("pruefen").hidden = false;
    const f = $("felder").querySelector("input");
    if (f) f.focus();
  }

  function logge(ok) {
    stand.log.push({ d: heute(), typ: aufgabe.id, k: aufgabe.karte || undefined, r: aufgabe.richtung || undefined, ok: ok ? 1 : 0 });
    if (stand.log.length > 500) stand.log = stand.log.slice(-500);
  }

  function pruefen() {
    if (!aufgabe) return;
    aktiv();
    const eingabe = { k: knopf || undefined };
    aufgabe.felder.forEach((f) => { eingabe[f.id] = $("f_" + f.id).value; });
    const r = TYPEN[aufgabe.id].pruefe(aufgabe, eingabe);
    const box = $("rueck");
    box.hidden = false;
    const ersterVersuch = !gezaehlt;
    if (r.ok) {
      const antwort = aufgabe.felder.map((f) => $("f_" + f.id).value.trim()).filter(Boolean).join(" / ") + (knopf ? " " + knopf : "");
      box.className = "rueck ok"; box.textContent = "Richtig! Gut gemacht." + (antwort ? ` (Deine Antwort: ${antwort.trim()})` : "") + (aufgabe.karte ? " " + fakt(aufgabe.karte) : "");
      // Felder pro Karte leeren; die Antwort steht oben in der Rückmeldung
      aufgabe.felder.forEach((f) => { $("f_" + f.id).value = ""; });
      $("knoepfe").querySelectorAll("button").forEach((x) => x.classList.remove("an"));
      if (ersterVersuch) { zaehle(true); reihe = Math.min(reihe + 1, 5); }
      $("weiter").hidden = false; $("pruefen").hidden = true; $("weiter").focus();
    } else {
      box.className = "rueck nein"; box.textContent = r.hint || "Das stimmt noch nicht. Versuche es nochmal.";
      if (ersterVersuch) { zaehle(false); wiederholen.push(aufgabe.id); reihe = 0; }
      // Eingaben leeren, damit neu eingegeben werden kann (der Hinweis bleibt stehen)
      aufgabe.felder.forEach((f) => { $("f_" + f.id).value = ""; });
      knopf = null; $("knoepfe").querySelectorAll("button").forEach((x) => x.classList.remove("an"));
      const erstes = $("felder").querySelector("input");
      if (erstes) erstes.focus();
    }
    sterne(); speichern();
  }

  function zaehle(ok) {
    gezaehlt = true;
    const sc = stand.score[heute()] || (stand.score[heute()] = { n: 0, ok: 0 });
    sc.n++; if (ok) sc.ok++;
    const s = stand.typen[aufgabe.id] || (stand.typen[aufgabe.id] = { ok: 0, ges: 0 });
    s.ges++; if (ok) s.ok++;
    if (aufgabe.karte) { kartenErgebnis(aufgabe.karte, ok, Date.now() - startZeit); stand.karten[aufgabe.karte].richt = aufgabe.richtung; }
    else stand.fehl[aufgabe.id] = ok ? Math.max(0, (stand.fehl[aufgabe.id] || 0) - 1) : Math.min(5, (stand.fehl[aufgabe.id] || 0) + 1);
    logge(ok);
  }

  // ---------- Auswertung für Eltern (Markdown/HTML), zum Teilen
  function auswertung() {
    const h = heute();
    const alleTage = [...new Set([...Object.keys(stand.tage), ...Object.keys(stand.score)])].sort().slice(-14);
    const tage = alleTage.map((d) => { const s = stand.score[d] || { n: 0, ok: 0 }; return [d, Math.round((stand.tage[d] || 0) / 6000) / 10, s.n, s.ok, s.n ? Math.round(100 * s.ok / s.n) + " %" : "–", s.n >= TAGESZIEL ? "ja" : "nein"]; });
    const karten = KARTEN.filter((k) => stand.karten[k.key]).map((k) => {
      const c = stand.karten[k.key], med = median(c.ms);
      return [k.key, c.box, c.ok, c.fehl, med ? Math.round(med / 100) / 10 : "–", c.faellig];
    });
    const typen = Object.entries(stand.typen).map(([id, s]) => [TYPEN[id] ? TYPEN[id].name : id, s.ok, s.ges, s.ges ? Math.round(100 * s.ok / s.ges) + " %" : "–", stand.fehl[id] || 0]);
    const grenze = plusTage(h, -14), fehl = {};
    stand.log.filter((l) => !l.ok && l.d >= grenze).forEach((l) => { const k = l.k ? `Einmaleins ${l.k}` : (TYPEN[l.typ] ? TYPEN[l.typ].name : l.typ); fehl[k] = (fehl[k] || 0) + 1; });
    const fehlerListe = Object.entries(fehl).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const offenKarten = KARTEN.filter((k) => !stand.karten[k.key]).map((k) => k.key);
    return {
      titel: "Auswertung Brüche üben", datum: h,
      abschnitte: [
        { h: `Tagesscore (Ziel: ${TAGESZIEL} Aufgaben pro Tag; letzte 14 Tage)`, kopf: ["Tag", "Minuten", "Aufgaben", "richtig", "Quote", "Ziel erreicht"], zeilen: tage,
          hinweis: `Serie: ${serie()} Tage. Abzeichen: ${abzeichen().join(", ") || "noch keine"}. Pausen-Hinweise heute: ${(stand.pausen[h] || { hinweis: 0 }).hinweis}, davon Pause gewählt: ${(stand.pausen[h] || { pause: 0 }).pause}.` },
        { h: "Prozent-Einmaleins (Box 1 = neu/schwach, 5 = sicher; Zeit = typische Antwortzeit in Sekunden)", kopf: ["Bruch", "Box", "richtig", "falsch", "Zeit (s)", "nächste Wiederholung"], zeilen: karten,
          hinweis: offenKarten.length ? `Noch nicht begonnen: ${offenKarten.join(", ")}` : "Alle Karten begonnen." },
        { h: "Aufgabentypen", kopf: ["Typ", "richtig", "gesamt", "Quote", "offene Fehler"], zeilen: typen },
        { h: "Häufigste Fehler (letzte 14 Tage)", kopf: ["Thema", "Anzahl"], zeilen: fehlerListe },
      ],
    };
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function alsMarkdown(r) {
    let t = `---\ntyp: bruch-app-auswertung\ndatum: ${r.datum}\n---\n\n# ${r.titel} (${r.datum})\n`;
    for (const a of r.abschnitte) {
      t += `\n## ${a.h}\n\n`;
      if (!a.zeilen.length) { t += "(noch keine Daten)\n"; }
      else { t += `| ${a.kopf.join(" | ")} |\n|${a.kopf.map(() => "---").join("|")}|\n` + a.zeilen.map((z) => `| ${z.join(" | ")} |`).join("\n") + "\n"; }
      if (a.hinweis) t += `\n${a.hinweis}\n`;
    }
    return t;
  }
  function alsHtml(r) {
    let t = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.titel)} ${r.datum}</title><style>body{font-family:system-ui,sans-serif;max-width:720px;margin:16px auto;padding:0 16px;color:#1d2733}h1{color:#215f9a}table{border-collapse:collapse;width:100%;margin:8px 0 16px}th,td{border:1px solid #c5d3e2;padding:6px 8px;text-align:left}th{background:#e8f0fa}</style><h1>${esc(r.titel)} (${r.datum})</h1>`;
    for (const a of r.abschnitte) {
      t += `<h2>${esc(a.h)}</h2>`;
      t += a.zeilen.length ? `<table><tr>${a.kopf.map((k) => `<th>${esc(k)}</th>`).join("")}</tr>${a.zeilen.map((z) => `<tr>${z.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>` : "<p>(noch keine Daten)</p>";
      if (a.hinweis) t += `<p>${esc(a.hinweis)}</p>`;
    }
    return t + "</html>";
  }
  function speichereDatei(name, inhalt, typ) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([inhalt], { type: typ }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  function erzeugeAuswertung() {
    aktiv(); speichern();
    const r = auswertung(), md = alsMarkdown(r);
    $("exp").value = md; $("expBox").hidden = false;
    $("expKopieren").onclick = async () => {
      try { await navigator.clipboard.writeText(md); $("expInfo").textContent = "Kopiert."; }
      catch (e) { $("exp").select(); $("expInfo").textContent = "Text markiert: bitte selbst kopieren."; }
    };
    $("expMd").onclick = () => speichereDatei(`auswertung-${r.datum}.md`, md, "text/markdown");
    $("expHtml").onclick = () => speichereDatei(`auswertung-${r.datum}.html`, alsHtml(r), "text/html");
    $("expTeilen").hidden = !navigator.share;
    $("expTeilen").onclick = () => navigator.share({ title: `${r.titel} ${r.datum}`, text: md }).catch(() => {});
  }

  $("pruefen").onclick = pruefen;
  $("weiter").onclick = () => { aktiv(); naechste(); speichern(); };
  $("zurueck").onclick = () => { aktiv(); speichern(); $("uebung").hidden = true; $("start").hidden = false; menue(); };
  $("expErzeugen").onclick = erzeugeAuswertung;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || $("uebung").hidden || !aufgabe) return;
    if (!$("weiter").hidden) { aktiv(); naechste(); speichern(); } else pruefen();
  });
  menue();
})();
