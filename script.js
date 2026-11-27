import { initSimulation } from './simulation.js';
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


initSimulation();
