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
  scene.background = new THREE.Color(0x111d2d);
  const camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.01, 100);
  camera.position.set(0, 0.9, 3.8);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.replaceChildren(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xd7eaff, 0x26334b, 2.0));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  keyLight.position.set(3, 5, 4);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x72c9d0, 1.0);
  fillLight.position.set(-4, 1, -3);
  scene.add(fillLight);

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
  let layerVisibility = { skin: true, muscles: false, skeleton: true, joints: true, organs: true, vessels: true, nerves: true };
  let parts = new Map();

  function setStatus(message) { onStatus(message); }
  function setLayerVisible(name, visible) {
    layerVisibility[name] = visible;
    if (!modelRoot) return;
    modelRoot.traverse((obj) => {
      if (obj.isMesh && obj.userData.system === name) obj.visible = visible;
    });
  }
  function applyDefaultLayers() {
    for (const name of Object.keys(layerVisibility)) setLayerVisible(name, layerVisibility[name]);
  }

  async function loadRealModel() {
    setStatus('Loading realistic 3D anatomy model…');
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(modelUrl('male'));
      if (disposed) return;
      modelRoot = gltf.scene;
      scene.add(modelRoot);

      // The project is an internal-anatomy learning experience: hide skin and
      // muscles initially so the organs are visible. Skeleton can be enabled later.
      applyDefaultLayers();

      modelRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        let owner = obj;
        while (owner && !ANATOMY_BY_KEY[owner.name]) owner = owner.parent;
        const structure = owner ? ANATOMY_BY_KEY[owner.name] : null;
        obj.userData.anatomyKey = structure?.key || obj.name;
        obj.userData.system = structure?.system || 'organs';
        obj.userData.originalMaterial = obj.material;
        originalMaterials.set(obj.uuid, obj.material);
        obj.castShadow = true;
        obj.frustumCulled = true;
        if (obj.userData.system === 'skin') {
          const soften = (source) => {
            const material = source.clone();
            material.transparent = true;
            material.opacity = 0.18;
            material.depthWrite = false;
            material.side = THREE.DoubleSide;
            return material;
          };
          obj.material = Array.isArray(obj.material) ? obj.material.map(soften) : soften(obj.material);
          obj.raycast = () => {};
        }
        let part = parts.get(obj.userData.anatomyKey);
        if (!part) {
          part = { key: obj.userData.anatomyKey, system: obj.userData.system, meshes: [] };
          parts.set(obj.userData.anatomyKey, part);
        }
        part.meshes.push(obj);
      });

      const bounds = new THREE.Box3().setFromObject(modelRoot);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      controls.target.copy(center);
      camera.near = Math.max(0.001, maxDim / 1000);
      camera.far = maxDim * 30;
      camera.position.set(center.x, center.y + size.y * 0.025, center.z + maxDim * 1.55);
      camera.updateProjectionMatrix();
      controls.minDistance = maxDim * 0.2;
      controls.maxDistance = maxDim * 5;
      controls.update();
      setStatus('Realistic anatomy model loaded. Select an organ or anatomical structure.');
    } catch (error) {
      console.error('Could not load the anatomy model:', error);
      setStatus('The 3D model could not load. Check your internet connection and refresh.');
    }
  }

  function restoreSelection() {
    if (!selectedMesh) return;
    const original = originalMaterials.get(selectedMesh.uuid) || selectedMesh.userData.originalMaterial;
    selectedMesh.material = original;
    selectedMesh = null;
  }

  function selectStructure(key) {
    if (!modelRoot) return false;
    const part = parts.get(key);
    if (!part) return false;
    const mesh = part.meshes.find((item) => item.visible);
    if (!mesh) return false;
    restoreSelection();
    selectedMesh = mesh;
    const original = originalMaterials.get(mesh.uuid) || mesh.material;
    const highlightOne = (material) => {
      const highlight = material.clone();
      if (highlight.emissive) {
        highlight.emissive.set(0x28c9b7);
        highlight.emissiveIntensity = 0.45;
      }
      return highlight;
    };
    mesh.material = Array.isArray(original) ? original.map(highlightOne) : highlightOne(original);
    const structure = ANATOMY_BY_KEY[key];
    onSelect(key, makeInfo(key, structure));
    return true;
  }

  function handleClick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (!modelRoot) return;
    const meshes = [];
    modelRoot.traverse((obj) => { if (obj.isMesh && obj.visible) meshes.push(obj); });
    const hit = raycaster.intersectObjects(meshes, false)[0];
    if (!hit) return;
    restoreSelection();
    selectedMesh = hit.object;
    const base = originalMaterials.get(selectedMesh.uuid) || selectedMesh.material;
    const highlight = base.clone();
    if (highlight.emissive) {
      highlight.emissive = new THREE.Color(0x28c9b7);
      highlight.emissiveIntensity = 0.45;
    }
    selectedMesh.material = highlight;
    const key = selectedMesh.userData.anatomyKey || selectedMesh.name;
    const structure = ANATOMY_BY_KEY[key];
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
        camera.position.set(center.x, center.y + size.y * 0.025, center.z + maxDim * 1.55);
        controls.target.copy(center);
        controls.update();
      }
      restoreSelection();
    },
    toggleRotate() { controls.autoRotate = !controls.autoRotate; return controls.autoRotate; },
    showInternalAnatomy() { applyDefaultLayers(); },
    clear() { restoreSelection(); },
    setLayerVisible,
    selectStructure,
    getLayers() { return { ...layerVisibility }; },
    attribution: ATTRIBUTION,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('click', handleClick);
      controls.dispose();
      renderer.dispose();
      if (modelRoot) scene.remove(modelRoot);
    }
  };
}
