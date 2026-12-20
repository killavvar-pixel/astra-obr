'use strict';
const el=id=>document.getElementById(id), api=window.OBR, channel='astra.scene.v01';
const say=t=>el('msg').textContent=t;
let pending=null;
function reset(){
 pending=null; el('result').hidden=el('share').hidden=true;
 el('data').value='';el('map').replaceChildren();
}
function valid(rows){
 return Array.isArray(rows)&&rows.length>0&&rows.length<=30&&rows.every(r=>
 Array.isArray(r)&&r.length===3&&typeof r[0]==='string'&&r[0].length<=48&&
 !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(r[0])&&
 r.slice(1).every(n=>Number.isFinite(n)&&Math.abs(n)<1e7));
}
function draw(rows,title){
 reset();say(title);el('result').hidden=false;
 const xs=rows.map(r=>r[1]),ys=rows.map(r=>r[2]);
 const mid=a=>(Math.max(...a)+Math.min(...a))/2;
 const k=Math.min(300/Math.max(1,Math.max(...xs)-Math.min(...xs)),126/Math.max(1,Math.max(...ys)-Math.min(...ys)),42);
 function shape(tag,attrs,text=''){
 const s=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [a,b] of Object.entries(attrs))s.setAttribute(a,b);
 s.textContent=text;el('map').append(s);
 }
 for(let x=10;x<340;x+=20)shape('path',{d:'M'+x+' 0v166',stroke:'#292f49'});
 for(let y=3;y<166;y+=20)shape('path',{d:'M0 '+y+'h340',stroke:'#292f49'});
 rows.forEach(([,x,y],i)=>{
 const cx=170+(x-mid(xs))*k,cy=83+(y-mid(ys))*k;
 shape('circle',{cx,cy,r:10,fill:'#94e3d6',stroke:'#16192b'});
 shape('text',{x:cx,y:cy+4,'text-anchor':'middle',fill:'#13162a','font-size':11},i+1);
 });
 el('data').value=['ASTRA · X, Y в шагах сетки (Y вниз)',...rows.map(([n,x,y],i)=>(i+1)+'. '+n+'   '+x+', '+y)].join('\n');
}
async function capture(){
 if(await api.player.getRole()!=='GM'||!await api.scene.isReady())throw Error('Сцена GM недоступна. Приём остаётся включён.');
 const ids=await api.player.getSelection();
 if(!ids?.length)throw Error('Сначала выдели на карте от 1 до 30 токенов.');
 const dpi=await api.scene.grid.getDpi();
 if(!(dpi>0))throw Error('Не удалось прочитать сетку.');
 const items=await api.scene.items.getItems(ids);
 const norm=n=>Math.round(n/dpi*100)/100;
 const rows=items.filter(t=>ids.includes(t.id)&&t.visible===true&&t.type==='IMAGE'&&t.layer==='CHARACTER'&&!t.attachedTo)
 .map(t=>[(t.name||'Токен').slice(0,48),norm(t.position.x),norm(t.position.y)]);
 if(!valid(rows))throw Error('Выбери 1–30 видимых, неприкреплённых изображений на слое персонажей. Проверь имена.');
 return rows;
}
el('clear').onclick=()=>{reset();say('Схема очищена. Жду данные.')};
el('read').onclick=async()=>{
 reset();try{const rows=await capture();draw(rows,'Предпросмотр · '+rows.length+' токенов');pending=rows;el('share').hidden=false}
 catch(e){say(e.message)}
};
el('send').onclick=async()=>{
 const rows=pending;if(!rows)return;
 el('send').disabled=true;
 try{
 if(JSON.stringify(await capture())!==JSON.stringify(rows)||pending!==rows)throw Error('Выбор изменился. Считай его заново.');
 await api.broadcast.sendMessage(channel,rows,{destination:'REMOTE'});
 el('share').hidden=true;pending=null;say('Отправлено в комнату. Получение не подтверждено.');
 }catch(e){say(e.message)}finally{el('send').disabled=false}
};
if(window.top===window.self){
 draw([['Страж',1,2],['Следопыт',4,4],['Маг',6,1]],'Демонстрация · вымышленные токены');
 el('help').textContent='Ссылка для Add Extension';
 const link=document.createElement('a');link.href=new URL('./manifest.json',location.href);link.textContent=link.href;el('help').append(document.createElement('br'),link);
}else api.onReady(async()=>{
 say('Жду схему от мастера.');
 api.broadcast.onMessage(channel,({data})=>{
 if(!pending&&valid(data))draw(data,'Из комнаты · '+new Date().toLocaleTimeString()+' · автор не проверен');
 });
 if(await api.player.getRole()==='GM'){
 el('role').textContent='GM · 0.1';el('actions').hidden=false;
 el('help').textContent='Выдели персонажей на карте и считай их. Можно скопировать текст без рассылки. Для приёма оставь панель открытой.';
 }
});
