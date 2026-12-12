import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ANATOMY_BY_KEY, ANATOMY_STRUCTURES, modelUrl, ATTRIBUTION } from 'open-anatomy-3d';

// Educational descriptions shown when the selected mesh is a major organ.
export const organInfo = {
  brain: { name: 'Brain', system: 'Nervous system', location: 'Inside the skull.', function: 'Processes information and coordinates many body functions.', note: 'The brain and spinal cord form the central nervous system.', symbol: '✧' },
  heart: { name: 'Heart', system: 'Circulatory system', location: 'In the chest, between the lungs.', function: 'Pumps blood through the pulmonary and systemic circulation.', note: 'The heart has four chambers.', symbol: '♡' },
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
  urinary_bladder: { name: 'Urinary bladder', system: 'Urinary system', location: 'In the pelvis.', function: 'Stores urine until it is released.', note: 'The bladder is part of the urinary tract.', symbol: '◉' }
};

function makeInfo(key, structure) {
  const known = organInfo[key];
  if (known) return { ...known, key };
  return {
    key,
    name: structure?.label || key.replaceAll('_', ' '),
    system: structure?.system || structure?.category || 'Anatomical structure',
    location: 'Select this structure in the 3D model to explore it.',
    function: 'A detailed description for this structure can be added to the project database.',
    note: 'Educational 3D reference model.',
    symbol: '✧'
  };
}

export function createAnatomyScene(container, onSelect, onStatus = () => {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x171719);
  const camera = new THREE.PerspectiveCamera(32, container.clientWidth / container.clientHeight, 0.01, 100);
  camera.position.set(0, 0.9, 3.8);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.replaceChildren(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a58f, 1.35));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
  keyLight.position.set(2, 4, 3);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.7);
  fillLight.position.set(-3, 2, -2);
  scene.add(fillLight);
  const backLight = new THREE.DirectionalLight(0xffffff, 0.45);
  backLight.position.set(0, 1, -4);
  scene.add(backLight);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 0.85, 0);
  controls.minDistance = 0.7;
  controls.maxDistance = 8;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let modelRoot = null;
  let selectedMesh = null;
  let frameId;
  let disposed = false;
  let originalMaterials = new Map();
  let systemGroups = new Map();
  let parts = new Map();
  let ownedMaterials = [];
  let jointGeometry = null;
  let selectedPart = null;
  let currentSex = 'male';
  let loadVersion = 0;
  let layerVisibility = { skin: true, muscles: false, skeleton: true, joints: true, organs: true, vessels: true, nerves: true };

  function setStatus(message) { onStatus(message); }

  const SYSTEM_MATERIAL = {
    joints: { color: '#ff9a3c', opacity: 0, roughness: 0.4 },
    skeleton: { color: '#efe6d2', opacity: 0.55, roughness: 0.7 },
    muscles: { color: '#b5463d', opacity: 0.85, roughness: 0.6 },
    organs: { color: '#c96f5d', opacity: 1, roughness: 0.45 },
    vessels: { color: '#c0392b', opacity: 1, roughness: 0.35 },
    nerves: { color: '#f2c14e', opacity: 1, roughness: 0.5 }
  };
  const PICK_PRIORITY = { joints: 4, organs: 3, muscles: 2, vessels: 1, nerves: 1, skeleton: 0, skin: -1 };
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

  function setLayerVisible(name, visible) {
    layerVisibility[name] = visible;
    const group = systemGroups.get(name);
    if (group) group.visible = visible;
  }

  function restoreSelection() {
    if (!selectedPart) return;
    selectedPart.materials.forEach((material) => {
      const base = SYSTEM_MATERIAL[selectedPart.system] || SYSTEM_MATERIAL.organs;
      material.emissive.set(0x000000);
      material.emissiveIntensity = 0;
      material.opacity = selectedPart.system === 'joints' ? 0 : base.opacity;
      material.transparent = material.opacity < 1;
      material.depthWrite = material.opacity >= 1 && selectedPart.system !== 'joints';
      material.needsUpdate = true;
    });
    selectedPart = null;
  }

  function clearModel() {
    if (!modelRoot) return;
    scene.remove(modelRoot);
    ownedMaterials.forEach((material) => material.dispose());
    ownedMaterials = [];
    jointGeometry?.dispose();
    jointGeometry = null;
    systemGroups.clear();
    parts.clear();
    originalMaterials.clear();
    selectedPart = null;
    modelRoot = null;
  }

  function createStructureMaterial(structure) {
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
    // Keep the original GLB materials. These have already been validated by
    // the earlier working viewer, so only alter the outer skin transparency.
    const root = gltf.scene;
    const joints = new THREE.Group();
    joints.name = 'joints';
    root.add(joints);
    systemGroups.set('joints', joints);

    root.traverse((obj) => {
      if (obj.parent === root && ['skin', 'skeleton', 'muscles', 'organs', 'vessels', 'nerves'].includes(obj.name)) {
        systemGroups.set(obj.name, obj);
      }
      if (!obj.isMesh) return;

      let owner = obj;
      while (owner && !ANATOMY_BY_KEY[owner.name]) owner = owner.parent;
      if (!owner) return;

      const info = ANATOMY_BY_KEY[owner.name];
      obj.userData.anatomyKey = info.key;
      obj.userData.system = info.system;
      obj.userData.originalRaycast = obj.raycast;
      obj.castShadow = true;
      obj.frustumCulled = true;

      // A translucent skin layer shows the actual organs and bones beneath it.
      if (info.system === 'skin') {
        const soften = (source) => {
          const material = source.clone();
          material.transparent = true;
          material.opacity = 0.16;
          material.depthWrite = false;
          material.side = THREE.DoubleSide;
          ownedMaterials.push(material);
          return material;
        };
        obj.material = Array.isArray(obj.material) ? obj.material.map(soften) : soften(obj.material);
        obj.raycast = noRaycast;
        obj.renderOrder = 10;
      } else {
        originalMaterials.set(obj.uuid, obj.material);
        let part = parts.get(info.key);
        if (!part) {
          part = { key: info.key, system: info.system, meshes: [] };
          parts.set(info.key, part);
        }
        part.meshes.push(obj);
      }
    });

    // Add the clickable joint hotspots used by the reference viewer.
    jointGeometry = new THREE.SphereGeometry(0.038, 24, 16);
    for (const structure of ANATOMY_STRUCTURES) {
      if (structure.system !== 'joints') continue;
      const anchor = structure.anchor;
      if (!anchor) continue;
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(structure.color || '#ff9a3c'),
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      ownedMaterials.push(material);
      const mesh = new THREE.Mesh(jointGeometry, material);
      mesh.position.set(anchor[0], anchor[1], anchor[2]);
      mesh.userData.anatomyKey = structure.key;
      mesh.userData.system = 'joints';
      joints.add(mesh);
      let part = parts.get(structure.key);
      if (!part) {
        part = { key: structure.key, system: 'joints', meshes: [] };
        parts.set(structure.key, part);
      }
      part.meshes.push(mesh);
      originalMaterials.set(mesh.uuid, material);
    }

    modelRoot = root;
    for (const name of ['skin', 'skeleton', 'muscles', 'organs', 'vessels', 'nerves', 'joints']) {
      const group = systemGroups.get(name);
      if (group) group.visible = layerVisibility[name];
    }

    // Fit the complete body to the viewer, not just its internal organs.
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    controls.target.copy(center);
    camera.near = Math.max(0.001, maxDim / 1000);
    camera.far = maxDim * 30;
    camera.position.set(center.x, center.y + size.y * 0.015, center.z + maxDim * 1.55);
    camera.updateProjectionMatrix();
    controls.minDistance = maxDim * 0.25;
    controls.maxDistance = maxDim * 5;
    controls.update();
  }

  async function loadRealModel(sex = currentSex) {
    const version = ++loadVersion;
    currentSex = sex;
    setStatus(`Loading ${sex} 3D anatomy model…`);
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(modelUrl(sex));
      if (disposed || version !== loadVersion) return;
      clearModel();
      buildModel(gltf);
      setStatus(`${sex === 'female' ? 'Female' : 'Male'} anatomy model loaded. Select any structure to explore it.`);
    } catch (error) {
      console.error('Could not load the anatomy model:', error);
      setStatus('The 3D model could not load. Check your internet connection and refresh.');
    }
  }

  function handleClick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (!modelRoot) return;
    const meshes = [];
    modelRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.userData.anatomyKey) return;
      let parent = obj;
      let visible = true;
      while (parent) { if (!parent.visible) visible = false; parent = parent.parent; }
      if (visible) meshes.push(obj);
    });
    const hits = raycaster.intersectObjects(meshes, false);
    let hit = null;
    for (const candidate of hits) {
      const system = candidate.object.userData.system;
      if (!system || system === 'skin') continue;
      if (!hit || ((PICK_PRIORITY[system] ?? 0) > (PICK_PRIORITY[hit.object.userData.system] ?? 0) && (system === 'organs' || system === 'joints'))) hit = candidate;
    }
    if (!hit) return;
    const key = hit.object.userData.anatomyKey;
    const structure = ANATOMY_BY_KEY[key];
    const part = parts.get(key);
    if (!part || !structure) return;
    restoreSelection();
    selectedPart = part;
    part.materials.forEach((material) => {
      material.emissive.set(0x2b8fff);
      material.emissiveIntensity = 0.55;
      if (part.system === 'joints') { material.opacity = 0.65; material.transparent = true; }
      material.needsUpdate = true;
    });
    onSelect(key, makeInfo(key, structure));
  }

  renderer.domElement.addEventListener('click', handleClick);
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
  loadRealModel();

  return {
    zoomIn() { camera.position.sub(controls.target).multiplyScalar(0.85).add(controls.target); },
    zoomOut() { camera.position.sub(controls.target).multiplyScalar(1.18).add(controls.target); },
    reset() {
      if (modelRoot) {
        const bounds = new THREE.Box3().setFromObject(modelRoot);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        camera.position.set(center.x, center.y + size.y * 0.015, center.z + maxDim * 1.7);
        controls.target.copy(center);
        controls.update();
      }
      restoreSelection();
    },
    toggleRotate() { controls.autoRotate = !controls.autoRotate; return controls.autoRotate; },
    clear() { restoreSelection(); },
    setLayerVisible,
    selectStructure(key) {
      const structure = ANATOMY_BY_KEY[key];
      const part = parts.get(key);
      if (!structure || !part) return false;
      restoreSelection();
      selectedPart = part;
      part.materials.forEach((material) => {
        material.emissive.set(0x2b8fff);
        material.emissiveIntensity = 0.55;
        if (part.system === 'joints') {
          material.opacity = 0.65;
          material.transparent = true;
          material.depthWrite = false;
        }
        material.needsUpdate = true;
      });
      onSelect(key, makeInfo(key, structure));
      return true;
    },
    setSex(sex) { if (sex !== currentSex) loadRealModel(sex); },
    getSex() { return currentSex; },
    getLayers() { return { ...layerVisibility }; },
    attribution: ATTRIBUTION,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('click', handleClick);
      controls.dispose();
      renderer.dispose();
      clearModel();
    }
  };
}
