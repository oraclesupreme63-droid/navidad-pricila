import {ChristmasScene,DURATION} from './scene.js';
import {Score} from './audio.js';

const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const states=[
 {at:0,label:'La chispa de la imaginación',status:'DESPERTANDO LA MAGIA',text:'De una sola chispa pueden nacer cosas maravillosas.'},
 {at:2,label:'El jardín de invierno',status:'CONSTRUYENDO CADA RAMA',text:'Mira cómo las ramas cobran vida, tejidas con pequeñas luces.'},
 {at:8.5,label:'Hilos de oro',status:'HILANDO LA GUIRNALDA',text:'Un hilo de oro rodea el árbol, como si el tiempo se hubiera vuelto caramelo.'},
 {at:12,label:'Un baúl de maravillas',status:'ADORNO POR ADORNO',text:'Hasta el más pequeño detalle tiene su lugar.'},
 {at:15,label:'Que se haga la luz',status:'ENCENDIENDO LAS ESTRELLAS',text:'Cientos de luces despiertan, una tras otra.'},
 {at:17,label:'Regalos y sueños',status:'REGALOS DE NAVIDAD',text:'Las sorpresas llegan por caminos que no esperabas.'},
 {at:19.4,label:'Una estrella para ti',status:'LA ESTRELLA DEL DESEO',text:'Y ahora, una última maravilla. Esta estrella es para ti.'},
 {at:21,label:'El gran final',status:'¡FELIZ NAVIDAD!',text:'Todos los pequeños destellos se unen para celebrar tu Navidad.'}
];
const wishes=['Que nunca te falte una razón para reír.','Que la vida te regale más momentos bonitos de los que esperas.','Que tus sueños encuentren siempre un camino.','Que esta Navidad te abrace con mucha paz.','Que siempre encuentres luz, incluso en los días difíciles.','Que tu hogar esté lleno de cariño y alegría.','Que el próximo año tenga sorpresas hermosas.','Que jamás olvides lo querida que eres.'];
let scene,mode='waiting',startAt=0,lastFrame=0,lastStage=-1,toastTimer=0,wishIndex=0,audioLocked=false;
const score=new Score(on=>{
 $('sound').setAttribute('aria-pressed',String(on));$('sound-label').textContent=on?'Silenciar':'Música';$('sound-icon').textContent=on?'♫':'♪';
});
function showToast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4400)}
function setMode(next){mode=next;$('experience').dataset.state=next}
function updateChapter(t){
 let i=0;for(let j=0;j<states.length;j++)if(t>=states[j].at)i=j;
 if(i!==lastStage){lastStage=i;const s=states[i];$('chapter').textContent=s.label;$('stage-status').textContent=s.status;$('description').textContent=s.text;if(i===7)score.finale();else score.sparkle()}
 const percent=Math.min(100,Math.round(t/DURATION*100));$('percentage').textContent=percent+'%';$('progress-fill').style.width=percent+'%';
}
function start(){
 setMode('playing');startAt=performance.now();lastStage=-1;scene.dragAngle=0;
 $('eyebrow').innerHTML='<span class="line"></span> UN PEQUEÑO MILAGRO';$('title').innerHTML='Mira lo que<em> la magia hace.</em>';
 $('description').textContent=states[0].text;$('actions').hidden=true;$('progress').hidden=false;$('final-actions').hidden=true;$('under-stage').classList.remove('finished');$('dedication-label').textContent='CONSTRUYENDO ALGO PARA';$('interaction-hint').textContent='No todo lo maravilloso cabe en una caja.';$('toast').hidden=true;
 if(!audioLocked)score.start();
 if(reduce){startAt=performance.now()-(DURATION+3)*1000;finish()}
 // On mobile, center the art without hiding the progress text unnecessarily.
 if(innerWidth<790&&!reduce)requestAnimationFrame(()=>{$('show').scrollIntoView({block:'nearest',behavior:reduce?'instant':'smooth'})});
}
function finish(){
 if(mode==='done')return;
 setMode('done');$('eyebrow').innerHTML='<span class="line"></span> DE TODO CORAZÓN';
 $('title').innerHTML='¡Feliz<em> Navidad!</em>';$('description').textContent='Pricila, que la vida te sorprenda siempre con cosas bonitas. Que hoy sonrías, que mañana sueñes y que nunca dejes de encontrar magia en lo cotidiano.';
 $('progress').hidden=true;$('final-actions').hidden=false;$('stage-status').textContent='UNA ESTRELLA BRILLA PARA TI';$('dedication-label').textContent='ESTA MAGIA ES PARA';$('interaction-hint').textContent='Arrastra para girar · toca una esfera para descubrir un deseo';
}
$('start').addEventListener('click',()=>{if(scene)start()});
$('encore').addEventListener('click',start);
$('skip').addEventListener('click',()=>{startAt=performance.now()-(DURATION+3)*1000;finish()});
$('sound').addEventListener('click',async()=>{audioLocked=true;let result=await score.toggle();if(result)score.sparkle()});
$('wish').addEventListener('click',()=>{scene.encore(performance.now()/1000);score.finale();showToast(wishes[wishIndex++%wishes.length])});
$('letter-button').addEventListener('click',()=>{$('letter').showModal();score.sparkle()});
$('close-letter').addEventListener('click',()=>$('letter').close());
$('letter').addEventListener('click',e=>{if(e.target===$('letter'))$('letter').close()});
$('share').addEventListener('click',async()=>{
 try{if(navigator.share){await navigator.share({title:document.title,url:location.href});return}await navigator.clipboard.writeText(location.href);$('share').textContent='¡Enlace copiado!'}catch{$('share').textContent='Copia la dirección de la página para compartirla.'}
});
function fallback(){
 setMode('waiting');$('actions').hidden=false;$('progress').hidden=true;$('final-actions').hidden=true;$('loading').hidden=true;$('title').innerHTML='La magia<em> siempre encuentra un camino.</em>';$('description').textContent='Tu navegador no puede encender todos los efectos 3D. Hemos preparado una segunda versión de tu regalo para que no te pierdas nada.';$('start').disabled=false;$('start-label').textContent='Abrir versión ligera';$('start').addEventListener('click',()=>{if(window.__fallbackHtml){const file=new Blob([window.__fallbackHtml],{type:'text/html'});location.href=URL.createObjectURL(file)}else location.href='version-ligera.html'});$('hint').textContent='La sorpresa sigue esperándote.';$('stage-status').textContent='TU REGALO ESTÁ LISTO';
}
function frame(now){
 if(!scene)return;
 requestAnimationFrame(frame);
 if(document.hidden){lastFrame=now;return}
 let dt=lastFrame?Math.min(.07,(now-lastFrame)/1000):1/60;lastFrame=now;let t=-1;
 if(mode==='playing'){t=(now-startAt)/1000;updateChapter(t);if(t>=DURATION){t=DURATION;finish()}}else if(mode==='done')t=DURATION+Math.min(3,Math.max(0,(now-startAt)/1000-DURATION));
 // Keep the cinematic fireworks going briefly after the dedication appears.
 if(mode==='done'&&startAt===0)t=DURATION+3;
 if(reduce&&mode==='done')t=DURATION+3;
 try{scene.update(t,now/1000,dt)}catch(e){console.error(e);scene=null;fallback();return}
}
try{
 scene=new ChristmasScene($('scene'),$('stage'),{reduced:reduce,onPick:i=>{showToast(wishes[i%wishes.length]);score.sparkle()}});
 $('loading').hidden=true;$('start').disabled=false;$('start-label').textContent='Abrir mi regalo';
 requestAnimationFrame(frame);
 // Context-loss recovery keeps the fallback available on older devices.
 $('scene').addEventListener('webglcontextlost',e=>{e.preventDefault();scene=null;fallback()});
}catch(e){console.warn('Graphics fallback:',e);fallback()}
