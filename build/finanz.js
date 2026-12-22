/* ---------- Finanzen: Buchungen, Töpfe, Ansicht in zwei Spalten ----------
   Ein Geldtopf: Giro, Tagesgeld, Kreditkarte und PayPal zählen zusammen. Umbuchungen untereinander zählen nicht. */
const LSBU='minerva6.buchungen';
let BU=null,buT=0,buBusy=false,buErr='';
try{BU=JSON.parse(localStorage.getItem(LSBU)||'null')}catch(e){BU=null}
const bu=r=>({id:r[0],d:r[1],k:r[2],a:r[3],n:r[4],z:r[5],c:r[6],q:r[7]||''});
function buLoad(force){if(buBusy||(!force&&buT&&Date.now()-buT<6e5))return;buBusy=true;
 apiT(120000,'v6Buchungen').then(r=>{BU=r;buT=Date.now();buErr='';try{localStorage.setItem(LSBU,JSON.stringify(r))}catch(e){}if(['finanzen','importe'].includes(route))render(false)})
  .catch(e=>{buErr=e.message;buT=Date.now();if(route==='finanzen')render(false)}).finally(()=>buBusy=false)}

const TOPF={
 'Gehalt':'ein','Sonstige Einnahmen':'ein','Kapitalerträge':'ein',
 'Miete & Wohnungssuche':'not','Lebensmittel':'not','Mobilität':'not','Versicherungen':'not','Internet & Mobilfunk':'not','Drogerie & Friseur':'not','Strom':'not','Arzt & Apotheke':'not','Gebühren & Steuern':'not',
 'Weiterbildung':'leb','Urlaub':'leb','Elektronik':'leb','Einrichtung & Ausstattung':'leb','Gaming':'leb','Restaurants & Imbiss':'leb','Geschenke':'leb','Sport & Wellness':'leb','Bekleidung':'leb','Kino & Veranstaltungen':'leb','KI- & Software-Abos':'leb','Hobbys & Erlebnisse':'leb','Ausgehen (Bars, Clubs)':'leb','Streaming':'leb',
 'Kapitalanlage':'spar','Spenden':'spende','Bargeld':'offen','Noch zuordnen':'offen','Umbuchung eigene Konten':'weg','Auslage Arbeitgeber':'weg','PayPal-Einzug':'weg'};
const KATS=Object.keys(TOPF).filter(k=>k!=='PayPal-Einzug');
const TOPFN={not:['Notwendig','#0C2B25'],leb:['Lebensstil','#8E7CF0'],spar:['Sparen','#14A3A0'],spende:['Spenden','#D0638F'],offen:['Offen','#A8B5B1']};

/** Buchungen je Monat und Kategorie. PayPal-Abbuchungen vom Giro zählen nur, solange kein PayPal-Auszug den Zeitraum abdeckt. */
function buCalc(){const R=(BU||[]).map(bu),ppBis=R.reduce((m,x)=>x.k==='PayPal'&&x.d>m?x.d:m,''),ppEnde=ppBis?ds(add(pd(ppBis),3)):'';
 const M={},last=R.reduce((m,x)=>x.d>m?x.d:m,'');
 R.forEach(x=>{let c=x.c,t=TOPF[c]||'offen';if(c==='PayPal-Einzug'){if(x.d<=ppEnde)return;t='offen';c='PayPal ohne Auszug'}if(t==='weg')return;
  const m=x.d.slice(0,7),o=M[m]||(M[m]={ein:0,kat:{},topf:{not:0,leb:0,spar:0,spende:0,offen:0}});
  if(t==='ein')o.ein+=x.a;else{o.kat[c]=(o.kat[c]||0)-x.a;o.topf[t]-=x.a}});
 const cur=TK.slice(0,7),voll=Object.keys(M).filter(m=>m<cur).sort();
 return {R,M,voll,last,ppBis}}
const avg=(l,f)=>l.length?l.reduce((a,m)=>a+f(m),0)/l.length:0;
const median=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),i=s.length>>1;return s.length%2?s[i]:(s[i-1]+s[i])/2};

let fSpalte='alltag',fMon='',fKat='',fZeit=12,fMehr=false;
const bar=(w,col)=>'<span class="fbar"><i style="width:'+Math.max(0,Math.min(100,w))+'%;background:'+col+'"></i></span>';
const katCol=c=>(TOPFN[TOPF[c]||'offen']||TOPFN.offen)[1];

function flussCard(C){const zr=C.voll.slice(-fZeit);if(!zr.length)return '';
 const ein=avg(zr,m=>C.M[m].ein),top=Object.keys(TOPFN).map(k=>({k,v:avg(zr,m=>C.M[m].topf[k])}));
 const aus=top.reduce((a,x)=>a+Math.max(0,x.v),0),basis=Math.max(ein,aus,1),rest=ein-aus;
 const kats={};zr.forEach(m=>Object.entries(C.M[m].kat).forEach(([c,v])=>kats[c]=(kats[c]||0)+v/zr.length));
 const list=Object.entries(kats).filter(x=>x[1]>=1).sort((a,b)=>b[1]-a[1]),mx=list.length?list[0][1]:1,zeig=fMehr?list:list.slice(0,8);
 return card('w12','Wohin dein Geld im Monat fließt',
  '<div class="seg sm">'+[[1,'Letzter Monat'],[6,'Ø 6 Monate'],[12,'Ø 12 Monate'],[24,'Ø 24 Monate']].map(x=>'<button data-act="fz.zeit" data-n="'+x[0]+'" aria-pressed="'+(fZeit===x[0])+'">'+x[1]+'</button>').join('')+'</div>'+
  '<div class="fein"><b>'+eur(ein)+'</b><span>Einnahmen im Schnitt, '+(zr.length>1?mShort(zr[0])+' bis '+mShort(zr[zr.length-1]):monName(zr[0]))+'</span></div>'+
  '<div class="fstack" role="img" aria-label="Aufteilung der Einnahmen">'+top.filter(x=>x.v>0).map(x=>'<i style="width:'+(x.v/basis*100)+'%;background:'+TOPFN[x.k][1]+'" data-tip="'+TOPFN[x.k][0]+': '+eur(x.v)+'"></i>').join('')+(rest>0?'<i style="width:'+(rest/basis*100)+'%;background:#BFE8DA" data-tip="Übrig: '+eur(rest)+'"></i>':'')+'</div>'+
  '<div class="fleg">'+top.filter(x=>x.v>=1).map(x=>'<span><i style="background:'+TOPFN[x.k][1]+'"></i>'+TOPFN[x.k][0]+' <b>'+eur(x.v)+'</b>'+(ein>0?' · '+Math.round(x.v/ein*100)+' %':'')+'</span>').join('')+'<span><i style="background:'+(rest>=0?'#BFE8DA':'#8E7CF0')+'"></i>'+(rest>=0?'Bleibt übrig':'Fehlt')+' <b>'+eur(Math.abs(rest))+'</b></span></div>'+
  '<div class="fkats">'+zeig.map(([c,v])=>'<button class="fkat" data-act="fz.kat" data-k="'+esc(c)+'" aria-expanded="'+(fKat===c)+'"><span class="n">'+esc(c)+'</span>'+bar(v/mx*100,katCol(c))+'<b>'+eur(v)+'</b></button>'+(fKat===c?katDetail(C,c,zr):'')).join('')+'</div>'+
  (list.length>8?'<button class="btn" data-act="fz.mehr" style="margin-top:10px">'+(fMehr?'Weniger zeigen':'Alle '+list.length+' Kategorien')+'</button>':''))}

function katDetail(C,c,zr){const set=new Set(zr),l=C.R.filter(x=>set.has(x.d.slice(0,7))&&(x.c===c||(c==='PayPal ohne Auszug'&&x.c==='PayPal-Einzug')));
 const wer={};l.forEach(x=>wer[x.n]=(wer[x.n]||0)-x.a);
 const top=Object.entries(wer).sort((a,b)=>b[1]-a[1]).slice(0,5),einzel=l.slice().sort((a,b)=>a.d<b.d?1:-1).slice(0,12);
 return '<div class="fdet"><div class="s">Am meisten an</div>'+top.map(([n,v])=>'<div class="fz"><span>'+esc(n)+'</span><b>'+eur(v)+'</b></div>').join('')+'<div class="s" style="margin-top:10px">Zuletzt gebucht</div>'+einzel.map(buZeile).join('')+'</div>'}
const buZeile=x=>'<div class="fz"><span><small>'+pd(x.d).getDate()+'.'+(pd(x.d).getMonth()+1)+'.</small> '+esc(x.n)+'</span><b>'+eur(x.a,2)+'</b><select class="ss" data-act2="bu.kat" data-id="'+esc(x.id)+'" aria-label="Kategorie">'+KATS.map(k=>'<option'+(k===x.c?' selected':'')+'>'+esc(k)+'</option>').join('')+(KATS.includes(x.c)?'':'<option selected>'+esc(x.c)+'</option>')+'</select></div>';

function monatCard(C){const l=C.voll.slice(-12);if(l.length<2)return '';if(!l.includes(fMon))fMon=l[l.length-1];
 const aus=m=>['not','leb','spende','offen'].reduce((a,k)=>a+C.M[m].topf[k],0),mx=Math.max(1,...l.map(m=>Math.max(C.M[m].ein,aus(m))));
 const o=C.M[fMon],vor=C.voll.filter(m=>m<fMon).slice(-6);
 const diff=Object.keys(o.kat).concat(vor.flatMap(m=>Object.keys(C.M[m].kat))).filter((c,i,a)=>a.indexOf(c)===i&&c!=='Kapitalanlage').map(c=>{const ist=o.kat[c]||0,typ=median(vor.map(m=>C.M[m].kat[c]||0));return {c,ist,typ,d:ist-typ}}).filter(x=>Math.abs(x.d)>=40).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,6);
 const quote=o.ein>0?Math.round((o.ein-aus(fMon))/o.ein*100):null;
 return card('w12','Monat für Monat',
  '<div class="fmon">'+l.map(m=>'<button data-act="fz.mon" data-m="'+m+'" aria-pressed="'+(m===fMon)+'" aria-label="'+monName(m)+'" data-tip="'+monName(m)+': '+eur(C.M[m].ein)+' rein, '+eur(aus(m))+' ausgegeben"><span><i style="height:'+(Math.max(0,C.M[m].ein)/mx*100)+'%;background:#BFE8DA"></i><i style="height:'+(Math.max(0,aus(m))/mx*100)+'%;background:#0C2B25"></i></span>'+MO[+m.slice(5)-1].slice(0,3)+'</button>').join('')+'</div>'+
  '<div class="fleg"><span><i style="background:#BFE8DA"></i>Einnahmen</span><span><i style="background:#0C2B25"></i>Ausgaben ohne Sparen</span></div>'+
  '<div class="fein" style="margin-top:14px"><b>'+(quote==null?'–':quote+' %')+'</b><span>von den Einnahmen nicht ausgegeben im '+monName(fMon)+'</span></div>'+
  (vor.length>=3?(diff.length?'<div class="s" style="margin:6px 0">Anders als üblich (Median der 6 Monate davor)</div>'+diff.map(x=>'<div class="fz"><span>'+esc(x.c)+'<small> üblich '+eur(x.typ)+'</small></span><b>'+eur(x.ist)+'</b><em class="'+(x.d>0?'mehr':'weniger')+'">'+(x.d>0?'+':'−')+eur(Math.abs(x.d))+'</em></div>').join(''):'<div class="s">Alles im üblichen Rahmen.</div>'):''))}

/** Wiederkehrend: gleicher Empfänger in mindestens 4 der letzten 6 Monate, Beträge ähnlich. */
function fixCard(C){const zr=C.voll.slice(-6),set=new Set(zr),g={};
 C.R.forEach(x=>{if(!set.has(x.d.slice(0,7))||x.a>=0||['weg','spar','ein'].includes(TOPF[x.c]||'offen'))return;const k=x.n.toLowerCase();(g[k]||(g[k]={n:x.n,c:x.c,m:{}}));g[k].m[x.d.slice(0,7)]=(g[k].m[x.d.slice(0,7)]||0)-x.a});
 const l=Object.values(g).map(o=>{const v=Object.values(o.m),med=median(v);return Object.assign(o,{med,anz:v.length,stabil:v.filter(x=>Math.abs(x-med)<=med*.15).length})}).filter(o=>o.anz>=4&&o.stabil>=4).sort((a,b)=>b.med-a.med);
 if(!l.length)return '';const sum=l.reduce((a,o)=>a+o.med,0);
 return card('w12','Fixkosten und Abos <span class="s" style="font-weight:400;margin-left:6px">rund '+eur(sum)+' im Monat</span>','<ul class="ls">'+l.map(o=>li(icb('repeat'),o.n,o.c,'<span class="pl">'+eur(o.med,2)+'</span>')).join('')+'</ul>')}

function offenCard(C){const l=C.R.filter(x=>x.c==='Noch zuordnen'&&x.d.slice(0,4)>=String(+TK.slice(0,4)-1)).sort((a,b)=>a.d<b.d?1:-1);
 if(!l.length)return '';
 return card('w12','Noch zuordnen <span class="s" style="font-weight:400;margin-left:6px">'+l.length+'</span>','<div class="s" style="margin-bottom:8px">Wähle eine Kategorie. Sie gilt für alle offenen Buchungen desselben Empfängers und für künftige Importe.</div>'+l.slice(0,15).map(buZeile).join(''))}

function finAlltag(){buLoad();
 if(!BU)return card('w12','Ausgaben',empty(buErr?esc(buErr)+'<br>Dafür braucht es das neue Code.gs (6.3).':'Buchungen werden geladen …'));
 if(!BU.length)return card('w12','Ausgaben','<div class="s" style="line-height:1.6;margin-bottom:12px">Noch keine Buchungen. Lade unter Importe zuerst die Datei <b>MINERVA-Buchungen-2025-2026.csv</b> hoch.</div><button class="btn p" data-go="importe" style="min-height:44px">Zu den Importen</button>');
 const C=buCalc(),alt=C.last&&mDiff(C.last.slice(0,7),TK.slice(0,7))>=1;
 return flussCard(C)+monatCard(C)+offenCard(C)+fixCard(C)+
  card('w12','','<div class="s" style="line-height:1.6">Buchungen bis '+pd(C.last).toLocaleDateString('de-DE')+(C.ppBis?', PayPal bis '+pd(C.ppBis).toLocaleDateString('de-DE'):'')+'.'+(alt?' Zeit für neue Auszüge.':'')+'</div><button class="btn" data-go="importe" style="margin-top:8px">Auszüge hochladen</button>')}

function finSparen(){
 if(!FIN)return card('w12','Sparen und Vorsorge',empty('wird geladen …'));
 if(FIN.fehler)return card('w12','Sparen und Vorsorge',empty(esc(FIN.fehler)));
 const st=finStats(),p=st.p,rate=p.depot+p.avd+p.zulage;
 const form=card('w12','Kontostände eintragen',finForm(finMonDefault())+'<div class="s" style="margin-top:12px;line-height:1.5">Einmal im Monat reicht, am besten im Monats-Check-in.</div>');
 if(!st.K.length)return card('w12','Sparen und Vorsorge',empty('Noch keine Kontostände.'))+form;
 const ng=st.last.Tagesgeld||0;
 const ziele=(p.ziel?[{t:eur(p.ziel.b)+' bis '+monName(p.ziel.m),soll:p.ziel.m,ist:st.reach(p.ziel.b,false)}]:[]).concat(p.meilen.map(x=>({t:eur(x.b)+' mit '+x.alter,soll:ageMon(p,x.alter),ist:st.reach(x.b,true)})));
 return card('w12','','<div><div class="s">Depot + Altersvorsorge + VWL · Stand '+monName(st.last.Monat)+'</div><div class="heroBig" style="margin-top:6px">'+cnt(Math.round(st.inv))+' €</div></div><div class="chipr fk">'+[['Depot',st.last.Depot],['Altersvorsorge',st.last.AVD],['VWL',st.last.VWL],['Giro',st.last.Giro],['Nettovermögen',st.netto]].filter(x=>x[1]!=null).map(x=>'<span><small>'+x[0]+'</small>'+eur(x[1])+'</span>').join('')+'</div>',null,'dk hero2 fh')+
  card('w12 kpi','','<div class="lab">Notgroschen (Tagesgeld)</div><div class="num">'+cnt(Math.round(ng))+'<small>€</small></div><div class="sub2">'+(p.notgroschen?(ng>=p.notgroschen?'Ziel von '+eur(p.notgroschen)+' erreicht. Monatsrest ins Depot.':'noch '+eur(p.notgroschen-ng)+' bis '+eur(p.notgroschen)+'. Monatsrest zuerst ins Tagesgeld.'):'')+'</div>')+
  card('w12','Verlauf und Hochrechnung',finChart(st)+'<div class="s" style="margin-top:10px;line-height:1.5">Geplant: '+eur(p.depot)+' Depot und '+eur(p.avd)+' Altersvorsorge ('+eur(p.zulage)+' Zulage) ab '+monName(p.ab)+', +'+de(p.steig*100,0)+' % jeden Januar, '+de(p.rendite*100,1)+' % Rendite. Änderbar im Blatt „Plan“.</div>')+
  (ziele.length?card('w12','Deine Ziele','<ul class="ls">'+ziele.map(g=>li(icb('flag'),g.t,g.ist?'voraussichtlich '+monName(g.ist):'mit dem Plan nicht erreichbar','')).join('')+'</ul>'):'')+
  form+
  card('w12','Monate','<div class="tbl"><table><thead><tr><th>Monat</th><th>Depot</th><th>AVD</th><th>VWL</th><th>Tagesgeld</th><th>Giro</th><th>Summe</th></tr></thead><tbody>'+st.K.slice().reverse().map(x=>'<tr><td>'+mShort(x.Monat)+'</td><td>'+eur(x.Depot)+'</td><td>'+eur(x.AVD)+'</td><td>'+eur(x.VWL)+'</td><td>'+eur(x.Tagesgeld)+'</td><td>'+eur(x.Giro)+'</td><td><b>'+eur((x.Depot||0)+(x.AVD||0)+(x.Tagesgeld||0)+(x.Giro||0)+(x.VWL||0))+'</b></td></tr>').join('')+'</tbody></table></div>')}

V.finanzen=()=>{finLoad();
 return head('Finanzen','<button class="cta l" data-go="importe">'+ic('up',18)+'Auszüge hochladen</button>')+
  '<div class="seg fsw">'+[['alltag','Alltag'],['sparen','Sparen & Vorsorge']].map(x=>'<button data-act="fz.sp" data-s="'+x[0]+'" aria-pressed="'+(fSpalte===x[0])+'">'+x[1]+'</button>').join('')+'</div>'+
  '<div class="fcols '+fSpalte+'"><div class="fcol a"><h3>Alltag</h3><div class="g">'+finAlltag()+'</div></div><div class="fcol s2"><h3>Sparen &amp; Vorsorge</h3><div class="g">'+finSparen()+'</div></div></div>'};

document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='fz.sp'){fSpalte=b.dataset.s;render(false)}
 if(a==='fz.zeit'){fZeit=+b.dataset.n;render(false)}
 if(a==='fz.kat'){fKat=fKat===b.dataset.k?'':b.dataset.k;render(false)}
 if(a==='fz.mehr'){fMehr=!fMehr;render(false)}
 if(a==='fz.mon'){fMon=b.dataset.m;render(false)}});
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.act2!=='bu.kat')return;const r=BU.find(x=>x[0]===t.dataset.id);if(!r)return;
 const alle=r[6]==='Noch zuordnen',wer=r[4];BU.forEach(x=>{if(x[0]===r[0]||(alle&&x[4]===wer&&x[6]==='Noch zuordnen'))x[6]=t.value});
 try{localStorage.setItem(LSBU,JSON.stringify(BU))}catch(x){}render(false);toast('Zugeordnet: '+t.value);
 apiT(90000,'v6BuchungKategorie',r[0],t.value,alle).catch(x=>{toast(x.message);buLoad(true)})});
