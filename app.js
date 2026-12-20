// Oberfläche. Fortschritt nur lokal im Browser (localStorage), keine Daten verlassen das Gerät.
(function () {
  const { TYPEN } = window.Aufgaben;
  const $ = (id) => document.getElementById(id);
  const KEY = "brueche-ueben-v1";
  let stand = {};
  try { stand = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { stand = {}; }
  const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify(stand)); } catch (e) { /* privater Modus */ } };

  let typ = null, aufgabe = null, knopf = null, reihe = 0, wiederholen = [], gezaehlt = false;

  function bruchHtml(b) {
    const [z, n, g] = b;
    return `${g ? `<span class="ganze">${g}</span>` : ""}<span class="bruch"><span>${z}</span><span>${n}</span></span>`;
  }

  function menue() {
    $("menu").innerHTML = "";
    const alle = document.createElement("button");
    alle.className = "voll";
    alle.textContent = "Alles gemischt";
    alle.onclick = () => start("gemischt");
    $("menu").appendChild(alle);
    for (const [id, T] of Object.entries(TYPEN)) {
      const s = stand[id] || { ok: 0, ges: 0 };
      const b = document.createElement("button");
      b.className = "typ";
      b.innerHTML = `<span>${T.name}</span><small>${s.ges ? `${s.ok} von ${s.ges} richtig` : "neu"}</small>`;
      b.onclick = () => start(id);
      $("menu").appendChild(b);
    }
  }

  function start(id) {
    typ = id; reihe = 0; wiederholen = [];
    $("start").hidden = true; $("uebung").hidden = false;
    $("fussnote").textContent = "Dein Fortschritt bleibt nur auf diesem Gerät gespeichert.";
    sterne(); naechste();
  }

  function sterne() { $("sterne").textContent = "★".repeat(Math.min(reihe, 5)) + "☆".repeat(Math.max(0, 5 - reihe)); }

  function naechste() {
    // Falsch gelöste Aufgaben kommen später als gleicher Typ wieder.
    let id = typ === "gemischt" ? Object.keys(TYPEN)[Math.floor(Math.random() * Object.keys(TYPEN).length)] : typ;
    if (wiederholen.length && Math.random() < 0.5) id = wiederholen.shift();
    aufgabe = { id, ...TYPEN[id].neu() };
    knopf = null; gezaehlt = false;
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

  function pruefen() {
    const eingabe = { k: knopf || undefined };
    aufgabe.felder.forEach((f) => { eingabe[f.id] = $("f_" + f.id).value; });
    const r = TYPEN[aufgabe.id].pruefe(aufgabe, eingabe);
    const box = $("rueck");
    box.hidden = false;
    if (r.ok) {
      box.className = "rueck ok"; box.textContent = "Richtig! Gut gemacht.";
      if (!gezaehlt) { zaehle(true); reihe = Math.min(reihe + 1, 5); }
      $("weiter").hidden = false; $("pruefen").hidden = true; $("weiter").focus();
    } else {
      box.className = "rueck nein"; box.textContent = r.hint || "Das stimmt noch nicht. Versuche es nochmal.";
      if (!gezaehlt) { zaehle(false); wiederholen.push(aufgabe.id); reihe = 0; }
    }
    sterne();
  }

  function zaehle(ok) {
    gezaehlt = true;
    const s = stand[aufgabe.id] || (stand[aufgabe.id] = { ok: 0, ges: 0 });
    s.ges++; if (ok) s.ok++;
    speichern();
  }

  $("pruefen").onclick = pruefen;
  $("weiter").onclick = naechste;
  $("zurueck").onclick = () => { $("uebung").hidden = true; $("start").hidden = false; menue(); };
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || $("uebung").hidden) return;
    if (!$("weiter").hidden) naechste(); else pruefen();
  });
  menue();
})();
