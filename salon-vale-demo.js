'use strict';
// Portfolio demo: no network, identity headers, remote database or real customer records.
(() => {
  const key='adc:salon-vale-demo:v1';
  const base={revision:0,week:Array.from({length:7},(_,i)=>i===0||i===1?[]:[[540,750],[900,1170]]),closures:[],services:[
    {id:'corte',label:'Corte',minutes:30,step:30},{id:'tintura',label:'Tintura',minutes:60,step:60},
    {id:'peinado',label:'Peinado',minutes:45,step:30},{id:'tratamiento',label:'Tratamiento capilar',minutes:45,step:30}
  ]};
  const names=['Julia Demo','Alex Demo','Sam Demo','Vale Demo'];
  const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function clock(){const o=Object.fromEntries(fmt.formatToParts(new Date()).map(({type,value})=>[type,value]));return {today:o.year+'-'+o.month+'-'+o.day,min:+o.hour*60+ +o.minute};}
  const date=s=>new Date(s+'T12:00:00Z');
  function advance(s,n){const d=date(s);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
  function read(){
    try {let d=JSON.parse(localStorage.getItem(key));if(d?.rules&&Array.isArray(d.entries))return d}
    catch{}return {rules:structuredClone(base),entries:[]};
  }
  const write=d=>{try{localStorage.setItem(key,JSON.stringify(d))}catch{throw Error('El navegador no permite guardar esta demo. Probá sin modo privado.')}};
  const fail=(msg,status)=>{const e=Error(msg);e.status=status;throw e};
  const rng=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(x=>'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x&31]).join('');
  const block={id:'block',label:'Bloqueo',minutes:30,step:30};
  function transact(path,body){
    const d=read(), r=d.rules, now=clock(), max=advance(now.today,20);
    const u=new URL(path,'https://demo.invalid/'), op=u.pathname.slice(1);
    const day=body?.day??u.searchParams.get('day');
    const open=dateKey=>r.closures.includes(dateKey)?[]:(r.week[date(dateKey).getUTCDay()]||[]);
    const rows=dateKey=>d.entries.filter(x=>x.day===dateKey).sort((a,b)=>a.start-b.start);
    const booked=(dateKey,s)=>open(dateKey).flatMap(([a,b])=>Array.from({length:Math.max(0,Math.floor((b-a-s.minutes)/s.step)+1)},(_,i)=>a+i*s.step))
      .filter(m=>dateKey>=now.today&&dateKey<=max&&(dateKey!==now.today||m>now.min)&&!rows(dateKey).some(x=>m<x.start+x.duration&&x.start<m+s.minutes));
    if(op==='config')return {revision:r.revision,services:r.services,today:now.today,max,days:Array.from({length:21},(_,i)=>{let v=advance(now.today,i);return {date:v,open:open(v).length>0}})};
    if(op==='settings'){
       if(body){
         if(body.revision!==r.revision)fail('La configuración cambió. Volvé a cargarla.',409);
         for(const day of body.week) if(day.some(([a,b],i)=>a>=b||day.slice(0,i).some(([x,y])=>a<y&&x<b)))fail('Revisá que las franjas tengan horarios válidos y no se superpongan.',400);
         if(body.services.some(s=>s.label.trim().length<2)||new Set(body.services.map(s=>s.label.trim().toLowerCase())).size!==body.services.length)fail('Usá un nombre distinto para cada servicio.',400);
         Object.assign(r,{week:body.week,closures:body.closures,services:body.services,revision:r.revision+1});write(d);
       }
       return {...r,today:now.today,maxClosure:advance(now.today,365)};
    }
    if(op==='slots'||op==='day'){
      const service=op==='day'?block:r.services.find(s=>s.id===u.searchParams.get('service'));
      if(!service||!day)fail('Elegí un día y un servicio válidos.',400);
      return op==='slots'?{slots:booked(day,service)}:{slots:booked(day,block),isOpen:!!open(day).length,entries:rows(day)};
    }
    if(op==='book'||op==='block'){
      const service=op==='block'?block:r.services.find(s=>s.id===body.service);
      if(op==='book'&&r.revision!==body.revision)fail('Cambió la agenda. Volvé a elegir un horario.',409);
      if(!service||!day||!booked(day,service).includes(body.start))fail('Ese horario ya no está disponible. Elegí otro.',409);
      if(op==='book'&&!names.includes(body.name))fail('Elegí un nombre ficticio de la lista.',400);
      let code=null;
      if(op==='book'){do{code=rng()}while(d.entries.some(x=>x.code===code));}
      const entry={id:crypto.randomUUID(),day,start:body.start,duration:service.minutes,service:service.id,service_label:service.label,client:body.name||'',code,arrived_at:null};
      d.entries.push(entry);write(d);
      return {...entry,code:code?code.slice(0,4)+'-'+code.slice(4):null};
    }
    if(op==='check-in'){
      const code=String(body.code||'').trim().toUpperCase().replace(/[ -]/g,'');
      const x=d.entries.find(x=>x.code===code);
      if(!x)fail('No hay un turno de prueba con ese código en este navegador.',404);
      if(body.action==='arrive'){
        if(body.id!==x.id||x.arrived_at)fail('La llegada ya se registró o el turno no coincide.',409);
        x.arrived_at=new Date().toISOString();write(d);
      }
      return {entry:x};
    }
    if(op==='remove'){d.entries=d.entries.filter(x=>x.id!==body.id);write(d);return {ok:true};}
    fail('Acción no disponible en la demo.',404);
  }
  window.demoAgenda=async(path,body)=>body&&navigator.locks?navigator.locks.request(key,()=>transact(path,body)):transact(path,body);
})();
