/* =========================================================
   Bereiche, die aus der bisherigen MINERVA umgezogen sind
   (Finanzen, Monats-Check-in, …). Wird in build.py vor „Laden“ eingefügt.
   ========================================================= */
const eur=(n,d)=>n==null||isNaN(n)?'–':(Math.round(n*Math.pow(10,d||0))/Math.pow(10,d||0)).toLocaleString('de-DE',{minimumFractionDigits:d||0,maximumFractionDigits:d||0})+' €';
const num=v=>{if(v==null||v==='')return null;if(typeof v==='number')return v;const n=parseFloat(String(v).replace(/\./g,'').replace(',','.'));return isNaN(n)?null:n};
const plusM=(m,n)=>{const d=new Date(+m.slice(0,4),+m.slice(5)-1+n,1);return ds(d).slice(0,7)};
const mDiff=(a,b)=>(+b.slice(0,4)-+a.slice(0,4))*12+(+b.slice(5)-+a.slice(5));
const mShort=m=>MO[+m.slice(5)-1].slice(0,3)+' '+m.slice(2,4);

/* ---------- Finanzen ---------- */
const LSF='minerva6.fin';
let FIN=null;try{FIN=JSON.parse(localStorage.getItem(LSF)||'null')}catch(e){FIN=null}
let finBusy=false;
function finLoad(force){if(finBusy||(!force&&FIN&&FIN._t&&Date.now()-FIN._t<6e5))return;finBusy=true;
 api('v6Finanzen').then(f=>{FIN=f;FIN._t=Date.now();try{localStorage.setItem(LSF,JSON.stringify(FIN))}catch(e){}if(['finanzen','monat'].includes(route))render(false)})
  .catch(e=>{if(!FIN)FIN={fehler:e.message,konten:[],plan:{}};if(['finanzen','monat'].includes(route))render(false)}).finally(()=>finBusy=false)}
function plan(){const P=(FIN&&FIN.plan)||{},n=(k,d)=>{const v=num(P[k]);return v==null?d:v};
 const ms=String(P.meilensteine||'').split(',').map(x=>x.trim().split('@')).filter(x=>x.length===2).map(x=>({b:num(x[0]),alter:+x[1]}));
 const z=String(P.ziel||'').split('@');
 return {ab:String(P.ab||'2027-01').slice(0,7),netto:n('netto',0),leben:n('leben',0),ruecklage:n('ruecklage',0),depot:n('depot_rate',0),avd:n('avd_rate',0),zulage:n('avd_zulage',0),
  steig:n('steigerung',0),rendite:n('rendite',.06),kosten:n('kosten',0),infl:n('inflation',.02),notgroschen:n('notgroschen',0),
  ziel:z.length===2?{b:num(z[0]),m:z[1].trim().slice(0,7)}:null,meilen:ms,geb:String(P.geburtstag||'')}}
/** Monatsweise Hochrechnung von (start, wert) bis zum Monat „bis“. Sparrate steigt jeden Januar ab Planbeginn. */
function project(start,wert,bis,p){const r=(p.rendite-p.kosten)/12,out=[];let v=wert,m=start;const base=p.depot+p.avd+p.zulage;
 while(m<bis){m=plusM(m,1);const jahre=Math.max(0,+m.slice(0,4)-+p.ab.slice(0,4)+(m.slice(5)>='01'?0:0)),rate=base*Math.pow(1+p.steig,m>=p.ab?jahre:0);v=v*(1+r)+rate;out.push({m,v})}
 return out}
const ageMon=(p,alter)=>p.geb?(+p.geb.slice(0,4)+alter)+'-'+p.geb.slice(5,7):'';
const realF=(p,from,m)=>Math.pow(1+p.infl,mDiff(from,m)/12);
function finStats(){const K=(FIN&&FIN.konten)||[],p=plan();if(!K.length)return {p,K};
 const last=K[K.length-1],first=K[0],inv=x=>(x.Depot||0)+(x.AVD||0)+(x.VWL||0);
 const end=p.geb?ageMon(p,67):plusM(last.Monat,12*30);
 const pr=project(last.Monat,inv(last),end,p);
 const reach=(b,real)=>{const h=pr.find(x=>(real?x.v/realF(p,last.Monat,x.m):x.v)>=b);return h?h.m:null};
 const soll=project(first.Monat,inv(first),last.Monat,p),sollJetzt=soll.length?soll[soll.length-1].v:inv(first);
 return {p,K,last,first,inv:inv(last),netto:inv(last)+(last.Tagesgeld||0)+(last.Giro||0),pr,reach,sollJetzt,diff:inv(last)-sollJetzt,end}}
function finChart(st){const {K,pr,p}=st,inv=x=>(x.Depot||0)+(x.AVD||0)+(x.VWL||0);
 const hist=K.map(x=>({m:x.Monat,v:inv(x)})),pts=hist.concat(pr),sm=innerWidth<700,W=sm?360:640,H=sm?230:240,pad=sm?40:44,fs=sm?11:10;
 const m0=hist[0].m,m1=pts[pts.length-1].m,span=Math.max(1,mDiff(m0,m1)),vmax=Math.max(...pts.map(x=>x.v))*1.08;
 const X=m=>pad+mDiff(m0,m)/span*(W-pad-8),Y=v=>H-22-(v/vmax)*(H-40);
 const line=a=>a.map((x,i)=>(i?'L':'M')+X(x.m).toFixed(1)+' '+Y(x.v).toFixed(1)).join(' ');
 const ticks=[];for(let y=+m0.slice(0,4);y<=+m1.slice(0,4);y++)if(y===+m0.slice(0,4)||(y%(sm?10:5)===0&&y-+m0.slice(0,4)>=(sm?4:2)))ticks.push(y);
 const yt=[...Array(4)].map((_,i)=>vmax/4*(i+1));
 const marks=[];if(p.ziel)marks.push({m:p.ziel.m,v:p.ziel.b,t:eur(p.ziel.b)+' bis '+mShort(p.ziel.m)});
 p.meilen.forEach(x=>{const m=ageMon(p,x.alter);if(m&&m<=m1)marks.push({m,v:x.b*realF(p,st.last.Monat,m),t:eur(x.b)+' mit '+x.alter+' (heutige Kaufkraft)'})});
 return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block" role="img" aria-label="Depot und Altersvorsorge: Verlauf und Hochrechnung">'+
  yt.map(v=>'<line x1="'+pad+'" x2="'+W+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="rgba(15,36,32,.06)"/><text x="'+(pad-6)+'" y="'+(Y(v)+4)+'" text-anchor="end" font-size="'+fs+'" fill="#5E716C">'+(v>=1e6?de(v/1e6,1)+' Mio':Math.round(v/1000)+'k')+'</text>').join('')+
  ticks.map(y=>{const m=y===+m0.slice(0,4)?m0:y+'-01';return '<text x="'+X(m)+'" y="'+(H-6)+'" text-anchor="middle" font-size="'+fs+'" fill="#5E716C">'+y+'</text>'}).join('')+
  '<path d="'+line([hist[hist.length-1]].concat(pr))+'" fill="none" stroke="#0E6B57" stroke-width="2" stroke-dasharray="5 5" opacity=".7"/>'+
  '<path d="'+line(hist)+'" fill="none" stroke="#0C2B25" stroke-width="2.5" stroke-linejoin="round"/>'+
  hist.map(x=>'<circle cx="'+X(x.m)+'" cy="'+Y(x.v)+'" r="4" fill="#0C2B25" stroke="#fff" stroke-width="2"><title>'+mShort(x.m)+': '+eur(x.v)+'</title></circle>').join('')+
  marks.map(x=>'<circle cx="'+X(x.m)+'" cy="'+Y(x.v)+'" r="6" fill="#fff" stroke="#14A3A0" stroke-width="2.5"><title>Ziel: '+x.t+'</title></circle>').join('')+
  '</svg><div class="lcl"><span><i style="display:inline-block;width:16px;height:2.5px;background:#0C2B25;vertical-align:middle;margin-right:6px"></i>Stand</span><span><i style="display:inline-block;width:16px;border-top:2px dashed #0E6B57;vertical-align:middle;margin-right:6px"></i>Hochrechnung</span>'+(marks.length?'<span><i style="display:inline-block;width:10px;height:10px;border:2.5px solid #14A3A0;border-radius:50%;vertical-align:middle;margin-right:6px"></i>Ziele</span>':'')+'</div>'}
function finForm(mon){const K=(FIN&&FIN.konten)||[],cur=K.find(x=>x.Monat===mon),prev=K.filter(x=>x.Monat<mon).pop()||{},val=k=>cur&&cur[k]!=null?cur[k]:(prev[k]!=null?prev[k]:'');
 const f=(k,l,h)=>'<label class="ff"><span>'+l+(h?'<small>'+h+'</small>':'')+'</span><input id="fk_'+k+'" inputmode="decimal" autocomplete="off" value="'+esc(val(k)===''?'':String(val(k)).replace('.',','))+'" placeholder="0"></label>';
 return '<div class="ffg">'+'<label class="ff"><span>Monat</span><input id="fk_mon" type="month" value="'+mon+'"></label>'+f('Depot','Depot','Trade Republic')+f('AVD','Altersvorsorgedepot')+f('Tagesgeld','Tagesgeld','= Notgroschen')+f('Giro','Girokonto','optional')+f('VWL','VWL-Depot','finvesto, optional')+'</div>'+
  '<div class="stack" style="margin-top:12px"><button class="btn p" data-act="f.save" style="min-height:44px">'+(cur?'Monat aktualisieren':'Kontostände speichern')+'</button><span class="s">'+(cur?'Für '+monName(mon)+' gibt es schon Werte, sie werden ersetzt.':prev.Monat?'Vorausgefüllt mit '+monName(prev.Monat)+'.':'')+'</span></div>'}
const finMonDefault=()=>{const K=(FIN&&FIN.konten)||[],pm=prevMon();return K.some(x=>x.Monat===pm)?TK.slice(0,7):pm};
function finSave(){const mon=$('fk_mon').value,w={};['Depot','AVD','Tagesgeld','Giro','VWL'].forEach(k=>w[k]=$('fk_'+k).value.trim());
 if(!/^\d{4}-\d{2}$/.test(mon)){toast('Bitte einen Monat wählen.');return}
 if(!w.Depot&&!w.AVD&&!w.Tagesgeld){toast('Bitte mindestens Depot, AVD oder Tagesgeld eintragen.');return}
 const b=document.querySelector('[data-act="f.save"]');if(b){b.disabled=true;b.textContent='Speichert …'}
 api('v6FinanzMonat',mon,w).then(f=>{FIN=f;FIN._t=Date.now();try{localStorage.setItem(LSF,JSON.stringify(FIN))}catch(e){}toast('Kontostände für '+monName(mon)+' gespeichert');render(false)})
  .catch(e=>{toast(e.message);if(b){b.disabled=false;b.textContent='Kontostände speichern'}})}

/* ---------- Monats-Check-in (Lebensrad bestätigen, Kontostände, Gesundheitsdaten) ---------- */
let MW=null;
const mGap=(a,b)=>{const n=Math.abs(mDiff(a,b));return n>=24?Math.round(n/12)+' Jahre':n===1?'1 Monat':n+' Monate'};
const monDue=()=>TODAY.getDate()<=10&&!S.lebensrad.some(x=>x.Monat===prevMon());
V.monat=()=>{finLoad();buLoad();const pm=prevMon(),saved=S.lebensrad.filter(x=>x.Monat===pm);
 if(!MW||MW.m!==pm){MW={m:pm,v:{}};AK.forEach(k=>{const s=saved.find(x=>x.Bereich===k);MW.v[k]=s?s.Wert:wheelSuggest(k,pm).v})}
 const K=(FIN&&FIN.konten)||[],finDone=K.some(x=>x.Monat===pm),gdone=TR&&TR.letztes&&TR.letztes.slice(0,7)>=pm;
 const step=(n,done,t)=>'<span style="display:flex;align-items:center;gap:10px"><span class="ico" style="'+(done?'background:#DFF3EA;color:#0E6B57':'')+'">'+(done?ic('check',16):'<b style="font-size:14px">'+n+'</b>')+'</span>'+t+'</span>';
 return head('Monats-Check-in · '+monName(pm),'')+'<div class="g">'+
  card('w12','','<div class="s" style="line-height:1.6;font-size:15px;color:var(--ink-2)">Einmal im Monat, etwa 5 Minuten: Dateien hochladen, Lebensrad bestätigen, Kontostände eintragen. Mehr nicht.</div>')+
  card('w12',step(1,monImpDone(pm),'Dateien für '+monName(pm)+' hochladen'),monImport(pm))+
  card('w12',step(2,saved.length>0,'Lebensrad für '+monName(pm)),'<div class="sl">'+RAD.map(k=>{const g=wheelSuggest(k,pm);return '<label for="mw_'+k+'">'+dot(k)+' '+A[k].n+'<span class="wl" id="mwl_'+k+'">'+WL[MW.v[k]]+' · Vorschlag '+g.v+(g.s?' aus Notgroschen und Vermögensplan':' aus '+g.n+' Einträgen')+(g.n?', Freude/Energie Ø '+(g.q>=0?'+':'−')+de(Math.abs(g.q),1):'')+'</span></label><b id="mwv_'+k+'">'+MW.v[k]+'</b><input type="range" id="mw_'+k+'" min="1" max="10" value="'+MW.v[k]+'">'}).join('')+'</div><div class="stack" style="margin-top:14px"><button class="btn p" data-act="m.wheel" style="min-height:44px">'+(saved.length?'Lebensrad aktualisieren':'Lebensrad bestätigen')+'</button><span class="s">'+(saved.length?'Schon gespeichert. Du kannst es noch ändern.':'Die Vorschläge kommen aus deinen Einträgen. Schieb, was sich anders anfühlt.')+'</span></div>')+
  card('w12',step(3,finDone,'Kontostände Ende '+monName(pm)),!FIN?empty('wird geladen …'):FIN.fehler?empty(esc(FIN.fehler)):finForm(pm))+
 '</div>'};
/** Was für den Monat schon da ist: Bank und PayPal aus den Buchungen, Training aus dem Training-Sheet. */
function monStand(pm){const [yy,mm]=pm.split('-').map(Number),spaet=ds(new Date(yy,mm,0-7)),last=k=>(BU||[]).filter(r=>r[2]===k).reduce((m,r)=>r[1]>m?r[1]:m,'');
 const g=last('Girokonto'),p=last('PayPal'),t=TR&&TR.letztes||'',gd=IMP.find(x=>x.ok&&/Garmin/.test(x.was)&&new Date(x.t).toISOString().slice(0,7)>pm);
 const offen=(BU||[]).filter(r=>r[6]==='Noch zuordnen'&&r[1].slice(0,7)===pm).length,alle=(BU||[]).filter(r=>r[6]==='Noch zuordnen').length;
 return {bank:g,pp:p,tr:t,gar:gd,ok:{bank:g>=spaet,pp:p>=spaet,tr:t>=spaet,gar:!!gd},offen,alle}}
const monImpDone=pm=>{if(!BU)return false;const s=monStand(pm);return s.ok.bank&&s.ok.pp&&s.ok.tr};
function monImport(pm){const s=monStand(pm),fd=d=>d?'Daten bis '+pd(d).toLocaleDateString('de-DE'):'noch nichts da';
 const row=(ok,t,sub,how)=>li(icb(ok?'check':'up',ok?'#DFF3EA':''),t,ok?sub:how+(sub?' · '+sub:''),'');
 return '<div style="display:flex;flex-direction:column;gap:14px">'+impZone()+
  '<ul class="ls">'+(!BU?li(icb('repeat'),buErr?'Buchungen nicht lesbar':'Buchungen werden geladen …',buErr||'',''):
   row(s.ok.bank,'DKB Girokonto',fd(s.bank),'DKB › Umsätze › Zeitraum '+monName(pm)+' › CSV')+
   row(s.ok.pp,'PayPal',fd(s.pp),'PayPal › Aktivitäten › Herunterladen › CSV'))+
   row(s.ok.tr,'GymRun',TR?fd(s.tr):'wird geladen …','in GymRun die Trainings als CSV exportieren')+
   row(s.ok.gar,'Garmin',s.gar?'hochgeladen am '+new Date(s.gar.t).toLocaleDateString('de-DE'):'','Garmin Connect › Aktivitäten und Berichte, Zeitraum 4 Wochen, CSV')+'</ul>'+
  (IMP.length?'<details class="pf"><summary>Zuletzt importiert</summary><div>'+impList(6)+'</div></details>':'')+
  (BU&&s.alle?'<div class="stack" style="align-items:center"><span class="s" style="flex:1;line-height:1.5">'+(s.offen?'<b>'+s.offen+'</b> Buchungen aus '+monName(pm)+' sind noch keiner Kategorie zugeordnet'+(s.alle>s.offen?' ('+s.alle+' insgesamt)':'')+'.':s.alle+' ältere Buchungen sind noch keiner Kategorie zugeordnet.')+'</span><button class="btn" data-go="finanzen" style="min-height:44px">Zuordnen</button></div>':'')+
  '<div class="s" style="line-height:1.5">Die App erkennt jede Datei selbst und legt sie im Drive unter Importe ab. Bank, PayPal und GymRun liest sie sofort ein. Garmin trägt Claude ins Training-Sheet ein, wenn du im Projekt Bescheid sagst.</div></div>'}
function garminHow(){return '<ol class="how"><li>Auf dem Laptop <a href="https://connect.garmin.com/modern/activities" target="_blank" rel="noopener">Garmin Connect › Aktivitäten</a> öffnen, bis zum letzten Export nach unten scrollen und oben rechts <b>CSV exportieren</b>.</li><li>Unter <b>Berichte</b> nacheinander <b>Schlaf</b>, <b>Ruheherzfrequenz</b>, <b>Body Battery</b> und <b>Gewicht</b> öffnen, Zeitraum <b>4 Wochen</b>, oben rechts exportieren. Body Battery speichert Garmin nur 4 Wochen.</li><li>In GymRun die Trainings als CSV exportieren.</li><li>Alle Dateien in den <a href="https://drive.google.com/drive/folders/1G5B69aZm0O41yZPlZs9trpICq0pxxl_f" target="_blank" rel="noopener">Ordner Importe</a> legen und Claude im MINERVA-Projekt Bescheid sagen. Claude trägt sie ins Training-Sheet ein.</li></ol>'+(TR&&TR.letztes?'<div class="s" style="margin-top:8px">Daten bisher bis '+pd(TR.letztes).toLocaleDateString('de-DE')+'.</div>':'')}
function monWheelSave(){const pm=MW.m;S.lebensrad=S.lebensrad.filter(x=>x.Monat!==pm).concat(AK.map(b=>({Monat:pm,Bereich:b,Wert:MW.v[b]})));derive();cacheBoot();render(false);toast('Lebensrad für '+monName(pm)+' gespeichert');send('v6Lebensrad',pm,MW.v)}

/* ---------- Klicks und Eingaben der umgezogenen Bereiche ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='f.save')finSave();
 if(a==='m.wheel')monWheelSave();
 if(a==='set.spotify'){const v=$('spot').value.trim();api('v6Einstellung','SPOTIFY',v).then(w=>{S.spotify=w;cacheBoot();toast(w?'Playlist gespeichert':'Playlist entfernt')}).catch(err=>toast(err.message))}
});
document.addEventListener('input',e=>{const id=e.target.id||'';if(id.startsWith('mw_')&&MW){const k=id.slice(3);MW.v[k]=+e.target.value;$('mwv_'+k).textContent=MW.v[k];const l=$('mwl_'+k);l.textContent=WL[MW.v[k]]+l.textContent.slice(l.textContent.indexOf(' · '))}});
delete OLD.finanzen;

/* =========================================================
   Daten der bisherigen Module (Packliste, Küche, Menschen, Chronik, Ziele, Zuhause, Freizeit)
   kommen über getBootstrap, werden lokal gespeichert und nach jeder Änderung ersetzt.
   ========================================================= */
const LSO='minerva6.alt';
let OD=null;try{OD=JSON.parse(localStorage.getItem(LSO)||'null')}catch(e){OD=null}
let odBusy=false;
const OD_ROUTES=['aufgaben','packliste','kueche','menschen','chronik','ziele','zuhause','freizeit'];
function odLoad(force){if(odBusy||(!force&&OD&&OD._t&&Date.now()-OD._t<3e5))return;odBusy=true;
 api('getBootstrap').then(d=>{OD=d;OD._t=Date.now();odSave();if(OD_ROUTES.includes(route))render(false)}).catch(e=>{if(!OD&&OD_ROUTES.includes(route))$('main').innerHTML=head('Laden','')+'<div class="g">'+card('w12','',empty(esc(e.message)))+'</div>'}).finally(()=>odBusy=false)}
function odSave(){try{localStorage.setItem(LSO,JSON.stringify(OD))}catch(e){}}
/** Ruft eine Server-Funktion auf und legt die zurückgegebenen Moduldaten ab. */
function oc(fn,...args){return api(fn,...args).then(d=>{if(d&&OD){if(d.trips)OD.janus=d;else if(d.rezepte)OD.vesta=d;else if(d.personen)OD.harmonia=d;else if(d.entries)OD.clio=d;else if(d.watchlist)OD.apollo=d;else if(d.vesta)OD.vesta=d.vesta;odSave()}rerender();return d}).catch(e=>{toast(e.message);odLoad(true);throw e})}
const odWait=t=>head(t,'')+'<div class="g">'+card('w12','',empty('Wird geladen …'))+'</div>';

/* ---------- Formular-Fenster ---------- */
let FM=null;
function form(title,fields,onSave,extra){FM={fields,onSave};let el=$('fm');if(!el){el=document.createElement('div');el.id='fm';el.className='fm';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');document.body.appendChild(el)}
 el.innerHTML='<div class="fmb"><div class="fmh"><b>'+esc(title)+'</b><button class="x" data-act="fm.x" aria-label="Schließen">'+ic('x',20)+'</button></div><div class="fmc">'+fields.map(f=>{const v=f.v==null?'':f.v;
  if(f.t==='area')return '<label class="ff"><span>'+f.l+'</span><textarea id="ff_'+f.k+'">'+esc(v)+'</textarea></label>';
  if(f.t==='sel')return '<label class="ff"><span>'+f.l+'</span><select id="ff_'+f.k+'">'+f.o.map(o=>{const [ov,ol]=Array.isArray(o)?o:[o,o];return '<option value="'+esc(ov)+'"'+(String(ov)===String(v)?' selected':'')+'>'+esc(ol)+'</option>'}).join('')+'</select></label>';
  if(f.t==='multi')return '<div class="ff"><span>'+f.l+'</span><div class="chipr" id="ff_'+f.k+'">'+f.o.map(o=>{const [ov,ol]=Array.isArray(o)?o:[o,o];return '<button type="button" class="act" data-act="fm.chip" data-v="'+esc(ov)+'" aria-pressed="'+(v.includes(ov))+'">'+esc(ol)+'</button>'}).join('')+'</div></div>';
  return '<label class="ff"><span>'+f.l+(f.h?'<small>'+f.h+'</small>':'')+'</span><input id="ff_'+f.k+'" type="'+(f.t||'text')+'" value="'+esc(v)+'" autocomplete="off"'+(f.ph?' placeholder="'+esc(f.ph)+'"':'')+'></label>'}).join('')+(extra||'')+'</div><div class="fmf">'+(FM.del?'':'')+'<span></span><button class="btn p" data-act="fm.ok" style="min-height:44px">Speichern</button></div></div>';
 el.classList.add('on');setTimeout(()=>{const i=el.querySelector('input,textarea');i&&i.focus()},50)}
function fmVals(){const o={};FM.fields.forEach(f=>{const el=$('ff_'+f.k);if(!el)return;o[f.k]=f.t==='multi'?[...el.querySelectorAll('[aria-pressed=true]')].map(b=>b.dataset.v):el.value.trim()});return o}
function fmClose(){const el=$('fm');if(el)el.classList.remove('on');FM=null}

/** Kochbuch lesen dauert bei vielen Folien: Hinweis bleibt stehen, das Ergebnis auch. */
function kochSync(b){b.disabled=true;busy('Kochbuch wird gelesen','Das kann ein paar Minuten dauern. Bitte offen lassen.');
 apiT(360000,'v6KochbuchAbgleich',false).then(r=>{if(r&&OD){if(r.vesta)OD.vesta=r.vesta;else if(r.rezepte)OD.vesta=r;odSave()}const n=(r&&r.neu)||[];odLoad(true);render(false);
  busy(n.length?n.length+' Rezepte übernommen':'Keine neuen Rezepte',n.length?n.join(', '):'Alle Rezepte aus dem Kochbuch sind schon da.',1)})
 .catch(e=>{busy('Abgleich hat nicht geklappt',e.message,1)}).finally(()=>b.disabled=false)}
function busy(t,sub,fertig){let el=$('busy');if(!el){el=document.createElement('div');el.id='busy';el.className='fm';el.setAttribute('role','alertdialog');document.body.appendChild(el)}
 el.innerHTML='<div class="fmb"><div class="fmh"><b>'+esc(t)+'</b></div><div class="fmc"><div class="s" style="line-height:1.6">'+esc(sub)+'</div>'+(fertig?'':'<div class="spin" aria-hidden="true"></div>')+'</div>'+(fertig?'<div class="fmf"><span></span><button class="btn p" data-act="busy.ok" style="min-height:44px">OK</button></div>':'')+'</div>';el.classList.add('on')}

/* ---------- Packliste ---------- */
let packTrip=localStorage.getItem('minerva6.trip')||'';
V.packliste=()=>{odLoad();if(!OD)return odWait('Packliste');const J=OD.janus;if(!J.trips.length)return head('Packliste','')+'<div class="g">'+card('w12','',empty('Noch keine Reisearten angelegt.'))+'</div>';
 if(!J.trips.some(t=>t.ID===packTrip))packTrip=J.trips[0].ID;
 const P=new Set(J.packed[packTrip]||[]),items=J.items.filter(i=>i.tags.includes(packTrip)),done=items.filter(i=>P.has(i.ID)).length;
 return head('Packliste','<button class="cta l" data-act="p.add">'+ic('bag',18)+'Gegenstand</button>')+'<div class="g">'+
  card('w12','','<div class="seg" role="group" aria-label="Reiseart">'+J.trips.map(t=>'<button data-act="p.trip" data-id="'+esc(t.ID)+'" aria-pressed="'+(t.ID===packTrip)+'">'+esc(t.Name)+'</button>').join('')+'</div><div class="bar" style="margin:4px 0 8px"><i style="width:'+(items.length?done/items.length*100:0)+'%"></i></div><div class="chipr" style="justify-content:space-between;align-items:center"><span class="s">'+done+' von '+items.length+' eingepackt</span>'+(done?'<button class="btn" data-act="p.reset">Packliste zurücksetzen</button>':'')+'</div>')+
  J.cats.map(c=>{const it=items.filter(i=>i.KategorieID===c.ID);if(!it.length)return '';const open=it.filter(i=>!P.has(i.ID)),dn=it.filter(i=>P.has(i.ID));
   return card('w4',esc(c.Name)+' <span class="s" style="font-weight:400;margin-left:6px">'+dn.length+'/'+it.length+'</span>','<ul class="ls">'+open.concat(dn).map(i=>li(ck(P.has(i.ID),'p.tog','data-id="'+esc(i.ID)+'"',i.Name),i.Name,'','<button class="ed" data-act="p.edit" data-id="'+esc(i.ID)+'" aria-label="'+esc(i.Name)+' bearbeiten">'+ic('pen',16)+'</button>',P.has(i.ID)?'dn':'')).join('')+'</ul>')}).join('')+
 '</div>'};
function packForm(it){const J=OD.janus;form(it?'Gegenstand bearbeiten':'Neuer Gegenstand',[{k:'name',l:'Name',v:it?it.Name:''},{k:'kategorie',l:'Kategorie',t:'sel',o:J.cats.map(c=>[c.ID,c.Name]),v:it?it.KategorieID:(J.cats[0]||{}).ID},{k:'tags',l:'Für diese Reisen',t:'multi',o:J.trips.map(t=>[t.ID,t.Name]),v:it?it.tags:[packTrip]}],
 v=>{if(!v.name)return toast('Bitte einen Namen eingeben.');const dup=!it&&J.items.find(x=>x.Name.toLowerCase()===v.name.toLowerCase());if(dup)toast('„'+dup.Name+'“ gibt es schon, trotzdem angelegt.');
  return it?oc('packUpdateItem',it.ID,{name:v.name,kategorie:v.kategorie,tags:v.tags}):oc('packAddItem',{name:v.name,kategorie:v.kategorie,tags:v.tags})},
 it?'<button class="btn" data-act="p.del" data-id="'+esc(it.ID)+'" style="margin-top:6px">Gegenstand löschen</button>':'')}

/** Einkaufsliste + Wagen, steht in Aufgaben und in der Küche. */
function einkaufCards(){if(!OD)return card('w12','Einkaufsliste',empty('Wird geladen …'));const Vd=OD.vesta;
 const open=Vd.items.filter(i=>!i.ImWagen),cart=Vd.items.filter(i=>i.ImWagen),cats=Vd.cats.some(c=>c.ID==='sonstiges')?Vd.cats:Vd.cats.concat([{ID:'sonstiges',Name:'Sonstiges'}]);
 const grp=cats.map(c=>{const it=open.filter(i=>(i.KategorieID||'sonstiges')===c.ID||(c.ID==='sonstiges'&&!Vd.cats.some(k=>k.ID===i.KategorieID)));return it.length?'<div class="sec">'+esc(c.Name)+'</div><ul class="ls">'+it.map(i=>li(ck(0,'k.tog','data-id="'+esc(i.ID)+'"',i.Artikel),i.Artikel,i.Quelle&&/^rz:/.test(i.Quelle)?(Vd.rezepte.find(r=>r.ID===i.Quelle.split(':')[1])||{}).Titel||'':'','<button class="ed" data-act="k.del" data-id="'+esc(i.ID)+'" aria-label="'+esc(i.Artikel)+' entfernen">'+ic('x',16)+'</button>')).join('')+'</ul>':''}).join('');
 return card('w8','Einkaufsliste'+(open.length?' <span class="s" style="font-weight:400;margin-left:6px">'+open.length+'</span>':''),'<div class="stack" style="margin-bottom:6px"><input id="kneu" placeholder="Was fehlt?" aria-label="Neuer Artikel" style="flex:1;min-width:0"><select id="kkat" aria-label="Kategorie">'+cats.map(c=>'<option value="'+esc(c.ID)+'">'+esc(c.Name)+'</option>').join('')+'</select><button class="btn p" data-act="k.add" style="min-height:44px">Dazu</button></div>'+(grp||empty('Alles da. Die Liste ist leer.')))+
  card('w4','Im Wagen'+(cart.length?' <span class="s" style="font-weight:400;margin-left:6px">'+cart.length+'</span>':''),cart.length?'<ul class="ls">'+cart.map(i=>li(ck(1,'k.tog','data-id="'+esc(i.ID)+'"',i.Artikel),i.Artikel,'','','dn')).join('')+'</ul><button class="btn p" data-act="k.fin" style="margin-top:12px;min-height:44px">Einkauf abschließen</button><div class="s" style="margin-top:8px">Entfernt alles im Wagen, Offenes bleibt.</div>':empty('Abhaken, was im Wagen liegt.'))}
/* Aufgaben und Einkauf auf einer Seite */
V.aufgaben=()=>{odLoad();return head('Aufgaben & Einkauf','<button class="cta l" data-act="old">Alle Funktionen</button>')+'<div class="g">'+
 [['heute','Heute & überfällig'],['woche','Nächste 7 Tage'],['lang','Später & ohne Datum']].map(g=>{const t=tasksBy(g[0]);return card('w4',g[1],t.length?'<ul class="ls">'+t.map(x=>li(ck(0,'task','data-id="'+esc(x.ID)+'"',x.Titel),x.Titel,x.Faellig&&/^\d{4}/.test(x.Faellig)?pd(x.Faellig).toLocaleDateString('de-DE'):'',x.Faellig&&x.Faellig<TK?'<span class="pl li">überfällig</span>':'')).join('')+'</ul>':empty('Nichts.'))}).join('')+
 card('w12','Neue Aufgabe','<div class="stack"><input id="newt" placeholder="Was ist zu tun?" aria-label="Neue Aufgabe" style="flex:1"><input id="newd" type="date" aria-label="Fällig am"><button class="btn p" data-act="taskAdd" style="min-height:44px">Anlegen</button></div>')+
 einkaufCards()+'</div>'};
/* ---------- Küche: Einkauf + Rezepte ---------- */
let kTab=localStorage.getItem('minerva6.kueche')||'rezepte',kQ='',kKat='',kRz=null;
V.kueche=()=>{odLoad();if(!OD)return odWait('Küche');const Vd=OD.vesta;
 const tabs='<div class="seg sm" style="margin:0">'+[['einkauf','Einkauf'],['rezepte','Rezepte']].map(x=>'<button data-act="k.tab" data-t="'+x[0]+'" aria-pressed="'+(kTab===x[0])+'">'+x[1]+'</button>').join('')+'</div>';
 if(kRz){const r=Vd.rezepte.find(x=>x.ID===kRz);if(r)return rezeptView(r,tabs)}
 if(kTab==='einkauf')return head('Küche',tabs)+'<div class="g">'+einkaufCards()+'</div>';
 const kats=[...new Set(Vd.rezepte.map(r=>r.Kategorie).filter(String))];const q=kQ.toLowerCase();
 const list=Vd.rezepte.filter(r=>(!kKat||r.Kategorie===kKat)&&(!q||(r.Titel+' '+r.Untertitel+' '+r.Zutaten.join(' ')+' '+r.Tags.join(' ')).toLowerCase().includes(q))).sort((a,b)=>String(a.Titel).localeCompare(String(b.Titel),'de'));
 return head('Küche',tabs+'<button class="cta l" data-act="k.sync">'+ic('book',18)+'Kochbuch abgleichen</button>')+'<div class="g">'+
  card('w12','','<div class="stack"><input id="kq" value="'+esc(kQ)+'" placeholder="Suchen: Titel oder Zutat, z. B. Feta" aria-label="Rezepte suchen" style="flex:1;min-width:0"></div><div class="seg sm" style="margin:12px 0 0">'+['',...kats].map(k=>'<button data-act="k.kat" data-k="'+esc(k)+'" aria-pressed="'+(kKat===k)+'">'+(k||'Alle')+'</button>').join('')+'</div>')+
  (list.length?list.map(r=>'<button class="c w4 rzc" data-act="k.open" data-id="'+esc(r.ID)+'"><span class="s">'+esc(r.Kategorie||'Rezept')+(r.Dauer?' · '+r.Dauer+' min':'')+'</span><b>'+esc(r.Titel)+'</b><span class="t">'+esc(r.Untertitel||'')+'</span>'+(r.Tags.length?'<span class="tgs">'+r.Tags.slice(0,3).map(t=>'<i>'+esc(t)+'</i>').join('')+'</span>':'')+'</button>').join(''):card('w12','',empty('Kein Rezept gefunden.')))+'</div>'};
function rezeptView(r,tabs){const inList=new Set(OD.vesta.items.map(i=>i.Quelle));let n=0;
 const zt=r.Zutaten.map((z,i)=>/:$/.test(z)?'<div class="sec">'+esc(z.slice(0,-1))+'</div>':'<li>'+ck(inList.has('rz:'+r.ID+':'+i),'k.zt','data-id="'+esc(r.ID)+'" data-i="'+i+'"',z+' auf die Einkaufsliste')+'<span class="t"><b style="font-weight:400">'+esc(z)+'</b></span></li>').join('');
 const steps=r.Zubereitung.split('\n').filter(x=>x.trim()).map(l=>/:$/.test(l.trim())?'<div class="sec">'+esc(l.trim().slice(0,-1))+'</div>':'<p class="stp">'+esc(l.replace(/^\s*\d+[.)]\s*/,''))+'</p>').join('');
 return head(esc(r.Titel),'<button class="cta l" data-act="k.back">'+ic('back',18)+'Alle Rezepte</button>')+'<div class="g">'+
  card('w12','','<div class="s">'+[r.Kategorie,r.Portionen?r.Portionen+' Portionen':'',r.Vorbereitung?r.Vorbereitung+' min vorbereiten':'',r.Kochzeit?r.Kochzeit+' min kochen':''].filter(String).join(' · ')+'</div><div class="heroBig" style="font-size:26px;margin-top:6px">'+esc(r.Untertitel||r.Titel)+'</div>'+(r.Naehrwerte?'<div class="s" style="margin-top:8px">'+esc(r.Naehrwerte)+'</div>':''),null,'dk')+
  card('w4','Zutaten','<ul class="ls">'+zt+'</ul><div class="stack" style="margin-top:12px"><button class="btn p" data-act="k.zall" data-id="'+esc(r.ID)+'" style="min-height:44px">Alle auf die Einkaufsliste</button></div><div class="s" style="margin-top:8px">Haken = steht auf der Einkaufsliste.</div>')+
  card('w8','Zubereitung',steps||empty('Keine Zubereitung hinterlegt.'))+(r.Notizen?card('w12','Notizen','<div class="s" style="white-space:pre-line;line-height:1.6;font-size:15px">'+esc(r.Notizen)+'</div>'):'')+'</div>'}
const zKat=z=>{const l=z.toLowerCase();return /milch|käse|joghurt|quark|sahne|butter|ei\b|eier|feta|mozzarella|paneer|hüttenkäse|crème|schmand/.test(l)?'kuehl':''};
function zHead(r,i){for(let j=i-1;j>=0;j--){const z=String(r.Zutaten[j]).trim();if(/:$/.test(z))return z.slice(0,-1).toLowerCase()}return ''}
function zAdd(r,idx){const Vd=OD.vesta,ok=Vd.cats.map(c=>c.ID);return idx.map(i=>{const h=zHead(r,i),hc=h&&Vd.cats.find(c=>{const n=String(c.Name).toLowerCase();return n===h||h.startsWith(n.split(' ')[0])||n.startsWith(h.split(' ')[0])}),g=zKat(r.Zutaten[i]);
 return {artikel:r.Zutaten[i],kategorie:hc?hc.ID:ok.includes(g)?g:'sonstiges',quelle:'rz:'+r.ID+':'+i}})}

/* ---------- Menschen ---------- */
let mP=null;
const nextDate=d=>{if(!d)return null;const m=d.match(/(\d{2})-(\d{2})$/);if(!m)return null;let x=new Date(TODAY.getFullYear(),+m[1]-1,+m[2]);if(x<TODAY)x=new Date(TODAY.getFullYear()+1,+m[1]-1,+m[2]);return x};
const inDays=x=>Math.round((x-TODAY)/864e5);
const dayTxt=n=>n===0?'heute':n===1?'morgen':'in '+n+' Tagen';
function occ(){const H=OD.harmonia,out=[];H.personen.forEach(p=>{const x=nextDate(p.Geburtstag);if(x)out.push({p,t:'Geburtstag',x})});H.anlaesse.forEach(a=>{const x=nextDate(a.Datum);if(x)out.push({p:H.personen.find(p=>p.ID===a.PersonID),t:a.Titel,x,a})});return out.sort((a,b)=>a.x-b.x)}
V.menschen=()=>{odLoad();if(!OD)return odWait('Menschen');const H=OD.harmonia;
 if(mP){const p=H.personen.find(x=>x.ID===mP);if(p)return personView(p)}
 const oc2=occ().filter(o=>inDays(o.x)<=60);
 return head('Menschen','<button class="cta l" data-act="m.add">'+ic('users',18)+'Person</button>')+'<div class="g">'+
  card('w4','Demnächst',oc2.length?'<ul class="ls">'+oc2.map(o=>li(icb(o.t==='Geburtstag'?'cake':'star'),(o.p?o.p.Name+': ':'')+o.t,o.x.getDate()+'. '+MO[o.x.getMonth()]+' · '+dayTxt(inDays(o.x)),'')).join('')+'</ul>':empty('In den nächsten 60 Tagen steht nichts an.'))+
  card('w8','Alle '+H.personen.length,'<div class="pg">'+H.personen.map(p=>{const g=H.geschenke.filter(x=>x.PersonID===p.ID&&x.Typ==='idee'&&x.Status!=='verschenkt').length,x=nextDate(p.Geburtstag);return '<button class="pc" data-act="m.open" data-id="'+esc(p.ID)+'"><span class="av">'+esc(p.Name.slice(0,1))+'</span><span><b>'+esc(p.Name)+'</b><span class="s">'+esc([p.Beziehung,x?'Geburtstag '+dayTxt(inDays(x)):'',g?g+' Geschenkidee'+(g>1?'n':''):''].filter(String).join(' · '))+'</span></span></button>'}).join('')+'</div>')+'</div>'};
function personView(p){const H=OD.harmonia,gs=H.geschenke.filter(x=>x.PersonID===p.ID),an=H.anlaesse.filter(a=>a.PersonID===p.ID);
 const row=(k,v)=>v?'<div class="kv"><span>'+k+'</span><b>'+esc(v)+'</b></div>':'';
 return head(esc(p.Name),'<button class="cta l" data-act="m.back">'+ic('back',18)+'Alle</button><button class="cta l" data-act="m.edit" data-id="'+esc(p.ID)+'">Bearbeiten</button>')+'<div class="g">'+
  card('w4','Steckbrief',row('Beziehung',p.Beziehung)+row('Geburtstag',p.Geburtstag?(/^\d{4}/.test(p.Geburtstag)?pd(p.Geburtstag).toLocaleDateString('de-DE'):p.Geburtstag.slice(-2)+'.'+p.Geburtstag.slice(-5,-3)+'.'):'')+row('Adresse',p.Adresse)+row('Mag',p.Vorlieben)+row('Interessen',p.Interessen)+row('Notizen',p.Notizen)||empty('Noch nichts eingetragen.'))+
  card('w4','<span style="display:flex;align-items:center;width:100%">Geschenkideen<button class="mo" data-act="g.add" data-id="'+esc(p.ID)+'" style="margin-left:auto">+ Idee</button></span>',gs.length?'<ul class="ls">'+gs.filter(g=>g.Typ==='idee').map(g=>li(ck(g.Status==='verschenkt','g.tog','data-id="'+esc(g.ID)+'"',g.Titel+' verschenkt'),g.Titel,[g.Preis,g.Status==='verschenkt'?'verschenkt':''].filter(String).join(' · '),g.Link?'<a class="ed" href="'+esc(g.Link)+'" target="_blank" rel="noopener" aria-label="Link öffnen">'+ic('arrow',16)+'</a>':'',g.Status==='verschenkt'?'dn':'')).join('')+gs.filter(g=>g.Typ==='nicht').map(g=>li(icb('x'),'Nicht: '+g.Titel,'','')).join('')+'</ul>':empty('Noch keine Ideen.'))+
  card('w4','<span style="display:flex;align-items:center;width:100%">Anlässe<button class="mo" data-act="a.add" data-id="'+esc(p.ID)+'" style="margin-left:auto">+ Anlass</button></span>',an.length?'<ul class="ls">'+an.map(a=>{const x=nextDate(a.Datum);return li(icb('star'),a.Titel,x?x.getDate()+'. '+MO[x.getMonth()]+' · '+dayTxt(inDays(x)):a.Datum,'')}).join('')+'</ul>':empty('Keine Anlässe außer dem Geburtstag.'))+'</div>'}
function personForm(p){form(p?'Person bearbeiten':'Neue Person',[{k:'name',l:'Name',v:p&&p.Name},{k:'beziehung',l:'Beziehung',v:p&&p.Beziehung,ph:'z. B. Freundin, Kollege'},{k:'geburtstag',l:'Geburtstag',h:'JJJJ-MM-TT oder --MM-TT',v:p&&p.Geburtstag,ph:'1990-05-17'},{k:'adresse',l:'Adresse',t:'area',v:p&&p.Adresse},{k:'vorlieben',l:'Mag',t:'area',v:p&&p.Vorlieben},{k:'interessen',l:'Interessen',t:'area',v:p&&p.Interessen},{k:'notizen',l:'Notizen',t:'area',v:p&&p.Notizen}],
 v=>oc('personSave',Object.assign({id:p?p.ID:null},v)).then(d=>{if(!p&&d&&d.personen){const n=d.personen.find(x=>x.Name===v.name);if(n){mP=n.ID;render(false)}}}))}

/* ---------- Ziele & Träume (Bucket List, Jahresziele) ---------- */
const BK=['Reisen & Orte','Erlebnisse & Abenteuer','Lernen & Können','Persönliches & Kreatives','Sonstiges'],BH=['Jahresziel','Bald','In ein paar Jahren','Irgendwann'];
const zYear=()=>TODAY.getMonth()>=10?TODAY.getFullYear()+1:TODAY.getFullYear();
V.ziele=()=>{odLoad();if(!OD)return odWait('Ziele & Träume');const W=OD.clio.wuensche||[];const jz=W.filter(w=>w.Horizont==='Jahresziel'),bl=W.filter(w=>w.Horizont!=='Jahresziel'),erf=W.filter(w=>w.Status==='erfuellt');
 const row=w=>li(ck(w.Status==='erfuellt','z.tog','data-id="'+esc(w.ID)+'"',w.Titel+' erledigt'),w.Titel,[w.Kategorie!=='Sonstiges'?w.Kategorie:'',w.Status==='erfuellt'&&w.Erfuellt?'erfüllt '+pd(w.Erfuellt).toLocaleDateString('de-DE'):''].filter(String).join(' · '),'<button class="ed" data-act="z.edit" data-id="'+esc(w.ID)+'" aria-label="'+esc(w.Titel)+' bearbeiten">'+ic('pen',16)+'</button>',w.Status==='erfuellt'?'dn':'');
 const srt=a=>a.slice().sort((x,y)=>(x.Status==='erfuellt')-(y.Status==='erfuellt'));
 return head('Ziele & Träume','<button class="cta l" data-act="z.add" data-h="Jahresziel">'+ic('flag',18)+'Ziel '+zYear()+'</button><button class="cta l" data-act="z.add" data-h="Irgendwann">Traum</button>')+'<div class="g">'+
  card('w6','Ziele '+zYear()+' <span class="s" style="font-weight:400;margin-left:6px">'+jz.filter(w=>w.Status==='erfuellt').length+' von '+jz.length+'</span>',jz.length?'<ul class="ls">'+srt(jz).map(row).join('')+'</ul>':empty('Noch keine Ziele für '+zYear()+'. Zum Beispiel: Vorsorgevollmacht erstellen.'))+
  card('w6','Bucket List',BH.slice(1).map(h=>{const a=bl.filter(w=>w.Horizont===h);return a.length?'<div class="sec">'+h+'</div><ul class="ls">'+srt(a).map(row).join('')+'</ul>':''}).join('')||empty('Noch keine Träume.'))+
  (erf.length?card('w12','Schon geschafft · '+erf.length,'<div class="catg">'+erf.map(w=>'<span>'+ic('check',13)+' '+esc(w.Titel)+'</span>').join('')+'</div>'):'')+'</div>'};
function zielForm(w,h){form(w?'Bearbeiten':(h==='Jahresziel'?'Neues Ziel '+zYear():'Neuer Traum'),[{k:'titel',l:'Was?',v:w&&w.Titel},{k:'horizont',l:'Wann?',t:'sel',o:BH.map(x=>[x,x==='Jahresziel'?'Ziel '+zYear():x]),v:w?w.Horizont:h},{k:'kategorie',l:'Bereich',t:'sel',o:BK,v:w?w.Kategorie:'Sonstiges'},{k:'notiz',l:'Notiz',t:'area',v:w&&w.Notiz}],
 v=>oc('bucketSave',Object.assign({id:w?w.ID:null},v)),w?'<button class="btn" data-act="z.del" data-id="'+esc(w.ID)+'" style="margin-top:6px">Von der Liste nehmen</button>':'')}

/* ---------- Chronik ---------- */
let chY='';
V.chronik=()=>{odLoad();if(!OD)return odWait('Chronik');const C=OD.clio,ys=[...new Set(C.entries.map(e=>String(e.Datum).slice(0,4)).filter(String))].sort().reverse();if(!chY||!ys.includes(chY))chY=ys[0]||'';
 const kat=id=>(C.kategorien.find(k=>k.ID===id)||{}).Name||'';const es=C.entries.filter(e=>String(e.Datum).startsWith(chY));
 const fd=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?pd(d).getDate()+'. '+MO[pd(d).getMonth()]:/^\d{4}-\d{2}$/.test(d)?MO[+d.slice(5)-1]:'';
 return head('Chronik','<button class="cta l" data-act="c.add">'+ic('book',18)+'Eintrag</button>')+'<div class="g">'+
  card('w12','','<div class="seg sm" style="margin:0">'+ys.map(y=>'<button data-act="c.y" data-y="'+y+'" aria-pressed="'+(y===chY)+'">'+y+'</button>').join('')+'</div>')+
  (es.length?'<section class="c w12"><div class="chr">'+es.map(e=>'<div class="chi"><time>'+fd(e.Datum)+'</time><div><span class="s">'+esc(kat(e.Kategorie))+(e.Ort?' · '+esc(e.Ort):'')+'</span><b>'+esc(e.Titel)+'</b>'+(e.Beschreibung?'<p>'+esc(e.Beschreibung)+'</p>':'')+(e.Personen.length?'<span class="s">mit '+esc(e.Personen.join(', '))+'</span>':'')+(e.Fotos.length?'<span class="s">'+e.Fotos.length+' Foto'+(e.Fotos.length>1?'s':'')+'</span>':'')+'</div><button class="ed" data-act="c.edit" data-id="'+esc(e.ID)+'" aria-label="Bearbeiten">'+ic('pen',16)+'</button></div>').join('')+'</div></section>':card('w12','',empty('Noch keine Einträge. Erst ablegen, später ergänzen.')))+'</div>'};
function chronikForm(e){const C=OD.clio;form(e?'Eintrag bearbeiten':'Neuer Eintrag',[{k:'titel',l:'Was war?',v:e&&e.Titel},{k:'datum',l:'Wann?',h:'JJJJ, JJJJ-MM oder JJJJ-MM-TT',v:e?e.Datum:TK},{k:'kategorie',l:'Art',t:'sel',o:C.kategorien.map(k=>[k.ID,k.Name]),v:e?e.Kategorie:(C.kategorien[0]||{}).ID},{k:'ort',l:'Ort',v:e&&e.Ort},{k:'beschreibung',l:'Beschreibung',t:'area',v:e&&e.Beschreibung}],
 v=>oc('clioSave',Object.assign({id:e?e.ID:null,details:e?e.Details:{},datumBis:e?e.DatumBis:''},v)),e&&e.Fotos.length?'<div class="s">Fotos bearbeitest du vorerst in der bisherigen App.</div>':'')}

/* ---------- Zuhause: nützliches Wissen (Blatt Pflege_Wissen). Wohnideen bleiben im Sheet, stehen hier nicht mehr. ---------- */
let zQ='';
const ZK=['Wäsche','Flecken','Geräte','Putzen','Pflanzen','Küche','Verträge & Zähler','Allgemein'];
V.zuhause=()=>{odLoad();if(!OD)return odWait('Zuhause');const Wi=OD.vesta.wissen,q=zQ.toLowerCase();
 const hit=Wi.filter(w=>!q||(w.Titel+' '+w.Kategorie+' '+w.Inhalt).toLowerCase().includes(q));
 const K=[...new Set(hit.map(w=>w.Kategorie))].sort((a,b)=>(ZK.indexOf(a)+99)%99-(ZK.indexOf(b)+99)%99||a.localeCompare(b,'de'));
 const one=w=>'<details class="pf"'+(q?' open':'')+'><summary>'+esc(w.Titel)+'</summary><div style="white-space:pre-line">'+esc(w.Inhalt)+'<div style="margin-top:10px"><button class="btn" data-act="zw.edit" data-id="'+esc(w.ID)+'" style="min-height:40px">'+ic('pen',15)+' Bearbeiten</button></div></div></details>';
 return head('Zuhause','<button class="cta l" data-act="zw.add">'+ic('home',18)+'Merken</button>')+'<div class="g">'+
  card('w12','','<div class="stack"><input id="zq" value="'+esc(zQ)+'" placeholder="Suchen, z. B. Handtücher, Entkalken, Zählerstand" aria-label="Wissen durchsuchen" style="flex:1;min-width:0"></div><div class="s" style="margin-top:10px;line-height:1.5">Alles, was du dir sonst immer wieder zusammensuchst: welches Waschprogramm wofür, wie oft der Filter raus muss, wo der Haupthahn ist.</div>')+
  (K.length?K.map(k=>card(K.length>1?'w6':'w12',esc(k)+' <span class="s" style="font-weight:400;margin-left:6px">'+hit.filter(w=>w.Kategorie===k).length+'</span>',hit.filter(w=>w.Kategorie===k).map(one).join(''))).join(''):card('w12','',empty(q?'Nichts gefunden.':'Noch nichts gemerkt.')))+'</div>'};
function wissenForm(w){const cats=[...new Set(ZK.concat(OD.vesta.wissen.map(x=>x.Kategorie)))];
 form(w?'Bearbeiten':'Etwas merken',[{k:'titel',l:'Worum geht es?',v:w&&w.Titel,ph:'z. B. Handtücher waschen'},{k:'kategorie',l:'Bereich',t:'sel',o:cats,v:w?w.Kategorie:'Wäsche'},{k:'inhalt',l:'Was muss ich wissen?',t:'area',v:w&&w.Inhalt,ph:'z. B. Programm Baumwolle 60 °C, 1400 Umdrehungen, kein Weichspüler'}],
  v=>{if(!v.titel){toast('Bitte einen Titel eingeben.');return}return oc('wissenSave',Object.assign({id:w?w.ID:null},v))},
  w?'<button class="btn" data-act="zw.del" data-id="'+esc(w.ID)+'" style="margin-top:6px">Löschen</button>':'')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
 if(a==='zw.add')wissenForm(null);
 if(a==='zw.edit')wissenForm(OD.vesta.wissen.find(x=>x.ID===id));
 if(a==='zw.del'){const w=OD.vesta.wissen.find(x=>x.ID===id);if(!w||!confirm('„'+w.Titel+'“ löschen?'))return;fmClose();OD.vesta.wissen=OD.vesta.wissen.filter(x=>x.ID!==id);render(false);oc('wissenDelete',id)}});
let zqT=null;document.addEventListener('input',e=>{if(e.target.id==='zq'){zQ=e.target.value;clearTimeout(zqT);zqT=setTimeout(()=>{const p=e.target.selectionStart;render(false);const i=$('zq');if(i){i.focus();i.setSelectionRange(p,p)}},250)}});
function wohnForm(w){form(w?'Wohnidee bearbeiten':'Neue Wohnidee',[{k:'titel',l:'Idee',v:w&&w.Titel},{k:'raum',l:'Raum',v:w&&w.Raum},{k:'status',l:'Stand',t:'sel',o:[['idee','Idee'],['geplant','Geplant'],['erledigt','Erledigt']],v:w?w.Status:'idee'},{k:'kosten',l:'Kosten',v:w&&w.Kosten},{k:'link',l:'Link',v:w&&w.Link},{k:'notiz',l:'Notiz',t:'area',v:w&&w.Notiz}],v=>oc('wohnideeSave',Object.assign({id:w?w.ID:null},v)))}

/* ---------- Freizeit (Watchlist, Spiele) ---------- */
let fTab='watch';
const PLATT=['PS5','Switch 2','Switch','PS4','PC','Andere'];
function spielForm(){form('Spiel hinzufügen',[{k:'titel',l:'Spiel'},{k:'plattform',l:'Plattform',t:'sel',o:PLATT,v:'PS5'},{k:'status',l:'Status',t:'sel',o:Object.entries(SPL),v:'sammlung'}],v=>{if(!v.titel){toast('Bitte einen Namen eingeben.');return}return spielNeu(v.titel,v.plattform,v.status).then(()=>toast('„'+v.titel+'“ ist dabei'))})}
/** Cover und Wertung holen, wenn die Suche eingerichtet ist; sonst nur der Name. */
function spielNeu(titel,plattform,status){return api('spielSuche',titel).catch(()=>[]).then(l=>{const g=(l||[]).find(x=>x.titel.toLowerCase()===titel.toLowerCase())||{};return oc('spielSave',Object.assign({},g,{titel,status,exemplar:{plattform}}))})}
function spielListe(){form('Mehrere Spiele einfügen',[{k:'liste',l:'Ein Spiel je Zeile',t:'area'},{k:'plattform',l:'Plattform',t:'sel',o:PLATT,v:'PS5'}],async v=>{const l=[...new Set(v.liste.split('\n').map(x=>x.trim()).filter(Boolean))].slice(0,100);if(!l.length)return;
 let n=0;for(const t of l){busy('Spiele werden eingetragen',n+' von '+l.length);try{await oc('spielSave',{titel:t,status:'sammlung',exemplar:{plattform:v.plattform}});n++}catch(e){}}busy(n+' Spiele eingetragen','Doppelte werden nicht zweimal angelegt.',1)})}
const SPL={spiele:'Spiele ich gerade',naechstes:'Als Nächstes',pausiert:'Pausiert',wunsch:'Wunschliste',sammlung:'Sammlung',durch:'Durchgespielt'};
V.freizeit=()=>{odLoad();if(!OD)return odWait('Freizeit');const Ap=OD.apollo;
 const tabs='<div class="seg sm" style="margin:0">'+[['watch','Watchlist'],['spiele','Spiele']].map(x=>'<button data-act="f.tab" data-t="'+x[0]+'" aria-pressed="'+(fTab===x[0])+'">'+x[1]+'</button>').join('')+'</div>';
 if(fTab==='watch'){const ang=Ap.watchlist.filter(w=>w.Status==='angefangen'),off=Ap.watchlist.filter(w=>w.Status!=='angefangen');
  const tile=w=>'<div class="wt">'+(w.Poster?'<img src="'+esc(w.Poster)+'" alt="" loading="lazy">':'<div class="np">'+ic(w.Art==='serie'?'play':'film',22)+'</div>')+'<div><b>'+esc(w.Titel)+'</b><span class="s">'+esc([w.Art==='serie'?'Serie':'Film',w.Jahr,w.Anbieter].filter(String).join(' · '))+'</span><div class="chipr" style="margin-top:8px">'+(w.Status==='angefangen'?'':'<button class="btn" data-act="f.ang" data-id="'+esc(w.ID)+'">Angefangen</button>')+'<button class="btn" data-act="f.ges" data-id="'+esc(w.ID)+'">Gesehen</button></div></div></div>';
  return head('Freizeit',tabs)+'<div class="g">'+(ang.length?card('w12','Läuft gerade','<div class="wg">'+ang.map(tile).join('')+'</div>'):'')+card('w12','Watchlist · '+off.length,off.length?'<div class="wg">'+off.map(tile).join('')+'</div>':empty('Die Watchlist ist leer.'))+card('w12','',empty('Neue Filme und Serien suchst du vorerst in der bisherigen App, dort gibt es die Suche mit Postern.'))+'</div>'}
 const ord=['spiele','naechstes','pausiert','wunsch','sammlung','durch'];
 return head('Freizeit',tabs+'<button class="cta l" data-act="f.neu">'+ic('game',18)+'Spiel hinzufügen</button>')+'<div class="g">'+card('w12','','<div class="chipr"><button class="btn" data-act="f.liste">Liste einfügen</button><span class="s">Für Käufe aus PlayStation, Nintendo oder Steam: Namen untereinander einfügen.</span></div>')+ord.map(s=>{const a=Ap.spiele.filter(x=>x.Status===s);return a.length?card(s==='sammlung'||s==='durch'?'w6':'w6',SPL[s]+' <span class="s" style="font-weight:400;margin-left:6px">'+a.length+'</span>','<ul class="ls">'+a.slice(0,s==='sammlung'?40:999).map(x=>li(x.Cover?'<img class="cv" src="'+esc(x.Cover)+'" alt="" loading="lazy">':icb('game'),x.Titel,[x.Plattform,x.Spielzeit?x.Spielzeit+' h':''].filter(String).join(' · '),'<select class="ss" data-act2="f.sst" data-id="'+esc(x.ID)+'" aria-label="Status">'+ord.map(o=>'<option value="'+o+'"'+(o===s?' selected':'')+'>'+SPL[o]+'</option>').join('')+'</select>')).join('')+'</ul>'):''}).join('')+'</div>'};

/* ---------- Klicks ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
 if(a==='fm.x')fmClose();
 if(a==='fm.chip')b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');
 if(a==='fm.ok'&&FM){const r=FM.onSave(fmVals());if(r&&r.then){b.disabled=true;b.textContent='Speichert …';r.then(()=>fmClose()).catch(()=>{b.disabled=false;b.textContent='Speichern'})}}
 // Packliste
 if(a==='p.trip'){packTrip=id;localStorage.setItem('minerva6.trip',id);render(false)}
 if(a==='p.tog'){const J=OD.janus,P=J.packed[packTrip]||(J.packed[packTrip]=[]),i=P.indexOf(id);i<0?P.push(id):P.splice(i,1);odSave();render(false);oc('packSetStatus',packTrip,id,i<0?'gepackt':'')}
 if(a==='p.reset'&&confirm('Alle Haken dieser Packliste entfernen? Die Gegenstände bleiben.')){OD.janus.packed[packTrip]=[];render(false);oc('packReset',packTrip)}
 if(a==='p.add')packForm(null);
 if(a==='p.edit')packForm(OD.janus.items.find(x=>x.ID===id));
 if(a==='p.del'&&confirm('Diesen Gegenstand aus allen Packlisten löschen?')){fmClose();oc('packDeleteItem',id)}
 // Küche
 if(a==='k.tab'){kTab=b.dataset.t;kRz=null;localStorage.setItem('minerva6.kueche',kTab);render(false)}
 if(a==='k.tog'){const it=OD.vesta.items.find(x=>x.ID===id);if(it)it.ImWagen=!it.ImWagen;render(false);oc('einkaufToggle',id)}
 if(a==='k.del'){OD.vesta.items=OD.vesta.items.filter(x=>x.ID!==id);render(false);oc('einkaufDelete',id)}
 if(a==='k.add'){const v=$('kneu').value.trim();if(!v){$('kneu').focus();return}const k=$('kkat').value;OD.vesta.items.push({ID:'neu'+Date.now(),Artikel:v,KategorieID:k,ImWagen:false,Quelle:''});render(false);oc('einkaufAdd',v,k).then(()=>{const i=$('kneu');i&&i.focus()})}
 if(a==='k.fin'){OD.vesta.items=OD.vesta.items.filter(x=>!x.ImWagen);render(false);toast('Einkauf abgeschlossen');oc('einkaufFinish')}
 if(a==='k.kat'){kKat=b.dataset.k;render(false)}
 if(a==='k.open'){kRz=id;render(false);scrollTo(0,0)}
 if(a==='k.back'){kRz=null;render(false)}
 if(a==='k.zt'){const r=OD.vesta.rezepte.find(x=>x.ID===id),i=+b.dataset.i,q='rz:'+id+':'+i;if(OD.vesta.items.some(x=>x.Quelle===q))oc('einkaufRemoveQuelle',[q]);else oc('einkaufAddMany',zAdd(r,[i]))}
 if(a==='k.zall'){const r=OD.vesta.rezepte.find(x=>x.ID===id),have=new Set(OD.vesta.items.map(x=>x.Quelle));const idx=r.Zutaten.map((z,i)=>i).filter(i=>!/:$/.test(r.Zutaten[i])&&!have.has('rz:'+id+':'+i)&&!/salz|pfeffer|wasser/i.test(r.Zutaten[i]));if(!idx.length)return toast('Steht schon alles auf der Liste.');oc('einkaufAddMany',zAdd(r,idx)).then(()=>toast(idx.length+' Zutaten auf der Einkaufsliste'))}
 if(a==='k.sync')kochSync(b);
 if(a==='busy.ok')$('busy').classList.remove('on');
 if(a==='f.neu')spielForm();
 if(a==='f.liste')spielListe();
 // Menschen
 if(a==='m.open'){mP=id;render(false);scrollTo(0,0)}
 if(a==='m.back'){mP=null;render(false)}
 if(a==='m.add')personForm(null);
 if(a==='m.edit')personForm(OD.harmonia.personen.find(x=>x.ID===id));
 if(a==='g.add')form('Neue Geschenkidee',[{k:'titel',l:'Idee'},{k:'preis',l:'Preis',ph:'z. B. 30 €'},{k:'link',l:'Link'},{k:'typ',l:'Art',t:'sel',o:[['idee','Geschenkidee'],['nicht','Bitte nicht schenken']],v:'idee'},{k:'notiz',l:'Notiz',t:'area'}],v=>oc('geschenkSave',Object.assign({personId:id},v)));
 if(a==='g.tog'){const g=OD.harmonia.geschenke.find(x=>x.ID===id);oc('geschenkStatus',id,g&&g.Status==='verschenkt'?'offen':'verschenkt')}
 if(a==='a.add')form('Neuer Anlass',[{k:'titel',l:'Anlass',ph:'z. B. Hochzeitstag'},{k:'datum',l:'Datum',h:'JJJJ-MM-TT oder --MM-TT',ph:'--06-21'},{k:'vorlauf',l:'Erinnern … Tage vorher',v:'21',t:'number'}],v=>oc('anlassSave',Object.assign({personId:id,art:'Sonstiges'},v)));
 // Ziele
 if(a==='z.add')zielForm(null,b.dataset.h);
 if(a==='z.edit')zielForm((OD.clio.wuensche||[]).find(x=>x.ID===id));
 if(a==='z.tog'){const w=OD.clio.wuensche.find(x=>x.ID===id);const on=w.Status!=='erfuellt';w.Status=on?'erfuellt':'offen';w.Erfuellt=on?TK:'';render(false);if(on)toast('Geschafft: '+w.Titel);oc('bucketFulfill',id,on)}
 if(a==='z.del'){fmClose();oc('bucketRemove',id)}
 // Chronik
 if(a==='c.y'){chY=b.dataset.y;render(false)}
 if(a==='c.add')chronikForm(null);
 if(a==='c.edit')chronikForm(OD.clio.entries.find(x=>x.ID===id));
 // Zuhause
 if(a==='w.add')wohnForm(null);
 if(a==='w.edit')wohnForm(OD.vesta.wohnideen.find(x=>x.ID===id));
 // Freizeit
 if(a==='f.tab'){fTab=b.dataset.t;render(false)}
 if(a==='f.ang')oc('watchStatus',id,'angefangen');
 if(a==='f.ges'){const w=OD.apollo.watchlist.find(x=>x.ID===id);OD.apollo.watchlist=OD.apollo.watchlist.filter(x=>x.ID!==id);render(false);toast('„'+(w?w.Titel:'')+'“ gesehen');oc('watchRemove',id)}
});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.act2==='f.sst')oc('spielStatus',t.dataset.id,t.value)});
let kqT=null;document.addEventListener('input',e=>{if(e.target.id==='kq'){kQ=e.target.value;clearTimeout(kqT);kqT=setTimeout(()=>{const pos=e.target.selectionStart;render(false);const i=$('kq');if(i){i.focus();i.setSelectionRange(pos,pos)}},250)}});
document.addEventListener('keydown',e=>{if(e.target.id==='kneu'&&e.key==='Enter')document.querySelector('[data-act="k.add"]').click();if(e.key==='Escape'&&FM)fmClose()});
OD_ROUTES.forEach(r=>delete OLD[r]);

/* Sicherheit im Lebensrad: Vorschlag aus den Finanzen (Notgroschen erreicht? Vermögen im Plan?), bewertet wird selbst. */
function secSuggest(){if(typeof finStats!=='function'||!FIN||!FIN.konten||!FIN.konten.length)return {v:5,n:0,q:0,s:1};
 const st=finStats(),ng=(st.last&&st.last.Tagesgeld)||0,p=st.p;let v=3;
 if(p.notgroschen)v+=ng>=p.notgroschen?3:Math.round(3*ng/p.notgroschen);
 v+=st.diff>=0?3:st.diff>-0.05*(st.sollJetzt||1)?2:0;return {v:Math.max(1,Math.min(10,v)),n:0,q:0,s:1}}
