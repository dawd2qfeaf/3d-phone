import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const componentData = {
  processor: {name:'Processor',kicker:'CORE SYSTEM',short:'CPU',color:0x22d3ee,description:'The processor is the smartphone’s command center. It executes instructions, processes information, and coordinates the activities of the device.',how:'Data enters the processor, is handled by billions of microscopic transistors, then instructions are sent to the right components.',fact:'Modern processors can contain billions of transistors on a tiny chip.'},
  display: {name:'Display',kicker:'VISUAL INTERFACE',short:'OLED',color:0x647bff,description:'The display turns digital signals into the images, text, and colors you see. Touch-sensitive layers also help it detect your finger.',how:'Tiny pixels emit or control light. A display controller updates them rapidly to create smooth images and responsive visuals.',fact:'A high-resolution screen contains millions of individual pixels.'},
  battery: {name:'Battery',kicker:'POWER SOURCE',short:'CELL',color:0x6ce5a2,description:'The battery stores chemical energy and supplies electrical power to every part of your smartphone.',how:'During discharge, chemical reactions move ions inside the cell while electrons flow through the external circuit to power the device.',fact:'Battery management systems monitor temperature, voltage, and charging conditions.'},
  motherboard: {name:'Motherboard',kicker:'SYSTEM CONNECTION',short:'PCB',color:0xffb86b,description:'The motherboard is the main circuit board that connects the processor, memory, sensors, and other components.',how:'Copper pathways and tiny electronic components carry signals and power between the phone’s systems.',fact:'Its components are packed tightly together across multiple circuit layers.'},
  camera: {name:'Camera',kicker:'IMAGE CAPTURE',short:'LENS',color:0xff86c8,description:'The camera captures light and converts it into digital information that can become a photo or video.',how:'The lens focuses light onto an image sensor. The sensor converts light into electrical signals, which are processed into an image.',fact:'The image sensor is made of millions of light-sensitive pixels.'},
  speaker: {name:'Speaker',kicker:'AUDIO OUTPUT',short:'SOUND',color:0x9eabff,description:'The speaker converts electrical audio signals into vibrations that create sound waves.',how:'A changing electrical signal moves a coil and diaphragm. The vibrations push air, producing the sound you hear.',fact:'Speaker size, enclosure design, and tuning all affect sound quality.'}
};

const scenes = [];
function createPhoneScene(container, exploded=false) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, container.clientWidth / container.clientHeight, .1, 100);
  camera.position.set(0, 0, 8.8);
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);
  scene.add(new THREE.AmbientLight(0xffffff,1.5));
  const key = new THREE.DirectionalLight(0x9beaff,3.2); key.position.set(4,5,6); scene.add(key);
  const rim = new THREE.PointLight(0x4169ff,18,12); rim.position.set(-4,1,-3); scene.add(rim);
  const cyan = new THREE.PointLight(0x22d3ee,8,10); cyan.position.set(3,-3,4); scene.add(cyan);

  const root = new THREE.Group(); scene.add(root);
  const shell = new THREE.Group(); root.add(shell);
  const phoneW=2.15, phoneH=4.25, depth=.23;
  const metal = new THREE.MeshStandardMaterial({color:0x4a5968,metalness:.85,roughness:.24});
  const dark = new THREE.MeshStandardMaterial({color:0x101720,metalness:.4,roughness:.25});
  const glass = new THREE.MeshPhysicalMaterial({color:0x111a25,metalness:.2,roughness:.1,clearcoat:1,clearcoatRoughness:.08});
  const backglass = new THREE.MeshPhysicalMaterial({color:0x18232e,metalness:.35,roughness:.18,clearcoat:.8});
  const screenMat = new THREE.MeshStandardMaterial({color:0x142838,emissive:0x073245,emissiveIntensity:.5,metalness:.15,roughness:.2});
  const frame = new THREE.Mesh(new THREE.BoxGeometry(phoneW,phoneH,depth),metal); shell.add(frame);
  const front = new THREE.Mesh(new THREE.BoxGeometry(phoneW-.12,phoneH-.12,.035),glass); front.position.z=.14; shell.add(front);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(phoneW-.22,phoneH-.26,.02),screenMat); screen.position.z=.17; shell.add(screen);
  const back = new THREE.Mesh(new THREE.BoxGeometry(phoneW-.12,phoneH-.12,.035),backglass); back.position.z=-.14; shell.add(back);
  const island = new THREE.Mesh(new THREE.BoxGeometry(.46,.82,.06),dark); island.position.set(-.62,1.48,-.19); shell.add(island);
  for(let i=0;i<3;i++){let lens=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.035,24),new THREE.MeshStandardMaterial({color:0x10131a,metalness:.5,roughness:.12}));lens.rotation.x=Math.PI/2;lens.position.set(-.62+(i%2)*.19,1.68-Math.floor(i/2)*.32,-.23);shell.add(lens);}
  const notch = new THREE.Mesh(new THREE.BoxGeometry(.48,.11,.025),dark);notch.position.set(0,1.96,.2);shell.add(notch);
  const parts={};
  function part(key, geometry, material, position, rotation={x:0,y:0,z:0}) {
    const group=new THREE.Group(); group.position.set(...position); group.rotation.set(rotation.x,rotation.y,rotation.z);
    const mesh=new THREE.Mesh(geometry,material); group.add(mesh); group.userData.component=key; group.traverse(o=>{if(o.isMesh)o.userData.component=key});
    root.add(group); parts[key]=group; return group;
  }
  // Internal layer stack; positioned behind the front glass when assembled.
  parts.display=part('display',new THREE.BoxGeometry(phoneW-.18,phoneH-.28,.055),new THREE.MeshStandardMaterial({color:0x253d5b,emissive:0x081d36,metalness:.3,roughness:.2}),[0,0,.43]);
  parts.battery=part('battery',new THREE.BoxGeometry(1.12,2.12,.16),new THREE.MeshStandardMaterial({color:0x263b49,metalness:.4,roughness:.4}),[0,-.15,.1]);
  const batteryLabel=new THREE.Mesh(new THREE.BoxGeometry(.78,1.35,.018),new THREE.MeshStandardMaterial({color:0x14212b}));batteryLabel.position.z=.1;parts.battery.add(batteryLabel);
  parts.motherboard=part('motherboard',new THREE.BoxGeometry(1.5,.82,.12),new THREE.MeshStandardMaterial({color:0x1b514d,metalness:.35,roughness:.4}),[0,1.42,.12]);
  const circuitLines=new THREE.Group();parts.motherboard.add(circuitLines);
  for(let i=0;i<5;i++){const trace=new THREE.Mesh(new THREE.BoxGeometry(.08,.55,.008),new THREE.MeshStandardMaterial({color:0x65b8a5}));trace.position.set(-.55+i*.27,0,.07);circuitLines.add(trace);}
  parts.processor=part('processor',new THREE.BoxGeometry(.48,.48,.16),new THREE.MeshStandardMaterial({color:0x273d54,metalness:.7,roughness:.25}),[.05,1.42,.25]);
  const cpuTop=new THREE.Mesh(new THREE.BoxGeometry(.32,.32,.01),new THREE.MeshStandardMaterial({color:0x0b1823,emissive:0x0b4254,emissiveIntensity:.6}));cpuTop.position.z=.09;parts.processor.add(cpuTop);
  parts.camera=part('camera',new THREE.CylinderGeometry(.28,.28,.16,32),new THREE.MeshStandardMaterial({color:0x26374b,metalness:.8,roughness:.2}),[-.62,1.48,-.48],{x:Math.PI/2});
  const cameraLens=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.03,32),new THREE.MeshPhysicalMaterial({color:0x12253d,metalness:.4,roughness:.05,clearcoat:1}));cameraLens.rotation.x=Math.PI/2;cameraLens.position.z=.1;parts.camera.add(cameraLens);
  parts.speaker=part('speaker',new THREE.BoxGeometry(.8,.16,.12),new THREE.MeshStandardMaterial({color:0x34414e,metalness:.7,roughness:.4}),[0,-1.85,.1]);
  for(let i=0;i<7;i++){const hole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.02,8),dark);hole.rotation.x=Math.PI/2;hole.position.x=-.28+i*.09;hole.position.z=.08;parts.speaker.add(hole);}
  // subtle side buttons
  const btn=new THREE.Mesh(new THREE.BoxGeometry(.06,.38,.12),metal);btn.position.set(phoneW/2+.01,.8,0);shell.add(btn);
  const btn2=new THREE.Mesh(new THREE.BoxGeometry(.06,.24,.12),metal);btn2.position.set(-phoneW/2-.01,.65,0);shell.add(btn2);

  const selectable=[...Object.entries(parts).map(([key,obj])=>({key,obj})),{key:'display',obj:screen}];
  const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  let rotationX=-.16,rotationY=.42,dragging=false,lastX=0,lastY=0,hovered=null,selected=null;
  const basePositions={};for(const [key,obj] of Object.entries(parts))basePositions[key]=obj.position.clone();
  const explodedPositions={
    display:[0,0,1.22],battery:[0,-.15,.25],motherboard:[0,1.62,-.72],processor:[.08,1.62,-1.12],camera:[-.65,1.62,-1.35],speaker:[0,-2.02,-.85]
  };
  function setExploded(value){for(const key in parts){const target=value?new THREE.Vector3(...explodedPositions[key]):basePositions[key];parts[key].userData.target=target.clone();}shell.userData.targetScale=value?.97:1;}
  setExploded(exploded);
  function select(key){selected=key;container.dispatchEvent(new CustomEvent('phone-component',{detail:key}));}
  renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture?.(e.pointerId);});
  renderer.domElement.addEventListener('pointerup',e=>{if(!dragging)return;dragging=false;pointer.x=(e.clientX/container.clientWidth)*2-1;pointer.y=-(e.clientY/container.clientHeight)*2+1;raycaster.setFromCamera(pointer,camera);const meshes=[];root.traverse(o=>{if(o.isMesh&&o.visible)meshes.push(o)});const hits=raycaster.intersectObjects(meshes,false);if(hits.length){const k=hits[0].object.userData.component;if(k)select(k);}});
  renderer.domElement.addEventListener('pointermove',e=>{if(dragging){rotationY+=(e.clientX-lastX)*.008;rotationX+=(e.clientY-lastY)*.006;rotationX=Math.max(-1.15,Math.min(1.15,rotationX));lastX=e.clientX;lastY=e.clientY;}});
  renderer.domElement.addEventListener('pointercancel',()=>dragging=false);
  renderer.domElement.addEventListener('wheel',e=>{camera.position.z=Math.max(6,Math.min(12,camera.position.z+e.deltaY*.008));},{passive:true});
  const clock=new THREE.Clock();
  function animate(){requestAnimationFrame(animate);const t=clock.getElapsedTime();root.rotation.x=rotationX+(exploded?0:Math.sin(t*.55)*.025);root.rotation.y=rotationY+(exploded?0:Math.sin(t*.4)*.04);
    for(const [key,obj] of Object.entries(parts)){if(obj.userData.target)obj.position.lerp(obj.userData.target,.08);const active=key===selected;obj.traverse(m=>{if(m.isMesh&&m.material){if(!m.userData.originalEmissive&&m.material.emissive)m.userData.originalEmissive=m.material.emissive.clone();if(m.material.emissive){m.material.emissive.set(active?componentData[key].color:0x000000);m.material.emissiveIntensity=active?.5:0;}}});}
    renderer.render(scene,camera);}
  animate();
  const resize=new ResizeObserver(()=>{camera.aspect=container.clientWidth/container.clientHeight;camera.updateProjectionMatrix();renderer.setSize(container.clientWidth,container.clientHeight);});resize.observe(container);
  return {setExploded,select,reset(){rotationX=-.16;rotationY=.42;camera.position.z=8.8;selected=null;setExploded(false);},selectKey(key){select(key);}};
}

const heroPhone=createPhoneScene(document.getElementById('hero-canvas'),false);
const anatomyPhone=createPhoneScene(document.getElementById('anatomy-canvas'),true);
document.getElementById('assemble-btn').addEventListener('click',()=>anatomyPhone.setExploded(false));
document.getElementById('disassemble-btn').addEventListener('click',()=>anatomyPhone.setExploded(true));
document.getElementById('reset-view').addEventListener('click',()=>anatomyPhone.reset());

function updateComponent(key){
  const d=componentData[key];if(!d)return;
  document.getElementById('component-kicker').textContent=d.kicker;
  document.getElementById('component-name').textContent=d.name;
  document.getElementById('component-description').textContent=d.description;
  document.getElementById('component-how').textContent=d.how;
  document.getElementById('component-fact').textContent=d.fact;
  document.querySelector('.visual-chip').textContent=d.short;
  document.querySelector('.visual-chip').style.color='#'+d.color.toString(16).padStart(6,'0');
  document.querySelector('.visual-chip').style.borderColor='#'+d.color.toString(16).padStart(6,'0');
  document.querySelector('.visual-ring').style.borderColor='#'+d.color.toString(16).padStart(6,'0')+'55';
  document.querySelectorAll('.component-tab').forEach(tab=>tab.classList.toggle('selected',tab.dataset.component===key));
  anatomyPhone.selectKey(key);
}
document.querySelectorAll('.component-tab').forEach(tab=>tab.addEventListener('click',()=>updateComponent(tab.dataset.component)));
document.getElementById('anatomy-canvas').addEventListener('phone-component',e=>updateComponent(e.detail));
document.getElementById('hero-canvas').addEventListener('phone-component',e=>{document.querySelector('#anatomy').scrollIntoView({behavior:'smooth'});updateComponent(e.detail);});
document.getElementById('close-panel').addEventListener('click',()=>document.getElementById('component-panel').classList.toggle('closed'));
updateComponent('processor');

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
