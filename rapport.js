/* Rapport d'heures imprimable (A4 portrait) */
const MOIS_R = ["janvier","f\u00e9vrier","mars","avril","mai","juin","juillet","ao\u00fbt","septembre","octobre","novembre","d\u00e9cembre"];
function frNum(x, dec) { return x.toFixed(dec).replace(".", ","); }
function monthLabelR(ym) { const p = ym.split("-"); return MOIS_R[Number(p[1])-1] + " " + p[0]; }
function nextMonthR(ym) { let y = Number(ym.slice(0,4)), m = Number(ym.slice(5,7)); m++; if (m > 12) { m = 1; y++; } return y + "-" + String(m).padStart(2,"0"); }
function curMonth() { return todayISO().slice(0,7); }

function fillMonthSelects() {
  const from = document.getElementById("rFrom"), to = document.getElementById("rTo");
  if (!from || !to) return;
  from.innerHTML = ""; to.innerHTML = "";
  let ym = CONTRACT_START.slice(0,7);
  const end = curMonth();
  while (true) {
    const o1 = document.createElement("option"); o1.value = ym; o1.textContent = monthLabelR(ym);
    from.appendChild(o1); to.appendChild(o1.cloneNode(true));
    if (ym === end) break;
    ym = nextMonthR(ym);
  }
  from.value = end; to.value = end;
}
function setRapport(mode) {
  const end = curMonth(), start = CONTRACT_START.slice(0,7);
  const from = document.getElementById("rFrom"), to = document.getElementById("rTo");
  if (mode === "mois") { from.value = end; to.value = end; }
  else if (mode === "annee") {
    const y0 = end.slice(0,4) + "-01";
    from.value = (y0 < start) ? start : y0; to.value = end;
  } else { from.value = start; to.value = end; }
}
function showRapport() {
  const from = document.getElementById("rFrom").value, to = document.getElementById("rTo").value;
  document.getElementById("rapportPage").innerHTML = buildRapportHTML(from, to);
  document.getElementById("rapportOverlay").classList.add("on");
}
function closeRapport() { document.getElementById("rapportOverlay").classList.remove("on"); }

function fmtD(dt) { return dt.getUTCDate() + "/" + String(dt.getUTCMonth()+1).padStart(2,"0"); }

function buildRapportHTML(from, to) {
  if (to < from) { const t = from; from = to; to = t; }
  const capEnd = curMonth(); if (to > capEnd) to = capEnd;
  const today = toDate(todayISO());
  const lastSunday = new Date(today); lastSunday.setUTCDate(lastSunday.getUTCDate() - today.getUTCDay());
  const kn = isoWeek(lastSunday), kc = isoWeek(toDate(CONTRACT_START));
  const dd = String(today.getUTCDate()).padStart(2,"0"), mm = String(today.getUTCMonth()+1).padStart(2,"0");

  const rows = [];
  let totH = 0, totObj = 0, totEc = 0;
  for (let y = kc.year; y <= kn.year; y++) {
    const w0 = (y === kc.year) ? kc.week : 1;
    const w1 = (y === kn.year) ? kn.week : 53;
    for (let w = w0; w <= w1; w++) {
      const mon = new Date(Date.UTC(y, 0, 1));
      let guard = 0;
      while ((isoWeek(mon).week !== w || isoWeek(mon).year !== y) && guard < 400) { mon.setUTCDate(mon.getUTCDate()+1); guard++; }
      const sat = new Date(mon); sat.setUTCDate(sat.getUTCDate()+5);
      const satYm = fmtISO(sat).slice(0,7);
      if (satYm >= from && satYm <= to) {
        const h = sumWeek(y, w), obj = objectifWeek(y, w), ec = round2(h - obj);
        rows.push({ w: w, dd: fmtD(mon), df: fmtD(sat), h: h, obj: obj, ec: ec });
        totH += h; totObj += obj; totEc += ec;
      }
    }
  }

  const months = [];
  let totHeures = 0;
  let ym = from;
  while (true) {
    const inMonth = entries.filter(e => e.date.slice(0,7) === ym);
    const hs = round2(inMonth.reduce((s,e)=>s+dur(e),0));
    const jours = new Set(inMonth.map(e=>e.date)).size;
    months.push({ label: monthLabelR(ym), h: hs, j: jours });
    totHeures += hs;
    if (ym === to) break;
    ym = nextMonthR(ym);
  }

  const H = [];
  H.push('<h1>Rapport d\u2019heures travaill\u00e9es</h1>');
  const p1 = monthLabelR(from), p2 = monthLabelR(to);
  H.push('<div class="rsub">P\u00e9riode : ' + (from === to ? p1 : p1 + ' \u2014 ' + p2) + '</div>');
  H.push('<div class="rinfos">');
  H.push('<div><b>Salari\u00e9 :</b> Poursat S\u00e9bastien</div>');
  H.push('<div><b>Contrat :</b> Team87 \u2014 35 h / semaine, du lundi au samedi</div>');
  H.push('<div><b>D\u00e9but de contrat :</b> mercredi 4 novembre 2026</div>');
  H.push('<div><b>\u00c9dit\u00e9 le :</b> ' + dd + '/' + mm + '/' + today.getUTCFullYear() + '</div>');
  H.push('</div>');

  H.push('<h2 class="rh2">D\u00e9tail par semaine</h2>');
  H.push('<table class="rtable"><thead><tr><th>Semaine</th><th>Du \u2014 Au</th><th class="num">Heures faites</th><th class="num">Objectif</th><th class="num">\u00c9cart</th></tr></thead><tbody>');
  rows.forEach(r => {
    H.push('<tr><td>' + r.w + '</td><td>' + r.dd + ' \u2014 ' + r.df + '</td><td class="num">' + frNum(r.h,2) + ' h</td><td class="num">' + frNum(r.obj,2) + ' h</td><td class="num ' + (r.ec < 0 ? "rneg" : (r.ec > 0 ? "rpos" : "")) + '">' + (r.ec > 0 ? "+" : r.ec < 0 ? "\u2212" : "") + frNum(Math.abs(r.ec),2) + ' h</td></tr>');
  });
  H.push('<tr class="rtotal"><td>Total</td><td>' + rows.length + ' semaine' + (rows.length>1?"s":"") + ' compl\u00e8te' + (rows.length>1?"s":"") + '</td><td class="num">' + frNum(totH,2) + ' h</td><td class="num">' + frNum(totObj,2) + ' h</td><td class="num ' + (totEc < 0 ? "rneg" : (totEc > 0 ? "rpos" : "")) + '">' + (totEc > 0 ? "+" : totEc < 0 ? "\u2212" : "") + frNum(Math.abs(totEc),2) + ' h</td></tr>');
  H.push('</tbody></table>');
  H.push('<div class="rnote">Une semaine est rattach\u00e9e au mois de son samedi. Objectif de la premi\u00e8re semaine proratis\u00e9 au d\u00e9marrage du contrat (23,33 h).</div>');

  H.push('<h2 class="rh2">R\u00e9capitulatif par mois</h2>');
  H.push('<table class="rtable"><thead><tr><th>Mois</th><th class="num">Heures travaill\u00e9es</th><th class="num">Jours travaill\u00e9s</th></tr></thead><tbody>');
  months.forEach(m => { H.push('<tr><td>' + m.label + '</td><td class="num">' + frNum(m.h,2) + ' h</td><td class="num">' + m.j + '</td></tr>'); });
  H.push('</tbody></table>');

  H.push('<div class="rtotaux">');
  H.push('<div><b>' + frNum(totHeures,2) + ' h</b>Heures travaill\u00e9es sur la p\u00e9riode</div>');
  H.push('<div><b>' + frNum(totH,2) + ' h / ' + frNum(totObj,2) + ' h</b>Semaines compl\u00e8tes : faites / objectif</div>');
  H.push('<div><b class="' + (totEc < 0 ? "rneg" : "rpos") + '">' + (totEc < 0 ? "\u2212" : "+") + frNum(Math.abs(totEc),2) + ' h</b>\u00c9cart cumul\u00e9 sur les semaines compl\u00e8tes</div>');
  H.push('</div>');

  H.push('<div class="rfooter"><div>Fait \u00e0 ______________________,<br />le ____ / ____ / ________</div><div class="rsig"><div class="rline">Signature du salari\u00e9</div></div></div>');
  return H.join("\n");
}
