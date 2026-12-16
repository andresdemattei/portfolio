'use strict';
const $=id=>document.getElementById(id);
const fmt=new Intl.DateTimeFormat('es-AR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const date=s=>fmt.format(new Date(s+'T12:00:00Z'));
const hour=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
let cfg,selected,start=null,seq=0,busy=false,loading=false;
const btn=(label,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',handler);return b};
const api=(path,body)=>window.demoAgenda(path,body);
function sync(){
 $('book').disabled=busy||loading||start===null||!selected;
 for(const b of $('form').querySelectorAll('button:not(#book),input'))b.disabled=busy;
}
function services(){
 $('services').replaceChildren(...cfg.services.map(s=>{
   const b=btn(s.label,()=>{selected=s;services();slots()});
   b.className='choice';b.setAttribute('aria-pressed',String(selected?.id===s.id));
   const m=document.createElement('span');m.textContent=s.minutes+' min';b.append(m);return b;
 }));
}
async function slots(){
 const my=++seq;start=null;loading=true;sync();$('slots').replaceChildren();
 const day=$('day').value;
 if(!selected||!day||!$('day').checkValidity()){$('availability').textContent='Elegí un servicio y una fecha válidos.';loading=false;sync();return;}
 $('availability').textContent='Buscando horarios…';
 try{
   const {slots:times}=await api('slots?'+new URLSearchParams({day,service:selected.id}));
   if(my!==seq)return;
   $('availability').textContent=times.length?'':'No hay horarios disponibles. Probá con otro día.';
   $('slots').replaceChildren(...times.map(m=>{
      const b=btn(hour(m),()=>{start=m;for(const t of $('slots').children)t.setAttribute('aria-pressed',String(t===b));$('error').textContent='';sync()});
      b.setAttribute('aria-pressed','false');return b;
   }));
 }catch(e){if(my===seq)$('availability').textContent=e.message;}
 finally{if(my===seq){loading=false;sync()}}
}
async function setup(){
 cfg=await api('config');selected=cfg.services.find(s=>s.id===selected?.id)||cfg.services[0];
 $('day').min=cfg.today;$('day').max=cfg.max;
 if(!$('day').value)$('day').value=cfg.days.find(d=>d.open&&d.date>cfg.today)?.date||cfg.today;
 services();await slots();
}
$('day').onchange=()=>{$('error').textContent='';slots()};
$('form').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||loading||start===null||!selected)return;
 const day=$('day').value, label=selected.label, name=$('name').value.trim(), s=start;
 busy=true;sync();$('error').textContent='';
 try{
  const r=await api('book',{day,start:s,name,service:selected.id,revision:cfg.revision});
  $('summary').textContent=name+' · '+label+' · '+date(day)+' a las '+hour(s)+' ('+r.duration+' min).';
  $('code').textContent=r.code;$('copied').textContent='';$('form').hidden=true;$('receipt').hidden=false;
  $('receipt').tabIndex=-1;$('receipt').focus();
 }catch(e){$('error').textContent=e.message;if(e.status===409)try{await setup()}catch(_){await slots()}}
 finally{busy=false;sync()}
});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('code').textContent);$('copied').textContent='Código copiado.'}catch{$('copied').textContent='Seleccioná el código para copiarlo o guardá una captura.'}};
$('again').onclick=()=>{$('receipt').hidden=true;$('form').hidden=false;$('name').value='';$('form').tabIndex=-1;$('form').focus();slots()};
setup().catch(e=>{$('availability').textContent=e.message});
