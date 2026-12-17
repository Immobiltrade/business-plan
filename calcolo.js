"use strict";
// Calcoli COPIATI da App Immobiltrade/immo/bp_semplice_comp/index.html (righe «DA QUI … FINE COPIA» + le due modifiche della piattaforma).
// Se cambia una formula lì (o nella web app visite / bp.py), ricopiarla qui. Copiato il 17/12/2026.
const $ = id => document.getElementById(id);
// ---------- DA QUI FINO A «FINE COPIA»: copiato dalla web app delle visite (Questionario visite/app/index.html).
// ---------- valori standard del business plan (gli stessi di immo/bp.py nell'App Immobiltrade)
const STANDARD = {
  lavori_mq: 1500, ricarico_edil: 15, architetto_pct: 10, due_diligence: 5000, rendering: 5000, assicurazioni: 20000,
  allacci: 5000, prov_acq_pct: 3, prov_ven_pct: 2, mesi: 24,  // Eric 03/12: agenzia acquisto 3% (prima 2%)
  costo_caparre: 0, costo_mutuo: 5, costo_crowd: 12, costo_privati: 10, margine_pct: 15,
};
const ONERI_PCT = 10;           // costo finanziamento = 10% ALL'ANNO degli altri costi per la durata (Eric 02/12; prima 10% fisso)
const MQ_NETTI_PCT = 10;        // lavori sui mq commerciali meno il 10% (mq netti), senza dettaglio (Eric 06/12)
const MUTUO_PCT = 50;           // la banca di solito dà il 50% di (acquisto + lavori)
const ROI_VERDE = 27.5, ROI_GIALLO = 20;  // semaforo (Eric 04/11: verde da metà scala della lancetta, 27,5%)
const ROI_OBIETTIVO = 30;       // per il "prezzo massimo"
// Superfici: oltre ai mq commerciali si possono scrivere i mq reali per categoria. Il CONTO usa sempre il dettaglio
// (mq reali × ristrutturazione e × rivendita di ogni riga). Massimiliano 03/12: i mq commerciali restano scrivibili;
// con il dettaglio diventano la somma dei mq commerciali delle righe (vedi mqCommRiga)
const CATEGORIE = ["Residenziale", "Giardino", "Garage / box", "Posti auto esterni", "Cantine"];
const nuovoDettaglio = () => CATEGORIE.map(categoria => ({categoria, mq_reali: null}));
const CFG = {
  righe: ["acquisto", "due_diligence", "notaio", "ristrutturazione", "architetto", "oneri_fin", "rendering",
          "assicurazioni", "imprevisti", "allacci", "cambio_uso", "extra", "prov_acquisto", "prov_vendita"].map(k => [k]),
  fonti: [["caparre", "", "costo_caparre"], ["mutuo", "", "costo_mutuo"], ["crowd", "", "costo_crowd"], ["privati", "", "costo_privati"]],
};

// righe del dettaglio come in immo/bp_comp e bp.py: lavori sui mq REALI (mq), rivendita sui mq COMMERCIALI (mq_comm);
// righe "a pezzi" (qui: A CORPO = 1 pezzo) con costo e prezzo totali
const aPezzi = x => x.tipo === "pezzi";
const supPiena = x => Number(aPezzi(x) ? x.pezzi : x.mq) > 0;
const mqVendita = x => aPezzi(x) ? 0 : Number(x.mq_comm ?? x.mq ?? 0);
const lavoriRiga = x => aPezzi(x) ? Number(x.pezzi || 0) * Number(x.lavori_pz || 0) : Number(x.mq || 0) * Number(x.lavori_mq || 0);
const ricaviRiga = x => aPezzi(x) ? Number(x.pezzi || 0) * Number(x.vendita_pz || 0) : mqVendita(x) * Number(x.vendita_mq || 0);
// ---------- calcolo: copiato da immo/bp_comp/index.html (stesse formule di immo/bp.py). Se cambia lì, va cambiato qui.
function calcola(v, rx = 1, lx = 1) {
  const g = k => Number(v[k] || 0), r = {};
  for (const k of ["acquisto", "due_diligence", "rendering", "assicurazioni", "allacci", "cambio_uso", "extra"]) r[k] = g(k);
  const sup = (v.superfici || []).filter(supPiena);
  r.ricavi = (sup.length ? sup.reduce((s, x) => s + ricaviRiga(x), 0) : g("mq") * g("vendita_mq")) * rx;
  r.mq_rif = g("mq") || sup.reduce((s, x) => s + mqVendita(x), 0);
  r.mq_lavori = g("mq") * (1 - g("mq_netti_pct") / 100);  // Eric 06/12: mq commerciali − 10% = mq netti (come bp.py)
  r.lavori_ditte = (v.lavori_tot ? v.lavori_tot : sup.length ? sup.reduce((s, x) => s + lavoriRiga(x), 0)
    : r.mq_lavori * g("lavori_mq")) * lx;
  r.ristrutturazione = r.lavori_ditte * (1 + g("ricarico_edil") / 100);
  r.ricarico_edil = r.ristrutturazione - r.lavori_ditte;
  r.notaio = r.acquisto ? (r.acquisto + r.due_diligence) * 0.09 + 3000 : 0;
  r.architetto = r.lavori_ditte * g("architetto_pct") / 100;
  r.imprevisti = r.lavori_ditte * 0.05;
  r.prov_acquisto = r.acquisto * g("prov_acq_pct") / 100;
  r.prov_vendita = r.ricavi * g("prov_ven_pct") / 100;
  if (v.caparre === null && v.caparre_pct !== null && v.caparre_pct !== undefined)
    v = Object.assign({}, v, {caparre: r.ricavi * v.caparre_pct / 100});
  if (v.mutuo === null && v.mutuo_pct !== null && v.mutuo_pct !== undefined)
    v = Object.assign({}, v, {mutuo: (r.acquisto + r.ristrutturazione) * v.mutuo_pct / 100});
  const base = CFG.righe.filter(x => x[0] !== "oneri_fin").reduce((s, x) => s + r[x[0]], 0);
  const eff = m => { const M = g("mesi"); const mm = Math.min(Math.max(Number(m) || 1, 1), Math.max(M, 1)); return Math.max(M - (mm - 1), 0) / 12; };
  const costo = {}; for (const [k, , ck] of CFG.fonti) costo[k] = g(ck) / 100 * eff(v["mese_" + k]);
  const conInv = (v.investitori || []).some(x => Number(x.importo));
  if (conInv) costo.privati = 0;
  const aggPrivati = !conInv ? 0 : v.investitori.reduce((s, x) => s + (Number(x.importo) || 0) * g("costo_privati") / 100 * eff(x.mese), 0);
  const blocchi = (v.crowd_blocchi || []).filter(x => Number(x.importo));
  if (blocchi.length) { v = Object.assign({}, v, {crowd: blocchi.reduce((s, x) => s + Number(x.importo), 0)}); costo.crowd = 0; }
  const aggCrowd = blocchi.reduce((s, x) => s + Number(x.importo) * g("costo_crowd") / 100 * eff(x.mese), 0);
  const vuote = CFG.fonti.map(f => f[0]).filter(k => v[k] === null);
  const pieni = CFG.fonti.reduce((s, f) => s + Number(v[f[0]] || 0), 0);
  let oneriPieni = CFG.fonti.reduce((s, f) => s + Number(v[f[0]] || 0) * costo[f[0]], 0) + aggPrivati + aggCrowd;
  // costo finanziamento a mano, oppure (Eric 02/12) % annua × anni sugli altri costi: stesso conto di bp.py
  const aMano = v.oneri_manuali !== null && v.oneri_manuali !== undefined && v.oneri_manuali !== "";
  const kFin = v.costo_fin_pct === null || v.costo_fin_pct === undefined || v.costo_fin_pct === "" ? null : Number(v.costo_fin_pct) / 100 * g("mesi") / 12;
  const manuali = aMano || kFin !== null;
  if (manuali) { for (const k in costo) costo[k] = 0; oneriPieni = aMano ? Number(v.oneri_manuali) || 0 : base * kFin; }
  r.fonti = {}; for (const [k] of CFG.fonti) r.fonti[k] = Number(v[k] || 0);
  r.auto = null;
  if (vuote.length === 1) {
    const c = costo[vuote[0]];
    const t = (base + oneriPieni - pieni * c) / (1 - c);
    if (t > pieni) { r.fonti[vuote[0]] = t - pieni; r.auto = vuote[0]; }
  }
  r.oneri_fonte = {}; for (const k of Object.keys(r.fonti)) r.oneri_fonte[k] = r.fonti[k] * costo[k];
  if (!manuali) { r.oneri_fonte.privati += aggPrivati; r.oneri_fonte.crowd += aggCrowd; }
  r.oneri_fin = manuali ? oneriPieni : Object.values(r.oneri_fonte).reduce((a, b) => a + b, 0);
  r.costi = base + r.oneri_fin;
  r.utile = r.ricavi - r.costi;
  r.roi = r.costi ? r.utile / r.costi * 100 : null;
  r.scoperto = r.costi - Object.values(r.fonti).reduce((a, b) => a + b, 0);
  r.vuote = vuote;
  const mk = g("ricarico_edil") / 100;
  r.margine = (r.ricavi - r.acquisto) * g("margine_pct") / 100;
  const obiettivo = r.ricavi - r.margine;
  r.spese_fisse = ["due_diligence", "notaio", "rendering", "assicurazioni", "allacci", "cambio_uso", "extra", "prov_acquisto", "prov_vendita"]
    .reduce((s, k) => s + r[k], 0);
  const kB = aMano ? null : kFin;
  r.oneri_budget = kB !== null ? obiettivo * kB / (1 + kB) : oneriPieni + (vuote.length === 1 ? Math.max(obiettivo - pieni, 0) * costo[vuote[0]] : 0);
  const prof = (g("architetto_pct") + 5) / 100;
  const ditte = (obiettivo - r.oneri_budget - r.spese_fisse - r.acquisto) / (1 + mk + prof);
  r.budget_edil = ditte;
  r.prof_budget = ditte * prof;
  r.budget_ristrutturazione = ditte * (1 + mk);
  r.par = {oneriPieni, pieni, mk, prof, c: vuote.length === 1 ? costo[vuote[0]] : null, kFin: kB};
  return r;
}
// Prezzo di acquisto che dà esattamente il totale costi "obiettivo" (copiato da immo/bp_comp/index.html)
function prezzoDa(r, v, obiettivo) {
  const p = r.par, pct = Number(v.prov_acq_pct || 0) / 100;
  const oneri = p.kFin !== null ? obiettivo * p.kFin / (1 + p.kFin) : p.oneriPieni + (p.c !== null ? Math.max(obiettivo - p.pieni, 0) * p.c : 0);
  const base = CFG.righe.filter(x => x[0] !== "oneri_fin").reduce((s, x) => s + r[x[0]], 0);
  const resto = base - r.acquisto - r.notaio - r.prov_acquisto;
  return (obiettivo - oneri - resto - r.due_diligence * 0.09 - 3000) / (1.09 + pct);
}

// ---------- dalla visita ai campi del business plan (stessi nomi di immo/bp.py: così l'app li legge senza ricopiare)
const daK = n => n === null ? null : (n < 10000 ? n * 1000 : n);  // 285 = 285.000 € (come nel business plan)
// Eric 29/10: ogni superficie può avere la sua ristrutturazione e la sua rivendita al mq; vuote = i valori generali
// Massimiliano 03/12: colonna mq COMMERCIALI per riga (vuota = coefficienti ufficiali DPR 138/98) e, per garage,
// posti auto e cantine, la spunta A CORPO (costo e prezzo totali). Il conto usa sempre queste righe.
const A_CORPO = ["Garage / box", "Posti auto esterni", "Cantine"];
const corpo = x => !!x.a_corpo && A_CORPO.includes(x.categoria);
const piena = x => corpo(x) ? (x.mq_reali > 0 || x.lavori_corpo > 0 || x.vendita_corpo > 0) : Number(x.mq_reali) > 0;
// coefficiente ufficiale: residenziale = reali + 10% (reali / 0,9), giardino 10% fino ai mq della casa + 2% oltre, cantine 25% (non comunicanti),
// garage e posti auto 0 (si vendono a pezzo: meglio A CORPO, o scrivere a mano i loro mq commerciali)
// Eric 03/12: residenziale, i mq reali (netti) sono il 10% in meno dei commerciali (lordi): commerciali = reali / 0,9
const NETTI = 0.9;
const casaComm = d => Math.round((d.dettaglio || []).filter(y => y.categoria === "Residenziale").reduce((s, y) => s + (Number(y.mq_reali) || 0), 0) / NETTI * 10) / 10;
function mqCommCoeff(d, x) {
  const m = Number(x.mq_reali) || 0;
  if (x.categoria === "Residenziale") return Math.round(m / NETTI * 10) / 10;
  if (x.categoria === "Giardino") {
    const casa = casaComm(d);  // il 10% del giardino vale fino alla superficie (commerciale) della casa
    return Math.round((Math.min(m, casa) * 0.10 + Math.max(m - casa, 0) * 0.02) * 10) / 10;
  }
  if (x.categoria === "Cantine") return Math.round(m * 0.25 * 10) / 10;
  return 0;
}
// Eric 03/12: e viceversa, dai mq commerciali ai mq reali (stessi coefficienti). Garage e posti auto (0%) non si convertono.
const CONVERTIBILI = ["Residenziale", "Giardino", "Cantine"];
function mqRealiDaComm(d, x) {
  const c = Number(x.mq_comm) || 0;
  if (x.categoria === "Residenziale") return Math.round(c * NETTI * 10) / 10;
  if (x.categoria === "Cantine") return Math.round(c / 0.25 * 10) / 10;
  if (x.categoria === "Giardino") {
    const casa = casaComm(d);
    return Math.round((c <= casa * 0.10 ? c / 0.10 : casa + (c - casa * 0.10) / 0.02) * 10) / 10;
  }
  return null;
}
const mqCommRiga = (d, x) => x.mq_comm !== null && x.mq_comm !== undefined && x.mq_comm !== "" ? Number(x.mq_comm) : mqCommCoeff(d, x);
// Eric 29/10: ogni superficie può avere la sua ristrutturazione e la sua rivendita al mq; vuote = i valori generali
// Eric 10/12 (regole BP, come app visite v44): giardino, garage, posti auto e cantine 500 €/mq dei loro mq reali, se non si scrive altro;
// a corpo: lavori = mq reali × 500 se il totale è vuoto. Solo il residenziale usa la ristrutturazione generale (1.500).
const LAVORI_ACCESSORI = 500;
const lavoriRigaMq = (d, x) => x.lavori_mq > 0 ? x.lavori_mq : x.categoria === "Residenziale" ? lavoriMq(d) : LAVORI_ACCESSORI;
// Eric 10/12 (app visite v45): a corpo con il numero di unità: lavori_corpo e vendita_corpo sono PER UNITÀ (vuoto = 1 unità).
const unitaCorpo = x => Number(x.unita) > 0 ? Number(x.unita) : 1;
const lavoriCorpo = x => x.lavori_corpo > 0 ? x.lavori_corpo : Math.round((Number(x.mq_reali) || 0) * LAVORI_ACCESSORI / unitaCorpo(x));
function righeDettaglio(d) {
  return (d.dettaglio || []).filter(piena).map(x => corpo(x)
    ? {categoria: x.categoria, tipo: "pezzi", pezzi: unitaCorpo(x), mq: x.mq_reali || null, lavori_pz: lavoriCorpo(x), vendita_pz: x.vendita_corpo || 0}
    : {categoria: x.categoria, mq: x.mq_reali, mq_comm: mqCommRiga(d, x), lavori_mq: lavoriRigaMq(d, x),
       vendita_mq: x.vendita_mq > 0 ? x.vendita_mq : d.vendita_mq});
}
const n1 = n => fmt(n, n % 1 ? 1 : 0);
// spiegazione dei ricavi ("vendita_mq") o dei lavori ("lavori_mq") riga per riga
const spiegaSup = (sup, k) => sup.map(x => aPezzi(x) ? `${x.categoria.toLowerCase()} a corpo ${x.pezzi > 1 ? x.pezzi + " × " : ""}${euro(k === "vendita_mq" ? x.vendita_pz : x.lavori_pz)}`
  : `${n1(k === "vendita_mq" ? mqVendita(x) : x.mq)} mq × ${fmt(x[k])} €/mq`).join(" + ");
// mq commerciali: con il dettaglio = somma dei commerciali delle righe (non modificabile), senza = quelli scritti
function mqComm(d) {
  const det = righeDettaglio(d);
  return det.length ? Math.round(det.reduce((s, x) => s + mqVendita(x), 0) * 10) / 10 : d.mq;
}
const lavoriMq = d => d && d.lavori_mq > 0 ? d.lavori_mq : STANDARD.lavori_mq;  // Eric 29/10: si può cambiare, se no 1.500
function perBp(d) {
  const det = righeDettaglio(d);
  const v = Object.assign({}, STANDARD, {
    acquisto: daK(d.prezzo), mq: mqComm(d), vendita_mq: d.vendita_mq, lavori_mq: lavoriMq(d),
    superfici: det,
    cambio_uso: d.cambio_uso === "si" ? (d.oneri_cambio_uso || 0) : 0,
    caparre: null, caparre_pct: null, mutuo: null, mutuo_pct: MUTUO_PCT, crowd: null, privati: null,
    lavori_tot: null,
    oneri_manuali: null, costo_fin_pct: ONERI_PCT, investitori: [], crowd_blocchi: [],
    mq_netti_pct: MQ_NETTI_PCT,  // Eric 06/12: con i soli mq commerciali i lavori si fanno sui mq commerciali − 10%
    // Eric 03/12: le visite nuove nascono con il 3%; quelle di prima (senza il campo) restano al 2% di allora
    prov_acq_pct: d.prov_acq_pct ?? 2,
  });
  return v;
}
function conto(d) {
  const det = righeDettaglio(d);
  if (!d || !d.prezzo || !(det.length ? det.some(x => ricaviRiga(x) > 0) : d.mq > 0 && d.vendita_mq > 0)) return null;
  const v = perBp(d), r = calcola(v);
  // tetto da rifare: solo un'informazione, il ROI non cambia (Eric 26/10: così è uguale al business plan del progetto)
  // prezzo massimo: costi totali = ricavi / (1 + ROI), di cui gli oneri sono il 10% degli altri costi
  const altri = r.ricavi / (1 + ROI_OBIETTIVO / 100) / (1 + ONERI_PCT / 100 * v.mesi / 12);
  const resto = r.costi - r.oneri_fin - r.acquisto - r.notaio - r.prov_acquisto;
  r.prezzo_max = (altri - resto - r.due_diligence * 0.09 - 3000) / (1.09 + v.prov_acq_pct / 100);
  r.v = v;
  return r;
}
const semaforo = r => !r || r.roi === null ? "" : r.roi >= ROI_VERDE ? "verde" : r.roi >= ROI_GIALLO ? "giallo" : "rosso";

// ---------- numeri all'italiana
function numero(s) {
  s = String(s ?? "").replace(/[\s€]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
function fmt(n, dec = 0) {  // 1.500 e 285,5 (sempre con i puntini, anche sotto i 10.000)
  if (n === null || n === undefined || !Number.isFinite(n)) return "–";
  const [i, d] = Math.abs(n).toFixed(dec).split(".");
  return (n < 0 && Number(i + (d || "")) ? "-" : "") + i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d ? "," + d : "");
}
const euro = n => fmt(Math.round(n)) + " €";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
function vociConto(r) {  // [voce, euro, spiegazione]: le stesse nel riquadro del conto e nel PDF.
  // Eric 04/12: una riga per voce, con gli stessi nomi e lo stesso ordine del business plan della piattaforma (immo/bp.py RIGHE)
  const v = r.v;
  return [
    ["Ricavi", r.ricavi, v.superfici.length ? spiegaSup(v.superfici, "vendita_mq") : `${fmt(r.mq_rif, r.mq_rif % 1 ? 1 : 0)} mq × ${fmt(v.vendita_mq)} €/mq`],
    ["Acquisto", r.acquisto],
    ["Due diligence", r.due_diligence, "cifra standard"],
    ["Notaio + imposte", r.notaio, "(acquisto + due diligence) × 9% + 3.000 €"],
    ["Costo ristrutturazione", r.ristrutturazione, `${v.superfici.length ? spiegaSup(v.superfici, "lavori_mq") : `${n1(r.mq_lavori)} mq netti (commerciali −${v.mq_netti_pct}%) × ${fmt(lavoriMq(r.v))} €/mq`} + ricarico Edilenergetica ${v.ricarico_edil}%`],
    ["Professionisti", r.architetto, `${v.architetto_pct}% dei lavori delle ditte`],
    ["Costo finanziamento", r.oneri_fin, `${ONERI_PCT}% all'anno degli altri costi × ${v.mesi} mesi`],
    ["Rendering", r.rendering, "cifra standard"],
    ["Assicurazioni / fidejussioni", r.assicurazioni, "cifra standard"],
    ["Imprevisti", r.imprevisti, "5% dei lavori delle ditte"],
    ["Allacciamenti vari (gas, luce, tel…)", r.allacci, "cifra standard"],
    ...(r.cambio_uso ? [["Oneri cambio destinazione d'uso", r.cambio_uso, "scritti nella visita"]] : []),
    ["Provvigioni agenzia acquisto", r.prov_acquisto, `${v.prov_acq_pct}% del prezzo di acquisto`],
    ["Provvigioni agenzia in vendita", r.prov_vendita, `${v.prov_ven_pct}% dei ricavi`],
  ];
}
// come si calcola ogni voce, con i numeri di questa visita: nel PDF e nella finestrella del «?» (Eric 04/12)
function comeVoci(r, d, x = "×") {
  const v = r.v, mq = fmt(r.mq_rif, r.mq_rif % 1 ? 1 : 0), altri = r.costi - r.oneri_fin, std = "cifra standard del business plan";
  const sup = k => spiegaSup(v.superfici, k).replace(/×/g, x);
  return {
    "Ricavi": `${v.superfici.length ? sup("vendita_mq") : `${mq} mq ${x} ${fmt(v.vendita_mq)} €/mq`} = ${euro(r.ricavi)}`,
    "Due diligence": std,
    "Notaio + imposte": `(acquisto ${euro(r.acquisto)} + due diligence ${euro(r.due_diligence)}) ${x} 9% + 3.000 € = ${euro(r.notaio)}`,
    "Costo ristrutturazione": `${v.superfici.length ? sup("lavori_mq") : `${n1(r.mq_lavori)} mq netti (${mq} mq commerciali − ${v.mq_netti_pct}%) ${x} ${fmt(lavoriMq(d))} €/mq`} = ${euro(r.lavori_ditte)} di lavori delle ditte, + ricarico Edilenergetica ${v.ricarico_edil}% (${euro(r.ricarico_edil)}) = ${euro(r.ristrutturazione)}`,
    "Professionisti": `${v.architetto_pct}% dei lavori delle ditte ${euro(r.lavori_ditte)} (senza ricarico) = ${euro(r.architetto)}`,
    "Costo finanziamento": `${ONERI_PCT}% all'anno del totale di tutti gli altri costi (${euro(altri)}) per ${v.mesi} mesi: ${euro(altri)} ${x} ${ONERI_PCT}% ${x} ${fmt(v.mesi / 12, v.mesi % 12 ? 1 : 0)} anni = ${euro(r.oneri_fin)}`,
    "Rendering": std,
    "Assicurazioni / fidejussioni": std,
    "Imprevisti": `5% dei lavori delle ditte ${euro(r.lavori_ditte)} (senza ricarico) = ${euro(r.imprevisti)}`,
    "Allacciamenti vari (gas, luce, tel…)": std,
    "Oneri cambio destinazione d'uso": "oneri al Comune scritti nella visita",
    "Provvigioni agenzia acquisto": `${v.prov_acq_pct}% del prezzo di acquisto ${euro(r.acquisto)} = ${euro(r.prov_acquisto)}`,
    "Provvigioni agenzia in vendita": `${v.prov_ven_pct}% dei ricavi ${euro(r.ricavi)} = ${euro(r.prov_vendita)}`,
  };
}
// tachimetro del ROI come nella piattaforma (immo/vetrina.py lancetta): scala 15–40%, sei colori, verde da 27,5%
function lancetta(valore) {
  const cx = 50, cy = 46, R = 38, r0 = 27, col = ["#E53935", "#FB8C00", "#FDD835", "#9CCC65", "#43A047", "#1B5E20"];
  const ang = v => Math.PI * (1 - (v - 15) / 25), pt = (a, d) => [cx + d * Math.cos(a), cy - d * Math.sin(a)], f = n => n.toFixed(1);
  let s = "";
  col.forEach((c, i) => {
    const a1 = 15 + i * 25 / 6, a2 = a1 + 25 / 6, [x1, y1] = pt(ang(a1), R), [x2, y2] = pt(ang(a2), R), [x3, y3] = pt(ang(a2), r0), [x4, y4] = pt(ang(a1), r0);
    s += `<path d="M${f(x1)},${f(y1)} A${R},${R} 0 0 1 ${f(x2)},${f(y2)} L${f(x3)},${f(y3)} A${r0},${r0} 0 0 0 ${f(x4)},${f(y4)} Z" fill="${c}"/>`;
  });
  const [x, y] = pt(ang(Math.max(15, Math.min(40, valore))), R - 4);
  s += `<line x1="${cx}" y1="${cy}" x2="${f(x)}" y2="${f(y)}" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4.5" fill="currentColor"/>`;
  return `<svg class="lancetta" viewBox="0 0 100 52" role="img" aria-label="ROI ${fmt(valore)}%">${s}</svg>`;
}
// ---------- FINE COPIA dalla web app delle visite

// Eric 04/12/2026 (come il business plan completo della piattaforma): fino a 99.999 il prezzo è in migliaia
const daKpiattaforma = n => n === null || n === undefined ? null : (n < 100000 ? n * 1000 : n);
const perBpVisite = perBp;
// Eric 06/12/2026: niente cambio d'uso qui; al suo posto «Eventuali spese extra» con la descrizione (voce extra del BP)
perBp = d => Object.assign(perBpVisite(d), {acquisto: daKpiattaforma(d.prezzo), cambio_uso: 0,
  extra: Number(d.extra) || 0, extra_descr: (d.extra_descr || "").trim() || null});
const vociVisite = vociConto;
vociConto = r => {
  const voci = vociVisite(r).filter(x => x[0] !== "Oneri cambio destinazione d'uso");
  if (r.extra) voci.splice(voci.findIndex(x => x[0] === "Provvigioni agenzia acquisto"), 0,
    ["Eventuali spese extra" + (r.v.extra_descr ? ": " + r.v.extra_descr : ""), r.extra, "scritte a mano"]);
  return voci;
};
