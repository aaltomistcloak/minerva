/* =========================================================
   MINERVA 6 – Lebens-Dashboard
   Hauptversion. Die bisherige MINERVA liegt unter …/alt/ und nutzt dieselbe Schnittstelle
   (Apps Script /exec + geheimer Schlüssel) und dasselbe Sheet.
   Alles wird lokal sortiert, ohne KI-Kosten. Unsichere Einträge aus „Kopf leeren“
   liegen im Blatt „Eingang“ und werden abends geprüft.
   ========================================================= */
const $=id=>document.getElementById(id);
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Verbindung (geteilt mit der bisherigen App) ---------- */
const LS='minerva.verbindung',LSB='minerva6.boot';
let cfg=null;try{cfg=JSON.parse(localStorage.getItem(LS)||'null')}catch(e){cfg=null}
(function(){const m=location.hash.match(/api=([^&]+)&key=([^&]+)/);if(m){cfg={api:decodeURIComponent(m[1]),key:decodeURIComponent(m[2])};localStorage.setItem(LS,JSON.stringify(cfg));history.replaceState(null,'',location.pathname)}})();
function api(fn,...args){return apiT(45000,fn,...args)}
function apiT(ms,fn,...args){
 if(!cfg)return Promise.reject(new Error('Die App ist noch nicht verbunden.'));
 const ac=window.AbortController?new AbortController():null,to=setTimeout(()=>ac&&ac.abort(),ms);
 return fetch(cfg.api,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:cfg.key,fn,args}),signal:ac?ac.signal:undefined})
  .catch(e=>{throw new Error(e&&e.name==='AbortError'?'Der Server antwortet nicht. Bitte noch einmal versuchen.':'Keine Verbindung zum Server.')})
  .finally(()=>clearTimeout(to))
  .then(r=>{if(!r.ok)throw new Error('Server antwortet nicht ('+r.status+')');return r.json()})
  .then(j=>{if(!j||!j.ok)throw new Error((j&&j.error)||'Unbekannter Fehler');return j.data});
}
/** Schreibt im Hintergrund; bei Fehler Hinweis und frische Daten holen. */
function send(fn,...args){return api(fn,...args).catch(e=>{toast(navigator.onLine?e.message:'Keine Verbindung. Bitte später noch einmal.');load()})}

/* ---------- Lebensbereiche ---------- */
const A={
 beruf:{n:'Beruf',hex:'#8CC63F',kw:['arbeit','meeting','projekt','mail','präsentation','büro','bewerbung','kunde','workshop','bericht']},
 gesund:{n:'Gesundheit',hex:'#3A6FD8',kw:['sport','gym','lauf','spazier','schlaf','arzt','nägel','yoga','training','rad','zahn']},
 familie:{n:'Familie & Freunde',hex:'#D0638F',kw:['mama','papa','oma','opa','bruder','schwester','familie','partner','freundin','date','freund','treffen','telefon','besuch','geburtstag','nachricht','kaffee']},
 erholung:{n:'Erholung & Hobbys',hex:'#8E7CF0',kw:['gezockt','zocken','spiel','film','serie','gelesen','lesen','musik','gitarre','entspann','sauna','couch']},
 zuhause:{n:'Zuhause & Orga',hex:'#B0773A',kw:['steuer','rechnung','versicherung','vollmacht','putzen','gesaugt','wäsche','pflanzen','müll','aufgeräumt','einkauf','bank','sauber','kühlschrank','geputzt','gespült','spülmaschine','staub','bad ','küche','repariert','aufgehängt','gewaschen','wohnung','keller','fenster','bettwäsche','entkalkt','ausgemistet']},
 sicherheit:{n:'Sicherheit',hex:'#14A3A0',kw:['notgroschen','depot','sparplan','tagesgeld','finanzen','vorsorge','rücklage']}
};
const AK=Object.keys(A);
const guess=t=>{t=t.toLowerCase();for(const k of AK)if(A[k].kw.some(w=>t.includes(w)))return k;return 'erholung'};
const MC=['','#5B4BC4','#A79BE8','#CDD5D2','#86CFAE','#2E9E6A'],ML=['','schwer','eher schwer','okay','gut','richtig gut'];
const mood=(m,s)=>'<i class="mood" style="background:'+MC[m]+';width:'+s+'px;height:'+s+'px"></i>';
const RAD=['beruf','familie','gesund','erholung','zuhause','sicherheit'];
const WL=['','Liegt brach, tut weh','Sehr unzufrieden','Unzufrieden','Eher unzufrieden','Geht so, neutral','Okay, mit Luft nach oben','Zufrieden','Sehr zufrieden','Fast genau richtig','Erfüllt, genau so soll es sein'];

/* ---------- Datum ---------- */
const ds=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const pd=s=>{const p=String(s).split('-').map(Number);return new Date(p[0],p[1]-1,p[2]||1)};
const add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const WT=['So','Mo','Di','Mi','Do','Fr','Sa'],WTL=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const MO=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const de=(n,d)=>n.toFixed(d).replace('.',',');

/* ---------- Zustand ---------- */
let S=null,TR=null,NEWS=null;            // Boot-Daten, Training, Nachrichten
let TODAY=new Date(),TK=ds(TODAY);
let ACT={},DAYS={},RATE=[],DONE={},TAG={},WHEEL={},WMON='';
let pend=['kopf','checkout'].includes(location.hash.slice(1))?location.hash.slice(1):'';if(pend)history.replaceState(null,'',location.pathname);
let gOff=0;
let route=(!pend&&location.hash.slice(1))||'heute',mode=autoMode(),rbTab='woche',rmin=false,editMin=false,water=true;
let ovm='co',co={step:0,m:0,e:0,w:[],r:{},extra:{}},dumpItems=[],dumpDone=false,dumpBusy=false;
function autoMode(){const h=new Date().getHours();return h>=4&&h<11?'morgen':(h>=17||h<4)?'abend':'mittag'}

function derive(){
 TODAY=pd(S.heute);TK=S.heute;
 ACT={};AK.forEach(k=>ACT[k]=[]);S.aktivitaeten.forEach(a=>(ACT[a.Bereich]||ACT.erholung).push(a.Name));
 DAYS={};S.checkouts.forEach(c=>{if(c.Stimmung)DAYS[c.Datum]={m:c.Stimmung,e:c.Energie,c}});
 RATE=S.bewertungen.map(b=>({d:b.Datum,a:b.A,b:b.B,f:b.F,e:b.E,q:b.Q}));
 DONE={};S.routines.forEach(r=>DONE[r.ID]=new Set(S.doneHeute[r.ID]||[]));
 TAG=new Set(S.tagesstatus);
 const mon=TK.slice(0,7);const months=[...new Set(S.lebensrad.map(x=>x.Monat))].sort();const last=months.includes(mon)?mon:months.filter(m=>m<mon).pop();
 WMON=last||prevMon();WHEEL={};AK.forEach(k=>WHEEL[k]=last?5:wheelSuggest(k,WMON).v);S.lebensrad.filter(x=>x.Monat===last).forEach(x=>{if(WHEEL[x.Bereich]!=null)WHEEL[x.Bereich]=x.Wert});
}
const prevMon=()=>{const d=new Date(TODAY.getFullYear(),TODAY.getMonth()-1,1);return ds(d).slice(0,7)};
const monName=m=>MO[+m.slice(5)-1]+' '+m.slice(0,4);
/** Vorschlag fürs Lebensrad aus einem Monat: wie oft der Bereich vorkam (Check-out, Kopf leeren, bei Gesundheit auch Trainings)
    und wie Freude/Energie im Schnitt bewertet waren. 8 Einträge im Monat zählen als „voll“. */
function wheelSuggest(k,mon){if(k==='sicherheit')return secSuggest();const r=RATE.filter(x=>x.b===k&&x.d.slice(0,7)===mon);let n=r.length;
 if(k==='gesund'&&TR&&TR.monate&&TR.monate[mon])n+=TR.monate[mon].trainings||0;
 const vals=r.flatMap(x=>[x.f,x.e]).filter(v=>v!=null),q=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:0;
 const v=Math.max(1,Math.min(10,Math.round(2+6*Math.min(1,n/8)+2*q)));return {v,n,q}}
const actArea=n=>AK.find(k=>ACT[k].includes(n))||(RATE.find(r=>r.a===n)||{}).b||'erholung';
const rid=n=>(S.routines.find(r=>r.ID===n)||S.routines[n==='tag'?0:1]||{}).ID;
function rSecs(r){return S.sections.filter(s=>s.RoutineID===r).map(s=>({s,it:S.steps.filter(x=>x.AbschnittID===s.ID&&(!rmin||x.Minimum))}))}
function steps(r){return rSecs(r).flatMap(x=>x.it)}
const routCount=r=>{const s=steps(r);return [s.filter(x=>DONE[r]&&DONE[r].has(x.ID)).length,s.length]};
const suppDue=s=>!s.Tage.length||s.Tage.includes(TODAY.getDay());
/* Supplements hängen am Routine-Schritt „Vitamine“ o. ä.: ist der abgehakt, gelten die fälligen Supplements dieser Tageszeit als genommen. */
const SUPP_RX=/vitamin|supplement|nahrungserg|kapsel|tablette|medikament|magnes/i;
function suppStep(zeit){const r=rid(zeit==='abends'?'abend':'tag'),secs=S.sections.filter(x=>x.RoutineID===r).map(x=>x.ID);return S.steps.find(x=>secs.includes(x.AbschnittID)&&SUPP_RX.test(x.Schritt))||null}
const suppViaRout=s=>{const st=suppStep(s.Zeit),r=rid(s.Zeit==='abends'?'abend':'tag');return !!(st&&DONE[r]&&DONE[r].has(st.ID))};
const suppOn=s=>TAG.has('supp:'+s.ID)||suppViaRout(s);
const suppNow=s=>suppDue(s)&&(s.Zeit!=='abends'||mode==='abend'||new Date().getHours()>=17);
const sonOn=s=>TAG.has('sonntag:'+s.ID);

/* ---------- Bausteine ---------- */
const card=(w,title,body,more,cls)=>'<section class="c '+(w||'')+' '+(cls||'')+'">'+(title?'<h2>'+title+(more?'<button class="mo" data-go="'+more[0]+'">'+more[1]+'</button>':'')+'</h2>':'')+body+'</section>';
const li=(lead,b,s,right,cls)=>'<li class="'+(cls||'')+'">'+lead+'<span class="t"><b>'+esc(b)+'</b>'+(s?'<span>'+esc(s)+'</span>':'')+'</span>'+(right||'')+'</li>';
const dot=a=>'<i class="dot" style="background:'+A[a].hex+'"></i>';
const icb=(n,bg,fg)=>'<span class="ico" style="'+(bg?'background:'+bg+';':'')+(fg?'color:'+fg:'')+'">'+ic(n,18)+'</span>';
const cnt=(v,dec)=>'<span data-count="'+v+'" data-dec="'+(dec||0)+'">'+(dec?de(v,dec):v.toLocaleString('de-DE'))+'</span>';
const ck=(on,act,extra,label)=>'<button class="ck'+(on?' on':'')+'" data-act="'+act+'" '+extra+' aria-pressed="'+!!on+'" aria-label="'+esc(label)+'">'+(on?ic('check',16):'')+'</button>';
const head=(title,btn)=>'<div class="top"><div><h1>'+title+'</h1></div><span class="sp"></span>'+(btn===undefined?'<button class="cta" data-act="dump">'+ic('mic',18)+'Kopf leeren</button>':btn)+'</div>';
const empty=t=>'<div class="s" style="padding:8px 0;line-height:1.5">'+t+'</div>';

function weekMoods(dark){const start=add(TODAY,-6);return '<div class="weekm">'+[...Array(7)].map((_,i)=>{const d=add(start,i),k=ds(d),x=DAYS[k],td=k===TK;
 return '<div class="'+(td?'td':'')+'" data-tip="'+WTL[d.getDay()]+(x?': '+ML[x.m]:': kein Check-out')+'">'+(x?mood(x.m,22):'<i class="mood" style="width:22px;height:22px;border:1.5px dashed '+(dark?'rgba(255,255,255,.35)':'rgba(15,36,32,.25)')+'"></i>')+(td?'Heute':WT[d.getDay()])+'</div>'}).join('')+'</div>'}
let yrMode=localStorage.getItem('minerva6.jahr')||'roll';
const yrTitle=()=>'<span style="display:flex;align-items:center;width:100%;gap:10px">Dein Jahr<span class="seg sm" style="margin:0 0 0 auto">'+[['roll','Letzte 365 Tage'],['kal',String(TODAY.getFullYear())]].map(x=>'<button data-act="yr" data-v="'+x[0]+'" aria-pressed="'+(yrMode===x[0])+'">'+x[1]+'</button>').join('')+'</span></span>';
function yearGrid(){const y=TODAY.getFullYear(),first=yrMode==='kal'?new Date(y,0,1):add(TODAY,-364),last=yrMode==='kal'?new Date(y,11,31):TODAY,off=(first.getDay()+6)%7;let h='<div class="year" role="img" aria-label="Stimmung je Tag">';
 for(let i=0;i<off;i++)h+='<i class="e" style="visibility:hidden"></i>';
 for(let d=new Date(first);d<=last;d=add(d,1)){const x=DAYS[ds(d)];h+=x?'<i style="background:'+MC[x.m]+'" data-tip="'+d.getDate()+'. '+MO[d.getMonth()]+': '+ML[x.m]+'"></i>':'<i class="e"></i>'}
 return h+'</div><div class="scale">schwer'+[1,2,3,4,5].map(m=>'<i class="mood" style="background:'+MC[m]+'"></i>').join('')+'gut</div>'}

function energyStats(days){const from=ds(add(TODAY,-days));const m={};RATE.filter(x=>x.d>=from&&(x.f!=null||x.e!=null)).forEach(x=>{(m[x.a]=m[x.a]||[]).push(x)});
 const av=(v,k)=>{const w=v.filter(x=>x[k]!=null);return w.length?w.reduce((s,x)=>s+x[k],0)/w.length:0};
 return Object.entries(m).filter(e=>e[1].length>=2).map(([a,v])=>({a,n:v.length,f:av(v,'f'),e:av(v,'e'),avg:(av(v,'f')+av(v,'e'))/2})).sort((x,y)=>y.avg-x.avg)}
function energyList(n){const st=energyStats(30);if(st.length<2)return empty('Sobald du im Check-out ein paar Aktivitäten mit + oder − bewertet hast, siehst du hier, was dir Kraft gibt und was sie kostet.');
 const top=st.filter(x=>x.avg>0).slice(0,n),low=st.filter(x=>x.avg<0).slice(-n).reverse();const row=(x,c)=>'<span>'+dot(actArea(x.a))+' '+esc(x.a)+'</span><span class="s">'+x.n+'×</span><span class="k"><i style="width:'+Math.min(100,Math.abs(x.avg)*100)+'%;background:'+c+'"></i></span>';
 return '<div class="sec">'+ic('sun',14)+'tankt dich auf</div><div class="eg">'+(top.map(x=>row(x,'#2E9E6A')).join('')||'<span class="s">noch nichts</span>')+'</div><div class="sec" style="margin-top:12px">'+ic('moon',14)+'kostet dich</div><div class="eg">'+(low.map(x=>row(x,'#A79BE8')).join('')||'<span class="s">noch nichts</span>')+'</div>'}
function quad(st,n){if(st.length<2)return empty('Hier erscheinen deine Aktivitäten in vier Feldern, sobald du sie ein paar Mal bewertet hast.');
 const Q=[['Schön, aber kostet Kraft',x=>x.f>.15&&x.e<-.15],['Tankt dich auf',x=>x.f>.15&&x.e>=-.15],['Kostet dich',x=>x.f<=.15&&x.e<-.15],['Tut gut, auch ohne Spaß',x=>x.f<=.15&&x.e>=-.15]];
 const cell=(q,i)=>'<div class="qc"><h4>'+q[0]+'</h4>'+st.filter(q[1]).sort((a,b)=>i===2?(a.f+a.e)-(b.f+b.e):Math.abs(b.f)+Math.abs(b.e)-Math.abs(a.f)-Math.abs(a.e)).slice(0,n).map(x=>'<div data-tip="Freude Ø '+de(x.f,1)+' · Energie Ø '+de(x.e,1)+' · '+x.n+'×"><i style="background:'+A[actArea(x.a)].hex+'"></i>'+esc(x.a)+'</div>').join('')+'</div>';
 return '<div class="q4"><div class="ax ay">mehr Freude</div>'+cell(Q[0],0)+cell(Q[1],1)+'<div class="ax ay">weniger Freude</div>'+cell(Q[2],2)+cell(Q[3],3)+'<span></span><div class="ax">kostet Energie</div><div class="ax">gibt Energie</div></div>'}

/* ---------- Heute ---------- */
function hero(){const tg=rid('tag'),ab=rid('abend');
 if(mode==='morgen'){const [d,n]=routCount(tg);
  return '<div><div class="s">Morgens</div><div class="heroBig" style="margin-top:6px">Guten Morgen,<br>'+esc(S.name)+'.</div></div><div><div class="bar" style="margin-bottom:12px"><i style="width:'+(n?d/n*100:0)+'%"></i></div><div class="chipr" style="justify-content:space-between;align-items:center"><span class="s">Tag-Routine '+d+' von '+n+'</span><button class="bigbtn" data-act="morning">'+ic('sunrise',20)+'Morgen starten</button></div></div>'}
 if(mode==='mittag'){
  if(TODAY.getDay()===0&&S.sonntag.length){const d=S.sonntag.filter(sonOn).length;
   return '<div><div class="s">Sonntag · Admin-Tag</div><div class="heroBig" style="margin-top:6px">Einmal kurz alles<br>in Ordnung bringen.</div></div><div><div class="chipr">'+S.sonntag.map(x=>'<button class="tg'+(sonOn(x)?' on':'')+'" data-act="admin" data-id="'+esc(x.ID)+'"><span class="b">'+(sonOn(x)?ic('check',14):'')+'</span>'+esc(x.Titel)+'</button>').join('')+'</div><div class="bar" style="margin-top:16px"><i style="width:'+(d/S.sonntag.length*100)+'%"></i></div></div>'}
  const t=tasksBy('heute');
  return '<div><div class="s">Mittags</div><div class="heroBig" style="margin-top:6px">Ein Schritt<br>nach dem anderen.</div></div><div><div class="chipr">'+(t.length?t.slice(0,4).map(x=>'<button class="tg" data-act="task" data-id="'+esc(x.ID)+'"><span class="b"></span>'+esc(x.Titel)+'</button>').join(''):'<span class="s">Heute ist nichts fällig.</span>')+'</div></div>'}
 const [d,n]=routCount(ab),saved=DAYS[TK],cnt7=RATE.filter(x=>x.d===TK).length;
 return '<div><div class="s">Abends</div><div class="heroBig" style="margin-top:6px">'+(saved?'Der Tag ist<br>abgeschlossen.':'Zeit, den Tag<br>abzuschließen.')+'</div></div><div class="chipr" style="align-items:center;justify-content:space-between"><span class="s">'+(saved?'Heute schon ausgecheckt. Du kannst noch etwas ändern.':(n-d)+' Routine-Schritte offen · '+cnt7+' Dinge schon eingetragen')+'</span><button class="bigbtn" data-act="checkout">'+ic('moon',20)+(saved?'Check-out bearbeiten':'Check-out starten')+'</button></div>'}
const TSV={n:'Tsvetan',hex:'#D0638F'};
function termine(){return Array.isArray(S.termine)?S.termine.filter(t=>!t.Frei).map(t=>{const d=new Date(t.Start);return {k:ds(d),t:t.Ganztag?'':String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),n:t.Titel,v:/tsvetan/i.test(t.Von||'')}}):[]}
const evTag=e=>e.v?'<span class="evt" style="background:'+TSV.hex+'">'+TSV.n+'</span>':'';
const evCls=e=>e.v?' tsv':'';
function tasksBy(g){const w=ds(add(TODAY,7));return S.aufgaben.filter(a=>{const f=a.Faellig&&/^\d{4}/.test(a.Faellig)?a.Faellig:'';if(g==='heute')return f&&f<=TK;if(g==='woche')return f&&f>TK&&f<=w;return !f||f>w})}
function calCard(){const ev=termine(),td=ev.filter(e=>e.k===TK),mo=ev.filter(e=>e.k===ds(add(TODAY,1)));
 return '<div>'+(td.length?td.map(e=>'<div class="ag'+evCls(e)+'"><time>'+(e.t||'ganztags')+'</time><b>'+esc(e.n)+evTag(e)+'</b></div>').join(''):'<div class="ag"><time></time><b style="font-weight:400;color:var(--ink-3)">Keine Termine</b></div>')+mo.slice(0,3).map(e=>'<div class="ag'+evCls(e)+'"><time>morgen</time><b>'+esc(e.n)+(e.t?', '+e.t:'')+evTag(e)+'</b></div>').join('')+'</div>'+(S.termine&&S.termine.fehler?'<div class="s" style="margin-top:8px">'+esc(S.termine.fehler)+'</div>':'')+'<div style="margin-top:16px">'+weekMoods()+'</div>'}
const V={};
V.heute=()=>{const from=ds(add(TODAY,-6)),wk=RATE.filter(x=>x.d>=from).length,ms=Object.keys(DAYS).filter(k=>k>=from).map(k=>DAYS[k].m),avg=ms.length?Math.round(ms.reduce((a,b)=>a+b,0)/ms.length):0;
 const best=ms.length?Object.keys(DAYS).filter(k=>k>=from).sort((a,b)=>DAYS[b].m-DAYS[a].m)[0]:null,mon=TK.slice(0,7),tm=TR&&TR.monate[mon],rad=TR&&TR.rad[mon];
 const areas=AK.filter(k=>RATE.some(x=>x.d>=from&&x.b===k));
 return head('Guten Tag, '+esc(S.name),'<div class="seg sm" role="group" aria-label="Tageszeit" style="margin:0">'+[['morgen','Morgens','sunrise'],['mittag','Mittags','sun'],['abend','Abends','moon']].map(x=>'<button data-act="mode" data-m="'+x[0]+'" aria-pressed="'+(mode===x[0])+'" style="display:inline-flex;align-items:center;gap:6px">'+ic(x[2],15)+x[1]+'</button>').join('')+'</div><button class="cta" data-act="dump">'+ic('mic',18)+'Kopf leeren</button>')+'<div class="g">'+
 card('w8','',hero()+(water&&mode!=='abend'?'<button class="water" data-act="water">'+ic('drop',15)+'Zeit für ein Glas Wasser</button>':''),null,'dk hero2')+
 (monDue()?card('w12','','<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span class="ico">'+ic('cal',18)+'</span><div style="flex:1;min-width:200px"><b style="font-size:16px">Monats-Check-in für '+monName(prevMon())+'</b><div class="s" style="margin-top:2px">Lebensrad bestätigen, Kontostände, Gesundheitsdaten. Etwa 5 Minuten.</div></div><button class="btn p" data-go="monat" style="min-height:44px">Starten</button></div>'):'')+
 card('w4','Heute <span style="font-weight:400;color:var(--ink-3);margin-left:6px">'+WTL[TODAY.getDay()]+', '+TODAY.getDate()+'. '+MO[TODAY.getMonth()]+'</span>',calCard())+
 card('w3 kpi','','<div class="lab">Diese Woche gemacht</div><div class="num">'+cnt(wk)+'</div><div class="sub2">'+(areas.length?areas.map(k=>dot(k)).join(''):'aus Check-out und Kopf leeren')+'</div>')+
 card('w3 kpi','','<div class="lab">Stimmung, 7 Tage</div><div class="num" style="display:flex;align-items:center;gap:10px">'+(avg?mood(avg,26)+ML[avg]:'–')+'</div><div class="sub2">'+(best?'am besten: '+WTL[pd(best).getDay()]:'noch kein Check-out')+'</div>')+
 card('w3 kpi','','<div class="lab">Training, '+MO[TODAY.getMonth()]+'</div><div class="num">'+(tm?cnt(tm.trainings):TR?'0':'…')+'</div><div class="sub2">'+ic('bike',14)+(rad?de(rad,0)+' km Rad':'kein Rad')+(TR&&TR.letztes?' · zuletzt '+pd(TR.letztes).getDate()+'.'+(pd(TR.letztes).getMonth()+1)+'.':'')+'</div>')+
 suppTile()+
 card('w8',yrTitle(),yearGrid())+
 card('w4','Was dir guttut, 30 Tage',energyList(3))+
 '</div>'};

function suppTile(){const open=S.supplements.filter(x=>suppNow(x)&&!suppOn(x));
 return card('w3 kpi supk','','<div class="lab">Supplements</div>'+(open.length?'<div class="sq">'+open.map(x=>'<button data-act="supp" data-id="'+esc(x.ID)+'" aria-label="'+esc(x.Name+' genommen')+'">'+esc(x.Kurz||x.Name.slice(0,2))+'</button>').join('')+'</div><div class="sub2">noch offen, antippen wenn genommen</div>':'<div class="num" style="display:flex;align-items:center;gap:8px;font-size:22px">'+ic('check',22)+'Alles genommen</div><div class="sub2">'+(suppStep('morgens')?'über „'+esc(suppStep('morgens').Schritt)+'“ in der Routine':'heute erledigt')+'</div>'))}
/* ---------- Check-out ---------- */
// Check-out-Tag: heute oder bis zu 6 Tage zurück (Nachtragen)
let coDay=null;const CO_BACK=6;
const coIsToday=()=>!coDay||coDay===TK;
function coDayName(k){if(k===TK)return 'heute';if(k===ds(add(TODAY,-1)))return 'gestern';return WTL[pd(k).getDay()]}
function coDays(){return '<div class="mrow"><div class="lab">Tag</div><div class="with cday">'+[...Array(CO_BACK+1)].map((_,i)=>{const k=ds(add(TODAY,-i)),d=pd(k);const has=!!(DAYS[k]&&DAYS[k].c);
  return '<button class="act" data-act="coDay" data-k="'+k+'" aria-pressed="'+(k===(coDay||TK))+'">'+(i===0?'Heute':i===1?'Gestern':WT[d.getDay()]+' '+d.getDate()+'.'+(d.getMonth()+1)+'.')+(has?'<span class="cdok" aria-label="schon ausgecheckt">'+ic('check',11)+'</span>':'')+'</button>'}).join('')+'</div></div>'}
function coHtml(){const s=co.step,N=4,ab=rid('abend'),td=coIsToday(),dn=coDayName(coDay||TK),am=td?'heute':dn==='gestern'?'gestern':'am '+dn;let b='';
 if(s===0)b='<h2>'+(td?'Wie war dein Tag?':'Wie war '+(dn==='gestern'?'gestern':'dein '+dn)+'?')+'</h2>'+coDays()+'<div class="mrow"><div class="lab">Stimmung</div><div class="moods">'+[1,2,3,4,5].map(m=>'<button data-act="coMood" data-m="'+m+'" aria-pressed="'+(co.m===m)+'"><i class="mood" style="background:'+MC[m]+'"></i>'+ML[m]+'</button>').join('')+'</div></div>'+
  '<div class="mrow"><div class="lab">Energie</div><div class="moods e">'+[1,2,3,4,5].map(m=>'<button data-act="coEn" data-m="'+m+'" aria-pressed="'+(co.e===m)+'"><i class="mood" style="background:'+['','#3B4A47','#55706A','#6F968D','#8FC2B3','#BFE8DA'][m]+'"></i>'+['','leer','wenig','geht','gut','voll'][m]+'</button>').join('')+'</div></div>'+
  '<div class="mrow"><div class="lab">Zeit mit</div><div class="with">'+['Partner','Familie','Freunden','Nur für mich'].map(x=>'<button class="act" data-act="coWith" data-a="'+x+'" aria-pressed="'+co.w.includes(x)+'">'+x+'</button>').join('')+'</div></div>';
 if(s===1){const pm=(a,k)=>{const v=(co.r[a]||{})[k];return '<span class="pm">'+[-1,1].map(x=>'<button data-act="coRate" data-a="'+esc(a)+'" data-k="'+k+'" data-v="'+x+'" aria-pressed="'+(v===x)+'" aria-label="'+(k==='f'?'Freude ':'Energie ')+(x>0?'plus':'minus')+'" style="'+(v===x?'background:'+(x>0?'#86CFAE':'#A79BE8'):'')+'">'+(x>0?'+':'−')+'</button>').join('')+'</span>'};
  b='<h2>Was war '+am+' dabei?</h2><div class="s" style="color:#A9C9BF;margin:-14px 0 14px">Bewerte nur, was du willst. Antippen reicht auch. <button data-act="coCat" style="background:none;border:0;color:var(--mint);font-size:inherit;padding:0;text-decoration:underline">Liste bearbeiten</button></div><div class="agrid"><div class="arh"><span></span><span>Freude</span><span>Energie</span></div><div class="arh b2"><span></span><span>Freude</span><span>Energie</span></div>'+
  AK.map(k=>'<div class="grp"><div class="gh"><i style="background:'+A[k].hex+'"></i>'+A[k].n+'</div><div>'+ACT[k].concat((co.extra[k]||[]).filter(x=>!ACT[k].includes(x))).map(a=>{const on=!!co.r[a];return '<div class="avr'+(on?' on':'')+'"><button class="nm" data-act="coSel" data-a="'+esc(a)+'"><span class="b">'+(on?ic('check',13):'')+'</span>'+esc(a)+'</button>'+pm(a,'f')+pm(a,'e')+'</div>'}).join('')+'</div></div>').join('')+'</div>'+
  '<div class="en en2" style="margin-top:8px"><input id="coin" placeholder="Etwas anderes? Einsprechen oder tippen" autocomplete="off" aria-label="Eigene Aktivität"><button class="mic" data-act="mic" aria-label="Einsprechen">'+ic('mic',22)+'</button></div>'}
 if(s===2)b='<h2>Zwei kurze Fragen</h2><div class="lab" style="color:#A9C9BF;margin-bottom:8px">Was war '+am+' gut, auch wenn es klein war?</div><div class="en en2" style="margin-bottom:22px"><input id="cogood" placeholder="optional" autocomplete="off" aria-label="Was war gut" value="'+esc(co.gut||'')+'"><button class="mic" data-act="mic" data-t="cogood" aria-label="Einsprechen">'+ic('mic',22)+'</button></div><div class="lab" style="color:#A9C9BF;margin-bottom:8px">Was hat dich geärgert?</div><div class="en en2"><input id="cobad" placeholder="optional" autocomplete="off" aria-label="Was hat geärgert" value="'+esc(co.bad||'')+'"><button class="mic" data-act="mic" data-t="cobad" aria-label="Einsprechen">'+ic('mic',22)+'</button></div>';
 if(s===3)b='<div class="fin"><div class="ok">'+ic('check',40)+'</div><h2 style="margin-bottom:10px">'+(td?'Für heute ist alles getan.':(dn==='gestern'?'Gestern':dn+', '+pd(coDay).getDate()+'.'+(pd(coDay).getMonth()+1)+'.')+' ist nachgetragen.')+'</h2><div class="s" style="color:#A9C9BF;margin-bottom:28px;max-width:30em;margin-left:auto;margin-right:auto;line-height:1.5">'+(td?'Was noch offen ist, liegt sicher in MINERVA. Du musst heute nicht mehr daran denken.':'Gut, dass es jetzt drinsteht. Es zählt genauso wie an dem Tag selbst.')+'</div>'+weekMoods(true)+'</div>';
 return '<div class="bar0"><div class="dots">'+[...Array(N)].map((_,i)=>'<i class="'+(i===s?'on':'')+'"></i>').join('')+'</div><span class="sp" style="flex:1"></span><a class="spot" href="'+esc(S.spotify||'https://open.spotify.com/')+'" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7-.6 10 1M7.5 12.5c3-.8 5.8-.4 8.3.9M8 15.3c2.3-.5 4.5-.3 6.4.7" stroke="#1DB954" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>Schlaf-Playlist</a><button class="x" data-act="coClose" aria-label="Schließen" style="margin-left:8px">'+ic('x',20)+'</button></div>'+
  '<div class="ovw mo co">'+routPanel(ab,'Abendroutine')+
  '<div style="display:flex;flex-direction:column;min-height:0"><div class="bd"><div class="st'+(s===1?' wide':'')+'">'+b+'</div></div>'+
  '<div class="ft">'+(s>0&&s<3?'<button class="ghost" data-act="coBack">Zurück</button>':'<span></span>')+(s<2?'<button class="bigbtn" data-act="coNext">Weiter'+ic('arrow',20)+'</button>':s===2?'<button class="bigbtn" data-act="coNext">Tag abschließen'+ic('check',20)+'</button>':'<button class="bigbtn" data-act="coClose">Gute Nacht</button>')+'</div></div></div>'}
function coSave(){const D=coDay||TK,r={};Object.keys(co.r).forEach(a=>{const x=co.r[a];r[a]={f:x.f??null,e:x.e??null,b:actArea(a)}});
 const p={datum:D,stimmung:co.m||0,energie:co.e||0,zeitMit:co.w,gut:co.gut||'',geaergert:co.bad||'',r};
 // sofort lokal übernehmen
 S.checkouts=S.checkouts.filter(c=>c.Datum!==D).concat([{Datum:D,Stimmung:p.stimmung,Energie:p.energie,ZeitMit:p.zeitMit,Gut:p.gut,Geaergert:p.geaergert}]);
 S.bewertungen=S.bewertungen.filter(b=>!(b.Datum===D&&b.Q==='checkout')).concat(Object.keys(r).map(a=>({Datum:D,A:a,B:r[a].b,F:r[a].f,E:r[a].e,Q:'checkout'})));
 Object.keys(r).forEach(a=>{if(!S.aktivitaeten.some(x=>x.Name===a))S.aktivitaeten.push({ID:'neu',Name:a,Bereich:r[a].b})});
 derive();cacheBoot();send('v6Checkout',p)}
function openCo(day){ovm='co';const D=coDay=day||TK,c=DAYS[D]&&DAYS[D].c;
 co={step:0,_l:-1,m:c?c.Stimmung:0,e:c?c.Energie:0,w:c?c.ZeitMit.slice():[],gut:c?c.Gut:'',bad:c?c.Geaergert:'',r:{},extra:{}};
 RATE.filter(x=>x.d===D&&x.q==='checkout').forEach(x=>{co.r[x.a]={f:x.f==null?undefined:x.f,e:x.e==null?undefined:x.e};if(!ACT[x.b]||!ACT[x.b].includes(x.a))(co.extra[x.b]=co.extra[x.b]||[]).push(x.a)});
 // Was über „Kopf leeren“ als geschafft kam, ist schon angetippt
 RATE.filter(x=>x.d===D&&x.q==='kopf').forEach(x=>{if(!co.r[x.a])co.r[x.a]={};if(!ACT[x.b]||!ACT[x.b].includes(x.a)){const e=co.extra[x.b]=co.extra[x.b]||[];e.includes(x.a)||e.push(x.a)}});
 coRender();$('ov').classList.add('on')}
const SYN=[[/wander|spazier/,'Wandern / Spazieren'],[/gym|training|fitness|trainier/,'Training'],[/lauf|joggen|gelaufen/,'Laufen'],[/rad gefahren|fahrrad|radfahr/,'Fahrrad'],[/zock|gespielt|playstation|ps5/,'Zocken'],[/serie/,'Serie'],[/film/,'Film'],[/kino/,'Kino'],[/gelesen|lesen|buch/,'Lesen'],[/sauna/,'Sauna'],[/putz/,'Putzen'],[/wäsche|gewaschen/,'Wäsche'],[/aufgeräumt|aufräum/,'Aufräumen'],[/eingekauft|einkaufen/,'Einkaufen'],[/gekocht|kochen/,'Kochen'],[/mails/,'Mails'],[/meeting/,'Meetings'],[/telefon|angerufen/,'Telefonat'],[/date\b/,'Date']];
const allAct=()=>AK.flatMap(k=>ACT[k]);
function synAct(l){const hit=SYN.find(r=>r[0].test(l));if(hit&&allAct().includes(hit[1]))return hit[1];return allAct().find(a=>a.length>3&&l.includes(a.toLowerCase()))||(hit&&hit[1])||null}
function addCo(v){const n=synAct(v.toLowerCase())||v[0].toUpperCase()+v.slice(1);if(!allAct().includes(n)){const k=guess(v);(co.extra[k]=co.extra[k]||[]).includes(n)||co.extra[k].push(n)}co.r[n]=co.r[n]||{}}

/* ---------- Morgen ---------- */
function routPanel(k,label){const secs=rSecs(k),all=steps(k),D=DONE[k]||new Set(),d=all.filter(x=>D.has(x.ID)).length,n=all.length;
 const C=2*Math.PI*26;return '<div class="rp mo"><div class="mring"><svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="#BFE8DA" stroke-width="7" stroke-linecap="round" stroke-dasharray="'+(n?C*d/n:0)+' '+C+'" transform="rotate(-90 32 32)"/></svg><div><b>'+d+' von '+n+'</b><br><span>'+label+', Reihenfolge egal</span></div></div>'+
  secs.map(sc=>{const dn=sc.it.filter(x=>D.has(x.ID)).length;return sc.it.length?'<div class="msec"><div class="mh"><span class="ib">'+ic(ICO[sc.s.Icon]||sc.s.Icon||'sparkle',17)+'</span>'+esc(sc.s.Name)+'<span class="mb"><i style="width:'+(dn/sc.it.length*100)+'%"></i></span></div><div class="mtl">'+sc.it.map(x=>'<button class="'+(D.has(x.ID)?'on':'')+'" data-act="rout" data-r="'+esc(k)+'" data-s="'+esc(x.ID)+'"><span class="b">'+(D.has(x.ID)?ic('check',12):'')+'</span>'+esc(x.Schritt)+'</button>').join('')+'</div></div>':''}).join('')+'</div>'}
function moHtml(){const k=rid('tag'),ev=termine().filter(e=>e.k===TK),rp=routPanel(k,'Tag-Routine');
 const sp=S.supplements.filter(x=>x.Zeit==='morgens'&&suppDue(x)),hasSe=sp.some(x=>/selen/i.test(x.Name));
 const nw=(NEWS||[]).filter((x,i,arr)=>x.titel&&arr.findIndex(y=>y.titel&&y.bereich===x.bereich)===i);
 const b='<h2>Guten Morgen, '+esc(S.name)+'.</h2><div class="mo2">'+
  '<div class="blk"><h4>'+ic('cal',15)+'Heute · '+WTL[TODAY.getDay()]+', '+TODAY.getDate()+'. '+MO[TODAY.getMonth()]+'</h4>'+(ev.length?ev.map(e=>'<div class="ag2'+evCls(e)+'"><time>'+(e.t||'ganztags')+'</time><span>'+esc(e.n)+evTag(e)+'</span></div>').join(''):'<div class="ag2"><span>Keine Termine</span></div>')+tasksBy('heute').map(t=>'<div class="ag2"><time>'+ic('tasks',15)+'</time><span>'+esc(t.Titel)+'</span></div>').join('')+'</div>'+
  (sp.length?'<div class="blk"><h4>'+ic('pulse',15)+'Supplements morgens'+(hasSe?' <span style="color:#DDF3EB;margin-left:6px">· ohne Vitamin C wegen Selen</span>':'')+'</h4><div class="chipr">'+sp.map(x=>'<button class="tg'+(suppOn(x)?' on':'')+'" data-act="supp" data-id="'+esc(x.ID)+'"><span class="b">'+(suppOn(x)?ic('check',14):'')+'</span>'+esc(x.Name)+'</button>').join('')+'</div></div>':'')+
  '<div class="blk"><h4>'+ic('book',15)+'Nachrichten in Kürze</h4>'+(NEWS===null?'<div class="s" style="color:#A9C9BF">wird geladen …</div>':nw.length?'<div class="nws">'+nw.map(x=>'<a class="nwc" href="'+esc(x.link||'#')+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><div class="im" style="background:'+(x.bild?'#123D34 url(\''+encodeURI(x.bild)+'\') center/cover':'linear-gradient(135deg,#1F4E79,#6FA8DC)')+'"><span class="tg2">'+({welt:'Welt',deutschland:'Deutschland',berlin:'Berlin'}[x.bereich]||x.bereich)+'</span></div><div><b>'+esc(x.titel)+'</b><span class="t">'+esc(x.text)+'</span></div></a>').join('')+'</div>':'<div class="s" style="color:#A9C9BF">Gerade keine Nachrichten erreichbar.</div>')+'</div></div>';
 return '<div class="bar0"><span class="s" style="color:#A9C9BF">Morgens</span><span class="sp" style="flex:1"></span><button class="x" data-act="coClose" aria-label="Schließen">'+ic('x',20)+'</button></div><div class="ovw mo">'+rp+'<div style="display:flex;flex-direction:column;min-height:0"><div class="bd"><div class="st">'+b+'</div></div><div class="ft"><span></span><button class="bigbtn" data-act="coClose">Los geht’s</button></div></div></div>'}
function openMo(){ovm='mo';co._mo=0;coRender();$('ov').classList.add('on');if(NEWS===null)api('v6News').then(n=>{NEWS=n||[];if($('ov').classList.contains('on')&&ovm==='mo')coRender()}).catch(()=>{NEWS=[];coRender()})}
function coRender(){const ov=$('ov'),y=ov.querySelector('.bd')?.scrollTop||0,ry=ov.querySelector('.rp')?.scrollTop||0;
 if(ovm==='mo'){ov.innerHTML=moHtml();if(co._mo)ov.querySelector('.st').style.animation='none';co._mo=1}
 else{const same=co._l===co.step;co._l=co.step;ov.innerHTML=coHtml();if(same){const st=ov.querySelector('.st');if(st)st.style.animation='none'}}
 if(ov.querySelector('.bd'))ov.querySelector('.bd').scrollTop=y;if(ov.querySelector('.rp'))ov.querySelector('.rp').scrollTop=ry}
/* Abschnitt-Symbole der bisherigen App auf diese Symbole abbilden */
const ICO={sparkle:'sparkle',shower:'shower',shirt:'shirt',sink:'sink',sun:'sun',moon:'moon'};

/* ---------- Rückblick ---------- */
V.rueckblick=()=>{const days=rbTab==='woche'?7:30,st=energyStats(30);
 const ks=[...Array(days)].map((_,i)=>ds(add(TODAY,i-days+1)));const pts=ks.map(k=>DAYS[k]?DAYS[k].m:null);
 const W=600,H=250;const xy=(i,m)=>[(i/(days-1))*(W-20)+10,H-12-(m-1)/4*(H-24)];
 let path='',dots='';pts.forEach((m,i)=>{if(m==null)return;const [x,y]=xy(i,m);path+=(path?' L':'M')+x.toFixed(1)+' '+y.toFixed(1);dots+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(days>7?4:6)+'" fill="'+MC[m]+'" stroke="#fff" stroke-width="2"><title>'+ML[m]+'</title></circle>'});
 const lowK=AK.slice().sort((a,b)=>WHEEL[a]-WHEEL[b])[0],has=pts.some(x=>x!=null);
 return head('Rückblick','<div class="seg sm">'+[['woche','Woche'],['monat','30 Tage']].map(x=>'<button data-act="rb" data-t="'+x[0]+'" aria-pressed="'+(rbTab===x[0])+'">'+x[1]+'</button>').join('')+'</div>')+'<div class="g">'+
 card('w12','<span style="display:flex;align-items:center;width:100%;gap:10px">Lebensrad · '+monName(WMON)+'<button class="mo" data-go="monat" style="margin-left:auto">Monats-Check-in</button></span>','<div class="rad"><div id="radw">'+radar()+'</div><div><div class="sl">'+RAD.map(k=>'<label for="w_'+k+'">'+dot(k)+' '+A[k].n+'<span class="wl" id="wl_'+k+'">'+wlText(k)+'</span></label><b id="wv_'+k+'">'+WHEEL[k]+'</b><input type="range" id="w_'+k+'" min="1" max="10" value="'+WHEEL[k]+'">').join('')+'</div><div class="s" style="margin-top:10px;line-height:1.5">MINERVA schlägt jeden Wert vor: wie oft der Bereich im Monat vorkam (Check-out, Kopf leeren, bei Gesundheit auch Trainings) und wie Freude und Energie dabei waren, bei Sicherheit aus Notgroschen und Vermögensplan. Im Monats-Check-in bestätigst oder korrigierst du ihn. 1 = liegt brach, 5 = geht so, 10 = genau so soll es sein.</div><div class="s" style="margin-top:12px;font-size:15px;color:var(--ink-2)" id="wlow">Am niedrigsten: <b>'+A[lowK].n+'</b>. Fang da an.</div></div></div>')+
 card('w7','Stimmung',has?'<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block" role="img" aria-label="Stimmungsverlauf">'+[1,3,5].map(m=>'<line x1="0" x2="'+W+'" y1="'+xy(0,m)[1]+'" y2="'+xy(0,m)[1]+'" stroke="rgba(15,36,32,.06)"/>').join('')+'<path d="'+path+'" fill="none" stroke="#0C2B25" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".35"/>'+dots+'</svg><div class="lcl"><span>'+(days===7?WTL[add(TODAY,-6).getDay()]:add(TODAY,-29).getDate()+'. '+MO[add(TODAY,-29).getMonth()])+'</span><span>Heute</span></div>':empty('Noch kein Check-out in diesem Zeitraum. Abends auf „Check-out starten“, dann füllt sich die Kurve.'))+
 card('w5','Freude und Energie',quad(st,4))+
 card('w12',yrTitle(),yearGrid())+
 '</div>'};
const monCnt=(k,m)=>RATE.filter(x=>x.b===k&&x.d.slice(0,7)===(m||TK.slice(0,7))).length;
const wlText=(k,m)=>{m=m||WMON;const g=wheelSuggest(k,m);return WL[WHEEL[k]]+' · Vorschlag '+g.v+(g.s?' (aus Finanzen)':' ('+g.n+' Einträge)')};
function radar(){const cx=150,cy=150,R=110,n=RAD.length,pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+Math.cos(a)*R*v/10,cy+Math.sin(a)*R*v/10]};
 let s='<svg viewBox="0 0 300 300" style="width:100%;max-width:340px;height:auto;display:block;margin:0 auto;overflow:visible" role="img" aria-label="Lebensrad">';
 [2.5,5,7.5,10].forEach(v=>{s+='<polygon points="'+RAD.map((k,i)=>pt(i,v).join(',')).join(' ')+'" fill="none" stroke="rgba(15,36,32,.08)"/>'});
 s+='<polygon points="'+RAD.map((k,i)=>pt(i,WHEEL[k]).join(',')).join(' ')+'" fill="rgba(63,191,155,.25)" stroke="#0C2B25" stroke-width="2" stroke-linejoin="round"/>';
 RAD.forEach((k,i)=>{const [x,y]=pt(i,WHEEL[k]),[lx,ly]=pt(i,12.6);s+='<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+A[k].hex+'" stroke="#fff" stroke-width="2"/><text x="'+lx+'" y="'+(ly+4)+'" text-anchor="middle" font-size="12" fill="#3F5550">'+A[k].n.split(' ')[0]+'</text>'});
 return s+'</svg>'}

/* ---------- Routinen ---------- */
function rcard(r){const R=S.routines.find(x=>x.ID===r),[d,n]=routCount(r),D=DONE[r]||new Set();
 const secs=editMin?S.sections.filter(s=>s.RoutineID===r).map(s=>({s,it:S.steps.filter(x=>x.AbschnittID===s.ID)})):rSecs(r);
 return card('h1 w6','<span class="ico">'+ic(R.Icon==='moon'?'moon':'sun',18)+'</span>'+esc(R.Name),'<div class="bar" style="margin:2px 0 6px"><i style="width:'+(n?d/n*100:0)+'%"></i></div><div class="s">'+d+' von '+n+(editMin?' · tippe an, was zur 2-Minuten-Version gehört':'')+'</div>'+
  secs.map(sc=>sc.it.length?'<div class="sec">'+ic(ICO[sc.s.Icon]||'sparkle',14)+esc(sc.s.Name)+'</div><ul class="ls">'+sc.it.map(x=>editMin?li(ck(x.Minimum,'minTg','data-s="'+esc(x.ID)+'"',x.Schritt),x.Schritt,x.Minimum?'gehört zur 2-Minuten-Version':''):li(ck(D.has(x.ID),'rout','data-r="'+esc(r)+'" data-s="'+esc(x.ID)+'"',x.Schritt),x.Schritt,'','',D.has(x.ID)?'dn':'')).join('')+'</ul>':'').join(''))}
V.routinen=()=>{const nMin=S.steps.filter(x=>x.Minimum).length;
 return head('Routinen','<div class="seg sm" style="margin:0">'+[[0,'Volle Routine'],[1,'2-Minuten-Version']].map(x=>'<button data-act="rmin" data-v="'+x[0]+'" aria-pressed="'+(+rmin===x[0])+'">'+x[1]+'</button>').join('')+'</div><button class="cta l" data-act="editMin">'+(editMin?'Fertig':'2-Minuten-Version festlegen')+'</button>')+'<div class="g">'+
 (rmin&&!editMin?card('w12','',nMin?'<div class="s">Schlechter Tag? Nur das Nötigste. Zählt trotzdem voll.</div>':'<div class="s">Noch nichts ausgewählt. Tippe oben auf „2-Minuten-Version festlegen“ und wähle das Nötigste.</div>'):'')+
 S.routines.map(r=>rcard(r.ID)).join('')+
 card('w12','Gewohnheit andocken','<div class="stack"><span>Nach</span><select id="anc" aria-label="Anker">'+S.routines.flatMap(r=>S.sections.filter(s=>s.RoutineID===r.ID).flatMap(s=>S.steps.filter(x=>x.AbschnittID===s.ID))).map(x=>'<option value="'+esc(x.ID)+'">'+esc(x.Schritt)+'</option>').join('')+'</select><span>mache ich</span><input id="newh" placeholder="z. B. 5 Minuten lesen" aria-label="Neue Gewohnheit"><button class="btn p" data-act="stack" style="min-height:44px">Andocken</button></div><div class="s" style="margin-top:10px">Häkchen gelten für heute und sind morgen früh ab 4 Uhr wieder frei.</div>')+'</div>'};

/* ---------- Gesundheit ---------- */
V.gesundheit=()=>{const mon=TK.slice(0,7);
 const months=[...Array(6)].map((_,i)=>{const d=new Date(TODAY.getFullYear(),TODAY.getMonth()-5+i-gOff,1);return ds(d).slice(0,7)});
 const earliest=TR?Object.keys(TR.monate).concat(Object.keys(TR.rad)).sort()[0]:null,canBack=earliest&&earliest<months[0];
 const nav='<span class="seg sm" style="margin:0 0 0 auto"><button data-act="gOff" data-v="1" aria-label="Frühere Monate"'+(canBack?'':' disabled style="opacity:.35"')+'>‹</button><button data-act="gOff" data-v="-1" aria-label="Spätere Monate"'+(gOff>0?'':' disabled style="opacity:.35"')+'>›</button></span>';
 const tm=TR?months.map(m=>({m,t:(TR.monate[m]||{}).trainings||0,min:(TR.monate[m]||{}).minuten||0,km:TR.rad[m]||0})):[];
 const mxT=Math.max(1,...tm.map(x=>x.t)),mxK=Math.max(1,...tm.map(x=>x.km));
 const w=TR?TR.wochen.filter(x=>x.ruhepuls||x.schlaf).slice(-8):[],lw=w[w.length-1],gw=TR?TR.gewicht.slice().sort((a,b)=>a.d<b.d?-1:1):[],lg=gw[gw.length-1],fg=gw[0];
 const bars=(arr,key,mx,col,fmt)=>'<div class="mbar">'+arr.map(x=>'<div data-tip="'+MO[+x.m.slice(5)-1]+': '+fmt(x[key])+'"><span><i style="height:'+(x[key]/mx*100)+'%;background:'+(x.m===months[5]?col:col+'88')+'"></i></span>'+MO[+x.m.slice(5)-1].slice(0,3)+'</div>').join('')+'</div>';
 return head('Gesundheit','')+'<div class="g">'+
 (!TR?card('w12','Bewegung',empty('Trainingsdaten werden geladen …')):TR.fehler?card('w12','Bewegung',empty(esc(TR.fehler)+'<br>Einmal im Skript-Editor <b>v6Einrichten</b> ausführen, dann klappt der Zugriff.')):
 card('w6','<span style="display:flex;align-items:center;width:100%;gap:10px">Training je Monat'+nav+'</span>',bars(tm,'t',mxT,'#0C2B25',v=>v+' Trainings')+'<div class="s" style="margin-top:8px">'+(TR.letztes?'Letzte Einheit: '+pd(TR.letztes).getDate()+'. '+MO[pd(TR.letztes).getMonth()]:'Noch keine Einheiten')+' · aus dem Training-Sheet</div>')+
 card('w6','Fahrrad je Monat',bars(tm,'km',mxK,'#14A3A0',v=>de(v,1)+' km')+'<div class="s" style="margin-top:8px">Garmin-Aktivitäten mit „Rad“</div>')+
 card('w4 kpi','','<div class="lab">Ruhepuls</div><div class="num">'+(lw&&lw.ruhepuls?cnt(lw.ruhepuls)+'<small>bpm</small>':'–')+'</div><div class="sub2">'+(lw?'Woche ab '+pd(lw.w).getDate()+'.'+(pd(lw.w).getMonth()+1)+'.':'')+'</div>')+
 card('w4 kpi','','<div class="lab">Schlaf-Score</div><div class="num">'+(lw&&lw.schlaf?cnt(lw.schlaf):'–')+'</div><div class="sub2">'+(lw&&lw.stress?'Stress Ø '+lw.stress:'')+'</div>')+
 card('w4 kpi','','<div class="lab">Gewicht</div><div class="num">'+(lg?cnt(lg.kg,1)+'<small>kg</small>':'–')+'</div><div class="sub2">'+(lg&&fg&&fg!==lg?(lg.kg-fg.kg>0?'+':'−')+de(Math.abs(lg.kg-fg.kg),1)+' seit '+MO[pd(fg.d).getMonth()]+' '+pd(fg.d).getFullYear():'')+'</div>'))+
 card('w12','Neue Daten, einmal im Monat',garminHow())+
 '</div>'};

/* ---------- Aufgaben & Kalender (einfach, Rest in der bisherigen App) ---------- */
V.aufgaben=()=>head('Aufgaben','<button class="cta l" data-act="old">Alle Funktionen</button>')+'<div class="g">'+
 [['heute','Heute & überfällig'],['woche','Nächste 7 Tage'],['lang','Später & ohne Datum']].map(g=>{const t=tasksBy(g[0]);return card('w4',g[1],t.length?'<ul class="ls">'+t.map(x=>li(ck(0,'task','data-id="'+esc(x.ID)+'"',x.Titel),x.Titel,x.Faellig&&/^\d{4}/.test(x.Faellig)?pd(x.Faellig).toLocaleDateString('de-DE'):'',x.Faellig&&x.Faellig<TK?'<span class="pl li">überfällig</span>':'')).join('')+'</ul>':empty('Nichts.'))}).join('')+
 card('w12','Neue Aufgabe','<div class="stack"><input id="newt" placeholder="Was ist zu tun?" aria-label="Neue Aufgabe" style="flex:1"><input id="newd" type="date" aria-label="Fällig am"><button class="btn p" data-act="taskAdd" style="min-height:44px">Anlegen</button></div>')+'</div>';
V.kalender=()=>{const ev=termine(),days=[...new Set(ev.map(e=>e.k))].sort();const col=(list,ttl,hex)=>card('w6','<span style="display:flex;align-items:center;gap:8px"><i class="dot" style="background:'+hex+'"></i>'+ttl+'</span>',list.length?days.filter(k=>list.some(e=>e.k===k)).map(k=>'<div class="sec">'+(k===TK?'Heute':k===ds(add(TODAY,1))?'Morgen':WTL[pd(k).getDay()]+', '+pd(k).getDate()+'.'+(pd(k).getMonth()+1)+'.')+'</div>'+list.filter(e=>e.k===k).map(e=>'<div class="ag"><time>'+(e.t||'ganztags')+'</time><b>'+esc(e.n)+'</b></div>').join('')).join(''):empty('Keine Termine in den nächsten 7 Tagen.'));
 return head('Kalender','')+'<div class="g">'+(S.termine&&S.termine.fehler?card('w12','',empty(esc(S.termine.fehler))):col(ev.filter(e=>!e.v),'Deine Termine','#0E6B57')+col(ev.filter(e=>e.v),'Von '+TSV.n,TSV.hex))+card('w12','',empty('Erinnerungen, die im Kalender als „verfügbar“ eingetragen sind (z. B. „Zähneputzen + Magnesium“), blendet MINERVA aus. Die stehen schon in deinen Routinen.'))+'</div>'};

/* ---------- Bereiche, die noch in der bisherigen App laufen ---------- */
const OLD={finanzen:['Finanzen','Kommt mit dem eigenen Finanzen-Sheet: Vermögen gegen Plan, Hochrechnung, Monatsabschluss.'],ziele:['Ziele & Träume','Bucket List und Lebenschronik pflegst du bis zum Umbau in der bisherigen App (CLIO).'],
 menschen:['Menschen','Menschen, Anlässe und Geschenkideen liegen in der bisherigen App.'],freizeit:['Freizeit','Watchlist, Quiz und Spiele liegen in der bisherigen App (APOLLO).'],zuhause:['Zuhause','Wohnideen und Pflegeguide liegen in der bisherigen App.'],
 kueche:['Küche','Einkaufsliste und Rezepte liegen in der bisherigen App. Das Kochbuch wird beim Umbau verknüpft.'],packliste:['Packliste','Die Packliste liegt in der bisherigen App.'],chronik:['Chronik','Die Lebenschronik liegt in der bisherigen App.'],kompass:['ADHS-Kompass','Der ADHS-Navigator liegt in der bisherigen App (ARIADNE).']};
Object.keys(OLD).forEach(k=>V[k]=()=>head(OLD[k][0],'')+'<div class="g">'+card('w12','',
 '<div class="heroBig" style="font-size:26px">Noch in der bisherigen MINERVA</div><div class="s" style="margin:10px 0 18px;line-height:1.5">'+OLD[k][1]+' Alles bleibt dort erhalten und erscheint nach und nach hier.</div><button class="bigbtn" data-act="old">'+ic('arrow',20)+'Bisherige MINERVA öffnen</button>',null,'dk hero2')+'</div>');

/* ---------- Einstellungen ---------- */
V.einstellungen=()=>head('Einstellungen','')+'<div class="g">'+
 card('w12','Aktivitäten im Check-out',AK.map(k=>'<div class="gh2" style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink-3);margin-top:10px">'+dot(k)+A[k].n+'</div><div class="catg">'+S.aktivitaeten.filter(a=>a.Bereich===k).map(a=>'<span>'+esc(a.Name)+(a.ID!=='neu'?' <button data-act="actOff" data-id="'+esc(a.ID)+'" aria-label="'+esc(a.Name)+' entfernen" style="border:0;background:none;padding:0 0 0 4px;color:var(--ink-3);min-height:0">×</button>':'')+'</span>').join('')+'<button data-act="actAdd" data-k="'+k+'">+ Neu</button></div>').join('')+'<div class="s" style="margin-top:12px">Entfernte Aktivitäten bleiben im Sheet, alte Bewertungen zählen weiter.</div>')+
 card('w6','Verbindungen','<ul class="ls">'+li(icb('cal'),'Google Kalender',S.termine&&S.termine.fehler?'noch nicht freigegeben':'verbunden')+li(icb('pulse'),'Training-Sheet',TR&&TR.fehler?'nicht lesbar':'GymRun und Garmin')+li(icb('book'),'Nachrichten','Tagesschau und rbb24 per RSS')+li(icb('sparkle'),'Kopf leeren','sortiert lokal, Unsicheres prüft abends Claude')+'</ul>')+
 card('w6','Schlaf-Playlist','<div class="stack"><input id="spot" value="'+esc(S.spotify||'')+'" placeholder="https://open.spotify.com/playlist/…" aria-label="Spotify-Link" style="flex:1;min-width:0"><button class="btn p" data-act="set.spotify" style="min-height:44px">Speichern</button></div><div class="s" style="margin-top:8px">Öffnet sich im Check-out über „Schlaf-Playlist“.</div>')+
 card('w6','Diese App','<ul class="ls">'+li(icb('repeat'),'Neu laden','frische Daten holen','<button class="btn" data-act="reload">Laden</button>')+li(icb('arrow'),'Bisherige MINERVA','alle anderen Bereiche','<button class="btn" data-act="old">Öffnen</button>')+'</ul>')+'</div>';

/* ---------- Kopf leeren (lokal, ohne KI) ---------- */
const CAT={aufg:['#ECE8FC','#4B3CC0'],gesch:['#DDF3EB','#0E6B57'],eink:['#FBE3D6','#7A4A33'],term:['#E6EEFC','#24509E'],idee:['#F3E6F8','#7A3D8F'],rout:['#E9F1EF','#3F5550']};
const WD=['sonntag','montag','dienstag','mittwoch','donnerstag','freitag','samstag'];
function whenOf(l){let d=null,t=null;const m=l.match(/(\d{1,2})(?::(\d\d))?\s?uhr/);if(m)t=String(m[1]).padStart(2,'0')+':'+(m[2]||'00');
 if(/übermorgen/.test(l))d=add(TODAY,2);else if(/\bmorgen\b/.test(l))d=add(TODAY,1);else if(/\bheute\b/.test(l))d=TODAY;
 const w=WD.findIndex(x=>l.includes(x));if(w>-1){let n=(w-TODAY.getDay()+7)%7;if(!n)n=7;d=add(TODAY,n)}
 const dm=l.match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})?/);if(dm){d=new Date(dm[3]?(+dm[3]<100?2000+ +dm[3]:+dm[3]):TODAY.getFullYear(),+dm[2]-1,+dm[1]);if(!dm[3]&&d<TODAY)d.setFullYear(d.getFullYear()+1)}
 return d||t?{d:d?ds(d):ds(TODAY),t}:null}
/** Erkennt Erledigtes („Kühlschrank sauber gemacht“, „habe die Steuer erledigt“). Was nach Zukunft oder Pflicht klingt, bleibt eine Aufgabe. */
const NOPART=/^(gehalt|gesundheit|geschenk|gespräch|gericht|gesicht|getränk|gebiet|bericht|betrag|verlust|vertrag|erbe|gerät|gewicht|geburt|gemeinschaft)/;
function isDone(l){if(/(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|\d{1,2}\.\d{1,2}\.)/.test(l)&&!/\b(gemacht|erledigt|geschafft|war|gewesen|hatte)\b/.test(l))return false;
 if(/\b(morgen|übermorgen|uhr|muss|müssen|musst|sollte|sollen|soll|will|wollte|möchte|nächste[nrs]?|bis|noch nicht|nicht vergessen|zu [a-zäöüß]+en)\b/.test(l))return false;
 if(/\b(gemacht|erledigt|geschafft|fertig|war|waren|gewesen|bin|habe|hab|hatte|heute geschafft)\b/.test(l))return true;
 const w=(l.match(/[a-zäöüß]+/g)||[]).pop()||'';if(NOPART.test(w))return false;
 return /^[a-zäöüß]{0,6}ge[a-zäöüß]{2,}(t|en)$/.test(w)||/^(be|ver|er|ent|zer)[a-zäöüß]{3,}t$/.test(w)||/[a-zäöüß]{3,}iert$/.test(w)}
/** Macht aus „Ich habe heute den Kühlschrank sauber gemacht“ den Eintrag „Kühlschrank sauber gemacht“. */
function doneName(x){let t=x.replace(/^(ich\s+)?(habe|hab|bin|war)\s+/i,'').replace(/\b(heute|gestern|vorgestern|gerade|eben|endlich|schon|mal)\b/gi,' ').replace(/^\s*(den|die|das|dem|der|meinen|meine|mein)\s+/i,'').replace(/\s+/g,' ').trim();return t?t[0].toUpperCase()+t.slice(1):x}
function parseDump(t){const kw=w=>w.toLowerCase().split(/[^a-zäöüß]+/).filter(x=>x.length>=4),near=(list,l)=>list.find(x=>kw(x).some(w=>l.includes(w.slice(0,Math.max(5,w.length-2)))));
 return t.split(/[,\n;]| und dann | und /).map(x=>x.trim()).filter(Boolean).map(x=>{const l=x.toLowerCase();
  const who=S.personen.find(pp=>pp.Name&&new RegExp('\\b'+String(pp.Name).toLowerCase().split(' ')[0]+'\\b').test(l));const person=who?String(who.Name):(/partner|freundin\b/.test(l)?'Partner':'');
  if(/jeden|jede |täglich|immer/.test(l))return {o:x,m:0,t:'Neue Routine',c:'rout',b:x.replace(/^(jeden|jede)\s+/i,''),typ:'routine',ex:'Liegt im Eingang, kommt als Vorschlag in deine Routinen',u:1};
  if(isDone(l)){const act=synAct(l),nm=act||doneName(x),k=act?actArea(act):guess(l),dt=/\bvorgestern\b/.test(l)?ds(add(TODAY,-2)):/\bgestern\b/.test(l)?ds(add(TODAY,-1)):'';
   return {o:x,m:act?1:0,t:'Geschafft',c:'gesch',b:nm,typ:'geschafft',bereich:k,person,datum:dt,ex:A[k].n+(person?' · mit '+person:'')+(dt?' · '+(dt===ds(add(TODAY,-1))?'gestern':'vorgestern'):'')}}
  const w=whenOf(l);if(w&&/(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|übermorgen|morgen\b|uhr|\d{1,2}\.\d{1,2}\.)/.test(l)){const ti=x.replace(/\b(am|um|ab)\b/gi,' ').replace(/\b(übermorgen|morgen|heute|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/gi,' ').replace(/\d{1,2}(:\d\d)?\s?uhr/gi,' ').replace(/\d{1,2}\.\d{1,2}\.(\d{2,4})?/g,' ').replace(/\s+/g,' ').trim()||x;return {o:x,m:0,t:'Neuer Termin',c:'term',b:ti[0].toUpperCase()+ti.slice(1),typ:'termin',datum:w.d,zeit:w.t,ex:'Google Kalender · '+pd(w.d).toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric'})+(w.t?' '+w.t:' ganztags')};}
  const kf=l.match(/^(.+?)\s+(kaufen|besorgen|holen)$/);if(kf){const it=kf[1].replace(/^(noch|neue?n?)\s+/,'');const onList=S.einkauf.find(z=>String(z.Artikel).toLowerCase().includes(it));
   return onList?{o:x,m:1,t:'Einkaufsliste',c:'eink',b:String(onList.Artikel),typ:'einkauf-da',ex:'Steht schon drauf'}:{o:x,m:0,t:'Einkaufsliste',c:'eink',b:it[0].toUpperCase()+it.slice(1),typ:'einkauf',ex:'Neu auf die Liste'}}
  const ad=near(S.sonntag.map(s=>s.Titel),l);if(ad)return {o:x,m:1,t:'Sonntagsliste',c:'rout',b:ad,typ:'sonntag-da',ex:'Steht schon auf der Sonntagsliste'};
  const tk=near(S.aufgaben.map(a=>a.Titel),l);if(tk)return {o:x,m:1,t:'Aufgabe',c:'aufg',b:tk,typ:'aufgabe-da',ex:'Gibt es schon'};
  const bk=near(S.bucket.map(b=>b.Titel),l);if(bk)return {o:x,m:1,t:'Bucket List',c:'idee',b:bk,typ:'bucket-da',ex:'Steht schon drauf'};
  if(/idee|vielleicht|irgendwann/.test(l))return {o:x,m:0,t:'Idee',c:'idee',b:x.replace(/^idee:?\s*/i,''),typ:'idee',ex:'Auf die Bucket List (Irgendwann)'};
  return {o:x,m:0,t:'Neue Aufgabe',c:'aufg',b:x[0].toUpperCase()+x.slice(1),typ:'aufgabe',ex:'Ohne Termin',u:x.split(' ').length<3?1:0}})}
function dumpHtml(){const canUndo=x=>dumpDone&&!x.zur&&x.eid&&!/-da$/.test(x.typ);const row=(x,i)=>'<div class="row'+(x.u?' u':'')+(x.zur?' zur':'')+(canUndo(x)?' hasu':'')+'"><span class="o">„'+esc(x.o)+'“</span><b>'+esc(x.b)+'</b><span class="ty" style="background:'+CAT[x.c][0]+';color:'+CAT[x.c][1]+'">'+x.t+'</span><span class="ex">'+esc(x.zur?'Zurückgenommen':x.u?'Unsicher. Wird heute Abend geprüft.':x.ex)+'</span>'+(canUndo(x)?'<span class="acts2"><button data-act="dumpUndo" data-i="'+i+'">Rückgängig</button></span>':'')+'</div>';
 const it=dumpItems,m=it.map((x,i)=>[x,i]).filter(a=>a[0].m),n=it.map((x,i)=>[x,i]).filter(a=>!a[0].m),un=it.filter(x=>x.u).length;
 return '<div class="in dmp"><div style="display:flex;align-items:center"><h2 style="margin:0">Kopf leeren</h2><button class="x" data-act="dumpClose" aria-label="Schließen" style="margin-left:auto;border:0;background:rgba(15,36,32,.06);width:44px;height:44px;border-radius:50%">'+ic('x',20)+'</button></div>'+
 (dumpBusy?'<div class="s" style="margin-top:14px">'+ic('sparkle',16)+' Wird abgelegt …</div>':dumpDone?'<div class="sum">'+ic('sparkle',18)+'<span><b>Abgelegt.</b> '+m.length+' Dinge zugeordnet, '+n.length+' neu angelegt.'+(un?' Bei '+un+' war ich unsicher, die prüft heute Abend Claude.':' Alles eindeutig.')+'</span></div>':'<div class="s" style="margin:6px 0 14px">Einfach drauflos, mit Komma getrennt. Was du gemacht hast, landet bei Geschafft, was noch ansteht, bei den Aufgaben.</div><div class="en"><input id="dumpin" placeholder="z. B. Kühlschrank sauber gemacht, Reisepass verlängern" autocomplete="off" aria-label="Kopf leeren"><button class="mic" data-act="mic" aria-label="Einsprechen">'+ic('mic',22)+'</button></div>')+
 (m.length?'<div class="grpL">Zugeordnet · '+m.length+'</div>'+m.map(a=>row(a[0],a[1])).join(''):'')+(n.length?'<div class="grpL">Neu angelegt · '+n.length+'</div>'+n.map(a=>row(a[0],a[1])).join(''):'')+
 (dumpDone?'<div style="display:flex;gap:10px;margin-top:10px"><button class="btn" style="min-height:48px" data-act="dumpMore">Noch etwas</button><button class="btn p" style="min-height:48px;flex:1" data-act="dumpClose">Passt</button></div>':'')+'</div>'}
function openDump(){dumpItems=[];dumpDone=false;dumpBusy=false;$('sheet').innerHTML=dumpHtml();$('sheet').classList.add('on');setTimeout(()=>$('dumpin')&&$('dumpin').focus(),60)}
function doDump(v){dumpItems=parseDump(v);dumpBusy=true;$('sheet').innerHTML=dumpHtml();
 api('v6Ablegen',dumpItems.map(x=>({text:x.o,typ:x.typ,ziel:x.b,sicher:!x.u,datum:x.datum,zeit:x.zeit,bereich:x.bereich,person:x.person}))).then(out=>{
  out.forEach((e,i)=>{if(dumpItems[i]){dumpItems[i].eid=e.ID;if(e.Status==='fehler'){dumpItems[i].u=1;dumpItems[i].ex='Fehler: '+e.Notiz}}});
  dumpBusy=false;dumpDone=true;$('sheet').innerHTML=dumpHtml();load()})
 .catch(e=>{dumpBusy=false;dumpItems=[];$('sheet').innerHTML=dumpHtml();toast(e.message);const i=$('dumpin');if(i)i.value=v})}

/* ---------- Rendern ---------- */
const NAV=[['heute','Heute','grid'],['rueckblick','Rückblick','wave'],['aufgaben','Aufgaben & Einkauf','tasks'],['kalender','Kalender','cal'],
 ['gesundheit','Gesundheit','pulse'],['finanzen','Finanzen','wallet'],['ziele','Ziele & Träume','flag'],['menschen','Menschen','users'],['freizeit','Freizeit','play'],
 ['zuhause','Zuhause','home'],['kueche','Küche','pot'],['packliste','Packliste','bag'],['chronik','Chronik','book'],['importe','Importe','up'],['kompass','ADHS-Kompass','compass'],['sep'],['routinen','Routinen','repeat'],['einstellungen','Einstellungen','gear']];
function renderRail(){$('rail').style.display='';$('rail').innerHTML='<div class="lg" aria-hidden="true">M</div>'+NAV.map(n=>n[0]==='sep'?'<span class="sep"></span>':'<button class="nav" data-go="'+n[0]+'" aria-label="'+n[1]+'" data-label="'+n[1]+'"'+(route===n[0]?' aria-current="page"':'')+(OLD[n[0]]?' style="opacity:.6"':'')+'>'+ic(n[2])+'</button>').join('');
 const a=$('rail').querySelector('[aria-current]');if(a&&innerWidth<1100)a.scrollIntoView({inline:'center',block:'nearest'})}
function render(anim){if(!S)return;renderRail();$('main').innerHTML=(V[route]||V.heute)();if(anim&&!RM)document.querySelectorAll('main .c').forEach((c,i)=>{c.classList.add('ent');c.style.animationDelay=(i*35)+'ms'});if(anim)countUp()}
function countUp(){if(RM)return;document.querySelectorAll('[data-count]').forEach(el=>{const to=+el.dataset.count,dec=+el.dataset.dec,t0=performance.now();const f=t=>{const p=Math.min(1,(t-t0)/900),v=to*(1-Math.pow(1-p,3));el.textContent=dec?de(v,dec):Math.round(v).toLocaleString('de-DE');if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)})}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),3200)}
function go(r){route=r;location.hash=r;render(true);scrollTo(0,0)}
function rerender(){if($('ov').classList.contains('on'))coRender();render(false)}
const tip=$('tip');
document.addEventListener('mousemove',e=>{const el=e.target.closest&&e.target.closest('[data-tip],[data-label]');if(!el||(el.dataset.label&&innerWidth<1100)){tip.style.opacity=0;return}tip.textContent=el.dataset.tip||el.dataset.label;
 if(el.dataset.label){const r=el.getBoundingClientRect();tip.style.left=(r.right+14)+'px';tip.style.top=(r.top+r.height/2)+'px';tip.style.transform='translate(0,-50%)'}else{tip.style.left=e.clientX+'px';tip.style.top=e.clientY+'px';tip.style.transform=''}tip.style.opacity=1});

document.addEventListener('click',e=>{
 const g=e.target.closest('[data-go]');if(g){go(g.dataset.go);return}
 const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
 if(a==='connect')return connect();
 if(a==='mode'){mode=b.dataset.m;render(false)}
 if(a==='checkout')openCo();
 if(a==='morning')openMo();
 if(a==='rout'){const r=b.dataset.r,s=b.dataset.s,D=DONE[r]||(DONE[r]=new Set());D.has(s)?D.delete(s):D.add(s);S.doneHeute[r]=[...D];cacheBoot();rerender();send('v6RoutineToggle',r,s)}
 if(a==='supp'){const sx=S.supplements.find(x=>x.ID===id);if(sx&&suppViaRout(sx)&&!TAG.has('supp:'+id)){toast('Schon über „'+suppStep(sx.Zeit).Schritt+'“ in der Routine abgehakt.');return}}
 if(a==='supp'||a==='admin'){const art=a==='supp'?'supp':'sonntag',k=art+':'+id;TAG.has(k)?TAG.delete(k):TAG.add(k);S.tagesstatus=[...TAG];cacheBoot();rerender();send('v6TagToggle',art,id)}
 if(a==='task'){const t=S.aufgaben.find(x=>x.ID===id);S.aufgaben=S.aufgaben.filter(x=>x.ID!==id);rerender();toast('„'+(t?t.Titel:'')+'“ erledigt');send('aufgabeToggle',id)}
 if(a==='taskAdd'){const t=$('newt').value.trim(),d=$('newd').value;if(!t){$('newt').focus();return}S.aufgaben.push({ID:'neu'+Date.now(),Titel:t,Faellig:d});render(false);api('aufgabeAdd',t,d,'').then(load).catch(err=>toast(err.message))}
 if(a==='dump')openDump();
 if(a==='dumpMore')openDump();
 if(a==='dumpClose'){$('sheet').classList.remove('on');render(false)}
 if(a==='dumpUndo'){const x=dumpItems[+b.dataset.i];if(!x||!x.eid)return;x.zur=1;$('sheet').innerHTML=dumpHtml();api('v6Rueckgaengig',x.eid).then(()=>{toast('„'+x.b+'“ zurückgenommen');load()}).catch(err=>{x.zur=0;$('sheet').innerHTML=dumpHtml();toast(err.message)})}
 if(a==='coCat'){$('ov').classList.remove('on');go('einstellungen')}
 if(a==='gOff'){gOff=Math.max(0,gOff+ +b.dataset.v);render(false)}
 if(a==='yr'){yrMode=b.dataset.v;localStorage.setItem('minerva6.jahr',yrMode);render(false)}
 if(a==='rb'){rbTab=b.dataset.t;render(false)}
 if(a==='coClose'){$('ov').classList.remove('on');render(false)}
 if(a==='coNext'){if(co.step===1){const v=$('coin').value.trim();if(v)addCo(v)}if(co.step===2){co.gut=$('cogood').value.trim();co.bad=$('cobad').value.trim();coSave()}co.step++;coRender()}
 if(a==='coBack'){if(co.step===2){co.gut=$('cogood').value.trim();co.bad=$('cobad').value.trim()}co.step--;coRender()}
 if(a==='coDay'){if(b.dataset.k!==coDay)openCo(b.dataset.k);return}
 if(a==='coMood'){co.m=+b.dataset.m;coRender()}
 if(a==='coEn'){co.e=+b.dataset.m;coRender()}
 if(a==='coSel'){const x=b.dataset.a;co.r[x]?delete co.r[x]:co.r[x]={};coRender()}
 if(a==='coWith'){const x=b.dataset.a,i2=co.w.indexOf(x);i2<0?co.w.push(x):co.w.splice(i2,1);coRender()}
 if(a==='coRate'){const x=b.dataset.a,k=b.dataset.k,v=+b.dataset.v;const r=co.r[x]||(co.r[x]={});r[k]=r[k]===v?undefined:v;coRender()}
 if(a==='water'){water=false;sessionStorage.setItem('minerva6.wasser',TK+':'+new Date().getHours());render(false)}
 if(a==='rmin'){rmin=!!+b.dataset.v;editMin=false;render(false)}
 if(a==='editMin'){editMin=!editMin;render(false)}
 if(a==='minTg'){const st=S.steps.find(x=>x.ID===b.dataset.s);st.Minimum=!st.Minimum;cacheBoot();render(false);send('v6SchrittMinimum',st.ID,st.Minimum)}
 if(a==='stack'){const v=$('newh').value.trim(),an=$('anc').value;if(!v){$('newh').focus();return}const anc=S.steps.find(x=>x.ID===an);api('v6SchrittAndocken',an,v).then(()=>{toast('Angedockt nach „'+(anc?anc.Schritt:'')+'“');load()}).catch(err=>toast(err.message))}
 if(a==='actOff'){S.aktivitaeten=S.aktivitaeten.filter(x=>x.ID!==id);derive();render(false);send('v6AktivitaetAus',id)}
 if(a==='actAdd'){const k=b.dataset.k,n=prompt('Neue Aktivität für „'+A[k].n+'“:');if(!n||!n.trim())return;S.aktivitaeten.push({ID:'neu',Name:n.trim(),Bereich:k});derive();render(false);api('v6AktivitaetAdd',n.trim(),k).then(load).catch(err=>toast(err.message))}
 if(a==='retry'){showLoading();load(true)}
 if(a==='reload'){TR=null;NEWS=null;load(true)}
 if(a==='old')location.href='./alt/';
 if(a==='mic')mic(b);
});
let wheelT=null;
document.addEventListener('input',e=>{if(e.target.id&&e.target.id.startsWith('w_')){const k=e.target.id.slice(2);WHEEL[k]=+e.target.value;$('wv_'+k).textContent=WHEEL[k];$('wl_'+k).textContent=wlText(k);$('radw').innerHTML=radar();const lk=AK.slice().sort((a,b)=>WHEEL[a]-WHEEL[b])[0];$('wlow').innerHTML='Am niedrigsten: <b>'+A[lk].n+'</b>. Fang da an.';
 clearTimeout(wheelT);wheelT=setTimeout(()=>{const mon=WMON;S.lebensrad=S.lebensrad.filter(x=>x.Monat!==mon).concat(AK.map(b=>({Monat:mon,Bereich:b,Wert:WHEEL[b]})));cacheBoot();send('v6Lebensrad',mon,WHEEL)},700)}});
document.addEventListener('keydown',e=>{if(e.target.id==='coin'&&e.key==='Enter'){const v=e.target.value.trim();if(v){addCo(v);coRender();setTimeout(()=>$('coin')&&$('coin').focus(),30)}}
 if(e.target.id==='dumpin'&&e.key==='Enter'){const v=e.target.value.trim();if(v)doDump(v)}
 if(e.key==='Escape'&&$('sheet').classList.contains('on')){$('sheet').classList.remove('on');render(false)}else if(e.key==='Escape'&&$('ov').classList.contains('on')){$('ov').classList.remove('on');render(false)}});
function mic(btn){const R=window.SpeechRecognition||window.webkitSpeechRecognition,inp=$('dumpin')&&$('sheet').classList.contains('on')?$('dumpin'):(btn.dataset.t?$(btn.dataset.t):$('coin'));
 if(!R){inp&&inp.focus();toast('Spracheingabe geht in Chrome. Sonst das Mikrofon der Tastatur nutzen.');return}
 try{const r=new R();r.lang='de-DE';r.interimResults=true;btn.classList.add('rec');r.onresult=ev=>{inp.value=[...ev.results].map(x=>x[0].transcript).join('')};r.onend=()=>btn.classList.remove('rec');r.onerror=()=>{btn.classList.remove('rec');toast('Mikrofon nicht freigegeben.')};r.start()}catch(err){toast('Mikrofon nicht verfügbar.')}}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h&&h!==route&&V[h]){route=h;render(true)}});

/* ---------- Laden ---------- */
function cacheBoot(){try{localStorage.setItem(LSB,JSON.stringify(S))}catch(e){}}
let loading=null;
function load(first){if(loading)return loading;
 loading=api('v6Boot').then(d=>{S=d;derive();cacheBoot();render(!!first);
  if(pend){const p=pend;pend='';p==='kopf'?openDump():openCo()}
  if(!TR)api('v6Training').then(t=>{TR=t;render(false)}).catch(e=>{TR={fehler:e.message,monate:{},rad:{},wochen:[],gewicht:[]};render(false)});
 }).catch(e=>{if(!S){if(/Schlüssel|verbunden/.test(e.message))showConnect(e.message);else showRetry(e.message)}else toast(navigator.onLine?e.message:'Offline. Du siehst den letzten Stand.')}).finally(()=>{loading=null});
 return loading}
function showRetry(msg){$('rail').style.display='none';$('main').innerHTML='<div class="g" style="max-width:520px;margin:18vh auto 0">'+card('w12','Das hat nicht geklappt','<div class="s" style="line-height:1.5;margin-bottom:14px">'+esc(msg)+'</div><button class="btn p" data-act="retry" style="min-height:44px">Noch einmal versuchen</button>')+'</div>'}
function showLoading(){$('rail').style.display='none';$('main').innerHTML='<div class="g" style="max-width:520px;margin:18vh auto 0">'+card('w12','','<div style="display:flex;align-items:center;gap:14px"><span class="spin" aria-hidden="true"></span><div><b style="font-size:17px">Deine Daten werden geladen …</b><div class="s" style="margin-top:4px;line-height:1.5">Beim ersten Start auf einem Gerät kann das bis zu 20 Sekunden dauern. Danach startet MINERVA sofort.</div></div></div>')+'</div>'}
function showConnect(msg){$('rail').style.display='none';$('main').innerHTML='<div class="g" style="max-width:560px;margin:8vh auto 0">'+card('w12','MINERVA 6 verbinden',
 (msg?'<div class="s" style="margin-bottom:14px;color:#5B4BC4">'+esc(msg)+'</div>':'')+'<div class="s" style="line-height:1.5;margin-bottom:14px">Wenn die bisherige MINERVA auf diesem Gerät schon verbunden ist, klappt das automatisch. Sonst hier den Link aus <b>CORE › Diese App › Gerät verbinden</b> einfügen.</div><div class="stack"><input id="cl" placeholder="https://aaltomistcloak.github.io/minerva/#api=…&key=…" aria-label="Verbindungslink" style="flex:1"><button class="btn p" data-act="connect" style="min-height:44px">Verbinden</button></div>')+'</div>'}
function connect(){const v=$('cl').value.trim(),m=v.match(/api=([^&]+)&key=([^&\s]+)/);if(!m){toast('Der Link braucht api=… und key=…');return}cfg={api:decodeURIComponent(m[1]),key:decodeURIComponent(m[2])};localStorage.setItem(LS,JSON.stringify(cfg));load(true)}

(function start(){
 const w=sessionStorage.getItem('minerva6.wasser');if(w&&w.split(':')[0]===ds(new Date())&&new Date().getHours()-+w.split(':')[1]<2)water=false;
 try{const c=JSON.parse(localStorage.getItem(LSB)||'null');if(c&&c.heute){S=c;derive();if(S.heute!==ds(new Date(Date.now()-4*36e5))){S.doneHeute={};S.tagesstatus=[];derive()}}}catch(e){S=null}
 if(!cfg){setTimeout(()=>$('intro').classList.add('off'),RM?0:600);showConnect('');return}
 if(S)render(false);else showLoading();
 load(true);
 setTimeout(()=>$('intro').classList.add('off'),RM?0:900);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S){mode=autoMode();load()}});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
