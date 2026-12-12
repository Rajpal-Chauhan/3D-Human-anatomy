import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ANATOMY_BY_KEY, ANATOMY_STRUCTURES, modelUrl, ATTRIBUTION } from 'open-anatomy-3d';

export const organInfo = {
  brain: { name: 'Brain', system: 'Nervous system', location: 'Inside the skull.', function: 'Processes information and coordinates many body functions.', note: 'The brain and spinal cord form the central nervous system.', symbol: '✧' },
  heart: { name: 'Heart', system: 'Cardiovascular system', location: 'In the chest, between the lungs.', function: 'Pumps blood through the pulmonary and systemic circulation.', note: 'The heart has four chambers.', symbol: '♡' },
  lung_l: { name: 'Left lung', system: 'Respiratory system', location: 'Left side of the chest cavity.', function: 'Exchanges oxygen and carbon dioxide between air and blood.', note: 'The left lung has two lobes.', symbol: '◉' },
  lung_r: { name: 'Right lung', system: 'Respiratory system', location: 'Right side of the chest cavity.', function: 'Exchanges oxygen and carbon dioxide between air and blood.', note: 'The right lung typically has three lobes.', symbol: '◉' },
  liver: { name: 'Liver', system: 'Digestive system', location: 'Upper right area of the abdomen.', function: 'Processes nutrients, helps remove substances from the blood and produces bile.', note: 'The liver is a major metabolic organ.', symbol: '◆' },
  stomach: { name: 'Stomach', system: 'Digestive system', location: 'Upper abdomen, mostly toward the left.', function: 'Stores food and mixes it with digestive juices.', note: 'Digestion continues in the small intestine.', symbol: '◒' },
  kidney_l: { name: 'Left kidney', system: 'Urinary system', location: 'Toward the back of the upper abdomen.', function: 'Filters blood, removes waste and helps regulate fluid balance.', note: 'The kidneys produce urine.', symbol: '◉' },
  kidney_r: { name: 'Right kidney', system: 'Urinary system', location: 'Toward the back of the upper abdomen.', function: 'Filters blood, removes waste and helps regulate fluid balance.', note: 'Most people have two kidneys.', symbol: '◉' },
  pancreas: { name: 'Pancreas', system: 'Digestive and endocrine systems', location: 'Behind the stomach.', function: 'Produces digestive enzymes and hormones including insulin.', note: 'It has both digestive and hormone-related roles.', symbol: '◆' },
  spleen: { name: 'Spleen', system: 'Lymphatic system', location: 'Upper left abdomen, near the stomach.', function: 'Filters blood and supports immune function.', note: 'It is part of the lymphatic/immune system.', symbol: '◆' },
  small_intestine: { name: 'Small intestine', system: 'Digestive system', location: 'Central abdomen.', function: 'Completes much of digestion and absorbs nutrients.', note: 'It includes the duodenum, jejunum and ileum.', symbol: '↝' },
  large_intestine: { name: 'Large intestine', system: 'Digestive system', location: 'Frames much of the small intestine.', function: 'Absorbs water and helps form stool.', note: 'The colon is the largest part of the large intestine.', symbol: '↝' },
  bladder: { name: 'Urinary bladder', system: 'Urinary system', location: 'In the pelvis.', function: 'Stores urine until it is released.', note: 'The bladder is part of the urinary tract.', symbol: '◉' }
};

const DEFAULT_LAYERS = {
  skin: true,
  muscles: false,
  skeleton: true,
  joints: true,
  organs: true,
  vessels: true,
  nerves: true
};

const SYSTEM_MATERIAL = {
  joints:   { color: '#ff9a3c', opacity: 0, roughness: 0.4 },
  skeleton: { color: '#efe6d2', opacity: 0.55, roughness: 0.7 },
  muscles:  { color: '#b5463d', opacity: 0.85, roughness: 0.6 },
  organs:   { color: '#c96f5d', opacity: 1, roughness: 0.45 },
  vessels:  { color: '#c0392b', opacity: 1, roughness: 0.35 },
  nerves:   { color: '#f2c14e', opacity: 1, roughness: 0.5 }
};
const PICK_PRIORITY = { joints: 4, organs: 3, muscles: 2, vessels: 1, nerves: 1, skeleton: 0, skin: -1 };
const MODEL_GROUPS = ['skin', 'skeleton', 'muscles', 'organs', 'vessels', 'nerves'];
const JOINT_RADIUS = 0.038;
const noRaycast = () => {};

function makeSkinMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color('#e9b596') },
      uRim: { value: new THREE.Color('#d98c6a') }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uRim;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float f = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        float rim = pow(f, 2.2);
        vec3 col = mix(uColor, uRim, rim);
        float light = 0.75 + 0.25 * max(dot(normalize(vNormal), normalize(vec3(0.3, 0.6, 0.8))), 0.0);
        gl_FragColor = vec4(col * light, 0.07 + 0.5 * rim);
      }
    `
  });
}

function makeInfo(key, structure) {
  const known = organInfo[key];
  if (known) return { ...known, key };
  const system = structure?.system || 'organs';
  const descriptions = {
    skin: ['Integumentary system', 'Skin forms the body’s protective outer covering and contributes to temperature regulation and sensation.'],
    muscles: ['Muscular system', 'Skeletal muscles contract to move body parts, stabilize joints and maintain posture.'],
    skeleton: ['Skeletal system', 'Bones support the body, protect internal organs and act as levers for movement.'],
    joints: ['Musculoskeletal system', 'Joints connect bones and allow different ranges of movement.'],
    vessels: ['Cardiovascular system', 'Blood vessels carry blood between the heart and body tissues.'],
    nerves: ['Nervous system', 'Nerves carry signals between the brain, spinal cord and the rest of the body.'],
    organs: ['Organ systems', 'Organs carry out specialized functions that keep the body working.']
  };
  const [systemName, functionText] = descriptions[system] || descriptions.organs;
  return {
    key,
    name: structure?.label || key.replaceAll('_', ' '),
    system: systemName,
    location: 'Anatomical position shown in the 3D male-body model.',
    function: functionText,
    note: 'Select other structures to compare their location and function.',
    symbol: system === 'muscles' ? '〰' : system === 'skeleton' ? '◇' : '✧'
  };
}

export function createAnatomyScene(container, onSelect, onStatus = () => {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x171719);

  const camera = new THREE.PerspectiveCamera(
    30,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.05,
    50
  );
  const target = new THREE.Vector3(0, 0.92, 0);
  const defaultDistance = 3.55;
  camera.position.set(0, target.y + 0.1, defaultDistance);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x171719, 1);
  container.replaceChildren(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a58f, 1.1));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
  keyLight.position.set(2, 4, 3);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.7);
  fillLight.position.set(-3, 2, -2);
  scene.add(fillLight);
  const backLight = new THREE.DirectionalLight(0xffffff, 0.5);
  backLight.position.set(0, 1, -4);
  scene.add(backLight);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.target.copy(target);
  controls.minDistance = 0.6;
  controls.maxDistance = 6;
  controls.rotateSpeed = 0.7;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let modelRoot = null;
  let selectedPart = null;
  let frameId = 0;
  let disposed = false;
  let layerVisibility = { ...DEFAULT_LAYERS };
  const systemGroups = new Map();
  const parts = new Map();
  const ownedMaterials = [];
  let jointGeometry = null;

  function setStatus(message) {
    onStatus(message);
  }

  function setLayerVisible(system, visible) {
    layerVisibility[system] = visible;
    const group = systemGroups.get(system);
    if (group) group.visible = visible;

    const systemParts = [...parts.values()].filter(part => part.system === system);
    for (const part of systemParts) {
      for (const mesh of part.meshes) {
        mesh.raycast = visible ? (mesh.userData.originalRaycast || THREE.Mesh.prototype.raycast) : noRaycast;
      }
    }
  }

  function restoreSelection() {
    if (!selectedPart) return;
    for (const material of selectedPart.materials) {
      const base = SYSTEM_MATERIAL[selectedPart.system] || SYSTEM_MATERIAL.organs;
      material.emissive.set(0x000000);
      material.emissiveIntensity = 0;
      material.opacity = selectedPart.system === 'joints' ? 0 : base.opacity;
      material.transparent = material.opacity < 1;
      material.depthWrite = material.opacity >= 1 && selectedPart.system !== 'joints';
      material.needsUpdate = true;
    }
    selectedPart = null;
  }

  function clearModel() {
    if (!modelRoot) return;
    scene.remove(modelRoot);
    for (const material of ownedMaterials) material.dispose();
    ownedMaterials.length = 0;
    jointGeometry?.dispose();
    jointGeometry = null;
    systemGroups.clear();
    parts.clear();
    selectedPart = null;
    modelRoot = null;
  }

  function createPartMaterial(structure) {
    const config = SYSTEM_MATERIAL[structure.system] || SYSTEM_MATERIAL.organs;
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(structure.color || config.color),
      roughness: config.roughness,
      metalness: 0,
      transparent: config.opacity < 1,
      opacity: config.opacity,
      depthWrite: config.opacity >= 1
    });
    ownedMaterials.push(material);
    return material;
  }

  function buildModel(gltf) {
    const root = gltf.scene;
    const skinMaterial = makeSkinMaterial();
    ownedMaterials.push(skinMaterial);

    root.updateMatrixWorld(true);
    root.traverse((object) => {
      if (object.parent === root && MODEL_GROUPS.includes(object.name)) {
        systemGroups.set(object.name, object);
      }
      if (!object.isMesh) return;

      let owner = object;
      while (owner && !ANATOMY_BY_KEY[owner.name]) owner = owner.parent;
      if (!owner) return;

      const structure = ANATOMY_BY_KEY[owner.name];
      object.userData.anatomyKey = structure.key;
      object.userData.system = structure.system;
      object.userData.originalRaycast = object.raycast;

      if (structure.system === 'skin') {
        object.material = skinMaterial;
        object.raycast = noRaycast;
        object.renderOrder = 10;
        return;
      }

      const material = createPartMaterial(structure);
      object.material = material;

      let part = parts.get(structure.key);
      if (!part) {
        part = { key: structure.key, system: structure.system, meshes: [], materials: [] };
        parts.set(structure.key, part);
      }
      part.meshes.push(object);
      part.materials.push(material);
    });

    const joints = new THREE.Group();
    joints.name = 'joints';
    root.add(joints);
    systemGroups.set('joints', joints);
    jointGeometry = new THREE.SphereGeometry(JOINT_RADIUS, 24, 16);
    for (const structure of ANATOMY_STRUCTURES) {
      if (structure.system !== 'joints' || !structure.anchor) continue;
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(structure.color || SYSTEM_MATERIAL.joints.color),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        roughness: 0.4
      });
      ownedMaterials.push(material);
      const mesh = new THREE.Mesh(jointGeometry, material);
      mesh.position.set(...structure.anchor);
      mesh.renderOrder = 5;
      mesh.userData.anatomyKey = structure.key;
      mesh.userData.system = 'joints';
      mesh.userData.originalRaycast = mesh.raycast;
      joints.add(mesh);
      parts.set(structure.key, {
        key: structure.key, system: 'joints', meshes: [mesh], materials: [material]
      });
    }

    modelRoot = root;
    for (const [system, group] of systemGroups) group.visible = layerVisibility[system];

    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    controls.target.copy(center);
    camera.near = Math.max(0.001, maxDim / 1000);
    camera.far = maxDim * 30;
    camera.position.set(center.x, center.y + size.y * 0.015, center.z + maxDim * 1.35);
    camera.updateProjectionMatrix();
    controls.minDistance = maxDim * 0.35;
    controls.maxDistance = maxDim * 5;
    controls.update();
  }

  async function loadMaleModel() {
    setStatus('Loading male 3D anatomy model…');
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(modelUrl('male'));
      if (disposed) return;
      clearModel();
      buildModel(gltf);
      setStatus('Male anatomy model loaded. Select a structure or use the layer controls.');
    } catch (error) {
      console.error('Could not load the male anatomy model:', error);
      setStatus('The male 3D model could not load. Refresh the page and check your internet connection.');
    }
  }

  function selectStructure(key) {
    const part = parts.get(key);
    if (!part) return false;
    const mesh = part.meshes.find(item => item.visible);
    if (!mesh) return false;

    restoreSelection();
    selectedPart = part;
    for (const material of part.materials) {
      material.emissive.set(0x28c9b7);
      material.emissiveIntensity = 0.55;
      if (part.system === 'joints') {
        material.opacity = 0.65;
        material.transparent = true;
        material.depthWrite = false;
      }
      material.needsUpdate = true;
    }
    onSelect(key, makeInfo(key, ANATOMY_BY_KEY[key]));
    return true;
  }

  function handleClick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (!modelRoot) return;
    const meshes = [];
    modelRoot.traverse(object => {
      if (object.isMesh && object.visible && object.userData.anatomyKey && object.userData.system !== 'skin') {
        meshes.push(object);
      }
    });

    let best = null;
    for (const hit of raycaster.intersectObjects(meshes, false)) {
      const system = hit.object.userData.system;
      if (!best) { best = hit; continue; }
      const currentPriority = PICK_PRIORITY[best.object.userData.system] ?? 0;
      const nextPriority = PICK_PRIORITY[system] ?? 0;
      if (nextPriority > currentPriority && (system === 'organs' || system === 'joints')) best = hit;
    }
    const key = best?.object.userData.anatomyKey;
    if (key) selectStructure(key);
  }

  renderer.domElement.addEventListener('click', handleClick);
  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', () => { renderer.domElement.style.cursor = 'grabbing'; });
  renderer.domElement.addEventListener('pointerup', () => { renderer.domElement.style.cursor = 'grab'; });

  function animate() {
    frameId = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  const resizeObserver = new ResizeObserver(() => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });
  resizeObserver.observe(container);
  loadMaleModel();

  return {
    zoomIn() { dolly(1 / 1.18); },
    zoomOut() { dolly(1.18); },
    reset() {
      if (!modelRoot) return;
      const bounds = new THREE.Box3().setFromObject(modelRoot);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      camera.position.set(center.x, center.y + size.y * 0.015, center.z + maxDim * 1.35);
      controls.target.copy(center);
      controls.update();
      restoreSelection();
    },
    toggleRotate() {
      controls.autoRotate = !controls.autoRotate;
      return controls.autoRotate;
    },
    setLayerVisible,
    selectStructure,
    getLayers() { return { ...layerVisibility }; },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('click', handleClick);
      controls.dispose();
      renderer.dispose();
      clearModel();
    },
    attribution: ATTRIBUTION
  };
}
