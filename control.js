'use strict';
const $=id=>document.getElementById(id), O=window.OBR,S=O.scene,I=S.items,K='io.github.killavvar-pixel.astra/stats', C='io.github.killavvar-pixel.astra/4';
const say=s=>$('msg').textContent=s, log=s=>{$('history').textContent=(new Date().toLocaleTimeString()+' '+s+'\n'+$('history').textContent).slice(0,4000);say(s)};
const check=(v,m='Некорректные данные')=>{if(!v)throw Error(m)}, safe=f=>async(...args)=>{try{await f(...args)}catch(e){say(errorText(e))}};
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
 const interrupted=!!active; clearFrame();
 if(interrupted){$('note').textContent='Список изменился. Выбери кадр заново.';trace($('note').textContent)}
 if(snap&&data.rev!==snap.rev)reset();
 snap=data;targets();chosen.clear();$('work').hidden=false;
 let l=$('layer'),prev=l.value;l.replaceChildren();for(const a of new Set(['CHARACTER','Все',...data.rows.map(t=>t.layer)]))l.add(new Option(a,a));
 l.value=[...l.options].some(o=>o.value===prev)?prev:'Все';
 $('settings').textContent='Туман: '+(data.fog?'залит':'снят')+' · сетка '+Math.round(data.opacity*100)+'%';
 render()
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
 const guard=()=>check(e===epoch&&(!incoming||mode==='host'&&session?.approved)&&snap?.rev===c.rev,'Нет доступа или снимок уже изменился.');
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
// Protocol 4: all scene and application payloads are encrypted.
// Only pairing, packet numbers, receipts and gap reports travel as control messages.
const VERSION='0.4.0', CHUNK=7800, MAX_PARTS=270;
const enc=new TextEncoder(), sub=crypto.subtle;
function b64(buf){
 const bytes=buf instanceof Uint8Array?buf:new Uint8Array(buf);
 let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s)
}
const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function bounded(p,ms,msg){
 let timerId;
 return Promise.race([Promise.resolve(p),new Promise((_,reject)=>{
  timerId=setTimeout(()=>reject(Error(msg)),ms)
 })]).finally(()=>clearTimeout(timerId))
}
let keys,peer,timer,joinTimer,joinAttempts=0,parts=new Map(),outbound=new Map();
let syncTimer,pingTimer,clock=0,pingRequest=null,readRequest=null;
const canZip=typeof CompressionStream==='function'&&typeof DecompressionStream==='function'&&typeof Blob==='function'&&typeof Response==='function';
let metrics={tx:0,rx:0,retry:0,lost:0};
function stats(){
 $('counts').textContent='Фрагменты  ↑ '+metrics.tx+'   ↓ '+metrics.rx+'   Повторы '+metrics.retry+'   Тайм-ауты '+metrics.lost
}
function trace(msg){
 const line=new Date().toLocaleTimeString()+'  '+msg;
 $('trace').textContent=(line+'\n'+$('trace').textContent).slice(0,2800)
}
function errorText(e){
 let s=typeof e==='string'?e:e?.message;
 return typeof s==='string'&&s.trim()?s.replace(/(?:https?|data|blob):\S+/gi,'[адрес скрыт]').slice(0,210):'Ошибка SDK без описания. Проверь связь и открой журнал.'
}
function dropPartial(iv){
 const p=parts.get(iv);if(!p)return;
 clearTimeout(p.gap);clearTimeout(p.expire);parts.delete(iv)
}
function disconnect(){
 clearTimeout(timer);clearTimeout(joinTimer);clearTimeout(syncTimer);clearTimeout(pingTimer);
 for(let k of parts.keys())dropPartial(k);
 for(let work of outbound.values())work.finish(Error('Сеанс закрыт'));
 pingRequest=readRequest=null;joinAttempts=0;$('health').textContent='';
 epoch++;session=keys=peer=undo=snap=null;source=[];mode='local';clock=0;
 clearFrame();closeReview();reset();chosen.clear();filtered=[];points=[];
 $('accept').hidden=$('trustbox').hidden=$('work').hidden=$('push').hidden=true;
 $('accept').disabled=false;$('trust').checked=false;$('pair').textContent='Только локальное управление';
 $('history').textContent=$('plan').textContent=$('trace').textContent=$('wire').textContent='';
 $('list').replaceChildren();$('target').replaceChildren();$('map').getContext('2d').clearRect(0,0,800,400);
 metrics={tx:0,rx:0,retry:0,lost:0};stats();say('Пульт отключён.')
}
const raw=d=>bounded(O.broadcast.sendMessage(C,d,{destination:'REMOTE'}),4000,'Owlbear не подтвердил отправку');
const playerAt=async id=>(await bounded(O.party.getPlayers(),4000,'Нет ответа от списка игроков')).find(x=>x.connectionId===id&&x.role==='GM');
async function verifyPeer(a){
 const id=peer;await bounded(gm(),4000,'Нет ответа о роли GM');
 check(a&&a===session&&await playerAt(id)&&a===session,'Второй GM недоступен. Повтори сопряжение.')
}
click('stop',async()=>{
 const local=mode!=='remote',a=session;
 disconnect();
 if(a?.approved)void notifyClose(a).catch(()=>{});
 if(local&&await S.isReady()&&!reading)await load()
});
function handshake(kind,to){return {kind,version:VERSION,pub:keys.pub,zip:canZip,...(to?{to}:{})}}
async function knock(){
 const current=keys;
 if(!current||session||mode!=='remote')return;
 clearTimeout(joinTimer);joinAttempts++;
 $('pair').textContent='Жду ответ мастера · попытка '+joinAttempts+' из 5';
 trace('Пульт → запрос '+joinAttempts);
 try{await raw(handshake('hello'))}catch(e){if(current===keys)trace(errorText(e))}
 if(current!==keys||session)return;
 joinTimer=setTimeout(()=>{
  if(current!==keys||session)return;
  if(joinAttempts<5)void knock();
  else{$('pair').textContent='Нет ответа. Проверь версию 0.4.0 и открытый приём у GM. Нажми «Запросить доступ» для повтора.';say('Соединение не установлено.')}
 },3200)
}
async function start(role){
 check(!busy,'Дождись завершения записи');await gm();if(role==='host')await ready();
 if(mode===role&&keys){
  if(session){say('Пара уже создана. Для смены пары нажми «Отключить».');return}
  if(role==='remote'){joinAttempts=0;return knock()}
  say('Приём уже открыт. Попроси второй GM-клиент повторить запрос.');return
 }
 if(session)throw Error('Сначала отключи текущую пару.');
 disconnect();mode=role;let e=epoch;
 let k=await sub.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);
 let pub=b64(await sub.exportKey('raw',k.publicKey));if(e!==epoch)return;keys={k,pub};
 timer=setTimeout(()=>{disconnect();say('30 минут истекли. Подключись заново.')},1800000);
 $('link').open=true;
 if(role==='host'){
  $('pair').textContent='Жду запрос от пульта GM';trace('Приём открыт · '+VERSION);
  if(!snap)await load()
 }else{say('Подключение пульта');await knock()}
}
click('host',()=>start('host'));click('remote',()=>start('remote'));
async function pair({data:d,connectionId:id}){
 const e=epoch,local=keys;
 if(!id||!local||typeof d.pub!=='string'||d.pub.length!==88)return;
 if(!(mode==='host'&&d.kind==='hello'||mode==='remote'&&d.kind==='reply'&&d.to===local.pub))return;
 if(d.version!==VERSION){say('Версии ASTRA различаются. Обнови оба клиента.');return}
 let player=await playerAt(id);if(!player||e!==epoch)return;
 if(session){
  if(mode==='host'&&peer===id&&session.other===d.pub)await raw(handshake('reply',d.pub));
  else if(mode==='host'&&session.other!==d.pub){trace('Новый запрос не принят. Сеанс занят.');say('Другой запрос на подключение. Для смены пары нажми «Отключить», затем «Открыть приём».')}
  return
 }
 const other=await sub.importKey('raw',un(d.pub),{name:'ECDH',namedCurve:'P-256'},false,[]);
 const key=await sub.deriveKey({name:'ECDH',public:other},local.k.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const digest=new Uint8Array(await sub.digest('SHA-256',enc.encode([local.pub,d.pub].sort().join('|'))));
 const code=Array.from(digest.slice(0,6),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
 if(e!==epoch||session)return;
 clearTimeout(joinTimer);peer=id;
 session={key,seen:new Set(),opening:new Set(),commands:new Set(),approved:false,code,sid:b64(digest.slice(8,20)),other:d.pub,zip:canZip&&d.zip===true,lastRev:0};
 $('pair').textContent='Код пары '+code+' · '+player.name;$('link').open=true;trace('Пара найдена · сверить код');
 if(mode==='host'){$('accept').hidden=false;await raw(handshake('reply',d.pub))}
 else say('Передай GM код для сверки')
}
click('accept',async()=>{
 const a=session;check(mode==='host'&&a&&!a.approved&&!reading,'Дождись загрузки сцены.');await bounded(ready(),4000,'Проверь доступность сцены.');await verifyPeer(a);
 check(session===a&&!a.approved);a.approved=true;$('accept').hidden=true;$('trustbox').hidden=false;
 $('push').hidden=false;trace('Доступ разрешён');say('Передаю список объектов…');
 try{await load()}catch(e){if(a===session)say(errorText(e)+' Для повторной отправки списка нажми «Обновить».')}
});

// Encoding: 0 + JSON, 1 + gzip JSON, 2 + metadata length (BE) + metadata + raw image bytes.
async function pack(obj,a){
 if(obj.kind==='image'){
  const {src,...meta}=obj,split=src.indexOf(','),mime=src.slice(0,split);
  check(/^data:image\/(webp|png|jpeg);base64$/.test(mime),'Не удалось закодировать кадр');
  const head=enc.encode(JSON.stringify({...meta,mime})),image=un(src.slice(split+1));
  const bytes=new Uint8Array(5+head.length+image.length);bytes[0]=2;
  new DataView(bytes.buffer).setUint32(1,head.length);bytes.set(head,5);bytes.set(image,5+head.length);return bytes
 }
 let data=enc.encode(JSON.stringify(obj)),type=0;
 check(data.length<=1500000,'Список объектов слишком велик');
 if(a.zip&&data.length>1800){
  try{
   const zipped=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
   if(zipped.length<data.length){type=1;data=zipped}
  }catch{}
 }
 let bytes=new Uint8Array(1+data.length);bytes[0]=type;bytes.set(data,1);return bytes
}
async function unpack(buf){
 const bytes=new Uint8Array(buf),decoder=new TextDecoder();
 if(bytes[0]===2){
  const end=5+new DataView(buf).getUint32(1);check(end<bytes.length);
  const o=JSON.parse(decoder.decode(bytes.subarray(5,end)));
  check(o.kind==='image'&&/^data:image\/(webp|png|jpeg);base64$/.test(o.mime));
  o.src=o.mime+','+b64(bytes.subarray(end));return o
 }
 if(bytes[0]===1){
  let reader=new Blob([bytes.subarray(1)]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let s='',len=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;len+=value.length;check(len<=1500000,'Слишком большой ответ');s+=decoder.decode(value,{stream:true})}}
  finally{reader.cancel().catch(()=>{})}
  return JSON.parse(s+decoder.decode())
 }
 check(bytes[0]===0);return JSON.parse(decoder.decode(bytes.subarray(1)))
}
function wire(label){$('wire').textContent=label;stats()}
const labelOf=k=>({view:'список',image:'кадр',look:'запрос кадра',cmd:'команда',read:'запрос списка',ping:'проверка',pong:'ответ',info:'результат'}[k]||'сервис');
// Revoke locally first; an optional best-effort encrypted goodbye carries no scene data.
async function notifyClose(a){
 const iv=crypto.getRandomValues(new Uint8Array(12)),bytes=await pack({kind:'bye'},a);
 const s=b64(await sub.encrypt({name:'AES-GCM',iv},a.key,bytes));
 await raw({kind:'packet',sid:a.sid,iv:b64(iv),i:0,n:1,s})
}
async function send(obj){
 const a=session;check(a?.approved,'Нет связи с GM');
 const iv=crypto.getRandomValues(new Uint8Array(12)),id=b64(iv),bytes=await pack(obj,a);
 check(bytes.length<=1500000,'Снимок слишком велик. Включи компактный режим.');
 const encrypted=b64(await sub.encrypt({name:'AES-GCM',iv},a.key,bytes));
 check(session===a,'Сеанс закрыт');
 const n=Math.ceil(encrypted.length/CHUNK),label=labelOf(obj.kind);
 check(n<=MAX_PARTS&&outbound.size<12,'Очередь передачи заполнена');
 return new Promise((ok,bad)=>{
  let attempt=0,done=false,writing=false,retryTimer,deadline,pending=null;
  const finish=err=>{
   if(done)return;done=true;outbound.delete(id);clearTimeout(deadline);clearTimeout(retryTimer);
   if(err){trace('Не доставлено · '+label);bad(err)}
   else{if(n>1)wire('↑ '+label+' · получено '+n+'/'+n);trace('Доставлено · '+label+' · '+n+' фр.');ok()}
  };
  function retry(indices){
   if(done)return;
   if(writing){pending=indices;return}
   if(attempt>=4){fail();return}
   attempt++;metrics.retry+=indices.length;trace('Повтор '+attempt+' · '+label+' · '+indices.length+' фр.');
   void transmit(indices)
  }
  function fail(){metrics.lost++;stats();finish(Error('Нет подтверждения доставки · '+label+'. Проверь обе панели.'+(obj.kind==='cmd'?' Не повторяй правку до проверки сцены.':'')))}
  async function transmit(indices){
   writing=true;clearTimeout(retryTimer);
   try{
    for(let j=0;j<indices.length;j++){
     if(done||session!==a)return;
     const i=indices[j];
     await raw({kind:'packet',sid:a.sid,iv:id,i,n,s:encrypted.slice(i*CHUNK,(i+1)*CHUNK)});
     if(done)return;metrics.tx++;
     if(n>1)wire('↑ '+label+' · '+(j+1)+'/'+indices.length+(attempt?' · повтор':''));
     if(j%4===3&&j+1<indices.length)await sleep(35)
    }
   }catch(e){if(!done)trace('Отправка · '+errorText(e))}
   finally{
    writing=false;
    if(!done){if(pending){const next=pending;pending=null;retry(next)}
     else retryTimer=setTimeout(()=>retry([n-1]),1500+attempt*400)}
   }
  }
  outbound.set(id,{finish,retry,n});deadline=setTimeout(fail,23000);
  void transmit(Array.from({length:n},(_,i)=>i))
 })
}
function receipt(a,iv,missing){
 if(session!==a)return;
 void raw({kind:missing?'miss':'ack',sid:a.sid,iv,...(missing?{missing}:{})}).catch(()=>{})
}
async function receive(event){
 const d=event?.data;if(!d||mode==='local')return;
 if(d.kind==='hello'||d.kind==='reply')return pair(event);
 const a=session;
 if(!a||event.connectionId!==peer||d.sid!==a.sid||mode==='host'&&!a.approved)return;
 const iv=d.iv;
 if(typeof iv!=='string'||!/^[a-zA-Z0-9+/]{16}$/.test(iv))return;
 if(d.kind==='ack'||d.kind==='miss'){
  const w=outbound.get(iv);if(!w)return;
  if(d.kind==='ack')w.finish();
  else if(Array.isArray(d.missing)&&d.missing.length&&d.missing.length<=w.n&&d.missing.every(i=>Number.isInteger(i)&&i>=0&&i<w.n))w.retry([...new Set(d.missing)]);
  return
 }
 if(d.kind!=='packet'||!Number.isInteger(d.n)||d.n<1||d.n>MAX_PARTS||!Number.isInteger(d.i)||d.i<0||d.i>=d.n||typeof d.s!=='string'||d.s.length>CHUNK)return;
 if(a.seen.has(iv)){if(d.i===d.n-1)receipt(a,iv);return}
 if(a.opening.has(iv))return;
 if(!parts.has(iv)){
  if(parts.size>=12)return;
  const p={n:d.n,chunks:new Map()};
  p.expire=setTimeout(()=>{dropPartial(iv);metrics.lost++;wire('↓ Получено не всё · '+p.chunks.size+'/'+p.n);trace('Неполная передача. Буфер очищен.')},26000);
  parts.set(iv,p)
 }
 const p=parts.get(iv);if(p.n!==d.n)return;
 p.chunks.set(d.i,d.s);metrics.rx++;clearTimeout(p.gap);
 if(d.n>1){wire('↓ Принято '+p.chunks.size+'/'+d.n);if(active&&mode==='remote')$('note').textContent='Получаю данные · '+p.chunks.size+' из '+d.n}
 if(p.chunks.size<d.n){
  p.gap=setTimeout(()=>{
   let missing=[];for(let i=0;i<p.n;i++)if(!p.chunks.has(i))missing.push(i);
   trace('Запрошено повторно · '+missing.length+' фр.');receipt(a,iv,missing)
  },420);
  return
 }
 dropPartial(iv);a.opening.add(iv);
 let obj;
 try{
  const body=Array.from({length:d.n},(_,i)=>p.chunks.get(i)).join('');
  const decrypted=await sub.decrypt({name:'AES-GCM',iv:un(iv)},a.key,un(body));
  obj=await unpack(decrypted);
  if(a!==session)return;
  a.seen.add(iv);receipt(a,iv)
 }catch{trace('Сборка не удалась. Запрошена повторная передача.');receipt(a,iv,Array.from({length:d.n},(_,i)=>i));return}
 finally{a.opening.delete(iv)}
 if(obj.kind!=='progress')trace('Принято · '+labelOf(obj.kind)+' · '+d.n+' фр.');
 if(obj.kind==='bye'){disconnect();say('Второй GM завершил сеанс.');return}
 await verifyPeer(a);if(a!==session)return;
 await processMessage(a,obj)
}

async function processMessage(a,obj){
 if(obj.kind==='ping'){if(a.approved)await send({kind:'pong',id:obj.id});return}
 if(obj.kind==='pong'&&obj.id===pingRequest?.id&&pingRequest){
  clearTimeout(pingTimer);
  let msg='Связь подтверждена · '+(Date.now()-pingRequest.at)+' мс';
  pingRequest=null;$('health').textContent=msg;trace(msg);say(msg);return
 }
 if(mode==='remote'){
  if(obj.kind==='view'){
   if(!Number.isSafeInteger(obj.seq)||obj.seq<=a.lastRev){trace('Старый список пропущен');return}
   a.approved=true;a.lastRev=obj.seq;clearTimeout(syncTimer);readRequest=null;
   closeReview();show(obj.data);$('link').open=false;
   say('Пульт GM · получено объектов: '+snap.rows.length);return
  }
  if(!a.approved)return;
  if(obj.kind==='progress'&&active?.ticket===obj.ticket&&obj.step>active.step){
   active.step=obj.step;$('note').textContent='GM · '+obj.msg;trace('GM · '+obj.msg)
  }
  if(obj.kind==='image'){
   if(obj.push){
    if(review||active||obj.rev!==snap?.rev){trace('Кадр GM пропущен. Заверши текущую операцию.');return}
    beginFrame({ticket:obj.ticket,rev:obj.rev,view:'push'})
   }
   try{await display(obj)}
   catch(e){failFrame(obj.ticket,errorText(e))}
  }
  if(obj.kind==='info'){
   if(obj.ticket){failFrame(obj.ticket,obj.msg);return}
   if(obj.read&&readRequest===obj.read){clearTimeout(syncTimer);readRequest=null}
   log(obj.msg)
  }
  return
 }
 if(!a.approved||mode!=='host')return;
 try{
  if(obj.kind==='cmd'&&a.commands.has(obj.id))return;
  check(!busy&&!review,'GM занят. Заверши предпросмотр или дождись записи.');
  if(obj.kind==='look'){
   check(obj.ticket&&obj.rev===snap?.rev,'Список устарел. Нажми «Обновить».');
   trace('Запрос кадра получен');await paint(obj,true)
  }
  if(obj.kind==='read')await load();
  if(obj.kind==='cmd'){
   check(typeof obj.id==='string'&&obj.id.length===36);a.commands.add(obj.id);
   let c=obj.c,rows=validate(c);
   if($('trust').checked&&c.op==='edit'&&Object.keys(c.p).every(k=>['hp','max','delta','temp','state','names','dx','dy'].includes(k))&&rows.every(t=>t.layer==='CHARACTER'&&!t.locked&&!t.child))await execute(c,true);
   else preview(c,true)
  }
 }catch(e){
  const msg=errorText(e);say(msg);if(session===a)await send({kind:'info',msg,ticket:obj.ticket,read:obj.kind==='read'?obj.id:undefined})
 }
}
click('ping',async()=>{
 check(session?.approved,'Сначала сверьте код и разрешите доступ.');
 const p={id:crypto.randomUUID(),at:Date.now()};pingRequest=p;clearTimeout(pingTimer);
 $('health').textContent='Проверяю оба направления…';
 pingTimer=setTimeout(()=>{
  if(p!==pingRequest)return;
  pingRequest=null;metrics.lost++;stats();$('health').textContent='Нет ответа за 12 с. Проверь обе панели и права GM.';say($('health').textContent)
 },12000);
 try{await send({kind:'ping',id:p.id})}catch(e){if(p===pingRequest){clearTimeout(pingTimer);pingRequest=null;$('health').textContent=errorText(e);throw e}}
});
click('refresh',async()=>{
 check(!review&&!busy,'Заверши текущую правку');check(!active&&!painting,'Дождись кадра или нажми «Отменить запрос».');
 if(mode!=='remote')return load();
 check(!readRequest,'Список уже запрошен.');
 const id=crypto.randomUUID();readRequest=id;say('Запрашиваю список объектов…');
 syncTimer=setTimeout(()=>{if(readRequest===id){readRequest=null;say('Нет нового списка за 36 с. Проверь связь.')}},36000);
 try{await send({kind:'read',id})}catch(e){if(readRequest===id){readRequest=null;clearTimeout(syncTimer);throw e}}
});
click('apply',async()=>{
 const r=review;check(r,'Нет ожидающей правки');closeReview();
 if(mode==='remote'){
  say('Отправляю команду на проверку GM…');
  await send({kind:'cmd',id:crypto.randomUUID(),c:r.c});
  if(r.c.rev===snap?.rev)say('Команда доставлена. Жду решения GM.')
 }else{
  try{await execute(r.c,r.incoming)}
  catch(e){if(r.incoming&&session?.approved)await send({kind:'info',msg:errorText(e)});throw e}
 }
});
let reading=false;
async function load(){
 check(!reading,'Чтение сцены уже идёт');reading=true;
 const e=epoch;
 try{
  await bounded(ready(),4200,'Сцена не отвечает');
  const [items,dpi,fog,opacity,sel]=await bounded(Promise.all([I.getItems(),S.grid.getDpi(),S.fog.getFilled(),S.grid.getOpacity(),O.player.getSelection()]),8000,'Не удалось прочитать объекты за 8 с');
  check(e===epoch&&dpi>0,'Сцена сменилась');source=items;
  const data={rev:crypto.randomUUID(),dpi,fog,opacity,sel:sel||[],rows:items.map((t,i)=>({...compact(t,dpi),n:i+1}))};
  show(data);say('Сцена GM · '+items.length+' объектов');
  if(mode==='host'&&session?.approved){
   const a=session;await verifyPeer(a);check(e===epoch&&a===session);
   await send({kind:'view',data,seq:++clock})
  }
 }finally{reading=false}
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
function clearFrame(){endFrame();lastLook=null;$('again').hidden=true;frame=null;wanted='';pic.hidden=true;ctx.clearRect(0,0,pic.width,pic.height);$('note').textContent='Выбери карту или портреты.';$('picked').textContent='';$('gesture').selectedIndex=0}
function targets(){
 const t=$('target'),prev=t.value;t.replaceChildren(new Option('Область экрана GM','camera'),new Option('Вокруг выбранных','focus'));
 for(let x of snap.rows.filter(t=>t.layer==='MAP'&&t.type==='IMAGE'))t.add(new Option('#'+x.n+' '+x.name.slice(0,44),x.id));
 if([...t.options].some(o=>o.value===prev))t.value=prev;
 pageNo=0
}
function mark(){
 let rows=picked();$('picked').textContent=rows.length?'Выбраны: '+rows.map(t=>'#'+t.n+' '+(t.caption||t.name||'—')).join(', '):'Нет выбора';
 if(!frame)return;ctx.drawImage(frame.img,0,0,960,720);
 for(let hit of frame.hits){
 let {x,y,w,h,id}=hit;let t=snap.rows.find(t=>t.id===id);if(!t)continue;
 let active=chosen.has(id);
 ctx.lineWidth=active?6:3;ctx.strokeStyle=active?'#60ffbd':'#ffa451';ctx.setLineDash(t.visible?[]:[7,5]);
 if(active||!t.visible)ctx.strokeRect(x-w/2,y-h/2,w,h);
 ctx.setLineDash([]);ctx.font='bold 19px system-ui';ctx.textAlign='center';
 let by=Math.max(21,Math.min(713,y+h/2+15)),bx=Math.max(26,Math.min(934,x));
 ctx.fillStyle=active?'#72f6bb':'#0d1525ec';ctx.fillRect(bx-25,by-18,50,23);ctx.fillStyle=active?'#101820':'white';ctx.fillText(t.n,bx,by,48)
 }}
let active=null,lastLook=null;
function endFrame(){
 if(active)clearTimeout(active.timer);
 active=null;$('abortFrame').hidden=true
}
function failFrame(ticket,msg){
 if(!active||ticket!==active.ticket)return;
 endFrame();wanted='';frame=null;pic.hidden=true;
 $('again').hidden=!lastLook;$('note').textContent=msg;trace('Кадр · '+msg);say(msg)
}
function beginFrame(req){
 check(!active,'Снимок уже запрошен. Дождись его или отмени запрос.');
 frame=null;pic.hidden=true;wanted=req.ticket;
 $('abortFrame').hidden=false;$('again').hidden=true;
 $('note').textContent=mode==='remote'?'Жду подтверждения GM…':'Готовлю кадр…';
 active={ticket:req.ticket,step:0,since:Date.now(),timer:setTimeout(()=>{
  metrics.lost++;stats();failFrame(req.ticket,'Нет изображения за 50 с. Проверь связь и попробуй компактный режим.')
 },50000)}
}
function progress(req,message,remote){
 if(!remote){if(active?.ticket===req.ticket)$('note').textContent=message;return}
 $('wire').textContent=message;trace(message);
 const now=Date.now();
 if(req.lastSignal&&now-req.lastSignal<1800)return;
 req.lastSignal=now;req.stage=(req.stage||0)+1;
 void send({kind:'progress',ticket:req.ticket,msg:message,step:req.stage}).catch(()=>{})
}
async function display(o){
 if(!active||o.ticket!==wanted||active.ticket!==o.ticket){trace('Запоздалый кадр пропущен');return}
 check(o.rev===snap?.rev,'Изменилась сцена. Запроси новый кадр.');
 check(Array.isArray(o.hits)&&/^data:image\/(jpeg|webp|png);base64,/.test(o.src),'Неизвестный формат кадра');
 const img=new Image();img.src=o.src;
 try{await bounded(img.decode(),4600,'Тайм-аут декодирования')}
 catch{throw Error('Кадр получен, но браузер не смог открыть изображение.')}
 if(!active||o.ticket!==wanted||o.rev!==snap?.rev)return;
 const seconds=((Date.now()-active.since)/1000).toFixed(1);
 frame={...o,img};pic.hidden=false;mark();endFrame();
 $('note').textContent=o.note+' · '+seconds+' с';$('again').hidden=!lastLook;
 const msg=o.push?'Получен кадр от GM':mode==='remote'?'Визуальный снимок получен':'Кадр готов у GM';
 say(msg);trace(msg+' · '+seconds+' с');$('visual').open=true;
 const rect=pic.getBoundingClientRect?.();
 if(rect&&(rect.bottom>window.innerHeight-30||rect.top<42))pic.scrollIntoView?.({block:'center',inline:'nearest'})
}
async function look(kind,extra={}){
 check(snap&&!review&&!readRequest,'Дождись списка или заверши правку.');
 const req={kind:'look',rev:snap.rev,ticket:crypto.randomUUID(),view:kind,...extra,quality:$('lite').checked?'lite':'normal'};
 beginFrame(req);lastLook={kind,extra,rev:snap.rev};
 try{
  if(mode==='remote'){
   await send(req);
   if(active?.ticket===req.ticket&&!active.step)$('note').textContent='Запрос доставлен. Жду кадр от GM…'
  }else await paint(req,false)
 }catch(e){failFrame(req.ticket,errorText(e))}
}
click('abortFrame',()=>{if(active)failFrame(active.ticket,'Ожидание отменено. Поздний кадр будет пропущен.')});
click('again',()=>{check(lastLook&&lastLook.rev===snap?.rev,'Выбери вид заново.');return look(lastLook.kind,lastLook.extra)});
click('testImage',()=>look('test'));
click('single',()=>{
 const t=(chosen.size?picked():filtered).find(x=>x.type==='IMAGE');
 check(t,'Выбери объект с изображением.');
 return look('portraits',{ids:[t.id],page:1,total:1})
});
click('push',async()=>{
 const a=session,f=frame;check(mode==='host'&&a?.approved&&f&&f.rev===snap?.rev,'Сначала открой кадр у мастера.');
 await verifyPeer(a);check(f===frame&&f.rev===snap?.rev);
 const {img,...data}=f;
 await send({...data,push:true,ticket:crypto.randomUUID()});
 say('Передача кадра подтверждена')
});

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
// All coordinates in the transmitted overlay are relative to 960 × 720, even
// when the compressed raster is smaller. Only the host opens scene asset URLs.
function geometry(t,dpi){
 const img=t.image, ratio=dpi/(t.grid?.dpi||dpi);
 const sx=ratio*(t.scale?.x??1), sy=ratio*(t.scale?.y??1);
 const rad=(t.rotation||0)*Math.PI/180;
 const dx=(img.width/2-(t.grid?.offset?.x??img.width/2))*sx;
 const dy=(img.height/2-(t.grid?.offset?.y??img.height/2))*sy;
 const w=Math.abs(img.width*sx),h=Math.abs(img.height*sy);
 return {t,rad,w,h,
  x:t.position.x+dx*Math.cos(rad)-dy*Math.sin(rad),
  y:t.position.y+dx*Math.sin(rad)+dy*Math.cos(rad),
  boxW:w*Math.abs(Math.cos(rad))+h*Math.abs(Math.sin(rad)),
  boxH:h*Math.abs(Math.cos(rad))+w*Math.abs(Math.sin(rad))}
}

// Bound calls to the SDK, including a viewport whose renderer failed to start.
// Never include a raw SDK error (which might contain an asset URL) in a reply.
async function renderSDK(task,ms,message){
 let timer;
 try{
  return await Promise.race([
   Promise.resolve().then(task),
   new Promise((_,reject)=>{timer=setTimeout(reject,ms)})
  ])
 }catch{throw Error(message)}
 finally{clearTimeout(timer)}
}

async function getArt(t,millis=5400){
 const info=t.image;
 if(/^video\//i.test(info.mime||''))throw Error('видео');
 let url;
 try{url=new URL(info.url)}catch{throw Error('нет URL')}
 if(url.protocol!=='https:'||url.username||url.password)throw Error('адрес не разрешён');
 if(millis<=0)throw Error('лимит времени');
 const art=new Image();
 art.crossOrigin='anonymous';
 art.referrerPolicy='no-referrer';
 return new Promise((res,rej)=>{
  let finished=false;
  function done(problem){
   if(finished)return;
   finished=true;
   clearTimeout(timer);art.onerror=art.onload=null;
   if(problem){
    if(art.removeAttribute)art.removeAttribute('src');
    rej(Error(problem))
   }else res(art)
  }
  const timer=setTimeout(()=>done('тайм-аут'),millis);
  art.onload=()=>done(art.naturalWidth===0?'пустой файл':null);
  art.onerror=()=>done('сеть, формат или CORS');
  try{art.src=url.href}catch{done('ошибка URL')}
 })
}

function visualCanvas(width,height){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const c=canvas.getContext('2d');
 check(c,'Браузер мастера не открыл Canvas 2D.');
 return {canvas,c}
}

function encodeVisual(canvas,req){
 const test=req.view==='test',lite=req.quality==='lite';
 const target=test?20000:lite?36000:100000;
 const sizes=test?[480,320]:lite?[640,480,320]:[960,720,480,320];
 let best='';
 try{
  for(const width of sizes){
   let layer=canvas;
   if(width!==canvas.width){
    const tmp=visualCanvas(width,width*3/4);
    tmp.c.drawImage(canvas,0,0,width,tmp.canvas.height);
    layer=tmp.canvas
   }
   for(const q of [.83,.6,.4]){
    let s=layer.toDataURL('image/webp',q);
    if(!s.startsWith('data:image/webp;base64,'))s=layer.toDataURL('image/jpeg',q);
    if(!/^data:image\/(webp|jpeg|png);base64,./.test(s))continue;
    if(!best||s.length<best.length)best=s;
    if(s.length<=target)return s;
    if(s.startsWith('data:image/png;'))break
   }
  }
 }catch(e){
  throw Error(e?.name==='SecurityError'?'Экспорт заблокирован политикой Canvas. Проверь CORS у источника.':'Не удалось закодировать изображение у мастера.')
 }
 check(best,'Браузер мастера вернул пустое изображение.');
 check(best.length<=150000,'Снимок слишком велик. Выбери меньший участок или один портрет.');
 return best
}

function diagnosticCard(c){
 c.textAlign='center';c.fillStyle='#f0f4ff';c.font='bold 42px system-ui';
 c.fillText('ASTRA  /  Тест изображения',480,135);
 ['#74e4ce','#ffc575','#b29bff'].forEach((color,i)=>{
  const x=200+i*280;
  c.fillStyle=color;
  c.fillRect(x-100,236,200,216);
  c.fillStyle='#141c2d';c.font='bold 106px system-ui';c.fillText(String(i+1),x,383)
 });
 c.fillStyle='#d3e1ff';c.font='30px system-ui';
 c.fillText('Проверка канала без загрузки карты',480,582)
}

async function sceneArea(req,items,dpi,guard){
 const layers=['MAP','DRAWING','PROP','MOUNT','CHARACTER','ATTACHMENT','NOTE','TEXT'];
 const focusIds=new Set(Array.isArray(req.ids)?req.ids.slice(0,100):[]);
 const theMap=items.find(r=>r.t.id===req.id&&r.t.layer==='MAP');
 const intersects=(r,a)=>Math.abs(r.x-a.x)<(a.w+r.boxW)/2&&Math.abs(r.y-a.y)<(a.w*.75+r.boxH)/2;
 let area=null,approx=false;
 if(req.view==='camera'){
  area=await renderSDK(async()=>{
   const V=O.viewport;
   const [w,h,z]=await Promise.all([V.getWidth(),V.getHeight(),V.getScale()]);
   const p=await V.inverseTransformPoint({x:w/2,y:h/2});
   return {x:p.x,y:p.y,w:Math.max(w,h*4/3)/z}
  },2450,'Камера GM не отвечает. Выбери карту по номеру или портреты.')
 }else if(req.view==='area'){
  area={x:req.area?.x,y:req.area?.y,w:req.area?.w}
 }else if(req.view==='map'){
  check(theMap,'Нет такой карты. Обнови список.')
 }else check(req.view==='focus','Неизвестный вид снимка.');
 guard();
 // Reliable standard image geometry is already in the scene snapshot. Refine
 // only selected maps and the most relevant nontrivial transforms, bounded
 // even on scenes with hundreds of off-screen items or unresolved SDK calls.
 const refine=items.filter(r=>
   (r===theMap||focusIds.has(r.t.id)||r.t.attachedTo||r.t.layer==='MAP')&&
   (!area||r.t.attachedTo||intersects(r,area))
 ).sort((a,b)=>rank(a)-rank(b));
 function rank(r){return r===theMap?0:focusIds.has(r.t.id)?1:r.t.layer==='MAP'?2:3}
 const stopAt=Date.now()+1100;
 let stalled=false;
 for(let i=0;i<Math.min(refine.length,24);i+=4){
  if(stalled||Date.now()>=stopAt){approx=true;break}
  guard();
  await Promise.all(refine.slice(i,i+4).map(async r=>{
   try{
    const b=await renderSDK(()=>I.getItemBounds([r.t.id]),Math.max(1,stopAt-Date.now()),'bounds');
    if(Number.isFinite(b?.center?.x)&&Number.isFinite(b?.center?.y)){r.x=b.center.x;r.y=b.center.y}
    else approx=true
   }catch{approx=true;stalled=true}
  }))
 }
 if(refine.length>24)approx=true;
 guard();
 const box=r=>({x:r.x,y:r.y,w:r.boxW,h:r.boxH});
 if(req.view==='focus'){
  area=areaFor(items.filter(r=>focusIds.has(r.t.id)).map(box));
  area.w=Math.max(area.w+3*dpi,8*dpi)
 }else if(req.view==='map')area=areaFor([box(theMap)]);
 check(area&&[area.x,area.y,area.w].every(Number.isFinite)&&area.w>0,'Нет координат области. Выбери карту по номеру.');
 area.w=Math.max(2*dpi,Math.min(10000*dpi,area.w));
 items=items.filter(r=>layers.includes(r.t.layer)&&intersects(r,area)&&
   (req.view!=='map'||r.t.layer!=='MAP'||r===theMap))
  .sort((a,b)=>layers.indexOf(a.t.layer)-layers.indexOf(b.t.layer)||(a.t.zIndex||0)-(b.t.zIndex||0));
 return {items,area,approx}
}

async function paint(req,remote){
 check(!painting,'Предыдущий снимок ещё готовится. Дождись его завершения.');
 painting=true;
 const a=session,ref=snap,e=epoch,start=Date.now(),limit=start+20000;
 const guard=()=>check(e===epoch&&ref&&ref===snap&&req.rev===ref.rev&&
   (!remote||(a===session&&a?.approved&&mode==='host')),'Снимок устарел. Обнови список.');
 const tell=msg=>{guard();progress(req,msg,remote)};
 try{
  guard();
  const test=req.view==='test', portraits=req.view==='portraits';
  const {canvas,c}=visualCanvas(960,720);
  c.fillStyle='#101725';c.fillRect(0,0,960,720);
  const hits=[];
  let note='',area=null;
  if(test){
   tell('Тестовый кадр без файлов сцены');
   diagnosticCard(c);
   note='Тест канала · три цветных квадрата 1, 2, 3'
  }else{
   tell(portraits?'Подготовка портретов':'Расчёт области карты');
   await renderSDK(ready,2400,'Сцена мастера не отвечает. Проверь, что карта открыта.');
   guard();
   const dpi=ref.dpi;
   let items=source.filter(t=>t.type==='IMAGE'&&t.image).map(t=>geometry(t,dpi));
   let approx=false;
   if(portraits){
    check(Array.isArray(req.ids)&&req.ids.length>0&&req.ids.length<=N,'Выбери от 1 до '+N+' изображений.');
    const byId=new Map(items.map(r=>[r.t.id,r]));
    items=req.ids.map(id=>byId.get(id)).filter(Boolean);
    check(items.length,'У выбранных объектов нет изображений.')
   }else{
    ({items,area,approx}=await sceneArea(req,items,dpi,guard))
   }
   const scale=area?960/area.w:1;
   const cache=new Map(),errors=new Map();
   let cachedPixels=0,missing=0,last=Date.now();
   const sizeOf=t=>Number(t.image.width)*Number(t.image.height)||Infinity;
   function fetchArt(t){
    const key=t.image.url;
    if(cache.has(key))return cache.get(key);
    const pixels=sizeOf(t);
    const delay=Math.min(limit-Date.now(),t.layer==='MAP'?7800:5300);
    const job=getArt(t,delay).then(img=>({img}),err=>({reason:err.message}));
    // Cache repeated small portraits, but never retain several full-size maps.
    if(cache.size<32&&cachedPixels+pixels<=3200000){
     cache.set(key,job);cachedPixels+=pixels
    }
    return job
   }
   function place(r,i,asset){
    const t=r.t;
    const solo=portraits&&items.length===1;
    const x=solo?480:portraits?120+i%4*240:480+(r.x-area.x)*scale;
    const y=solo?340:portraits?107+Math.floor(i/4)*240:360+(r.y-area.y)*scale;
    const k=portraits?(solo?566:196)/Math.max(t.image.width,t.image.height):scale;
    const w=portraits?t.image.width*k:r.w*k,h=portraits?t.image.height*k:r.h*k;
    if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0){
     errors.set('размер',(errors.get('размер')||0)+1);missing++;return
    }
    let reason=asset.reason;
    if(!reason){
     c.save();
     try{
      c.translate(x,y);
      if(!portraits){
       c.rotate(r.rad);c.scale(Math.sign(t.scale?.x??1),Math.sign(t.scale?.y??1));c.globalAlpha=Math.max(.3,t.opacity??1)
      }
      c.drawImage(asset.img,-w/2,-h/2,w,h)
     }catch{reason='отрисовка'}
     finally{c.restore()}
    }
    if(reason){
     missing++;errors.set(reason,(errors.get(reason)||0)+1);
     c.fillStyle='#fa916d';c.font='bold 30px system-ui';c.fillText('×',x-10,y+9)
    }
    if(portraits||t.layer!=='MAP'&&x>=0&&x<=960&&y>=0&&y<=720)
     hits.push({x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h),id:t.id})
   }
   tell('Загрузка изображений · '+items.length);
   // Fetch in small batches, then draw in stable layer/z order. A failed URL
   // cannot prevent the remaining portraits from appearing.
   for(let i=0;i<items.length;){
    guard();
    let end=i,pixels=0;
    while(end<items.length&&end<i+4){
     const size=sizeOf(items[end].t);
     if(end>i&&pixels+size>4200000)break;
     pixels+=size;end++
    }
    const results=await Promise.all(items.slice(i,end).map(r=>fetchArt(r.t)));
    guard();
    for(let j=i;j<end;j++)place(items[j],j,results[j-i]);
    i=end;
    if(i<items.length&&Date.now()-last>1300){
     tell('Отрисовано '+i+' из '+items.length+' · пропусков '+missing);last=Date.now()
    }
   }
   cache.clear();
   const reasons=[...errors].map(([key,value])=>key+' '+value).join(', ');
   note=(portraits?'Портреты '+(Number(req.page)||1)+' / '+(Number(req.total)||1):'Ширина '+(area.w/dpi).toFixed(1)+' кл.')+
    ' · объектов для выбора '+hits.length+' · не загружено '+missing+
    (reasons?' ('+reasons+')':'')+(approx?' · центры приблизительные':'');
   if(!items.length)note+=' · В области нет изображений. Выбери карту по номеру.'
  }
  guard();
  const src=encodeVisual(canvas,req);
  const result={kind:'image',rev:ref.rev,ticket:req.ticket,area,hits,src,note};
  if(remote){
   const authorized=await renderSDK(async()=>{
    await gm();
    return (await O.party.getPlayers()).some(p=>p.connectionId===peer&&p.role==='GM')
   },2400,'GM не подтвердил текущие роли. Повтори запрос.');
   guard();check(authorized,'Пульт отключён.');
   tell('Отправка изображения · '+Math.ceil(src.length/1024)+' КиБ');
   await send(result)
  }else await display(result)
 }finally{painting=false}
}

$('build').textContent='GM / '+VERSION;stats();
if(!O.isAvailable)say('Открой ASTRA • GM в Owlbear Rodeo. Версия 0.4.0.');
else O.onReady(safe(async()=>{
 await gm();O.broadcast.onMessage(C,safe(receive));S.onReadyChange(()=>{if(mode!=='remote')disconnect()});
 O.player.onChange(p=>{if(p.role!=='GM')disconnect()});
 $('link').open=true; if(await S.isReady())await load();else{$('link').open=true;say('Карта недоступна. Запроси доступ к GM с открытой сценой.')}
}));
