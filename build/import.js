/* ---------- Importe: eine Stelle für alle Dateien ----------
   Jede Datei wird erkannt, im Drive unter Importe/Art/Jahr abgelegt und, wenn möglich, gleich eingelesen. */
let IMP=[];try{IMP=JSON.parse(localStorage.getItem('minerva6.importe')||'[]')}catch(e){IMP=[]}
let impBusy='';
const impLog=o=>{IMP.unshift(o);IMP=IMP.slice(0,20);try{localStorage.setItem('minerva6.importe',JSON.stringify(IMP))}catch(e){}};
const dNum=v=>{const s=String(v||'').replace(/[€\s]/g,'');return Number(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s)};
const dIso=v=>{const m=String(v||'').match(/^(\d\d)\.(\d\d)\.(\d\d(\d\d)?)$/);if(m)return (m[3].length===2?'20'+m[3]:m[3])+'-'+m[2]+'-'+m[1];return /^\d{4}-\d\d-\d\d$/.test(v)?v:''};

/** CSV mit Anführungszeichen; Trennzeichen wird an der Kopfzeile erkannt. */
function csv(text){text=text.replace(/^﻿/,'');const head=text.slice(0,3000),sep=(head.match(/;/g)||[]).length>(head.match(/,/g)||[]).length?';':',';
 const out=[];let row=[],f='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===sep){row.push(f);f=''}else if(c==='\n'){row.push(f);out.push(row);row=[];f=''}else if(c!=='\r')f+=c}
 if(f||row.length){row.push(f);out.push(row)}return out}
const objs=(rows,at)=>{const h=rows[at].map(x=>x.trim());return rows.slice(at+1).filter(r=>r.length>1).map(r=>{const o={};h.forEach((k,i)=>o[k]=(r[i]||'').trim());return o})};
async function textOf(file){const buf=await file.arrayBuffer();const u=new TextDecoder('utf-8').decode(buf);return u.includes('�')?new TextDecoder('windows-1252').decode(buf):u}

/* Kategorien: zuerst aus den bisherigen Buchungen desselben Empfängers, sonst nach Stichwort. */
const nn=n=>String(n).toLowerCase().replace(/[^a-zäöüß0-9]+/g,' ').trim();
const KW=[[/rewe|edeka|lidl|aldi|netto|penny|kaufland|denns|bio company|alnatura/,'Lebensmittel'],[/dm drogerie|rossmann|friseur|barber/,'Drogerie & Friseur'],[/apotheke|zahnarzt|praxis|labor/,'Arzt & Apotheke'],
 [/urban sports|sunday natural|fitness|gym/,'Sport & Wellness'],[/nintendo|playstation|sony inter|steam|hoyoverse|cognosphere|eneba|valve|epic games|google play|google payment/,'Gaming'],[/netflix|disney|spotify|warner bros|discovery|hbo|rtl/,'Streaming'],
 [/openai|perplexity|adobe|paddle|anthropic|claude|google one/,'KI- & Software-Abos'],[/bvg|deutsche bahn|db vertrieb|flixbus|uber|bolt|freenow|lime|odeg/,'Mobilität'],[/saturn|mediamarkt|cyberport|alternate|samsung/,'Elektronik'],
 [/ikea|obi|bauhaus|hornbach|jysk|dille|action/,'Einrichtung & Ausstattung'],[/vapiano|burger|mcdonald|restaurant|pizza|doner|cafe|café|bäckerei|baeckerei|wolt|lieferando|imbiss|sushi|bistro/,'Restaurants & Imbiss'],[/zoo palast|cinemaxx|yorck|eventim|ticketmaster/,'Kino & Veranstaltungen'],
 [/zalando|uniqlo|zara|snipes|about you/,'Bekleidung'],[/vattenfall|green planet|greenpeace energy|strom/,'Strom'],[/telekom|vodafone|congstar/,'Internet & Mobilfunk'],[/debeka|huk|allianz|versicher/,'Versicherungen'],[/trade republic|scalable|finvesto|ebase/,'Kapitalanlage'],[/rundfunk|finanzamt|bezirksamt/,'Gebühren & Steuern']];
function learnMap(){const g={};(BU||[]).forEach(r=>{if(r[6]==='Noch zuordnen')return;const k=nn(r[4]);(g[k]=g[k]||{})[r[6]]=(g[k][r[6]]||0)+1});
 const out={};Object.keys(g).forEach(k=>{const e=Object.entries(g[k]).sort((a,b)=>b[1]-a[1]),n=e.reduce((a,x)=>a+x[1],0);if(e[0][1]/n>=.6)out[k]=e[0][0]});out.arbeitgeber=new Set(Object.keys(g).filter(k=>g[k]['Gehalt']));return out}
function katFor(name,zweck,L){const n=nn(name),t=n+' '+nn(zweck);
 if(n.startsWith('paypal europe'))return 'PayPal-Einzug';
 if(/lohn ?gehalt|(^| )gehalt( |$)/.test(t))return 'Gehalt';
 if(L.arbeitgeber.has(n))return 'Auslage Arbeitgeber';
 if(/kreditkartenabrechnung|visa abrechnung/.test(t))return 'Umbuchung eigene Konten';
 if(L[n])return L[n];
 const k=KW.find(x=>x[0].test(n));return k?k[1]:'Noch zuordnen'}

/* ---- Leser je Dateiart: liefern Zeilen [Datum, Konto, Betrag, Empfänger, Zweck, Kategorie|'' , Quelle] ---- */
function readPaypal(rows){const l=objs(rows,0),conv={};
 l.forEach(p=>{if(p['Typ']==='Allgemeine Währungsumrechnung'&&p['Währung']==='EUR')conv[p['Zugehöriger Transaktionscode']]=dNum(p['Brutto'])});
 const skip=/Bankgutschrift|Autorisierung|Einbehaltung|Währungsumrechnung|Von Nutzer eingeleitete|ACH|Kontoausgleich/;
 return l.filter(p=>!skip.test(p['Typ'])&&p['Status']==='Abgeschlossen').map(p=>{let a=dNum(p['Brutto']);
  if(p['Währung']!=='EUR'){const k=conv[p['Transaktionscode']]!=null?p['Transaktionscode']:p['Zugehöriger Transaktionscode'];if(conv[k]==null)return null;a=conv[k]}
  return [dIso(p['Datum']),'PayPal',a,p['Name']||p['Typ'],[p['Betreff'],p['Hinweis'],p['Artikelbezeichnung']].filter(Boolean).join(' '),'','PayPal']}).filter(x=>x&&x[0])}
function readDkbCsv(rows){const at=rows.findIndex(r=>r.some(c=>/^Buchungsdatum$|^Buchungstag$/.test(c.trim())));
 return objs(rows,at).filter(o=>!/vorgemerkt/i.test(o['Status']||'')).map(o=>{const a=dNum(o['Betrag (€)']||o['Betrag (EUR)']||o['Betrag']);
  const name=a<0?(o['Zahlungsempfänger*in']||o['Auftraggeber / Begünstigter']):(o['Zahlungspflichtige*r']||o['Auftraggeber / Begünstigter']);
  return [dIso(o['Buchungsdatum']||o['Buchungstag']),'Girokonto',a,name||'',o['Verwendungszweck']||'','','DKB']}).filter(x=>x[0]&&isFinite(x[2]))}
async function pdfLines(file){
 if(!window.pdfjsLib)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='lib/pdf.min.js';s.onload=ok;s.onerror=()=>no(new Error('PDF-Leser lädt nicht. Bitte mit Internet noch einmal.'));document.head.appendChild(s)});
 pdfjsLib.GlobalWorkerOptions.workerSrc='lib/pdf.worker.min.js';
 const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise,lines=[];
 for(let n=1;n<=doc.numPages;n++){const it=(await (await doc.getPage(n)).getTextContent()).items.filter(i=>i.str.trim()).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5]})).sort((a,b)=>b.y-a.y||a.x-b.x);
  let cur=null;for(const i of it){if(!cur||Math.abs(cur.y-i.y)>2.5){cur={y:i.y,p:[]};lines.push(cur)}cur.p.push(i)}}
 return lines.map(l=>{l.p.sort((a,b)=>a.x-b.x);return {x:l.p[0].x,t:l.p.map(i=>i.s).join(' ').replace(/\s+/g,' ').trim()}})}
/** DKB-Umsätze als PDF: „Datum  Empfänger  Betrag“, darunter eingerückt IBAN und Verwendungszweck. */
async function readDkbPdf(file){const L=await pdfLines(file),out=[];let cur=null,soll=0;
 for(const l of L){const a=l.t.match(/Anzahl der Transaktionen: (\d+)/);if(a)soll=+a[1];
  const m=l.t.match(/^(\d\d\.\d\d\.\d{4}) (.+?) (-?[\d.]*\d[.,]\d\d)$/);
  if(m){cur=[dIso(m[1]),'Girokonto',dNum(m[3]),m[2],'','','DKB'];out.push(cur);continue}
  if(/^(Deutsche Kreditbank|Datum Erläuterung)|Seite \d+ von/.test(l.t)){cur=null;continue}
  if(cur&&l.x>80)cur[4]=(cur[4]+' '+l.t).trim().slice(0,160)}
 if(!out.length)throw new Error('In dieser PDF habe ich keine DKB-Umsätze gefunden.');
 if(soll&&out.length!==soll)throw new Error('Nur '+out.length+' von '+soll+' Umsätzen gelesen. Ich habe nichts übernommen.');
 return out}
function readEigene(rows){return objs(rows,0).map(o=>[dIso(o['Datum']),o['Konto'],Number(o['Betrag']),o['Empfaenger'],o['Zweck'],o['Kategorie'],o['Quelle']]).filter(x=>x[0]&&isFinite(x[2]))}
function readGym(rows){return objs(rows,0).map(o=>({datum:dIso(o['Date']),zeit:o['Time'],plan:o['Routine'],uebung:o['Exercise'],satz:o['Set'],kg:dNum(String(o['Weight']).replace('.',',')),wdh:o['Reps']})).filter(s=>s.datum&&s.uebung)}

/** Schon Vorhandenes weglassen: bis zum Ende des Finanzguru-Verlaufs ist alles da, danach zählt Datum+Konto+Betrag. */
function nurNeue(z){const ende={},da={};(BU||[]).forEach(r=>{if(r[7]==='Finanzguru'&&r[1]>(ende[r[2]]||''))ende[r[2]]=r[1];const k=r[1]+'|'+r[2]+'|'+Math.round(r[3]*100);da[k]=(da[k]||0)+1});
 return z.filter(x=>{if(x[6]!=='Finanzguru'&&x[0]<=(ende[x[1]]||''))return false;const k=x[0]+'|'+x[1]+'|'+Math.round(x[2]*100);if(da[k]){da[k]--;return false}return true})}
async function buchen(z){BU=await apiT(120000,'v6Buchungen');
 const neu=nurNeue(z),L=learnMap();neu.forEach(x=>{if(!x[5])x[5]=katFor(x[3],x[4],L)});
 for(let i=0;i<neu.length;i+=800){impBusy='Speichere Buchungen '+Math.min(i+800,neu.length)+' von '+neu.length+' …';render(false);await apiT(180000,'v6BuchungenNeu',neu.slice(i,i+800))}
 buT=0;buLoad(true);
 const offen=neu.filter(x=>x[5]==='Noch zuordnen').length;
 return neu.length+' neue Buchungen'+(z.length-neu.length?', '+(z.length-neu.length)+' schon vorhanden':'')+(offen?', '+offen+' noch zuzuordnen':'')}

function b64(file){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(new Error('Datei nicht lesbar.'));r.readAsDataURL(file)})}
const range=z=>{if(!z.length)return '';const d=z.map(x=>x[0]||x.datum).sort();return d[0]+' bis '+d[d.length-1]};

/** Erkennt die Art, liest aus, legt ab. */
async function importiere(file){const n=file.name,ext=(n.split('.').pop()||'').toLowerCase();
 let art='Sonstiges',was='',lesen=null,zeit='';
 if(ext==='pdf'&&/dkb|umsätze|umsaetze/i.test(n)){art='Bank';was='DKB-Auszug (PDF)';const z=await readDkbPdf(file);zeit=range(z);lesen=()=>buchen(z)}
 else if(ext==='xlsx'&&/finanzguru/i.test(n)){art='Finanzguru';was='Finanzguru-Export';lesen=async()=>'abgelegt (der Verlauf steckt schon in den Buchungen)'}
 else if(ext==='csv'||ext==='txt'){const rows=csv(await textOf(file)),h=(rows[0]||[]).map(x=>x.trim()),all=rows.slice(0,15).map(r=>r.join(';')).join('\n');
  if(h[0]==='ID'&&h.includes('Kategorie')&&h.includes('Konto')){art='Bank';was='MINERVA-Buchungen';const z=readEigene(rows);zeit=range(z);lesen=()=>buchen(z)}
  else if(h.includes('Transaktionscode')&&h.includes('Brutto')){art='PayPal';was='PayPal-Aktivitäten';const z=readPaypal(rows);zeit=range(z);lesen=()=>buchen(z)}
  else if(h.includes('Exercise')&&h.includes('Reps')){art='Training';was='GymRun-Trainings';const z=readGym(rows);zeit=range(z);lesen=async()=>{const r=await apiT(180000,'v6GymRun',z);TR=null;return r.tage?r.tage+' Trainingstage ins Training-Sheet übernommen':'alle Tage waren schon im Training-Sheet'}}
  else if(/Buchungsdatum|Buchungstag/.test(all)){art='Bank';was='DKB-Umsätze (CSV)';const z=readDkbCsv(rows);zeit=range(z);lesen=()=>buchen(z)}
  else if(/Aktivitätstyp|Ruheherzfrequenz|Body Battery|Schlaf|Gewicht|HFV|Stress/i.test(all+n)){art='Garmin';was='Garmin-Export';lesen=async()=>'abgelegt (Claude trägt ihn ins Training-Sheet ein)'}
  else was='unbekannte Liste'}
 else was='Datei';
 impBusy=n+': wird abgelegt …';render(false);
 const abl=await apiT(180000,'v6Ablage',art,n,file.type,await b64(file),zeit);
 impBusy=n+': wird eingelesen …';render(false);
 const info=lesen?await lesen():'abgelegt';
 impLog({t:Date.now(),n,was,info,pfad:abl.pfad,ok:1})}

async function importStart(files){if(impBusy)return;const l=[...files];
 // eigene Buchungsdatei zuerst, damit spätere Auszüge nur ergänzen
 l.sort((a,b)=>(/minerva-buchungen/i.test(b.name)?1:0)-(/minerva-buchungen/i.test(a.name)?1:0));
 for(const f of l){impBusy=f.name+' …';render(false);
  try{await importiere(f)}catch(e){impLog({t:Date.now(),n:f.name,was:'Nicht übernommen',info:e.message,pfad:'',ok:0})}}
 impBusy='';render(false);toast('Import fertig')}

const impZone=()=>'<label class="drop" id="drop">'+ic('up',30)+'<b>'+(impBusy?esc(impBusy):'Dateien auswählen oder hierher ziehen')+'</b><span>'+(impBusy?'Bitte die App offen lassen.':'Die App erkennt selbst, was es ist. Mehrere auf einmal gehen.')+'</span><input type="file" id="impf" multiple accept=".csv,.txt,.pdf,.xlsx"'+(impBusy?' disabled':'')+'></label>';
const impList=n=>'<ul class="ls">'+IMP.slice(0,n).map(x=>li(icb(x.ok?'check':'x',x.ok?'#DFF3EA':'#ECE9FB'),x.n,x.was+' · '+x.info+(x.pfad?' · '+x.pfad.split('/').slice(0,3).join('/'):''),'')).join('')+'</ul>';
V.importe=()=>head('Importe','')+'<div class="g">'+
 card('w12','',impZone())+
 (IMP.length?card('w12','Zuletzt importiert',impList(20)):'')+
 card('w6','Was wohin kommt','<div class="tbl"><table><tbody>'+[['Bank','DKB: CSV oder PDF, Buchungsdatei'],['PayPal','Aktivitäten als CSV'],['Training','GymRun-CSV'],['Garmin','CSV aus Garmin Connect'],['Finanzguru','alter Export (xlsx)'],['Spiele','Kauflisten'],['Sonstiges','alles andere']].map(x=>'<tr><td>Importe/'+x[0]+'/Jahr</td><td style="text-align:left;white-space:normal">'+x[1]+'</td></tr>').join('')+'</tbody></table></div><div class="s" style="margin-top:8px;line-height:1.5">Jede Datei bekommt das Importdatum und den abgedeckten Zeitraum in den Namen. Nichts wird überschrieben.</div>')+
 card('w6','Jeden Monat','<ol class="how"><li>DKB: Umsätze des letzten Monats exportieren.</li><li>PayPal: Aktivitäten › Herunterladen › CSV.</li><li>GymRun und Garmin exportieren.</li><li>Alles oben auf einmal auswählen.</li></ol>')+
 '</div>';
document.addEventListener('change',e=>{if(e.target.id==='impf'&&e.target.files.length)importStart(e.target.files)});
['dragover','drop'].forEach(t=>document.addEventListener(t,e=>{if(route!=='importe'&&route!=='monat')return;e.preventDefault();if(t==='drop'&&e.dataTransfer.files.length)importStart(e.dataTransfer.files)}));
