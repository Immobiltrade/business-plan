"use strict";
// Pagina (campi, dettaglio, conto): copiata da App Immobiltrade/immo/bp_semplice_comp/index.html, senza il dialogo con la piattaforma.
let cor = null, chiaveCorrente = null;  // cor = {dati} come una visita del telefono

function mostraCampi() {
  const d = cor.dati;
  $("f_prezzo").value = d.prezzo === undefined || d.prezzo === null ? "" : fmt(d.prezzo, d.prezzo % 1 ? 1 : 0);
  $("f_vendita").value = d.vendita_mq ? fmt(d.vendita_mq) : "";
  $("f_lavori").value = d.lavori_mq ? fmt(d.lavori_mq) : "";
  $("f_extra").value = d.extra ? fmt(d.extra) : "";
  $("f_extra_descr").value = d.extra_descr || "";
  disegnaDettaglio(); mostraDettaglio(righeDettaglio(d).length > 0);
  aggiorna();
}

$("f_titolo").addEventListener("input", () => { salva(); });
for (const [id, k] of [["f_prezzo", "prezzo"], ["f_mq", "mq"], ["f_vendita", "vendita_mq"], ["f_lavori", "lavori_mq"], ["f_extra", "extra"]]) {
  $(id).addEventListener("input", e => { cor.dati[k] = numero(e.target.value); if (k === "mq") mostraMqComm(); aggiorna(); salva(); });
  $(id).addEventListener("blur", e => { const n = numero(e.target.value); if (n !== null && k !== "prezzo") e.target.value = fmt(n); });
}
$("f_extra_descr").addEventListener("input", e => { cor.dati.extra_descr = e.target.value; aggiorna(); salva(); });

// dettaglio delle superfici, come nella web app visite (qui il nome della superficie sta a sinistra della sua riga)
function disegnaDettaglio() {
  const d = cor.dati, val = (x, k) => x[k] || x[k] === 0 ? n1(x[k]) : "";
  const cas = (x, i, c, et) => `<input inputmode="decimal" data-i="${i}" data-c="${c}" value="${val(x, c)}" aria-label="${esc(x.categoria)}: ${et}">`;
  $("dettaglio").innerHTML = `<div class="det det-int"><span></span><span>mq reali</span><span>Ristruttur. €/mq</span><span>mq commerciali</span><span>Rivendita €/mq</span></div>` +
    d.dettaglio.map((x, i) => `${corpo(x) ? `<div class="det det-int"><span></span><span>mq reali (tutte)</span><span>n° unità</span><span>Lavori € a unità</span><span>Vendita € a unità</span></div>` : ""}<div class="det"><div class="det-nome"><b>${esc(x.categoria)}</b>${A_CORPO.includes(x.categoria)
      ? `<label class="corpo"><input type="checkbox" data-i="${i}" data-c="a_corpo"${corpo(x) ? " checked" : ""}> a corpo</label>` : ""}</div>
      ${cas(x, i, "mq_reali", "mq reali")}${corpo(x)
        ? `${cas(x, i, "unita", "numero di unità")}${cas(x, i, "lavori_corpo", "lavori per unità, euro")}${cas(x, i, "vendita_corpo", "vendita per unità, euro")}`
        : `${cas(x, i, "lavori_mq", "ristrutturazione al mq")}${cas(x, i, "mq_comm", "mq commerciali")}${cas(x, i, "vendita_mq", "rivendita al mq")}`}</div>`).join("") +
    `<span class="nota">Il conto usa queste righe: ristrutturazione sui mq reali, rivendita sui mq commerciali. Mq commerciali
     vuoti = coefficienti ufficiali (in grigio: residenziale +10% sui reali, giardino 10% fino ai mq della casa e 2% oltre, cantine 25%, garage e posti auto 0).
     Ristrutturazione vuota = 1.725 €/mq (o quella scritta sotto) per il residenziale, 575 €/mq per giardino, garage, posti auto e cantine.
     Rivendita vuota = quella generale. <b>A corpo</b>: scrivi quante unità sono e il prezzo di vendita di una unità; i lavori di una unità, se vuoti, sono mq reali × 575 € ÷ unità.</span>
    <button type="button" class="svuota" id="svuota">Cancella tutto il dettaglio</button>`;
  segnaGenerali();
}
function segnaGenerali() {
  if (!cor) return;
  const q = c => $("dettaglio").querySelectorAll(`[data-c="${c}"]`);
  q("lavori_mq").forEach(i => i.placeholder = fmt(lavoriRigaMq(cor.dati, Object.assign({}, cor.dati.dettaglio[Number(i.dataset.i)], {lavori_mq: null}))));
  q("vendita_mq").forEach(i => i.placeholder = cor.dati.vendita_mq ? fmt(cor.dati.vendita_mq) : "—");
  q("mq_comm").forEach(i => { const x = cor.dati.dettaglio[Number(i.dataset.i)]; i.placeholder = x.mq_reali > 0 ? n1(mqCommCoeff(cor.dati, x)) : ""; });
  q("lavori_corpo").forEach(i => { const x = cor.dati.dettaglio[Number(i.dataset.i)]; i.placeholder = x.mq_reali > 0 ? fmt(lavoriCorpo(Object.assign({}, x, {lavori_corpo: null}))) : "€"; });
  q("vendita_corpo").forEach(i => i.placeholder = "€");
  q("unita").forEach(i => i.placeholder = "1");
}
function mostraDettaglio(aperto) {
  $("dettaglio").hidden = !aperto;
  $("piu").setAttribute("aria-expanded", String(aperto));
  $("piu").textContent = aperto ? "chiudi" : "+ dettaglio";
  mostraMqComm();
}
function mostraMqComm() {
  const d = cor.dati, det = righeDettaglio(d), m = mqComm(d);
  $("f_mq").readOnly = det.length > 0;
  $("f_mq").classList.toggle("calcolato", det.length > 0);
  if (det.length || document.activeElement !== $("f_mq")) $("f_mq").value = m ? n1(m) : "";
  $("mq_coeff").hidden = !det.length;
  if (det.length) $("mq_coeff").textContent = "Somma dei mq commerciali del dettaglio: il conto usa le righe del dettaglio.";
}
$("piu").addEventListener("click", () => {
  const aperto = $("dettaglio").hidden;
  // Eric 10/12 (come app visite v43): aprendo il dettaglio, i mq già scritti sono i mq COMMERCIALI del residenziale (reali = −10%)
  if (aperto && !righeDettaglio(cor.dati).length && cor.dati.mq) {
    const x = cor.dati.dettaglio[0]; x.mq_comm = cor.dati.mq; x.mq_reali = mqRealiDaComm(cor.dati, x); disegnaDettaglio(); }
  mostraDettaglio(aperto); aggiorna();
});
// Eric 10/12 (come app visite v43): cancella tutto il dettaglio e torna ai soli mq commerciali (= la somma, modificabili). Due clic.
$("dettaglio").addEventListener("click", e => {
  const b = e.target.closest("#svuota"); if (!b) return;
  if (!b.classList.contains("conferma")) { b.classList.add("conferma"); b.textContent = "Sicuro? Clicca ancora per cancellare";
    setTimeout(() => { if (b.isConnected) { b.classList.remove("conferma"); b.textContent = "Cancella tutto il dettaglio"; } }, 4000); return; }
  const d = cor.dati, m = mqComm(d);
  d.mq = m > 0 ? m : d.mq; d.dettaglio = nuovoDettaglio();
  disegnaDettaglio(); mostraDettaglio(false); aggiorna();
});
$("dettaglio").addEventListener("focusout", e => {
  const t = e.target; if (!t.dataset.c || t.type === "checkbox") return; const n = numero(t.value); if (n !== null) t.value = n1(n);
});
$("dettaglio").addEventListener("change", e => {
  const t = e.target; if (t.dataset.c !== "a_corpo") return;
  cor.dati.dettaglio[Number(t.dataset.i)].a_corpo = t.checked;
  disegnaDettaglio(); mostraDettaglio(true); aggiorna();
});
$("dettaglio").addEventListener("input", e => {
  const t = e.target; if (!t.dataset.c || t.type === "checkbox") return;
  const d = cor.dati, i = Number(t.dataset.i), x = d.dettaglio[i];
  x[t.dataset.c] = numero(t.value);
  const scrivi = (j, c) => { const el = $("dettaglio").querySelector(`[data-i="${j}"][data-c="${c}"]`), n = d.dettaglio[j][c];
    if (el && el !== t) el.value = n || n === 0 ? n1(n) : ""; };
  if (!corpo(x) && CONVERTIBILI.includes(x.categoria) && (t.dataset.c === "mq_reali" || t.dataset.c === "mq_comm")) {
    if (t.dataset.c === "mq_reali") { x.mq_comm = x.mq_reali > 0 ? mqCommCoeff(d, x) : null; scrivi(i, "mq_comm"); }
    else { x.mq_reali = x.mq_comm > 0 ? mqRealiDaComm(d, x) : null; scrivi(i, "mq_reali"); }
    if (x.categoria === "Residenziale")
      d.dettaglio.forEach((y, j) => { if (y.categoria === "Giardino" && y.mq_reali > 0) { y.mq_comm = mqCommCoeff(d, y); scrivi(j, "mq_comm"); } });
  }
  segnaGenerali(); mostraDettaglio(true); aggiorna();
});

// ---------- il conto (stesse righe della web app visite)
function aggiorna() {
  if (!cor) return;
  segnaGenerali();
  const r = conto(cor.dati);
  $("e-sem").className = "sem " + semaforo(r);
  if (!r) {
    $("e-roi").textContent = "ROI –";
    $("e-utile").innerHTML = "";
    $("esito-det").innerHTML = `<p class="vuoto">Scrivi prezzo, mq e rivendita al mq per vedere il conto.</p>`;
    $("e-aiuto").hidden = true; $("e-spiega").hidden = true; $("e-aiuto").setAttribute("aria-pressed", "false"); $("esito").classList.remove("spiegato");
    return;
  }
  $("e-aiuto").hidden = false;
  $("e-spiega").innerHTML = `<b>Come si calcola il ROI</b><br>
    ROI = utile lordo ÷ totale costi<br>
    Utile lordo = ricavi − totale costi = ${euro(r.ricavi)} − ${euro(r.costi)} = <b>${euro(r.utile)}</b><br>
    ROI = ${euro(r.utile)} ÷ ${euro(r.costi)} = <b>${fmt(r.roi, 1)}%</b><br>
    <small class="nota">Le voci usano i valori standard del business plan (ristrutturazione ${fmt(pubLavMq(cor.dati))} €/mq,
    costo finanziamento ${ONERI_PCT}% all'anno per ${STANDARD.mesi} mesi…). Semaforo: verde da ${String(ROI_VERDE).replace(".", ",")}%, giallo da ${ROI_GIALLO}%.</small>`;
  $("e-roi").textContent = "ROI " + fmt(r.roi) + "%";
  $("e-utile").innerHTML = `<span>utile lordo</span><b>${euro(r.utile)}</b>`;
  const aperta = (document.querySelector(".q[aria-pressed=true]") || {}).dataset;
  const come = comeVoci(r, cor.dati);
  $("esito-det").innerHTML = `<div class="tachimetro">${lancetta(r.roi)}<div><b>ROI ${fmt(r.roi, 1)}%</b><small>scala 15–40%<br>verde da ${String(ROI_VERDE).replace(".", ",")}%</small></div></div>` +
    vociConto(r).map(([t, n, s]) => { const su = aperta && aperta.voce === t;
      return `<div class="voce"><span>${t}${s ? `<button class="q" data-voce="${esc(t)}" aria-pressed="${su}" aria-label="Come si calcola: ${t}">?</button><small>${s}</small>` : ""}</span><span>${euro(n)}</span></div>` +
        (su ? `<div class="come">${esc(come[t] || (t.startsWith("Eventuali spese extra") ? "spesa in più scritta a mano: conta nel totale costi" : s))}</div>` : ""); }).join("") +
    `<div class="voce tot"><span>Totale costi</span><span>${euro(r.costi)}</span></div>
     <div class="voce tot"><span>Utile lordo · ROI ${fmt(r.roi)}%</span><span>${euro(r.utile)}</span></div>
     <div class="voce max"><span>Prezzo massimo per un ROI del ${ROI_OBIETTIVO}%</span><span>${r.prezzo_max > 0 ? euro(Math.floor(r.prezzo_max / 1000) * 1000) : "non c'è"}</span></div>
`;
}
$("e-aiuto").addEventListener("click", () => {
  const apri = $("e-spiega").hidden;
  $("e-spiega").hidden = !apri; $("e-aiuto").setAttribute("aria-pressed", String(apri)); $("esito").classList.toggle("spiegato", apri);
});
// «?» di una voce: sotto la voce compare come è stato ottenuto quel numero; un altro clic lo chiude
$("esito-det").addEventListener("click", e => {
  const q = e.target.closest(".q"); if (!q) return;
  const su = q.getAttribute("aria-pressed") === "true";
  document.querySelectorAll(".q").forEach(x => x.setAttribute("aria-pressed", "false"));
  if (!su) q.setAttribute("aria-pressed", "true");
  aggiorna();
});

// ---------- da qui: solo per il sito dei segnalatori (17/12/2026)
const MOBILE = document.body.classList.contains("mobile");
const CHIAVE = "bp-segnalatori-v2";

// ---------- PREZZI DEI LAVORI «TUTTO COMPRESO» (Eric 17/12/2026: il ricarico Edilenergetica ai segnalatori non interessa).
// Il segnalatore vede e scrive la ristrutturazione GIÀ con il 15%: 1.500 → 1.725 €/mq, accessori 500 → 575 €/mq.
// I conti restano quelli della piattaforma: prima del calcolo i prezzi scritti si dividono per 1,15 (interno),
// e nelle spiegazioni il ricarico non compare mai (professionisti e imprevisti in % del costo ristrutturazione).
const K_PUB = 1 + STANDARD.ricarico_edil / 100;
const pubLavMq = d => d && d.lavori_mq > 0 ? d.lavori_mq : STANDARD.lavori_mq * K_PUB;
function interno(d) {
  const c = JSON.parse(JSON.stringify(d)), giu = n => n > 0 ? n / K_PUB : n;
  c.lavori_mq = giu(c.lavori_mq);
  (c.dettaglio || []).forEach(x => { x.lavori_mq = giu(x.lavori_mq); x.lavori_corpo = giu(x.lavori_corpo); });
  return c;
}
const contoInterno = conto;
conto = d => d ? contoInterno(interno(d)) : null;
const pct1 = n => fmt(n, 1).replace(/,0$/, "");
function lavoriPub(r, x = "×") {
  const v = r.v;
  if (v.superfici.length) return v.superfici.map(y => aPezzi(y)
    ? `${y.categoria.toLowerCase()} a corpo ${y.pezzi > 1 ? y.pezzi + " " + x + " " : ""}${euro(y.lavori_pz * K_PUB)}`
    : `${n1(y.mq)} mq ${x} ${fmt(y.lavori_mq * K_PUB)} €/mq`).join(" + ");
  return `${n1(r.mq_lavori)} mq netti (commerciali −${v.mq_netti_pct}%) ${x} ${fmt(v.lavori_mq * K_PUB)} €/mq`;
}
const profPct = r => r.v.architetto_pct / K_PUB, imprPct = () => 5 / K_PUB;
const vociInterne = vociConto;
vociConto = r => vociInterne(r).map(([t, n, s]) =>
  t === "Costo ristrutturazione" ? [t, n, lavoriPub(r) + ", tutto compreso"]
  : t === "Professionisti" ? [t, n, `circa ${pct1(profPct(r))}% del costo ristrutturazione`]
  : t === "Imprevisti" ? [t, n, `circa ${pct1(imprPct())}% del costo ristrutturazione`] : [t, n, s]);
const comeInterni = comeVoci;
comeVoci = (r, d, x = "×") => Object.assign(comeInterni(r, d, x), {
  "Costo ristrutturazione": `${lavoriPub(r, x)} = ${euro(r.ristrutturazione)} (tutto compreso)`,
  "Professionisti": `circa ${pct1(profPct(r))}% del costo ristrutturazione ${euro(r.ristrutturazione)} = ${euro(r.architetto)}`,
  "Imprevisti": `circa ${pct1(imprPct())}% del costo ristrutturazione ${euro(r.ristrutturazione)} = ${euro(r.imprevisti)}`,
});
// caselle grigie del dettaglio: i valori che si usano se restano vuote, tutto compreso
segnaGenerali = function () {
  if (!cor) return;
  const q = c => $("dettaglio").querySelectorAll(`[data-c="${c}"]`), riga = i => cor.dati.dettaglio[Number(i.dataset.i)];
  q("lavori_mq").forEach(i => i.placeholder = fmt(riga(i).categoria === "Residenziale" ? pubLavMq(cor.dati) : LAVORI_ACCESSORI * K_PUB));
  q("vendita_mq").forEach(i => i.placeholder = cor.dati.vendita_mq ? fmt(cor.dati.vendita_mq) : "—");
  q("mq_comm").forEach(i => { const x = riga(i); i.placeholder = x.mq_reali > 0 ? n1(mqCommCoeff(cor.dati, x)) : ""; });
  q("lavori_corpo").forEach(i => { const x = riga(i); i.placeholder = x.mq_reali > 0 ? fmt(x.mq_reali * LAVORI_ACCESSORI * K_PUB / unitaCorpo(x)) : "€"; });
  q("vendita_corpo").forEach(i => i.placeholder = "€");
  q("unita").forEach(i => i.placeholder = "1");
};
// i numeri restano salvati nel browser di chi li scrive (niente viene mandato a nessuno)
function salva() {
  try { localStorage.setItem(CHIAVE, JSON.stringify({titolo: $("f_titolo").value, nome: $("f_nome").value, dati: cor.dati})); } catch (e) {}
}
function nuovo(salvato) {
  const d = (salvato && salvato.dati) || {};
  if (!Array.isArray(d.dettaglio) || d.dettaglio.length !== CATEGORIE.length) d.dettaglio = nuovoDettaglio();
  d.prov_acq_pct = STANDARD.prov_acq_pct;
  cor = {dati: d};
  $("f_titolo").value = (salvato && salvato.titolo) || "";
  $("f_nome").value = (salvato && salvato.nome) || "";
  $("f_mq").value = "";
  mostraCampi();
}
$("f_nome").addEventListener("input", salva);
$("nuovo").addEventListener("click", e => {
  const b = e.currentTarget;
  if (!b.classList.contains("conferma")) { b.classList.add("conferma"); b.textContent = MOBILE ? "Sicuro? Tocca ancora" : "Sicuro? Clicca ancora";
    setTimeout(() => { b.classList.remove("conferma"); b.textContent = "Nuovo calcolo"; }, 4000); return; }
  b.classList.remove("conferma"); b.textContent = "Nuovo calcolo";
  const nome = $("f_nome").value;  // il nome di chi segnala resta
  nuovo({nome}); salva(); window.scrollTo({top: 0, behavior: "smooth"});
});

// il conto aggiorna anche la barra in basso (telefono) e i pulsanti del PDF
const aggiornaConto = aggiorna;
aggiorna = function () {
  aggiornaConto();
  const r = cor && conto(cor.dati);
  document.querySelectorAll(".pdf").forEach(b => b.disabled = !r);
  $("n_pdf").textContent = r ? "" : "Il PDF si crea quando ci sono prezzo, mq e rivendita.";
  if ($("barra")) {
    $("b-sem").className = "sem " + semaforo(r);
    $("b-roi").textContent = r ? "ROI " + fmt(r.roi) + "%" : "ROI –";
    $("b-utile").innerHTML = r ? `<span>utile lordo</span><b>${euro(r.utile)}</b>` : `<span>scrivi prezzo, mq e rivendita</span>`;
  }
};
if ($("barra")) {
  $("barra").addEventListener("click", () => $("esito").scrollIntoView({behavior: "smooth", block: "start"}));
  // con la tastiera aperta la barra fissa resterebbe a metà schermo (come nell'app visite v46): la nascondo
  document.addEventListener("focusin", e => { if (e.target.matches("input")) document.body.classList.add("scrive"); });
  document.addEventListener("focusout", () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches("input")) document.body.classList.remove("scrive"); }, 50));
}

// ---------- PDF del business plan (jsPDF, testo vero: leggero, si manda su WhatsApp)
const testoPdf = s => String(s ?? "").replace(/[–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, "...")
  .replace(/×/g, "x").replace(/÷/g, ":").replace(/−/g, "-").replace(/[^\x00-\xFF€]/g, "");
let logoPdf = null;
fetch(new URL("logo.png", document.querySelector("script[src$='calcolo.js']").src)).then(r => r.blob()).then(b => new Promise(ok => {
  const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); })).then(u => { logoPdf = u; }).catch(() => {});
const nomeFile = () => "Business plan - " + (($("f_titolo").value.trim() || "operazione").replace(/[\\/:*?"<>|]+/g, " ").slice(0, 60)) + ".pdf";

function creaPdf() {
  const d = cor.dati, r = conto(d);
  const {jsPDF} = window.jspdf, doc = new jsPDF({unit: "mm", format: "a4"});
  const M = 16, L = 210 - 2 * M, BLU = [29, 43, 68], GRIGIO = [95, 106, 130], ARANCIO = [247, 148, 29], RIGA = [220, 224, 232];
  const COL = {verde: [46, 125, 50], giallo: [199, 119, 0], rosso: [198, 40, 40]}[semaforo(r)] || GRIGIO;
  let y = 0;
  const spazio = h => { if (y + h > 282) { doc.addPage(); y = 18; } };
  const titolo = t => { spazio(14); y += 2; doc.setFont("helvetica", "bold").setFontSize(11.5).setTextColor(...BLU).text(testoPdf(t.toUpperCase()), M, y);
    y += 2; doc.setDrawColor(...ARANCIO).setLineWidth(0.5).line(M, y, M + L, y); y += 5; };
  const riga = (k, val, forte, come) => {
    const sotto = come ? doc.setFont("helvetica", "normal").setFontSize(7).splitTextToSize(testoPdf(come), L * 0.76) : [];
    spazio(6 + sotto.length * 2.9);
    doc.setFont("helvetica", forte ? "bold" : "normal").setFontSize(9).setTextColor(...BLU).text(testoPdf(k), M + 1, y);
    doc.setFont("helvetica", "bold").text(testoPdf(val), M + L - 1, y, {align: "right"});
    if (sotto.length) { doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...GRIGIO).text(sotto, M + 1, y + 3.2); y += sotto.length * 2.9; }
    y += 1.6; doc.setDrawColor(...RIGA).setLineWidth(0.2).line(M, y, M + L, y); y += 3.9; };

  // testata blu con il logo
  doc.setFillColor(...BLU).rect(0, 0, 210, 22, "F");
  if (logoPdf) try { doc.addImage(logoPdf, "PNG", M, 4, 29, 13.9); } catch (e) {}
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(255, 255, 255).text("Business plan semplificato", M + L, 10.5, {align: "right"});
  doc.setFont("helvetica", "normal").setFontSize(8.5).text(testoPdf("Stima veloce dell'operazione"), M + L, 16, {align: "right"});
  y = 32;
  doc.setFont("helvetica", "bold").setFontSize(17).setTextColor(...BLU);
  const nome = doc.splitTextToSize(testoPdf($("f_titolo").value.trim() || "Operazione senza nome"), L); doc.text(nome, M, y); y += nome.length * 7 - 1;
  const chi = $("f_nome").value.trim();
  doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...GRIGIO)
    .text(testoPdf(new Date().toLocaleDateString("it-IT", {day: "numeric", month: "long", year: "numeric"}) + (chi ? " · segnalata da " + chi : "")), M, y);
  y += 7;

  // riquadro del risultato, colorato come il semaforo
  doc.setFillColor(...COL).roundedRect(M, y, L, 22, 3, 3, "F");
  doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(24).text(testoPdf("ROI " + fmt(r.roi, 1) + "%"), M + 7, y + 14.5);
  doc.setFontSize(9).setFont("helvetica", "normal").text("Utile lordo", M + 78, y + 8.5).text("Totale costi", M + 78, y + 16.5);
  doc.setFont("helvetica", "bold").setFontSize(11).text(testoPdf(euro(r.utile)), M + L - 7, y + 8.5, {align: "right"}).text(testoPdf(euro(r.costi)), M + L - 7, y + 16.5, {align: "right"});
  y += 27;
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...GRIGIO)
    .text(testoPdf(`ROI = utile lordo / totale costi. Semaforo: verde da ${String(ROI_VERDE).replace(".", ",")}%, giallo da ${ROI_GIALLO}%, rosso sotto.`), M, y);
  y += 4;

  titolo("I dati dell'immobile");
  // i dati scritti, su due colonne (così il PDF di solito sta in una pagina)
  const dati = [["Prezzo di acquisto", euro(r.acquisto)], ["Mq commerciali", fmt(r.mq_rif, r.mq_rif % 1 ? 1 : 0) + " mq"],
    ["Rivendita al mq", r.v.superfici.length ? "per superficie" : fmt(d.vendita_mq) + " €/mq"],
    ["Ristrutturazione al mq", fmt(pubLavMq(d)) + " €/mq" + (d.lavori_mq > 0 ? "" : " (standard)")],
    ...(r.extra ? [["Spese extra" + (r.v.extra_descr ? " (" + r.v.extra_descr.slice(0, 28) + ")" : ""), euro(r.extra)]] : [])];
  const C = (L - 8) / 2;
  dati.forEach(([k, val], i) => {
    const x = M + (i % 2) * (C + 8);
    if (i % 2 === 0) spazio(8);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...BLU).text(testoPdf(k), x + 1, y);
    doc.setFont("helvetica", "bold").text(testoPdf(val), x + C - 1, y, {align: "right"});
    doc.setDrawColor(...RIGA).setLineWidth(0.2).line(x, y + 1.8, x + C, y + 1.8);
    if (i % 2 === 1 || i === dati.length - 1) y += 6.2;
  });
  y += 1;
  const det = righeDettaglio(interno(d)).map(x => Object.assign({}, x, {lavori_mq: x.lavori_mq * K_PUB, lavori_pz: x.lavori_pz * K_PUB}));
  if (det.length) {
    titolo("Dettaglio delle superfici");
    for (const x of det) riga(x.categoria, aPezzi(x) ? `a corpo, ${x.pezzi} unità` + (x.mq ? ` (${n1(x.mq)} mq)` : "") : `${n1(x.mq)} mq reali, ${n1(x.mq_comm)} mq comm.`, false,
      aPezzi(x) ? `ristrutturazione ${euro(x.lavori_pz)} · rivendita ${euro(x.vendita_pz)}${x.pezzi > 1 ? " a unità" : ""}`
        : `ristrutturazione ${fmt(x.lavori_mq)} €/mq · rivendita ${x.vendita_mq ? fmt(x.vendita_mq) + " €/mq" : "-"}`);
  }

  titolo("Il conto");
  const come = comeVoci(r, d, "x");
  const voci = vociConto(r);
  riga("Ricavi", euro(r.ricavi), true, come["Ricavi"]);
  for (const [t, n, s] of voci.slice(1)) riga(t, euro(n), false, come[t] || (t.startsWith("Eventuali spese extra") ? "spesa in più scritta a mano" : s));
  riga("Totale costi", euro(r.costi), true, "acquisto + tutte le voci sopra");
  riga("Utile lordo", euro(r.utile), true, `ricavi ${euro(r.ricavi)} - totale costi ${euro(r.costi)}`);
  riga("ROI", fmt(r.roi, 1) + "%", true, `utile lordo ${euro(r.utile)} / totale costi ${euro(r.costi)}`);
  riga(`Prezzo massimo di acquisto per un ROI del ${ROI_OBIETTIVO}%`, r.prezzo_max > 0 ? euro(Math.floor(r.prezzo_max / 1000) * 1000) : "non c'è", true,
    `il prezzo di acquisto più alto con cui l'utile è ancora il ${ROI_OBIETTIVO}% dei costi (notaio e provvigione ricalcolati)`);

  spazio(14); y += 2;
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...GRIGIO);
  doc.text(doc.splitTextToSize(testoPdf(`Stima indicativa fatta con i valori standard del business plan Immobiltrade (ristrutturazione ${fmt(pubLavMq(d))} €/mq tutto compreso, `
    + `durata ${STANDARD.mesi} mesi, costo finanziamento ${ONERI_PCT}% all'anno). Non è un'offerta né una valutazione definitiva: `
    + "i numeri vanno verificati da Immobiltrade."), L), M, y);
  const pagine = doc.getNumberOfPages();
  for (let p = 1; p <= pagine; p++) { doc.setPage(p); doc.setFontSize(7.5).setTextColor(...GRIGIO).text(`Immobiltrade · pagina ${p} di ${pagine}`, 105, 291, {align: "center"}); }
  return doc.output("blob");
}

function scarica(blob) {
  const u = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = u; a.download = nomeFile(); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function condividi() {
  if (!conto(cor.dati)) return;
  let blob;
  try { blob = creaPdf(); } catch (e) { $("n_pdf").textContent = "Non sono riuscito a creare il PDF: " + e.message; return; }
  const file = new File([blob], nomeFile(), {type: "application/pdf"});
  if (navigator.canShare && navigator.canShare({files: [file]})) {
    try { await navigator.share({files: [file], title: nomeFile().replace(/\.pdf$/, "")}); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  scarica(blob);
  $("n_pdf").textContent = "PDF scaricato: lo trovi nella cartella Download.";
}
$("pdf-condividi").addEventListener("click", condividi);
if ($("pdf-scarica")) $("pdf-scarica").addEventListener("click", () => { if (conto(cor.dati)) { scarica(creaPdf()); $("n_pdf").textContent = "PDF scaricato: lo trovi nella cartella Download."; } });
// sul computer «Condividi» solo se il browser lo sa fare (Safari del Mac, Edge/Chrome di Windows)
if (!MOBILE && !(navigator.canShare && navigator.canShare({files: [new File(["x"], "x.pdf", {type: "application/pdf"})]}))) $("pdf-condividi").hidden = true;

let salvato = null;
try { salvato = JSON.parse(localStorage.getItem(CHIAVE) || "null"); } catch (e) {}
nuovo(salvato);
if ("serviceWorker" in navigator && $("barra")) navigator.serviceWorker.register("sw.js").catch(() => {});
