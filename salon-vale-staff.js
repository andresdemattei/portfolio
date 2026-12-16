'use strict';
const $=id=>document.getElementById(id);
const status=(id,msg='')=>{$(id).textContent=msg;};
const fmt=new Intl.DateTimeFormat('es-AR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const dateLabel=s=>fmt.format(new Date(s+'T12:00:00Z'));
const hour=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const el=(name,text)=>{const node=document.createElement(name);node.textContent=text;return node};
const button=(text,handler)=>{const b=el('button',text);b.type='button';b.onclick=handler;return b};
const api=(path,body)=>window.demoAgenda(path,body);
let seq=0,match=null,checkSeq=0,checkBusy=false,remove=null;
const dialog=$('confirm-dialog');
async function loadAdmin(quiet=false){
 const day=$('day').value;if(!day)return;
 const my=++seq;
 if(!quiet)status('count','Buscando turnos…');
 try{
   const d=await api('day?'+new URLSearchParams({day}));
   if(my!==seq)return;
   const booked=d.entries.filter(x=>x.service!=='block'), count=booked.length;
   status('count',count+' '+(count===1?'turno':'turnos')+' · '+booked.filter(x=>x.arrived_at).length+' con llegada registrada'+(d.isOpen?'':' · Cerrado para nuevas reservas'));
   $('entries').replaceChildren(...(d.entries.length?d.entries.map(x=>{
      const wrap=el('article','');wrap.className='entry row between';
      const main=el('div','');main.append(el('strong',hour(x.start)+'–'+hour(x.start+x.duration)+' · '+(x.service==='block'?'Horario bloqueado':x.client)),el('p',x.service_label));
      if(x.service!=='block'){const pill=el('span',x.arrived_at?'Llegó':'Reservado');pill.className='pill'+(x.arrived_at?' arrived':'');main.append(pill)}
      wrap.append(main,button(x.service==='block'?'Liberar':'Cancelar',()=>{
        remove=x;$('dialog-title').textContent=x.service==='block'?'Liberar horario':'Cancelar turno';
        $('dialog-text').textContent='Se quitará de la agenda el horario de las '+hour(x.start)+'.';dialog.returnValue='cancel';dialog.showModal();
      }));
      return wrap;
   }):[el('p','Todavía no hay turnos para esta fecha.')]));
   const prev=$('block-time').value;
   $('block-time').replaceChildren(new Option(d.slots.length?'Elegí un horario':'Sin horarios disponibles',''),...d.slots.map(m=>new Option(hour(m),m)));
   if(d.slots.includes(Number(prev))&&prev)$('block-time').value=prev;
   $('block-btn').disabled=!d.slots.length;
 }catch(e){if(my===seq){status('count',e.message);$('entries').replaceChildren();$('block-btn').disabled=true;}}
}
$('day').onchange=()=>loadAdmin();$('refresh').onclick=()=>loadAdmin();
$('block').onsubmit=async e=>{e.preventDefault();const v=$('block-time').value;if(!v)return;$('block-btn').disabled=true;try{await api('block',{day:$('day').value,start:Number(v)});await loadAdmin()}catch(e){status('count',e.message);$('block-btn').disabled=false}};
dialog.onclose=async()=>{const x=remove;remove=null;if(dialog.returnValue!=='delete'||!x)return;try{await api('remove',{id:x.id});await loadAdmin()}catch(e){status('count',e.message)}};
function present(entry,code){
 match={entry,code};$('match').hidden=false;
 status('matchText',entry.client+' · '+entry.service_label+' · '+dateLabel(entry.day)+' a las '+hour(entry.start)+'.');
 $('arrive').hidden=Boolean(entry.arrived_at);
 status('notice',entry.arrived_at?'La llegada ya está registrada.':'Si coincide el nombre, podés registrar la llegada.');
}
function invalidate(){++checkSeq;match=null;$('match').hidden=true;status('notice')}
$('code').oninput=invalidate;
$('check').onsubmit=async ev=>{
 ev.preventDefault();if(checkBusy)return;invalidate();const my=checkSeq,code=$('code').value;
 try{const r=await api('check-in',{code,action:'lookup'});if(my===checkSeq)present(r.entry,code)}
 catch(e){if(my===checkSeq)status('notice',e.message)}
};
$('arrive').onclick=async()=>{
 if(!match||checkBusy)return;const {entry,code}=match;checkBusy=true;$('arrive').disabled=true;$('code').disabled=true;
 try{const r=await api('check-in',{code,action:'arrive',id:entry.id});present(r.entry,code);status('notice','Llegada registrada.');$('day').value=r.entry.day;await loadAdmin()}
 catch(e){status('notice',e.message);await loadAdmin(true)}
 finally{checkBusy=false;$('arrive').disabled=false;$('code').disabled=false;}
};
(async()=>{try{const c=await api('config');$('day').max=c.max;$('day').value=c.today;await loadAdmin();setInterval(()=>{if(!document.hidden&&!dialog.open&&document.activeElement!==$('block-time'))loadAdmin(true)},25000)}catch(e){status('count',e.message)}})();
const weekNames=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const weekdays=[1,2,3,4,5,6,0];
let settingsState=null, draft=null, enabled=[], settingsBusy=false;
const setNote=(s='',type='')=>status('settings-message',s,type);
function field(label,input){
  const wrapper=el('label',label);wrapper.append(input);return wrapper;
}
function picker(items,current,update){
  const select=document.createElement('select');
  for(const [value,label] of items)select.add(new Option(label,String(value)));
  select.value=String(current);
  select.onchange=()=>update(Number(select.value));return select;
}
const mins=Array.from({length:97},(_,i)=>i*15).map(m=>[m,hour(m)]);
const durations=Array.from({length:24},(_,i)=>(i+1)*15).map(m=>[m,m+' min']);
const frequencies=durations.slice(0,12);
function drawWeek(){
  $('weekday-config').replaceChildren(...weekdays.map(i=>{
    const box=el('div','');box.className='week-entry';
    const check=document.createElement('input');check.type='checkbox';check.checked=enabled[i];
    const dayLabel=field(weekNames[i],check);dayLabel.className='day-toggle';
    check.onchange=()=>{enabled[i]=check.checked;if(enabled[i]&&!draft.week[i].length)draft.week[i]=[[540,720]];drawWeek()};
    box.append(dayLabel);
    if(!enabled[i]){box.append(el('span','No trabaja'));return box;}
    const group=el('div','');group.className='window-group';
    draft.week[i].forEach((w,index)=>{
      const row=el('div','');row.className='window-row';
      const a=picker(mins.slice(0,-1),w[0],v=>w[0]=v), b=picker(mins.slice(1),w[1],v=>w[1]=v);
      const del=button('Quitar',()=>{draft.week[i].splice(index,1);if(!draft.week[i].length)enabled[i]=false;drawWeek()});
      del.setAttribute('aria-label','Quitar franja '+(index+1)+' de '+weekNames[i]);
      row.append(field('Desde',a),field('Hasta',b),del);group.append(row);
    });
    if(draft.week[i].length<3)group.append(button('Agregar franja',()=>{
      const ranges=draft.week[i];const gaps=[];let cursor=0;
      for(const [a,b] of [...ranges].sort((x,y)=>x[0]-y[0])){if(a>cursor)gaps.push([cursor,a]);cursor=Math.max(cursor,b);}
      if(cursor<1440)gaps.push([cursor,1440]);
      const gap=gaps.find(([a,b])=>Math.max(900,a)+30<=b)||gaps.find(([a,b])=>b-a>=30);
      if(!gap){setNote('No queda espacio para otra franja. Editá las existentes.','error');return;}
      const [a,b]=gap,start=Math.max(900,a)+30<=b?Math.max(900,a):a;
      ranges.push([start,Math.min(start+180,b)]);ranges.sort((x,y)=>x[0]-y[0]);drawWeek();
    }));
    box.append(group);return box;
  }));
}
function drawClosures(){
  const dates=draft.closures.sort();
  const rows=dates.map(d=>{
    const r=el('div','');r.className='closure-item';
    r.append(el('span',dateLabel(d)+' · '+d.slice(0,4)),button('Quitar cierre',()=>{draft.closures=draft.closures.filter(x=>x!==d);drawClosures()}));
    return r;
  });
  $('closure-list').replaceChildren(...(rows.length?rows:[el('p','No hay cierres puntuales agregados.')]));
}
function drawServices(){
  const rows=draft.services.map((s,i)=>{
    const row=el('div','');row.className='service-config';
    const input=document.createElement('input');input.type='text';input.value=s.label;input.required=true;input.minLength=2;input.maxLength=50;
    input.oninput=()=>s.label=input.value;
    const del=button('Quitar',()=>{draft.services.splice(i,1);drawServices()});del.setAttribute('aria-label','Quitar '+(s.label||'servicio nuevo'));
    row.append(field('Nombre',input),field('Duración',picker(durations,s.minutes,v=>s.minutes=v)),field('Frecuencia',picker(frequencies,s.step,v=>s.step=v)),del);return row;
  });
  $('add-service').disabled=draft.services.length>=24;
  $('service-config').replaceChildren(...(rows.length?rows:[el('p','No hay servicios habilitados. Nadie podrá reservar hasta que agregues uno.')]));
}
function showSettings(r){
  settingsState=r;draft=structuredClone(r);
  enabled=r.week.map(x=>Boolean(x.length));
  $('closure-date').min=r.today;$('closure-date').max=r.maxClosure;
  $('settings-form').hidden=false;status('settings-loading');
  drawWeek();drawClosures();drawServices();
}
async function readSettings(){
  try{status('settings-loading','Cargando configuración…');showSettings(await api('settings'));}
  catch(e){status('settings-loading',e.message,'error');}
}
$('settings').addEventListener('toggle',()=>{if($('settings').open&&!settingsState)readSettings()});
$('refresh-settings').onclick=()=>{if(!settingsBusy){setNote();readSettings()}};
$('add-closure').onclick=()=>{
  const input=$('closure-date'), date=input.value;
  if(!date||!input.checkValidity()){setNote('Elegí una fecha válida de hoy a un año.','error');return}
  if(draft.closures.length>=120&&!draft.closures.includes(date)){setNote('Ya hay 120 fechas cerradas. Quitá una antes de agregar otra.','error');return;}
  if(!draft.closures.includes(date))draft.closures.push(date);
  input.value='';setNote();drawClosures();
};
$('add-service').onclick=()=>{if(draft.services.length<24){draft.services.push({id:'s-'+crypto.randomUUID(),label:'',minutes:30,step:30});drawServices();$('service-config').lastElementChild?.querySelector('input')?.focus()}};
$('settings-form').addEventListener('submit',async e=>{
  e.preventDefault(); if(!draft||settingsBusy)return;
  settingsBusy=true;const controls=[...$('settings-form').querySelectorAll('input,select,button')].filter(x=>!x.disabled);controls.forEach(x=>x.disabled=true);setNote('Guardando cambios…');
  try{
    const r=await api('settings',{revision:settingsState.revision,week:draft.week.map((ranges,i)=>enabled[i]?ranges:[]),closures:draft.closures,services:draft.services});
    showSettings(r);setNote('Cambios guardados. Los clientes ya ven la nueva disponibilidad.','success');await loadAdmin(true);
  }catch(err){setNote(err.message,'error')}
  finally{settingsBusy=false;controls.forEach(x=>x.disabled=false);}
});
