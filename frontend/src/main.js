import './style.css';
import { createAnatomyScene } from './anatomy.js';
import { ANATOMY_STRUCTURES } from 'open-anatomy-3d';

const API_BASE = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5000' : '')).replace(/\/$/, '');
const $ = (id) => document.getElementById(id);
let scene;
let questions = [];
let index = 0;
let score = 0;
let answered = false;

const layerNames = ['skin', 'muscles', 'skeleton', 'joints', 'organs', 'vessels', 'nerves'];
const defaultLayers = {
  skin: true, muscles: false, skeleton: true, joints: true,
  organs: true, vessels: true, nerves: true
};
const apiOrganIds = { lung_l: 'leftLung', lung_r: 'rightLung' };

function display(info) {
  $('symbol').textContent = info.symbol || '✧';
  $('organ-name').textContent = info.name || 'Selected structure';
  $('organ-system').textContent = info.system || 'Anatomical structure';
  $('location').textContent = info.location || 'Position shown in the 3D reference model.';
  $('function').textContent = info.function || 'Educational information is not yet available for this structure.';
  $('note').textContent = info.note || 'Use the structure list and body-layer controls to explore.';
}

async function selectAnatomyStructure(id, info) {
  const apiId = apiOrganIds[id] || id;
  try {
    const response = await fetch(`${API_BASE}/api/organs/${apiId}`);
    if (!response.ok) throw new Error('No database entry for ' + apiId);
    const data = await response.json();
    display({ ...info, ...data, symbol: info.symbol });
  } catch (error) {
    console.info('Showing anatomy model description:', error.message);
    display(info);
  }
}

scene = createAnatomyScene(
  $('anatomy-view'),
  selectAnatomyStructure,
  (message) => { $('model-status').textContent = message; },
  'male'
);
$('model-credit').textContent = scene.attribution;

function setLayerButton(name, visible) {
  const button = document.querySelector(`[data-layer="${name}"]`);
  if (!button) return;
  button.classList.toggle('layer-on', visible);
  button.setAttribute('aria-pressed', String(visible));
}
function toggleLayer(button) {
  const name = button.dataset.layer;
  const visible = !button.classList.contains('layer-on');
  scene.setLayerVisible(name, visible);
  setLayerButton(name, visible);
}
document.querySelectorAll('[data-layer]').forEach((button) => {
  button.addEventListener('click', () => toggleLayer(button));
});
function applyReferenceLayers() {
  for (const name of layerNames) {
    const visible = defaultLayers[name];
    scene.setLayerVisible(name, visible);
    setLayerButton(name, visible);
  }
}
$('show-all').addEventListener('click', applyReferenceLayers);

$('male-model').addEventListener('click', () => setSex('male'));
$('female-model').addEventListener('click', () => setSex('female'));
function setSex(sex) {
  scene.setSex(sex);
  document.querySelectorAll('.sex-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.sex === sex);
    button.setAttribute('aria-pressed', String(button.dataset.sex === sex));
  });
}

$('zin').onclick = () => scene.zoomIn();
$('zout').onclick = () => scene.zoomOut();
$('reset').onclick = () => scene.reset();
$('rotate').onclick = () => {
  $('rotate').textContent = scene.toggleRotate() ? 'Ⅱ Stop rotation' : '↻ Rotate';
};

$('clear').onclick = () => {
  scene.clear();
  display({
    name: 'Select a structure',
    system: 'Anatomy explorer',
    location: 'Click a structure in the model or choose one from the list.',
    function: 'Educational information will appear here.',
    note: 'Use the body-layer controls to explore anatomy.',
    symbol: '✧'
  });
  document.querySelectorAll('.structure-item.selected').forEach((item) => item.classList.remove('selected'));
};

const structureList = $('structure-list');
const search = $('structure-search');
const structures = [...ANATOMY_STRUCTURES].sort((a, b) =>
  (a.category || a.system || '').localeCompare(b.category || b.system || '') ||
  (a.label || a.key).localeCompare(b.label || b.key)
);
$('structure-count').textContent = String(structures.length);
$('visible-count').textContent = `${structures.length} available`;
$('system-count').textContent = String(new Set(structures.map((item) => item.system)).size);

const systemDescriptions = {
  skin: 'Outer protective covering, temperature regulation and sensation.',
  muscles: 'Movement, posture and stabilization of joints.',
  skeleton: 'Support, protection and movement through the bones.',
  joints: 'Connections between bones that allow movement.',
  organs: 'Specialized structures that perform essential body functions.',
  vessels: 'Arteries and veins transport blood throughout the body.',
  nerves: 'Signals between the brain, spinal cord and body tissues.'
};
const systemTitles = {
  skin: 'Integumentary system',
  muscles: 'Muscular system',
  skeleton: 'Skeletal system',
  joints: 'Joints',
  organs: 'Organs',
  vessels: 'Cardiovascular system',
  nerves: 'Nervous system'
};
$('systems').innerHTML = layerNames.map((name) =>
  `<article class="card"><h3>${systemTitles[name]}</h3><p>${systemDescriptions[name]}</p><small>${name.toUpperCase()}</small></article>`
).join('');

function renderStructureList() {
  const term = search.value.trim().toLowerCase();
  const filtered = structures.filter((item) =>
    [item.key, item.label, item.category, item.system]
      .filter(Boolean).join(' ').toLowerCase().includes(term)
  );
  structureList.replaceChildren();
  $('visible-count').textContent = `${filtered.length} of ${structures.length} shown`;

  if (!filtered.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No structures match your search.';
    structureList.appendChild(empty);
    return;
  }

  const groups = new Map();
  for (const item of filtered) {
    const groupName = item.category || systemTitles[item.system] || item.system || 'Other structures';
    if (!groups.has(groupName)) groups.set(groupName, []);
    groups.get(groupName).push(item);
  }

  for (const [groupName, items] of groups) {
    const heading = document.createElement('div');
    heading.className = 'structure-group-title';
    heading.textContent = `${groupName} · ${items.length}`;
    structureList.appendChild(heading);

    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'structure-item';
      button.dataset.key = item.key;
      button.title = `Select ${item.label || item.key}`;

      const dot = document.createElement('span');
      dot.className = `dot ${item.system || 'organs'}-dot`;
      dot.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = item.label || item.key.replaceAll('_', ' ');
      button.append(dot, label);
      button.addEventListener('click', () => {
        const layer = item.system;
        if (layer && !scene.getLayers()[layer]) {
          scene.setLayerVisible(layer, true);
          setLayerButton(layer, true);
        }
        const success = scene.selectStructure(item.key);
        if (success) {
          document.querySelectorAll('.structure-item.selected').forEach((node) => node.classList.remove('selected'));
          button.classList.add('selected');
        } else {
          $('model-status').textContent = 'This structure is not available in the loaded model.';
        }
      });
      structureList.appendChild(button);
    }
  }
}
search.addEventListener('input', renderStructureList);
renderStructureList();

document.querySelectorAll('.nav').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.page').forEach((page) => page.classList.remove('active'));
    document.querySelectorAll('.nav').forEach((nav) => nav.classList.remove('active'));
    button.classList.add('active');
    $(button.dataset.page + '-page').classList.add('active');
    $('page-title').textContent = {
      explore: 'Explore anatomy',
      systems: 'Body systems',
      quiz: 'Knowledge quiz'
    }[button.dataset.page];
    if (button.dataset.page === 'explore') {
      setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    }
  });
});

const fallback = [
  ['Which organ pumps blood throughout the body?', ['Brain', 'Heart', 'Liver', 'Stomach'], 1, 'The heart pumps blood through the circulatory system.'],
  ['Which organs are mainly responsible for gas exchange?', ['Kidneys', 'Lungs', 'Intestines', 'Bones'], 1, 'The lungs exchange oxygen and carbon dioxide.'],
  ['Which organ is protected by the skull?', ['Brain', 'Heart', 'Liver', 'Stomach'], 0, 'The skull protects the brain.'],
  ['Which organ produces bile?', ['Heart', 'Liver', 'Lung', 'Brain'], 1, 'The liver produces bile.'],
  ['Which organ is part of the digestive system?', ['Stomach', 'Brain', 'Heart', 'Trachea'], 0, 'The stomach mixes food with digestive juices.']
].map((q) => ({ question: q[0], options: q[1], answer: q[2], explanation: q[3] }));

async function loadQuestions() {
  try {
    const response = await fetch(`${API_BASE}/api/quiz`);
    if (!response.ok) throw new Error('Quiz endpoint unavailable');
    return (await response.json()).questions;
  } catch {
    return fallback;
  }
}
function renderQuestion() {
  answered = false;
  const question = questions[index];
  $('q-count').textContent = `QUESTION ${index + 1} OF ${questions.length}`;
  $('score').textContent = `Score: ${score}`;
  $('bar-fill').style.width = `${(index + 1) / questions.length * 100}%`;
  $('question').textContent = question.question;
  $('feedback').textContent = '';
  $('next').disabled = true;
  $('next').textContent = index === questions.length - 1 ? 'See results →' : 'Next question →';
  $('answers').replaceChildren();
  question.options.forEach((option, i) => {
    const button = document.createElement('button');
    button.className = 'answer';
    button.textContent = `${String.fromCharCode(65 + i)}. ${option}`;
    button.onclick = () => chooseAnswer(i);
    $('answers').appendChild(button);
  });
}
function chooseAnswer(choice) {
  if (answered) return;
  answered = true;
  const question = questions[index];
  [...$('answers').children].forEach((button, i) => {
    button.disabled = true;
    if (i === question.answer) button.classList.add('correct');
    else if (i === choice) button.classList.add('wrong');
  });
  if (choice === question.answer) score += 1;
  $('score').textContent = `Score: ${score}`;
  $('feedback').textContent = (choice === question.answer ? 'Correct! ' : 'Not quite. ') + question.explanation;
  $('next').disabled = false;
}
$('next').onclick = () => {
  if (!answered) return;
  if (index < questions.length - 1) {
    index += 1;
    renderQuestion();
  } else {
    $('q-count').textContent = 'QUIZ COMPLETED';
    $('question').textContent = `Your score: ${score} / ${questions.length}`;
    $('answers').replaceChildren();
    $('feedback').textContent = score >= 4 ? 'Great work! Keep learning.' : 'Review the topics and try again.';
    $('next').disabled = true;
  }
};
async function restartQuiz() {
  questions = await loadQuestions();
  index = 0;
  score = 0;
  renderQuestion();
}
$('restart').onclick = restartQuiz;
restartQuiz();

window.addEventListener('beforeunload', () => scene?.dispose());
