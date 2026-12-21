'use strict';
const $=id=>document.getElementById(id), O=window.OBR,S=O.scene,I=S.items,K='io.github.killavvar-pixel.astra/stats', C='io.github.killavvar-pixel.astra/3';
const say=s=>$('msg').textContent=s, log=s=>{$('history').textContent=(new Date().toLocaleTimeString()+' '+s+'\n'+$('history').textContent).slice(0,4000);say(s)};
const check=(v,m='Некорректные данные')=>{if(!v)throw Error(m)}, safe=f=>async(...args)=>{try{await f(...args)}catch(e){say(e.message)}};
const click=(id,f)=>$(id).onclick=safe(f), same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fields={hp:['ХП сейчас',0,99999],max:['Макс. ХП',1,99999],delta:['Лечение + / урон −',-99999,99999],temp:['Временные ХП',0,99999],state:['Состояние (− убрать)'],dx:['Сдвиг X →',-500,500],dy:['Сдвиг Y ↓',-500,500],rotation:['Угол °',-360,360],scale:['Размер ×',0.05,20],opacity:['Непрозрачность %',0,100],visible:['Видимость',['Показать','Скрыть']],locked:['Блокировка',['Закрыть','Открыть']],layer:['Слой',['CHARACTER','PROP','MOUNT','MAP','ATTACHMENT','NOTE','DRAWING','TEXT']],zIndex:['Порядок Z',-99999,99999],caption:['Подпись (− убрать)']};
for(const [k,[name,a,b]] of Object.entries(fields)){
 let label=document.createElement('label'),el=document.createElement(Array.isArray(a)?'select':'input');
 label.textContent=name;el.id='f'+k;
 if(Array.isArray(a)){el.add(new Option('Сохранить',''));a.forEach(x=>el.add(new Option(x,x)))}
 else if(b!=null){el.type='number';el.min=a;el.max=b;el.step='any'}
 label.append(el);$('fields').append(label)
}
let snap,chosen=new Set(),filtered=[],points=[],source=[],undo,review,mode='local',session,epoch=0,busy=false;
function compact(t,dpi){
 const st=t.metadata?.[K]||{},text=t.text;
 return {id:t.id,name:String(t.name||'').slice(0,120),caption:String(text?.type==='RICH'?text.richText?.flatMap(p=>p.children?.map(x=>x.text)).join(' '):text?.plainText||'').slice(0,120),type:t.type,layer:t.layer,x:+(t.position.x/dpi).toFixed(2),y:+(t.position.y/dpi).toFixed(2),visible:t.visible,locked:t.locked,child:!!t.attachedTo,hp:st.hp,max:st.max,temp:st.temp,state:String(st.state||'').slice(0,64)}
}
const gm=async()=>check(await O.player.getRole()==='GM','Нужна роль GM');
async function ready(){await gm();check(await S.isReady(),'Нет сцены. Используй «Запросить доступ» с другого GM-клиента.')}
function show(data){
 clearFrame();
 if(snap&&data.rev!==snap.rev)reset();
 snap=data;targets();chosen.clear();$('work').hidden=false;
 let l=$('layer'),prev=l.value;l.replaceChildren();for(const a of new Set(['CHARACTER','Все',...data.rows.map(t=>t.layer)]))l.add(new Option(a,a));
 l.value=[...l.options].some(o=>o.value===prev)?prev:'Все';
 $('settings').textContent='Туман: '+(data.fog?'залит':'снят')+' · сетка '+Math.round(data.opacity*100)+'%';
 render()
}
async function load(){
 await ready();let e=epoch;
 let [items,dpi,fog,opacity,sel]=await Promise.all([I.getItems(),S.grid.getDpi(),S.fog.getFilled(),S.grid.getOpacity(),O.player.getSelection()]);
 check(e===epoch&&dpi>0,'Сцена сменилась');source=items;
 show({rev:crypto.randomUUID(),dpi,fog,opacity,sel:sel||[],rows:items.map((t,i)=>({...compact(t,dpi),n:i+1}))});
 say('Сцена GM · '+items.length+' объектов');
 if(session?.approved&&mode==='host'){let current=session;check((await O.party.getPlayers()).some(x=>x.connectionId===peer&&x.role==='GM')&&current===session,'Пульт недоступен');await send({kind:'view',data:snap})}
}
const picked=()=>filtered.filter(t=>chosen.has(t.id));
function render(){
 let q=$('q').value.trim().toLowerCase(),l=$('layer').value;
 filtered=snap.rows.filter(t=>(l==='Все'||l===t.layer)&&(!q||(t.name+' '+t.caption).toLowerCase().includes(q))&&(!$('blank').checked||!t.caption.trim())&&(!$('noname').checked||!t.name.trim())&&(!$('onmap').checked||t.visible));
 chosen=new Set(picked().map(t=>t.id));
 $('list').replaceChildren();for(let t of filtered){
 let row=document.createElement('label'),box=document.createElement('input'),span=document.createElement('span');
 box.type='checkbox';box.checked=chosen.has(t.id);box.onchange=()=>{box.checked?chosen.add(t.id):chosen.delete(t.id);draw()};
 span.textContent='#'+t.n+' '+(t.visible?'':'◌ ')+(t.locked?'◆ ':'')+(t.child?'↳ ':'')+(t.name||'—')+(t.caption?' / '+t.caption:'')+' · '+(t.hp??'–')+'/'+(t.max??'–')+(t.temp?' +'+t.temp:'')+' · '+t.x+', '+t.y+' '+t.state;
 row.append(box,span);$('list').append(row)
 }draw()
}
function draw(){
 mark();
 $('count').textContent=chosen.size+' из '+filtered.length;
 let c=$('map').getContext('2d');c.clearRect(0,0,800,400);points=[];if(!filtered.length)return;
 let x=filtered.map(t=>t.x),y=filtered.map(t=>t.y),a=Math.min(...x),b=Math.min(...y),w=Math.max(...x)-a,h=Math.max(...y)-b,r=Math.min(740/(w||1),340/(h||1));
 c.font='bold 18px system-ui';c.textAlign='center';
 for(let t of filtered){let u=400+(t.x-a-w/2)*r,v=200+(t.y-b-h/2)*r;points.push({u,v,id:t.id});c.fillStyle=chosen.has(t.id)?'#80edd1':t.visible?'#9eafea':'#e9b669';c.beginPath();c.arc(u,v,19,0,7);c.fill();c.fillStyle='#101928';c.fillText(t.n,u,v+6)}
}
$('map').onclick=e=>{let c=e.target,p=points.find(p=>Math.hypot(p.u-e.offsetX*800/c.clientWidth,p.v-e.offsetY*400/c.clientHeight)<20);if(p){chosen.has(p.id)?chosen.delete(p.id):chosen.add(p.id);render()}};
for(let k of ['q','layer','blank','noname','onmap'])$(k).oninput=()=>{if(snap)render()};
click('all',()=>{chosen=new Set(filtered.map(t=>t.id));render()});click('clear',()=>{chosen.clear();render()});
click('selected',()=>{for(let k of ['blank','noname','onmap'])$(k).checked=false;$('q').value='';$('layer').value='Все';chosen=new Set(snap.sel);render();say('Выделение при последнем чтении · '+chosen.size)});
function reset(){for(let k in fields)$('f'+k).value='';$('names').value='';$('label').checked=false}
click('reset',reset);
function command(op){
 let p={},names=$('names').value.trim().split('\n').map(x=>x.trim());
 if(op==='edit'){
 for(let k in fields){let v=$('f'+k).value.trim();if(v)p[k]=fields[k].length===3?Number(v):v}
 if(names[0])p.names=names;if($('label').checked)p.label=true
 }
 if(op==='opacity'){check($('grid').value!=='','Введи процент');p.value=+$('grid').value}
 return {op,p,ids:['undo','fog','opacity'].includes(op)?[]:picked().map(t=>t.id),rev:snap.rev}
}
const title={edit:'Правка',delete:'Удалить навсегда',clone:'Создать копии',select:'Выделить у GM',undo:'Отменить последнюю правку',fog:'Заливка тумана',opacity:'Видимость сетки'};
function clean(s){check(typeof s==='string'&&s.length>0&&s.length<=80&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s),'Недопустимый текст');return s}
function mutate(t,p,i,dpi){
 if(p.names)t.name=clean((p.names[i]??p.names[0]).replaceAll('{n}',i+1));
 if(p.caption||p.label){check(t.text&&['IMAGE','TEXT'].includes(t.type),'Нет текстового поля');let v=p.label?t.name:p.caption;t.text.type='PLAIN';t.text.plainText=v==='-'?'':v}
 if(['hp','max','temp','delta','state'].some(k=>k in p)){
 check(t.type==='IMAGE','Для ХП требуется изображение');let st={...t.metadata[K]};
 for(let k of ['hp','max','temp','state'])if(k in p)st[k]=p[k];
 if(st.state==='-'||st.state==='−')st.state='';
 if('delta'in p){check(Number.isInteger(st.hp)&&!('hp'in p),'Для урона задай текущие ХП отдельной правкой');let absorb=Math.min(st.temp||0,Math.max(0,-p.delta));st.temp=(st.temp||0)-absorb;st.hp=Math.max(0,Math.min(st.max??99999,st.hp+p.delta+absorb))}
 check((st.hp??0)<=(st.max??99999),'ХП выше максимума');t.metadata[K]=st
 }
 if(p.dx||p.dy){check(!t.attachedTo,'Перемещай родительский объект');t.position.x+=(p.dx||0)*dpi;t.position.y+=(p.dy||0)*dpi}
 if(p.scale){t.scale.x*=p.scale;t.scale.y*=p.scale}
 if(p.visible)t.visible=p.visible==='Показать';if(p.locked)t.locked=p.locked==='Закрыть';
 if(p.opacity!=null)t.opacity=p.opacity/100;
 for(let k of ['layer','rotation','zIndex'])if(k in p)t[k]=p[k]
}
function validate(c){
 let {op,p,ids,rev}=c;
 check(snap&&rev===snap.rev,'Снимок устарел. Обнови список.');check(Object.hasOwn(title,op)&&Array.isArray(ids)&&new Set(ids).size===ids.length);
 if(['fog','undo','opacity'].includes(op)){check(!ids.length);if(op==='opacity')check(Number.isFinite(p.value)&&p.value>=0&&p.value<=100);return []}
 check(ids.length&&ids.length<=100,'Выбери от 1 до 100 объектов');
 let rows=ids.map(id=>snap.rows.find(t=>t.id===id));check(rows.every(Boolean));
 if(op==='edit'){
 check(Object.keys(p).length,'Нет изменений');
 for(let [k,v] of Object.entries(p)){
 if(k==='names'){check(Array.isArray(v)&&(v.length===ids.length||v.length===1&&(ids.length===1||String(v[0]).includes('{n}'))),'Нужно имя на каждую строку или шаблон с {n}');v.forEach(clean);continue}
 if(k==='label'){check(v===true&&p.names&&!p.caption,'Укажи имя без отдельной подписи');continue}
 check(Object.hasOwn(fields,k));let [,a,b]=fields[k];
 if(b!=null)check(Number.isFinite(v)&&v>=a&&v<=b&&(!['hp','max','temp','delta','zIndex'].includes(k)||Number.isInteger(v)),fields[k][0]+' вне диапазона');
 else if(a)check(a.includes(v));else clean(v)
 }}
 return rows
}
function describe(c){
 let rows=validate(c),p=c.p,op=c.op;
 return [title[op]+(op==='fog'?(snap.fog?' → снять со всей сцены':' → залить всю сцену'):op==='opacity'?' → '+p.value+'%':''),
 ...Object.entries(p).filter(([k])=>Object.hasOwn(fields,k)).map(([k,v])=>fields[k][0]+' → '+v),
 ...(p.label?['Заменить подписи на карте']:[]),
 ...rows.map((t,i)=>'#'+t.n+' '+(t.name||'—')+' ('+t.x+', '+t.y+')'+(p.names?' → '+(p.names[i]??p.names[0]).replaceAll('{n}',i+1):''))].join('\n')
}
function closeReview(){review=null;$('review').hidden=true}
function preview(c,incoming=false){
 check(!review,'Заверши текущий предпросмотр');let msg=describe(c);if(c.op==='edit'&&mode!=='remote'){c.ids.forEach((id,i)=>mutate(structuredClone(source.find(t=>t.id===id)),c.p,i,snap.dpi))}
 if(c.op==='undo'&&mode!=='remote'){check(undo,'Нет доступной отмены');msg+='\n'+undo.summary}
 $('plan').textContent=msg;$('origin').textContent=incoming?'Запрос с пульта GM':mode==='remote'?'Отправить на карту GM':'Локальная команда GM';
 review={c,incoming};$('review').hidden=false;$('review').scrollIntoView()
}
async function execute(c,incoming){
 check(!busy,'Идёт запись');busy=true;let e=epoch;
 try{
 await ready();if(incoming)check((await O.party.getPlayers()).some(x=>x.connectionId===peer&&x.role==='GM'),'Пульт отключён');let rows=validate(c),{ids,op,p}=c;
 const guard=()=>check(e===epoch&&(!incoming||mode==='host'&&session?.approved),'Нет доступа');
 guard();let before=[],after=[];
 if(op==='fog'||op==='opacity'){
 let fog=op==='fog',cur=await(fog?S.fog.getFilled():S.grid.getOpacity());guard();check(cur===(fog?snap.fog:snap.opacity),'Настройки изменились');
 await(fog?S.fog.setFilled(!cur):S.grid.setOpacity(p.value/100))
 }else{
 let undoing=op==='undo';if(undoing){check(undo,'Отмена недоступна');ids=undo.after.map(t=>t.id)}
 let items=await I.getItems(),dpi=await S.grid.getDpi();guard();check(dpi===snap.dpi,'Масштаб изменился');
 before=ids.map(id=>items.find(t=>t.id===id));
 let refs=undoing?undo.after:source;
 check(before.every(t=>t&&same(t,refs.find(r=>r.id===t.id))),'Объект изменился. Обнови список.');
 if(op==='select')await O.player.select(ids,true);
 else if(op==='delete'||op==='clone'){
 check(before.every(t=>!t.locked&&!t.attachedTo&&['CHARACTER','PROP','MOUNT','NOTE','TEXT','DRAWING'].includes(t.layer))&&!items.some(t=>ids.includes(t.attachedTo)),'Только незаблокированные независимые объекты без дочерних элементов, кроме карт и тумана');
 if(op==='delete')await I.deleteItems(ids);
 else {let copies=structuredClone(before);for(let t of copies){t.id=crypto.randomUUID();t.position.x+=dpi;t.name+=' · копия';t.metadata=t.metadata[K]?{[K]:t.metadata[K]}:{}}
 await I.addItems(copies)}
 undo=null
 }else{
 after=undoing?undo.before:structuredClone(before);
 if(!undoing)after.forEach((t,i)=>mutate(t,p,i,dpi));
 let patches=after.map((t,i)=>Object.keys(t).filter(k=>!same(t[k],before[i][k])));
 check(patches.some(a=>a.length),'Значения уже совпадают');
 guard();await I.updateItems(before,drafts=>{drafts.forEach((t,i)=>{for(let k of patches[i])t[k]=structuredClone(after[i][k])})});
 undo=null;let saved=await I.getItems(ids);guard();
 check(after.every((t,i)=>{let r=saved.find(x=>x.id===t.id);return r&&patches[i].every(k=>same(t[k],r[k]))}),'Запись отправлена, проверка не совпала. Обнови список.');
 if(!undoing)undo={before,after,summary:describe(c)}
 }}
 guard();let msg=title[op]+' · '+ids.length;log(msg);reset();await load();say(msg+' · список обновлён');if(incoming)await send({kind:'info',msg})
 }finally{busy=false}
}
for(let k in title)click(k,()=>preview(command(k)));
click('cancel',async()=>{let r=review;closeReview();if(r?.incoming)await send({kind:'info',msg:'GM отклонил команду'})});
click('apply',async()=>{let r=review;closeReview();if(mode==='remote'){await send({kind:'cmd',c:r.c});say('Запрос отправлен. Жду ответа GM.')}else await execute(r.c,r.incoming)});
click('refresh',async()=>{check(!review,'Заверши предпросмотр');if(mode==='remote')await send({kind:'read'});else await load()});
const enc=new TextEncoder(),sub=crypto.subtle,b64=a=>btoa(Array.from(new Uint8Array(a),n=>String.fromCharCode(n)).join('')),un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let keys,peer,parts=new Map(),timer;
function disconnect(){
 clearFrame();
 epoch++;clearTimeout(timer);session=keys=peer=undo=snap=null;source=[];parts.clear();closeReview();reset();chosen.clear();mode='local';
 $('accept').hidden=$('trustbox').hidden=$('work').hidden=true;$('trust').checked=false;$('pair').textContent='Только локальное управление';$('history').textContent='';$('list').replaceChildren();say('Пульт отключён. Обнови сцену.')
}
click('stop',async()=>{disconnect();await load()});
const raw=data=>O.broadcast.sendMessage(C,data,{destination:'REMOTE'});
async function start(role){
 check(!busy,'Дождись завершения записи');await gm();if(role==='host')await ready();disconnect();mode=role;let e=epoch;
 let k=await sub.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);
 let pub=b64(await sub.exportKey('raw',k.publicKey));if(e!==epoch)return;keys={k,pub};
 timer=setTimeout(disconnect,30*60*1000);$('link').open=true;
 if(role==='host'){$('pair').textContent='Жду запрос от пульта GM';await load()}
 else{$('pair').textContent='Жду ответ мастера';say('Пульт · подключение');await raw({kind:'hello',pub})}
}
click('host',()=>start('host'));click('remote',()=>start('remote'));
async function pair(event){
 let {data:d,connectionId:id}=event,e=epoch;
 if(!id||!keys||session||typeof d.pub!=='string'||d.pub.length>100)return;
 if(!(mode==='host'&&d.kind==='hello'||mode==='remote'&&d.kind==='reply'&&d.to===keys.pub))return;
 let player=(await O.party.getPlayers()).find(x=>x.connectionId===id&&x.role==='GM');if(!player)return;
 let other=await sub.importKey('raw',un(d.pub),{name:'ECDH',namedCurve:'P-256'},false,[]);
 let key=await sub.deriveKey({name:'ECDH',public:other},keys.k.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 let digest=await sub.digest('SHA-256',enc.encode([keys.pub,d.pub].sort().join('|')));
 let code=Array.from(new Uint8Array(digest).slice(0,6),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
 if(e!==epoch||session)return;peer=id;session={key,seen:new Set(),approved:false,code};
 $('pair').textContent='Код пары '+code+' · '+player.name;$('link').open=true;
 if(mode==='host'){$('accept').hidden=false;await raw({kind:'reply',pub:keys.pub,to:d.pub})}
 else say('Передай GM код для сверки')
}
click('accept',async()=>{check(mode==='host'&&session);await ready();session.approved=true;$('accept').hidden=true;$('trustbox').hidden=false;await load()});
async function send(obj){
 const a=session;check(a?.approved,'Нет связи с GM');let iv=crypto.getRandomValues(new Uint8Array(12)),bytes=enc.encode(JSON.stringify(obj));
 check(bytes.length<1500000,'Слишком большая сцена для передачи');
 let body=b64(await sub.encrypt({name:'AES-GCM',iv},a.key,bytes)),chunks=body.match(/.{1,5500}/g);
 for(let i=0;i<chunks.length;i++){check(a===session,'Связь закрыта');await raw({kind:'packet',iv:b64(iv),i,n:chunks.length,s:chunks[i]})}
}
async function receive(event){
 let d=event.data;if(!d||mode==='local')return;
 if(d.kind!=='packet')return pair(event);
 let a=session;if(!a||event.connectionId!==peer||a.seen.has(d.iv)||mode==='host'&&!a.approved)return;
 if(typeof d.iv!=='string'||d.iv.length!==16||!Number.isInteger(d.n)||d.n<1||d.n>370||!Number.isInteger(d.i)||d.i<0||d.i>=d.n||typeof d.s!=='string'||d.s.length>5500)return;
 if(!parts.has(d.iv)){if(parts.size>=6)parts.delete(parts.keys().next().value);parts.set(d.iv,new Map())}
 let m=parts.get(d.iv);m.set(d.i,d.s);if(m.size!==d.n)return;parts.delete(d.iv);a.seen.add(d.iv);
 let obj=JSON.parse(new TextDecoder().decode(await sub.decrypt({name:'AES-GCM',iv:un(d.iv)},a.key,un(Array.from({length:d.n},(_,i)=>m.get(i)).join('')))));
 await gm();if(a!==session)return;
 if(mode==='remote'){
 if(obj.kind==='image'){await display(obj);return}
 if(obj.kind==='view'){a.approved=true;closeReview();show(obj.data);say('Пульт GM · получено объектов: '+snap.rows.length)}
 if(obj.kind==='info'){log(obj.msg);if(!frame)$('note').textContent=obj.msg}return
 }
 try{
 check((await O.party.getPlayers()).some(x=>x.connectionId===peer&&x.role==='GM'),'Пульт потерял права GM');
 check(a===session&&!busy&&!review,'GM занят');
 if(obj.kind==='look')await paint(obj,true);
 if(obj.kind==='read')await load();
 if(obj.kind==='cmd'){
 let c=obj.c,rows=validate(c);
 if($('trust').checked&&c.op==='edit'&&Object.keys(c.p).every(k=>['hp','max','delta','temp','state','names','dx','dy'].includes(k))&&rows.every(t=>t.layer==='CHARACTER'&&!t.locked&&!t.child))await execute(c,true);
 else preview(c,true)
 }
 }catch(e){say(e.message);if(session===a)await send({kind:'info',msg:e.message})}
}
click('numberPick',()=>{
 let ids=$('numbers').value.trim().split(/[,\s]+/).map(Number);
 check(ids.length&&ids.every(n=>filtered.some(t=>t.n===n)),'Номер отсутствует в текущем списке');
 chosen=new Set(filtered.filter(t=>ids.includes(t.n)).map(t=>t.id));render()
});
// Visual GM view. Asset URLs stay on the scene owner’s client.
const cultures={
'Люди':'Гаррет Эвелин Лотар Ингрид Роланд Люсиль Альрик Мира Гален Клара',
'Эльфы':'Элиран Лиарэль Эйлар Нимель Аэрин Ильвэ Тэлион Майрэ Вэйлин Саэна',
'Дроу':'Заррин Велисса Драэв Миррин Шаэр Нэлис Риззин Ивра Тальрис Ксинна',
'Тифлинги':'Зевран Нейрис Каэл Вейра Азарион Лилвет Реннар Сайра Мальрик Иштара',
'Дварфы':'Брунар Хильда Дорик Грета Торвин Ингва Барун Руна Фарин Дагна',
'Орки':'Гаррок Шара Урган Марга Краг Друна Торг Арга Каш Рагна',
'Гоблины':'Зик Рикса Грак Тикки Клёпка Гизз Шмыг Виска Крючок Фикс',
'Драконорождённые':'Рашкан Киаракс Дракар Сарис Аршан Везра Криван Ашаар Гаррон Риаза',
'Полурослики':'Финн Рози Пип Лили Берт Марла Тоби Тильда Перри Нелли',
'Прозвища':'Шрам Сойка Щепка Ворон Тень Ясень Клык Молчун Искра Сова',
'Свой список':''
};
for(let k in cultures)$('culture').add(new Option(k,k));
click('tie',()=>{
 check(chosen.size,'Выбери персонажей');let pool=cultures[$('culture').value];
 let names=pool?pool.split(' '):$('names').value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
 check(names.length,'Введи имена через запятую или по строкам');
 names=[...new Set(names)];for(let i=names.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[names[i],names[j]]=[names[j],names[i]]}
 $('names').value=picked().map((_,i)=>names[i%names.length]+(i>=names.length?' '+(1+Math.floor(i/names.length)):'')).join('\n')
});
let frame=null,pageNo=0,wanted='',painting=false;
const pic=$('picture'),ctx=pic.getContext('2d'),N=12;
function clearFrame(){frame=null;wanted='';pic.hidden=true;ctx.clearRect(0,0,pic.width,pic.height);$('note').textContent='Выбери карту или портреты.';$('picked').textContent='';$('gesture').selectedIndex=0}
function targets(){
 const t=$('target'),prev=t.value;t.replaceChildren(new Option('Область экрана GM','camera'),new Option('Вокруг выбранных','focus'));
 for(let x of snap.rows.filter(t=>t.layer==='MAP'&&t.type==='IMAGE'))t.add(new Option('#'+x.n+' '+x.name.slice(0,44),x.id));
 if([...t.options].some(o=>o.value===prev))t.value=prev;
 pageNo=0
}
function mark(){
 let rows=picked();$('picked').textContent=rows.length?'Выбраны: '+rows.map(t=>'#'+t.n+' '+(t.caption||t.name||'—')).join(', '):'Нет выбора';
 if(!frame)return;ctx.drawImage(frame.img,0,0);
 for(let hit of frame.hits){
 let {x,y,w,h,id}=hit;let t=snap.rows.find(t=>t.id===id);if(!t)continue;
 let active=chosen.has(id);
 ctx.lineWidth=active?6:3;ctx.strokeStyle=active?'#60ffbd':'#ffa451';ctx.setLineDash(t.visible?[]:[7,5]);
 if(active||!t.visible)ctx.strokeRect(x-w/2,y-h/2,w,h);
 ctx.setLineDash([]);ctx.font='bold 19px system-ui';ctx.textAlign='center';
 let by=Math.max(21,Math.min(713,y+h/2+15)),bx=Math.max(26,Math.min(934,x));
 ctx.fillStyle=active?'#72f6bb':'#0d1525ec';ctx.fillRect(bx-25,by-18,50,23);ctx.fillStyle=active?'#101820':'white';ctx.fillText(t.n,bx,by,48)
 }}
async function display(o){
 if(!snap||o.rev!==snap.rev||o.ticket!==wanted)return;
 let img=new Image();img.src=o.src;await img.decode();
 if(o.ticket!==wanted||o.rev!==snap?.rev)return;frame={...o,img};pic.hidden=false;mark();$('note').textContent=o.note; say('Визуальный снимок получен')
}
async function look(kind,extra={}){
 check(snap&&!review,'Заверши текущую правку');
 let req={kind:'look',rev:snap.rev,ticket:crypto.randomUUID(),view:kind,...extra};
 frame=null;pic.hidden=true;wanted=req.ticket;$('note').textContent='Загружаю…';if(mode==='remote')await send(req);else await paint(req,false)
}
click('see',()=>{
 let id=$('target').value;
 if(id==='camera')return look('camera');
 if(id==='focus'){check(chosen.size,'Выбери объекты');return look('focus',{ids:picked().map(t=>t.id).slice(0,100)})}
 return look('map',{id})
});
function gallery(page){
 let rows=filtered.filter(t=>t.type==='IMAGE');check(rows.length,'В списке нет изображений');
 pageNo=Math.max(0,Math.min(Math.ceil(rows.length/N)-1,page));
 return look('portraits',{ids:rows.slice(pageNo*N,pageNo*N+N).map(t=>t.id),page:pageNo+1,total:Math.ceil(rows.length/N)})
}
click('gallery',()=>gallery(0));click('next',()=>gallery(pageNo+1));click('back',()=>gallery(pageNo-1));
function zoom(f,x=480,y=360){
 let a=frame?.area;check(a,'Открой участок карты');return look('area',{area:{x:a.x+(x-480)*a.w/960,y:a.y+(y-360)*a.w/960,w:a.w*f}})
}
click('plus',()=>zoom(.5));click('minus',()=>zoom(2));click('unpick',()=>{chosen.clear();render()});
click('toEdit',()=>$('names').scrollIntoView({block:'center'}));
pic.onclick=safe(async e=>{
 let x=e.offsetX*960/pic.clientWidth,y=e.offsetY*720/pic.clientHeight,m=$('gesture').selectedIndex;
 check(frame&&frame.rev===snap.rev&&frame.ticket===wanted,'Обнови изображение');
 if(m===1)return zoom(1,x,y);
 if(m===2){
 let a=frame.area,t=picked()[0];check(a&&chosen.size===1&&t.type==='IMAGE'&&t.layer==='CHARACTER'&&!t.child&&!t.locked,'Нужен один свободный персонаж и карта');
 let c=command('select');c.op='edit';c.p={dx:+((a.x+(x-480)*a.w/960)/snap.dpi-t.x).toFixed(2),dy:+((a.y+(y-360)*a.w/960)/snap.dpi-t.y).toFixed(2)};
 $('gesture').selectedIndex=0;return preview(c)
 }
 let hit=frame.hits.filter(h=>Math.abs(h.x-x)<=Math.max(13,h.w/2)&&Math.abs(h.y-y)<=Math.max(13,h.h/2)).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
 check(hit,'Здесь нет доступного токена. Приблизь область.');
 if(!filtered.some(t=>t.id===hit.id)){$('layer').value='Все';$('q').value='';for(let k of ['blank','noname','onmap'])$(k).checked=false}
 chosen.has(hit.id)?chosen.delete(hit.id):chosen.add(hit.id);render()
});
function areaFor(list){
 check(list.length,'Нет объектов');let left=Math.min(...list.map(r=>r.x-r.w/2)),right=Math.max(...list.map(r=>r.x+r.w/2)),top=Math.min(...list.map(r=>r.y-r.h/2)),bottom=Math.max(...list.map(r=>r.y+r.h/2));
 return {x:(left+right)/2,y:(top+bottom)/2,w:Math.max(right-left,(bottom-top)*4/3)*1.04}
}
function geometry(t,dpi){
 let d=dpi/(t.grid?.dpi||dpi),w=t.image.width*d*t.scale.x,h=t.image.height*d*t.scale.y,rad=t.rotation*Math.PI/180;
 let dx=w/2-(t.grid?.offset?.x??t.image.width/2)*d*t.scale.x,dy=h/2-(t.grid?.offset?.y??t.image.height/2)*d*t.scale.y;
 return {t,x:t.position.x+dx*Math.cos(rad)-dy*Math.sin(rad),y:t.position.y+dx*Math.sin(rad)+dy*Math.cos(rad),w:Math.abs(w),h:Math.abs(h),rad}
}
async function getArt(t){
 let url=new URL(t.image.url);check(url.protocol==='https:'&&!url.username&&!url.password);
 let art=new Image();art.crossOrigin='anonymous';art.referrerPolicy='no-referrer';
 return new Promise((ok,bad)=>{let timer=setTimeout(()=>{art.src='';bad(Error('timeout'))},9000);
 art.onload=()=>{clearTimeout(timer);ok(art)};art.onerror=()=>{clearTimeout(timer);bad(Error('image'))};art.src=url.href})
}
async function paint(req,remote){
 check(!painting,'Предыдущий снимок ещё готовится');painting=true;
 let a=session,ref=snap,e=epoch;
 function guard(){check(e===epoch&&snap===ref&&req.rev===ref?.rev&&(!remote||session===a&&a?.approved),'Снимок устарел. Обнови список.')}
 try{
 await ready();guard();let dpi=ref.dpi,items=source.filter(t=>t.type==='IMAGE'&&t.image).map(t=>geometry(t,dpi));
 if(req.view!=='portraits'){
 // Use Owlbear world centres, including offset pivots and attachments.
 for(let j=0;j<items.length;j+=6){
 guard();await Promise.all(items.slice(j,j+6).map(async r=>{
 try{let b=await I.getItemBounds([r.t.id]);if(Number.isFinite(b?.center?.x)&&Number.isFinite(b?.center?.y)){r.x=b.center.x;r.y=b.center.y}}catch{}
 }))
 }
 }
 let focus=(req.ids||[]).slice(0,100).map(id=>items.find(r=>r.t.id===id)).filter(Boolean);
 const portraits=req.view==='portraits';let area=null;
 if(portraits){check(focus.length&&focus.length<=N);items=focus}
 else{
 if(req.view==='camera'){
 let V=O.viewport,w=await V.getWidth(),h=await V.getHeight(),z=await V.getScale(),p=await V.inverseTransformPoint({x:w/2,y:h/2});area={x:p.x,y:p.y,w:Math.max(w,h*4/3)/z}
 }else if(req.view==='focus'){area=areaFor(focus);area.w=Math.max(area.w+3*dpi,8*dpi)}
 else if(req.view==='area')area=req.area;
 else if(req.view==='map'){
 let m=items.find(r=>r.t.id===req.id&&r.t.layer==='MAP');check(m,'Нет такой карты');
 
 area=areaFor([{...m,w:Math.abs(m.w*Math.cos(m.rad))+Math.abs(m.h*Math.sin(m.rad)),h:Math.abs(m.h*Math.cos(m.rad))+Math.abs(m.w*Math.sin(m.rad))}])
 }
 check(area&&[area.x,area.y,area.w].every(Number.isFinite)&&area.w>0,'Не удалось определить область. Выбери карту.');
 area.w=Math.max(2*dpi,Math.min(10000*dpi,area.w));
 const layers=['MAP','DRAWING','PROP','MOUNT','CHARACTER','ATTACHMENT','NOTE','TEXT'];
 items=items.filter(r=>layers.includes(r.t.layer)&&Math.abs(r.x-area.x)<area.w/2+Math.hypot(r.w,r.h)/2&&Math.abs(r.y-area.y)<area.w*3/8+Math.hypot(r.w,r.h)/2)
 .sort((a,b)=>layers.indexOf(a.t.layer)-layers.indexOf(b.t.layer)||a.t.zIndex-b.t.zIndex);
 }
 guard();let out=document.createElement('canvas');out.width=960;out.height=720;let c=out.getContext('2d');c.fillStyle='#101725';c.fillRect(0,0,960,720);
 let hits=[],missing=0,cache=new Map(),scale=area?960/area.w:1;
 for(let [i,r] of items.entries()){
 guard();let t=r.t,x=portraits?120+i%4*240:480+(r.x-area.x)*scale,y=portraits?107+Math.floor(i/4)*240:360+(r.y-area.y)*scale;
 let k=portraits?196/Math.max(t.image.width,t.image.height):scale,w=portraits?t.image.width*k:r.w*k,h=portraits?t.image.height*k:r.h*k;
 if(!portraits&&(x+w+h<0||y+w+h<0||x-w-h>960||y-w-h>720))continue;
 if(!portraits&&t.layer==='MAP'&&req.view==='map'&&t.id!==req.id)continue;
 c.save();c.translate(x,y);
 try{
 let img=cache.get(t.image.url);if(!img){img=await getArt(t);if(t.image.width*t.image.height<2000000&&cache.size<24)cache.set(t.image.url,img)}
 if(!portraits){c.rotate(r.rad);c.scale(Math.sign(t.scale.x),Math.sign(t.scale.y));c.globalAlpha=Math.max(.3,t.opacity??1)}
 c.drawImage(img,-w/2,-h/2,w,h)
 }catch{missing++;c.fillStyle='#fa916d';c.font='bold 25px sans-serif';c.fillText('×',-8,7)}
 c.restore();
 if(portraits||t.layer!=='MAP'&&x>=0&&x<=960&&y>=0&&y<=720)hits.push({x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h),id:t.id})
 }
 guard();let src;for(let q of [.84,.68,.48,.3]){src=out.toDataURL('image/webp',q);if(src.length<220000)break}
 let note=(portraits?'Портреты '+req.page+' / '+req.total:'Ширина '+(area.w/dpi).toFixed(1)+' кл.')+' · объектов для выбора '+hits.length+' · не загружено '+missing;
 let result={kind:'image',rev:ref.rev,ticket:req.ticket,area,hits,src,note};
 if(remote){await gm();check((await O.party.getPlayers()).some(p=>p.connectionId===peer&&p.role==='GM'),'Пульт отключён');guard();await send(result)}
 else await display(result)
 }finally{painting=false}
}

if(!O.isAvailable)say('Открой ASTRA • GM в Owlbear Rodeo. Версия 0.3.0.');
else O.onReady(safe(async()=>{
 await gm();O.broadcast.onMessage(C,safe(receive));S.onReadyChange(()=>{if(mode!=='remote')disconnect()});
 O.player.onChange(p=>{if(p.role!=='GM')disconnect()});
 $('link').open=true; if(await S.isReady())await load();else{$('link').open=true;say('Карта недоступна. Запроси доступ к GM с открытой сценой.')}
}));
