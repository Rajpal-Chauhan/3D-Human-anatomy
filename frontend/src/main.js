import './style.css';
import {createAnatomyScene} from './anatomy.js';
const API_BASE=(import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5000' : '')).replace(/\/$/,'');
const $=id=>document.getElementById(id);let scene,questions=[],index=0,score=0,answered=false;
function display(info){$('symbol').textContent=info.symbol||'✧';$('organ-name').textContent=info.name;$('organ-system').textContent=info.system;$('location').textContent=info.location;$('function').textContent=info.function;$('note').textContent=info.note}
const apiOrganIds={lung_l:'leftLung',lung_r:'rightLung'};
scene=createAnatomyScene($('anatomy-view'),async (id,info)=>{
  const apiId=apiOrganIds[id]||id;
  try{const response=await fetch(`${API_BASE}/api/organs/${apiId}`);if(!response.ok)throw new Error('No database entry for '+apiId);const data=await response.json();display({...info,...data,symbol:info.symbol});}
  catch(error){console.info('Showing built-in anatomy description:',error.message);display(info);}
},(message)=>{$('model-status').textContent=message;});
$('model-credit').textContent=scene.attribution;
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));document.querySelectorAll('.nav').forEach(n=>n.classList.remove('active'));b.classList.add('active');$(b.dataset.page+'-page').classList.add('active');$('page-title').textContent={explore:'Explore anatomy',systems:'Body systems',quiz:'Knowledge quiz'}[b.dataset.page];if(b.dataset.page==='explore')setTimeout(()=>window.dispatchEvent(new Event('resize')),50)});
$('zin').onclick=()=>scene.zoomIn();$('zout').onclick=()=>scene.zoomOut();$('reset').onclick=()=>scene.reset();$('rotate').onclick=()=>{$('rotate').textContent=scene.toggleRotate()?'Ⅱ Stop rotation':'↻ Rotate'};
document.querySelectorAll('[data-layer]').forEach(button=>{button.onclick=()=>{const layer=button.dataset.layer;const visible=!button.classList.contains('layer-on');scene.setLayerVisible(layer,visible);button.classList.toggle('layer-on',visible);};});
$('clear').onclick=()=>{scene.clear();$('symbol').textContent='♡';$('organ-name').textContent='Select an organ';$('organ-system').textContent='Waiting for selection';$('location').textContent='Click an object in the 3D model.';$('function').textContent='Organ information will appear here.';$('note').textContent='Use the model controls to explore.'};
const systems=[['Circulatory system','Heart and blood vessels transport blood around the body.','HEART INCLUDED'],['Respiratory system','Lungs and airways support gas exchange.','LUNGS INCLUDED'],['Digestive system','Organs process food and absorb nutrients.','LIVER AND STOMACH INCLUDED'],['Nervous system','Brain, spinal cord and nerves coordinate body activity.','BRAIN INCLUDED'],['Skeletal system','Bones support and protect the body.','MODEL EXPANSION PLANNED']];
$('systems').innerHTML=systems.map(s=>`<article class="card"><h3>${s[0]}</h3><p>${s[1]}</p><small>${s[2]}</small></article>`).join('');
const fallback=[
['Which organ pumps blood throughout the body?',['Brain','Heart','Liver','Stomach'],1,'The heart pumps blood through the circulatory system.'],
['Which organs are mainly responsible for gas exchange?',['Kidneys','Lungs','Intestines','Bones'],1,'The lungs exchange oxygen and carbon dioxide.'],
['Which organ is protected by the skull?',['Brain','Heart','Liver','Stomach'],0,'The skull protects the brain.'],
['Which organ produces bile?',['Heart','Liver','Lung','Brain'],1,'The liver produces bile.'],
['Which organ is part of the digestive system?',['Stomach','Brain','Heart','Trachea'],0,'The stomach mixes food with digestive juices.']
].map(q=>({question:q[0],options:q[1],answer:q[2],explanation:q[3]}));
async function load(){try{const r=await fetch('${API_BASE}/api/quiz');if(!r.ok)throw Error();return (await r.json()).questions}catch{return fallback}}
function render(){answered=false;const q=questions[index];$('q-count').textContent=`QUESTION ${index+1} OF ${questions.length}`;$('score').textContent=`Score: ${score}`;$('bar-fill').style.width=`${(index+1)/questions.length*100}%`;$('question').textContent=q.question;$('feedback').textContent='';$('next').disabled=true;$('next').textContent=index===questions.length-1?'See results →':'Next question →';$('answers').innerHTML='';q.options.forEach((o,i)=>{const b=document.createElement('button');b.className='answer';b.textContent=String.fromCharCode(65+i)+'. '+o;b.onclick=()=>choose(i);$('answers').appendChild(b)})}
function choose(i){if(answered)return;answered=true;const q=questions[index];[...$('answers').children].forEach((b,j)=>{b.disabled=true;if(j===q.answer)b.classList.add('correct');else if(j===i)b.classList.add('wrong')});if(i===q.answer)score++;$('score').textContent=`Score: ${score}`;$('feedback').textContent=(i===q.answer?'Correct! ':'Not quite. ')+q.explanation;$('next').disabled=false}
$('next').onclick=()=>{if(!answered)return;if(index<questions.length-1){index++;render()}else{$('q-count').textContent='QUIZ COMPLETED';$('question').textContent=`Your score: ${score} / ${questions.length}`;$('answers').innerHTML='';$('feedback').textContent=score>=4?'Great work! Keep learning.':'Review the topics and try again.';$('next').disabled=true}};
async function restart(){questions=await load();index=0;score=0;render()}$('restart').onclick=restart;restart();window.addEventListener('beforeunload',()=>scene?.dispose());
