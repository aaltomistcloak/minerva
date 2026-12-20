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
 const last=K[K.length-1],first=K[0],inv=x=>(x.Depot||0)+(x.AVD||0);
 const end=p.geb?ageMon(p,67):plusM(last.Monat,12*30);
 const pr=project(last.Monat,inv(last),end,p);
 const reach=(b,real)=>{const h=pr.find(x=>(real?x.v/realF(p,last.Monat,x.m):x.v)>=b);return h?h.m:null};
 const soll=project(first.Monat,inv(first),last.Monat,p),sollJetzt=soll.length?soll[soll.length-1].v:inv(first);
 return {p,K,last,first,inv:inv(last),netto:inv(last)+(last.Tagesgeld||0)+(last.Giro||0)+(last.VWL||0),pr,reach,sollJetzt,diff:inv(last)-sollJetzt,end}}
function finChart(st){const {K,pr,p}=st,inv=x=>(x.Depot||0)+(x.AVD||0);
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
  '</svg><div class="lcl"><span><i style="display:inline-block;width:16px;height:2.5px;background:#0C2B25;vertical-align:middle;margin-right:6px"></i>Stand</span><span><i style="display:inline-block;width:16px;border-top:2px dashed #0E6B57;vertical-align:middle;margin-right:6px"></i>Hochrechnung</span><span><i style="display:inline-block;width:10px;height:10px;border:2.5px solid #14A3A0;border-radius:50%;vertical-align:middle;margin-right:6px"></i>Ziele</span></div>'}
function finForm(mon){const K=(FIN&&FIN.konten)||[],cur=K.find(x=>x.Monat===mon),prev=K.filter(x=>x.Monat<mon).pop()||{},val=k=>cur&&cur[k]!=null?cur[k]:(prev[k]!=null?prev[k]:'');
 const f=(k,l,h)=>'<label class="ff"><span>'+l+(h?'<small>'+h+'</small>':'')+'</span><input id="fk_'+k+'" inputmode="decimal" autocomplete="off" value="'+esc(val(k)===''?'':String(val(k)).replace('.',','))+'" placeholder="0"></label>';
 return '<div class="ffg">'+'<label class="ff"><span>Monat</span><input id="fk_mon" type="month" value="'+mon+'"></label>'+f('Depot','Depot','Trade Republic')+f('AVD','Altersvorsorgedepot')+f('Tagesgeld','Tagesgeld','= Notgroschen')+f('Giro','Girokonto','optional')+f('VWL','VWL-Depot','finvesto, optional')+'</div>'+
  '<div class="stack" style="margin-top:12px"><button class="btn p" data-act="f.save" style="min-height:44px">'+(cur?'Monat aktualisieren':'Kontostände speichern')+'</button><span class="s">'+(cur?'Für '+monName(mon)+' gibt es schon Werte, sie werden ersetzt.':prev.Monat?'Vorausgefüllt mit '+monName(prev.Monat)+'.':'')+'</span></div>'}
const finMonDefault=()=>{const K=(FIN&&FIN.konten)||[],pm=prevMon();return K.some(x=>x.Monat===pm)?TK.slice(0,7):pm};
V.finanzen=()=>{finLoad();const h=head('Finanzen',FIN&&FIN.url?'<a class="cta l" href="'+esc(FIN.url)+'" target="_blank" rel="noopener" style="text-decoration:none">Sheet öffnen</a>':'');
 if(!FIN)return h+'<div class="g">'+card('w12','',empty('Finanzen werden geladen …'))+'</div>';
 if(FIN.fehler)return h+'<div class="g">'+card('w12','Finanzen',empty(esc(FIN.fehler)))+'</div>';
 const st=finStats(),p=st.p,rate=p.depot+p.avd+p.zulage;
 const planCard=card('w4','Dein Plan ab '+monName(p.ab),'<ul class="ls">'+li(icb('wallet'),'Trade Republic',eur(p.depot)+' im Monat','')+li(icb('star'),'Altersvorsorgedepot',eur(p.avd)+' + '+eur(p.zulage)+' Zulage','')+(p.ruecklage?li(icb('leaf'),'Rücklagentopf',eur(p.ruecklage)+' im Monat',''):'')+li(icb('home'),'Laufendes Leben','ca. '+eur(p.leben)+' von '+eur(p.netto)+' netto','')+'</ul><div class="s" style="margin-top:10px;line-height:1.5">Sparrate +'+de(p.steig*100,0)+' % jeden Januar. Hochrechnung mit '+de(p.rendite*100,1)+' % Rendite, '+de(p.kosten*100,1)+' % Kosten, '+de(p.infl*100,1)+' % Inflation. Ändern kannst du alles im Blatt „Plan“.</div>');
 const form=card(st.K?.length?'w8':'w12','Kontostände eintragen',finForm(finMonDefault())+'<div class="s" style="margin-top:12px;line-height:1.5">Einmal im Monat reicht, am besten im Monats-Check-in. Die Zahlen liest du in Trade Republic, der AVD-App und beim Tagesgeld ab.</div>');
 if(!st.K.length)return h+'<div class="g">'+card('w12','','<div class="heroBig" style="font-size:28px">Noch keine Kontostände</div><div class="s" style="margin-top:10px;line-height:1.5">Trag einmal ein, was gerade auf Depot, Altersvorsorgedepot und Tagesgeld liegt. Danach siehst du, ob du im Plan liegst und wann du deine Ziele erreichst.</div>',null,'dk hero2')+form+planCard+'</div>';
 const ng=st.last.Tagesgeld||0,z=p.ziel,zr=z&&st.reach(z.b,false);
 const goals=(z?[{t:eur(z.b)+' bis '+monName(z.m),soll:z.m,ist:zr}]:[]).concat(p.meilen.map(x=>({t:eur(x.b)+' mit '+x.alter,soll:ageMon(p,x.alter),ist:st.reach(x.b,true),real:1})));
 return h+'<div class="g">'+
  card('w8','','<div><div class="s">Depot + Altersvorsorge · Stand '+monName(st.last.Monat)+'</div><div class="heroBig" style="margin-top:6px">'+cnt(Math.round(st.inv))+' €</div></div><div class="chipr" style="justify-content:space-between;align-items:flex-end"><span class="s">'+(st.K.length>1?(st.diff>=0?eur(st.diff)+' über deinem Plan':eur(-st.diff)+' unter deinem Plan')+' seit '+monName(st.first.Monat):'Ab dem nächsten Monat siehst du hier, ob du im Plan liegst.')+'</span></div><div class="chipr fk">'+[['Depot',st.last.Depot],['Altersvorsorge',st.last.AVD],['VWL',st.last.VWL],['Giro',st.last.Giro],['Nettovermögen',st.netto]].filter(x=>x[1]!=null).map(x=>'<span><small>'+x[0]+'</small>'+eur(x[1])+'</span>').join('')+'</div>',null,'dk hero2 fh')+
  card('w4 kpi','','<div class="lab">Notgroschen (Tagesgeld)</div><div class="num">'+cnt(Math.round(ng))+'<small>€</small></div><div class="sub2">'+(p.notgroschen?(ng>=p.notgroschen?'Ziel von '+eur(p.notgroschen)+' erreicht':'noch '+eur(p.notgroschen-ng)+' bis '+eur(p.notgroschen)):'')+'</div>')+
  card('w8','Verlauf und Hochrechnung',finChart(st))+
  card('w4','Deine Ziele','<ul class="ls">'+goals.map(g=>li(icb(g.ist&&g.ist<=g.soll?'check':'flag',g.ist&&g.ist<=g.soll?'#DFF3EA':'',g.ist&&g.ist<=g.soll?'#0E6B57':''),g.t,g.ist?'voraussichtlich '+monName(g.ist)+(g.ist===g.soll?', genau im Plan':g.ist<g.soll?', '+mGap(g.ist,g.soll)+' früher':', '+mGap(g.soll,g.ist)+' später'):'mit dem Plan nicht erreichbar','')).join('')+'</ul><div class="s" style="margin-top:8px;line-height:1.5">Meilensteine nach Alter rechnen in heutiger Kaufkraft. Grundlage: '+eur(rate)+' im Monat in Depot und Altersvorsorge.</div>')+
  form+planCard+
  card('w12','Monate','<div class="tbl"><table><thead><tr><th>Monat</th><th>Depot</th><th>AVD</th><th>Tagesgeld</th><th>Giro</th><th>VWL</th><th>Summe</th></tr></thead><tbody>'+st.K.slice().reverse().map(x=>'<tr><td>'+monName(x.Monat)+'</td><td>'+eur(x.Depot)+'</td><td>'+eur(x.AVD)+'</td><td>'+eur(x.Tagesgeld)+'</td><td>'+eur(x.Giro)+'</td><td>'+eur(x.VWL)+'</td><td><b>'+eur((x.Depot||0)+(x.AVD||0)+(x.Tagesgeld||0)+(x.Giro||0)+(x.VWL||0))+'</b></td></tr>').join('')+'</tbody></table></div>')+
 '</div>'};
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
V.monat=()=>{finLoad();const pm=prevMon(),saved=S.lebensrad.filter(x=>x.Monat===pm);
 if(!MW||MW.m!==pm){MW={m:pm,v:{}};AK.forEach(k=>{const s=saved.find(x=>x.Bereich===k);MW.v[k]=s?s.Wert:wheelSuggest(k,pm).v})}
 const K=(FIN&&FIN.konten)||[],finDone=K.some(x=>x.Monat===pm),gdone=TR&&TR.letztes&&TR.letztes.slice(0,7)>=pm;
 const step=(n,done,t)=>'<span style="display:flex;align-items:center;gap:10px"><span class="ico" style="'+(done?'background:#DFF3EA;color:#0E6B57':'')+'">'+(done?ic('check',16):'<b style="font-size:14px">'+n+'</b>')+'</span>'+t+'</span>';
 return head('Monats-Check-in · '+monName(pm),'')+'<div class="g">'+
  card('w12','','<div class="s" style="line-height:1.6;font-size:15px;color:var(--ink-2)">Einmal im Monat, etwa 5 Minuten: Lebensrad bestätigen, Kontostände eintragen und die Gesundheitsdaten hochladen. Mehr nicht.</div>')+
  card('w12',step(1,saved.length>0,'Lebensrad für '+monName(pm)),'<div class="sl">'+RAD.map(k=>{const g=wheelSuggest(k,pm);return '<label for="mw_'+k+'">'+dot(k)+' '+A[k].n+'<span class="wl" id="mwl_'+k+'">'+WL[MW.v[k]]+' · Vorschlag '+g.v+' aus '+g.n+' Einträgen'+(g.n?', Freude/Energie Ø '+(g.q>=0?'+':'−')+de(Math.abs(g.q),1):'')+'</span></label><b id="mwv_'+k+'">'+MW.v[k]+'</b><input type="range" id="mw_'+k+'" min="1" max="10" value="'+MW.v[k]+'">'}).join('')+'</div><div class="stack" style="margin-top:14px"><button class="btn p" data-act="m.wheel" style="min-height:44px">'+(saved.length?'Lebensrad aktualisieren':'Lebensrad bestätigen')+'</button><span class="s">'+(saved.length?'Schon gespeichert. Du kannst es noch ändern.':'Die Vorschläge kommen aus deinen Einträgen. Schieb, was sich anders anfühlt.')+'</span></div>')+
  card('w12',step(2,finDone,'Kontostände Ende '+monName(pm)),!FIN?empty('wird geladen …'):FIN.fehler?empty(esc(FIN.fehler)):finForm(pm))+
  card('w12',step(3,gdone,'Gesundheitsdaten hochladen'),garminHow())+
 '</div>'};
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
