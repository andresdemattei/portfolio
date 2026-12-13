export const PRODUCTS=[{id:'shampoo',name:'Shampoo neutro',cat:'Exterior',price:8900,size:'500 ml',tone:'blue'},{id:'cera',name:'Cera rápida',cat:'Exterior',price:12600,size:'500 ml',tone:'orange'},{id:'limpiador',name:'Limpiador interior',cat:'Interior',price:9600,size:'500 ml',tone:'green'},{id:'protector',name:'Protector de plásticos',cat:'Interior',price:11400,size:'250 ml',tone:'purple'}];
export const SEED=[{id:101,name:'Mateo Demo',paid:true},{id:102,name:'Valentina Demo',paid:false},{id:103,name:'Sofía Demo',paid:true}];
export const filterProducts=cat=>PRODUCTS.filter(p=>cat==='Todos'||p.cat===cat);
export function cartChange(cart,id,delta){if(!PRODUCTS.some(p=>p.id===id))return cart;const quantity=Math.max(0,Math.min(99,(cart[id]||0)+delta));const n={...cart};if(quantity)n[id]=quantity;else delete n[id];return n}
export function cartSum(cart){return PRODUCTS.reduce((a,p)=>({qty:a.qty+(cart[p.id]||0),total:a.total+(cart[p.id]||0)*p.price}),{qty:0,total:0})}
export const localDay=(d=new Date())=>[d.getFullYear(),(d.getMonth()+1).toString().padStart(2,'0'),d.getDate().toString().padStart(2,'0')].join('-');
export function gymEntry(data,id,date=new Date()){const m=data.members.find(x=>x.id===id);if(!m)return {data,code:'missing'};if(!m.paid)return {data,code:'due'};const day=localDay(date);if(data.log.some(x=>x.id===id&&x.day===day))return {data,code:'duplicate'};return {data:{...data,log:[{id,day,at:date.toISOString()},...data.log]},code:'ok'}}
export function gymMember(data,name){const clean=name.trim().replace(/\s+/g,' ');if(clean.length<2||clean.length>48)return data;return {...data,members:[...data.members,{id:Math.max(100,...data.members.map(x=>x.id))+1,name:clean,paid:false}]}}
const tidy=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const money=new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0});
const read=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
const save=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data))}catch{}};
const init=()=>({members:SEED.map(x=>({...x})),log:[]});
function main(){
 const $=id=>document.getElementById(id);
 const e=(tag,s,cls)=>{const el=document.createElement(tag);if(s!==undefined)el.textContent=s;if(cls)el.className=cls;return el};
 const button=(label,fn,cls,name)=>{const b=e('button',label,cls);b.type='button';if(name)b.setAttribute('aria-label',name);b.addEventListener('click',fn);return b};
 if ($('catalog')) {
 const key='adc-shop-v2';let cart=read(key,{}),cat='Todos',order=0;
 cart=Object.fromEntries(PRODUCTS.filter(p=>Number.isInteger(cart?.[p.id])&&cart[p.id]>0&&cart[p.id]<=99).map(p=>[p.id,cart[p.id]]));
 function drawCatalog(){const items=filterProducts(cat).map(p=>{const li=e('li',undefined,'product');const art=e('div',undefined,'product-art '+p.tone);art.setAttribute('aria-hidden','true');const bottle=e('i');bottle.append(e('b','BG'));art.append(bottle);const spec=e('div',undefined,'product-spec');spec.append(e('span',p.cat+' · '+p.size,'meta'),e('strong',p.name),e('span',money.format(p.price),'price'),button('Agregar',()=>change(p,1),undefined,'Agregar '+p.name));li.append(art,spec);return li});$('catalog').replaceChildren(...items)}
 function change(p,delta,focus=false){cart=cartChange(cart,p.id,delta);save(key,cart);drawCart(focus?p.id:null,delta);$('store-status').textContent=delta>0?p.name+' agregado al carrito.':p.name+': cantidad actualizada.'}
 function drawCart(focus,delta){const stat=cartSum(cart);$('empty-cart').hidden=stat.qty!==0;$('cart-count').textContent=stat.qty+' '+(stat.qty===1?'producto':'productos');$('total').textContent='Total: '+money.format(stat.total);$('checkout').disabled=stat.qty===0;let focused;
 $('cart-list').replaceChildren(...PRODUCTS.filter(p=>cart[p.id]).map(p=>{const li=e('li'),labels=e('div'),controls=e('div',undefined,'quantity');labels.append(e('strong',p.name),e('span',money.format(p.price*cart[p.id]),'meta'));const minus=button('−',()=>change(p,-1,true),'quiet','Quitar una unidad de '+p.name),plus=button('+',()=>change(p,1,true),'quiet','Sumar una unidad de '+p.name);plus.disabled=cart[p.id]>=99;if(p.id===focus)focused=delta>0&&!plus.disabled?plus:minus;controls.append(minus,e('span',String(cart[p.id])),plus);li.append(labels,controls);return li}));if(focus)(focused||$('checkout').disabled&&document.querySelector('.product button')||$('checkout'))?.focus()}
 document.querySelectorAll('[data-cat]').forEach(b=>b.addEventListener('click',()=>{cat=b.dataset.cat;document.querySelectorAll('[data-cat]').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));drawCatalog()}));
 $('checkout').addEventListener('click',()=>{const stat=cartSum(cart);if(!stat.qty)return;order++;cart={};save(key,cart);drawCart();$('store-status').textContent='Pedido de prueba #'+order+' confirmado por '+money.format(stat.total)+'. No se realizó ningún cobro.';document.querySelector('.product button')?.focus()});drawCatalog();drawCart();
 }
 if ($('members')) {
 const gkey='adc-gym-v2';let gym=read(gkey,init());if(!Array.isArray(gym?.members)||!Array.isArray(gym?.log))gym=init();
 const msg=s=>{$('gym-status').textContent=s};
 function commit(data){gym=data;save(gkey,gym)}
 function drawGym(focus){const day=localDay(),query=tidy($('query').value);$('member-count').textContent=gym.members.length;$('due-count').textContent=gym.members.filter(m=>!m.paid).length;$('today-count').textContent=gym.log.filter(x=>x.day===day).length;
 const visible=gym.members.filter(m=>!query||tidy(m.name).includes(query)||String(m.id).includes(query.replace(/^#/,'')));let focused;const rows=visible.map(m=>{const li=e('li',undefined,'member'),label=e('div',undefined,'member-label'),ops=e('div',undefined,'member-ops');label.append(e('strong',m.name),e('span','#'+m.id,'meta'),e('span',m.paid?'Cuota al día':'Cuota vencida',m.paid?'badge ok':'badge due'));const ing=button('Registrar ingreso',()=>{const result=gymEntry(gym,m.id);commit(result.data);drawGym(m.id+'in');if(result.code==='due')msg('Ingreso bloqueado: '+m.name+' tiene la cuota vencida.');else if(result.code==='duplicate')msg(m.name+' ya registró un ingreso hoy.');else if(result.code==='ok')msg('Ingreso registrado para '+m.name+'.')},undefined,'Registrar ingreso de '+m.name);
 const pay=button(m.paid?'Marcar vencida':'Marcar al día',()=>{commit({...gym,members:gym.members.map(x=>x.id===m.id?{...x,paid:!x.paid}:x)});drawGym(m.id+'pay');msg('Cuota actualizada para '+m.name+'.')},'quiet',(m.paid?'Marcar vencida la cuota de ':'Marcar al día la cuota de ')+m.name);if(focus===m.id+'in')focused=ing;if(focus===m.id+'pay')focused=pay;ops.append(ing,pay);li.append(label,ops);return li});
 $('members').replaceChildren(...(rows.length?rows:[e('li','No hay socios que coincidan con la búsqueda.','status')]));
 const clock=new Intl.DateTimeFormat('es-AR',{dateStyle:'short',timeStyle:'short'});
 $('attendance-log').replaceChildren(...(gym.log.length?gym.log.map(l=>{const name=gym.members.find(m=>m.id===l.id)?.name??'Socio';return e('li',name+' · '+clock.format(new Date(l.at)))}):[e('li','Sin asistencias registradas.')]));
 focused?.focus()}
 $('member-filter').addEventListener('submit',ev=>ev.preventDefault());$('query').addEventListener('input',()=>drawGym());$('member-form').addEventListener('submit',ev=>{ev.preventDefault();const input=$('member-name'),next=gymMember(gym,input.value);if(next===gym){msg('Ingresá un nombre ficticio de entre 2 y 48 caracteres.');return}commit(next);const member=gym.members.at(-1);input.value='';$('query').value=member.id;drawGym();msg('Socio de prueba creado: '+member.name+' (#'+member.id+').')});
 $('gym-reset').addEventListener('click',()=>{commit(init());$('query').value='';drawGym();msg('Datos de prueba restaurados.')});drawGym()
 }
}
if(typeof document!=='undefined')main();

