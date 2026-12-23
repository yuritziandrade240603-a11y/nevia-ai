<script>

(()=>{

const card=document.querySelector('[data-tool="create"]');

if(card){

card.dataset.tool='organize';

card.querySelector('.card-icon').textContent='🗓️';

card.querySelector('strong').textContent='Organizar mi día';

card.querySelector('small').textContent='Planea y recibe recordatorios';

card.onclick=()=>{

setMode('chat');

$('prompt').value='Ayúdame a organizar mi día: ';

growInput();

$('prompt').focus();

};

}

document.querySelectorAll(
'[data-mode="create"],[data-mode="edit"]'
).forEach(b=>b.remove());

const originalSetMode=setMode;

setMode=value=>originalSetMode(
['create','edit'].includes(value)?'chat':value
);

detectOperation=(text,image)=>image?'vision':'chat';

const originalRenderMessage=renderMessage;

renderMessage=function(message){

const row=originalRenderMessage(message);

row.querySelectorAll('button').forEach(btn=>{

if(btn.textContent.trim()==='Editar imagen'){

btn.textContent='Analizar imagen';

}

});

return row;

};

setMode('chat');

if(ready)render();

})();

(()=>{

if(window.yfaAutomaticReminders)return;

window.yfaAutomaticReminders=true;

const tokenKey='yurifa:reminder-device-v1';

const titleKey='yurifa:reminder-titles-v1';

const detailDB='yurifa-notification-content-v1';

const storeName='content';

const tz=()=>
Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';

let pendingAuto=null;

function localTitles(){

try{

return JSON.parse(
localStorage.getItem(titleKey)||'{}'
)||{};

}catch{

return {};

}

}

function deviceToken(){

return localStorage.getItem(tokenKey);

}

function dbOperation(mode,fn){

return new Promise((resolve,reject)=>{

const open=indexedDB.open(detailDB,1);

open.onupgradeneeded=()=>{

if(!open.result.objectStoreNames.contains(storeName)){

open.result.createObjectStore(storeName);

}

};

open.onerror=()=>reject(open.error);

open.onsuccess=()=>{

const db=open.result;

try{

const tx=db.transaction(storeName,mode);

const objectStore=tx.objectStore(storeName);

fn(objectStore);

tx.oncomplete=()=>{

db.close();
resolve();

};

tx.onerror=()=>{

db.close();
reject(tx.error);

};

tx.onabort=()=>{

db.close();
reject(tx.error);

};

}catch(e){

db.close();
reject(e);

}

};

});

}

async function saveLocalTitle(id,title){

const titles=localTitles();

titles[id]=title;

localStorage.setItem(
titleKey,JSON.stringify(titles)
);

try{

await dbOperation('readwrite',s=>s.put(title,id));

}catch{}

}

async function updateNotificationTitles(){

const titles=localTitles();

const details=
localStorage.getItem('yurifa:show-details')!=='no';

try{

await dbOperation('readwrite',s=>{

s.put(details,'__details__');

for(const [id,title] of Object.entries(titles)){

s.put(String(title),id);

}

});

}catch{}

}

function explicitRequest(message,history){

const m=String(message||'').trim().toLowerCase();

const intent=
/\b(?:recu[eé]rdame|recu[eé]rdanos|av[ií]same|av[ií]sanos|not[ií]f[ií]came|notif[ií]came|pon(?:me)? (?:un |una )?(?:recordatorio|aviso|alarma)|programa(?:me)? (?:un |una )?(?:recordatorio|aviso|alarma)|preg[uú]ntame|hazme (?:un )?recordatorio|quiero que me (?:recuerdes|avises|notifiques)|necesito que me (?:recuerdes|avises))\b/i;

if(
/\b(?:no me recuerdes|no me avises|no programes|no guardes|ejemplo|traduce|traducción|redacta|escribe una frase|qué significa|cómo se dice)\b/i.test(m)
)return false;

if(intent.test(m))return true;

const h=Array.isArray(history)?history.slice(-4):[];

const lastAssistant=[...h].reverse().find(i=>
i.role==='assistant'
);

const lastUser=[...h].reverse().find(i=>
i.role==='user'
);

return !!(

lastUser&&

intent.test(lastUser.content||'')&&

lastAssistant&&

/\?|falta|dime|indica|necesito/i.test(
lastAssistant.content||''
)&&

m.length<100&&

/\b(?:\d{1,2}|mañana|hoy|lunes|martes|miércoles|jueves|viernes|sábado|domingo|mediodía)\b/i.test(m)

);

}

async function raw(payload,signal){

const response=await fetch(API,{

method:'POST',

headers:{
'Content-Type':'application/json'
},

body:JSON.stringify({
...payload,
timezone:tz()
}),

signal

});

if(
response.ok&&
(response.headers.get('content-type')||'').includes('audio/')
){

return {blob:await response.blob()};

}

let data;

try{

data=await response.json();

}catch{

throw Error('El servidor devolvió una respuesta no válida.');

}

if(!response.ok||data.error){

throw Error(
data.error||'El servicio no está disponible.'
);

}

return typeof data==='string'
?{response:data}
:data;

}

function getProposal(x,requestId){

if(!x||
typeof x.title!=='string'||
!x.title.trim())return null;

const when=new Date(x.local).getTime();

if(

!Number.isFinite(when)||

when<Date.now()+20000||

!['none','daily','weekly','monthly','yearly'].includes(x.repeat)

)return null;

return {

id:/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(String(requestId||''))

?requestId

:crypto.randomUUID(),

title:x.title.trim().slice(0,150),

due:when,

repeat:x.repeat,

proposal:x

};

}

async function saveAuto(p){

if(!deviceToken())
throw Error('Primero activa las notificaciones.');

await saveLocalTitle(p.id,p.title);

await updateNotificationTitles();

await raw({

action:'reminder_create',

deviceToken:deviceToken(),

id:p.id,

due_at:p.due,

repeat_rule:p.repeat

});

return p;

}

function pretty(ms){

return new Date(ms).toLocaleString(
'es-MX',
{
dateStyle:'long',
timeStyle:'short'
}
);

}

function savedMessage(p){

const repeats={

none:'',

daily:' Se repetirá todos los días.',

weekly:' Se repetirá cada semana.',

monthly:' Se repetirá cada mes.',

yearly:' Se repetirá cada año.'

};

return `¡Listo! 🩵 Guardé tu recordatorio: ${p.title}.\n\nFecha y hora: ${pretty(p.due)}. Te enviaré un aviso aproximadamente a esa hora.${repeats[p.repeat]||''}`;

}

requestAI=async function(payload,signal){

if(
typeof payload.action==='string'&&
payload.action.startsWith('reminder_')
){

if(
['reminder_create','reminder_edit'].includes(payload.action)
){

const title=localTitles()[payload.id];

if(title)
await saveLocalTitle(payload.id,title);

await updateNotificationTitles();

}

const data=await raw(payload,signal);

if(
payload.action==='reminder_register'&&
pendingAuto
){

const p=pendingAuto;

pendingAuto=null;

if(p.due>Date.now()+20000){

try{

await saveAuto(p);

const dlg=document.getElementById('reminderDialog');

if(dlg?.open)dlg.close();

const input=document.getElementById('reminderTitle');

if(input)input.value='';

notify('Recordatorio programado automáticamente. 🩵');

const chat=chats.find(c=>c.id===p.chatId);

if(chat){

chat.messages.push({

id:uid(),

role:'assistant',

content:savedMessage(p),

image:null

});

chat.updated=Date.now();

render();

saveHistory();

}

}catch(e){

notify('No se guardó el aviso: '+e.message);

}

}else{

notify('La fecha ya pasó. Pídeme otra hora.');

}

}

if(payload.action==='reminder_disconnect'){

try{

await dbOperation('readwrite',s=>s.clear());

}catch{}

pendingAuto=null;

}

return data;

}

const chatId=currentId;

const direct=

!payload.image&&

!payload.generateImage&&

!payload.editImage&&

typeof payload.message==='string'&&

explicitRequest(payload.message,payload.history);

const data=await raw(payload,signal);

if(
!data.reminder||
currentId!==chatId||
signal?.aborted
)return data;

const lastUser=[
...(chats.find(c=>c.id===chatId)?.messages||[])
].reverse().find(m=>
m.role==='user'&&
m.content===payload.message
);

const p=getProposal(
data.reminder,
payload.requestId||lastUser?.id
);

if(!p){

return {

...data,

reminder:undefined,

response:'Necesito una fecha y hora futuras para programar ese recordatorio. ¿Cuándo quieres que te avise?'

};

}

if(!direct){

if(typeof window.yfaOpenReminders==='function'){

window.yfaOpenReminders(data.reminder);

}

return {...data,reminder:undefined};

}

try{

if(

!('Notification' in window)||

Notification.permission!=='granted'||

!deviceToken()

){

throw Error('Activa las notificaciones primero.');

}

await saveAuto(p);

return {

...data,

reminder:undefined,

response:savedMessage(p)

};

}catch(e){

if(

!('Notification' in window)||

Notification.permission!=='granted'||

!deviceToken()

){

pendingAuto={...p,chatId};

window.yfaOpenReminders(data.reminder);

return {

...data,

reminder:undefined,

response:'Para recibir tu aviso, activa las notificaciones una sola vez. Después guardaré este recordatorio automáticamente. 🩵'

};

}

return {

...data,

reminder:undefined,

response:'No pude guardar el recordatorio: '+e.message+'. Puedes volver a pedírmelo.'

};

}

};

const dialog=document.getElementById('reminderDialog');

if(dialog){

const note=dialog.querySelector('.reminder-note');

if(note){

note.textContent=
'Los avisos se revisan a la hora solicitada. El título queda en tu dispositivo y puede mostrarse en las notificaciones, según tu configuración de privacidad.';

const label=document.createElement('label');

label.style.cssText=
'display:block;margin:10px 0;font-size:12px;';

const check=document.createElement('input');

check.type='checkbox';

check.checked=
localStorage.getItem('yurifa:show-details')!=='no';

check.onchange=()=>{

localStorage.setItem(
'yurifa:show-details',
check.checked?'yes':'no'
);

updateNotificationTitles();

};

label.append(

check,

document.createTextNode(
' Mostrar el texto del recordatorio en la notificación'
)

);

note.after(label);

}

}

updateNotificationTitles();

})();

</script>

</body>
</html>
