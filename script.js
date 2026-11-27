/* PHONE LAB — UI logic. The 3D engine lives in phone3d.js */
const componentData = {
  processor: {name:'Processor',kicker:'CORE SYSTEM',short:'CPU',color:0x22d3ee,description:'The processor is the smartphone’s command center. It executes instructions, processes information, and coordinates the activities of the device.',how:'Data enters the processor, is handled by billions of microscopic transistors, then instructions are sent to the right components.',fact:'Modern processors can contain billions of transistors on a tiny chip.'},
  display: {name:'Display',kicker:'VISUAL INTERFACE',short:'OLED',color:0x647bff,description:'The display turns digital signals into the images, text, and colors you see. Touch-sensitive layers also help it detect your finger.',how:'Tiny pixels emit or control light. A display controller updates them rapidly to create smooth images and responsive visuals.',fact:'A high-resolution screen contains millions of individual pixels.'},
  battery: {name:'Battery',kicker:'POWER SOURCE',short:'CELL',color:0x6ce5a2,description:'The battery stores chemical energy and supplies electrical power to every part of your smartphone.',how:'During discharge, chemical reactions move ions inside the cell while electrons flow through the external circuit to power the device.',fact:'Battery management systems monitor temperature, voltage, and charging conditions.'},
  motherboard: {name:'Motherboard',kicker:'SYSTEM CONNECTION',short:'PCB',color:0xffb86b,description:'The motherboard is the main circuit board that connects the processor, memory, sensors, and other components.',how:'Copper pathways and tiny electronic components carry signals and power between the phone’s systems.',fact:'Its components are packed tightly together across multiple circuit layers.'},
  camera: {name:'Camera',kicker:'IMAGE CAPTURE',short:'LENS',color:0xff86c8,description:'The camera captures light and converts it into digital information that can become a photo or video.',how:'The lens focuses light onto an image sensor. The sensor converts light into electrical signals, which are processed into an image.',fact:'The image sensor is made of millions of light-sensitive pixels.'},
  speaker: {name:'Speaker',kicker:'AUDIO OUTPUT',short:'SOUND',color:0x9eabff,description:'The speaker converts electrical audio signals into vibrations that create sound waves.',how:'A changing electrical signal moves a coil and diaphragm. The vibrations push air, producing the sound you hear.',fact:'Speaker size, enclosure design, and tuning all affect sound quality.'}
};


const $ = id => document.getElementById(id);
let anatomyPhone = null, heroPhone = null;

function updateComponent(key){
  const d=componentData[key];if(!d)return;
  const hex='#'+d.color.toString(16).padStart(6,'0');
  $('component-kicker').textContent=d.kicker;
  $('component-name').textContent=d.name;
  $('component-description').textContent=d.description;
  $('component-how').textContent=d.how;
  $('component-fact').textContent=d.fact;
  const chip=document.querySelector('.visual-chip');
  chip.textContent=d.short;chip.style.color=hex;chip.style.borderColor=hex;
  document.querySelector('.visual-ring').style.borderColor=hex+'55';
  document.querySelectorAll('.component-tab').forEach(tab=>tab.classList.toggle('selected',tab.dataset.component===key));
  anatomyPhone?.selectKey(key);
}
document.querySelectorAll('.component-tab').forEach(tab=>tab.addEventListener('click',()=>updateComponent(tab.dataset.component)));
$('close-panel').addEventListener('click',()=>$('component-panel').classList.toggle('closed'));
updateComponent('processor');

/* Assemble / disassemble buttons keep their state in sync */
function setExplodedUI(v){
  anatomyPhone?.setExploded(v);
  $('assemble-btn').classList.toggle('active',!v);
  $('disassemble-btn').classList.toggle('active',v);
}
$('assemble-btn').addEventListener('click',()=>setExplodedUI(false));
$('disassemble-btn').addEventListener('click',()=>setExplodedUI(true));
$('reset-view').addEventListener('click',()=>anatomyPhone?.reset());

/* 3D scenes (loaded lazily so the rest of the page works even if WebGL / CDN fails) */
async function initPhones(){
  const heroEl=$('hero-canvas'), anaEl=$('anatomy-canvas');
  [heroEl,anaEl].forEach(e=>e.classList.add('loading'));
  try{
    const {createPhoneScene}=await import('./phone3d.js');
    heroPhone=createPhoneScene(heroEl,{autoRotate:true,parallax:true,persistSelection:false,data:componentData,rotation:{x:-.1,y:.55}});
    anatomyPhone=createPhoneScene(anaEl,{exploded:true,labels:true,data:componentData,rotation:{x:-.16,y:.62}});
    anatomyPhone.selectKey(document.querySelector('.component-tab.selected')?.dataset.component);
    heroEl.addEventListener('phone-component',e=>{document.querySelector('#anatomy').scrollIntoView({behavior:'smooth'});updateComponent(e.detail);});
    anaEl.addEventListener('phone-component',e=>updateComponent(e.detail));
    anaEl.addEventListener('phone-interact',()=>document.querySelector('.stage-hint')?.classList.add('faded'),{once:true});
    heroEl.addEventListener('phone-interact',()=>document.querySelector('.label-bottom')?.classList.add('faded'),{once:true});
  }catch(err){
    console.error('3D viewer failed to start:',err);
    [heroEl,anaEl].forEach(e=>{e.innerHTML='<div class="webgl-fallback"><b>3D preview unavailable</b><span>Your browser or network blocked WebGL / the 3D library. The rest of the page still works.</span></div>';});
  }finally{
    [heroEl,anaEl].forEach(e=>e.classList.remove('loading'));
  }
}
initPhones();

// Process simulation content and sequences
const processData={
  touch:{eyebrow:'INPUT → RESPONSE',title:'A touch becomes<br>an action.',description:'Your finger changes the electrical field on the screen. Sensors detect the location, the processor interprets it, and the display responds.',steps:['TOUCH','SENSOR','PROCESSOR','RESPONSE'],icons:['◉','⌁','▦','✧'],caption:'Your fingertip is detected as a change in capacitance.'},
  camera:{eyebrow:'LIGHT → IMAGE',title:'Light becomes<br>a photograph.',description:'Light passes through the lens and reaches the image sensor. The processor turns sensor data into a finished image.',steps:['LIGHT','LENS','SENSOR','IMAGE'],icons:['☼','◉','▦','▧'],caption:'The sensor converts incoming light into electrical signals.'},
  battery:{eyebrow:'POWER → ENERGY',title:'Stored energy<br>keeps you moving.',description:'Charging circuitry manages incoming power. The battery stores energy and supplies it to the components when needed.',steps:['POWER','CIRCUIT','BATTERY','DEVICE'],icons:['ϟ','⌁','▰','✦'],caption:'Energy is delivered through regulated power circuits.'}
};
let currentProcess='touch',running=false,simTimer;
function setProcess(key){currentProcess=key;const d=processData[key];document.querySelectorAll('.process-tab').forEach(t=>t.classList.toggle('active',t.dataset.process===key));document.getElementById('sim-eyebrow').textContent=d.eyebrow;document.getElementById('sim-title').innerHTML=d.title;document.getElementById('sim-description').textContent=d.description;const nodes=document.querySelectorAll('.flow-node');nodes.forEach((n,i)=>{n.querySelector('span').textContent=d.steps[i];n.querySelector('.node-icon').textContent=d.icons[i];n.classList.remove('active')});document.querySelectorAll('.flow-line').forEach(l=>l.classList.remove('running'));document.getElementById('flow-status').textContent='READY TO RUN';document.getElementById('simulation-screen').classList.remove('show');document.getElementById('simulation-screen').querySelector('span').innerHTML='INTERACTION<br>READY';running=false;clearTimeout(simTimer);}
document.querySelectorAll('.process-tab').forEach(t=>t.addEventListener('click',()=>setProcess(t.dataset.process)));
function playSimulation(){clearTimeout(simTimer);const nodes=[...document.querySelectorAll('.flow-node')],lines=[...document.querySelectorAll('.flow-line')];nodes.forEach(n=>n.classList.remove('active'));lines.forEach(l=>l.classList.remove('running'));document.getElementById('simulation-screen').classList.add('show');document.getElementById('flow-status').textContent='SIMULATION RUNNING';let i=0;function step(){if(i<nodes.length){nodes[i].classList.add('active');if(i>0)lines[i-1].classList.add('running');i++;simTimer=setTimeout(step,850);}else{lines.forEach(l=>l.classList.remove('running'));document.getElementById('flow-status').textContent='SEQUENCE COMPLETE';document.getElementById('simulation-screen').querySelector('span').innerHTML=processData[currentProcess].steps.at(-1)+'<br>COMPLETE';running=false;}}running=true;step();}
document.getElementById('play-sim').addEventListener('click',playSimulation);
document.getElementById('reset-sim').addEventListener('click',()=>setProcess(currentProcess));
