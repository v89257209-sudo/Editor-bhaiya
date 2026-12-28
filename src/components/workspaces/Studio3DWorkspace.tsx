import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Move,
  Plus,
  RotateCw,
  Scale,
  Trash2,
  Upload,
} from 'lucide-react';
import { detectSoftwareWebGL, triggerBlobDownload } from '../../lib/mediaCapabilities';

type SubjectPreset = 'emblem' | 'camera' | 'crystal' | 'mannequin' | 'text3d' | 'cube' | 'torus';
type LightingPreset = 'studio' | 'golden' | 'noir' | 'daylight';
type AnimMode = 'none' | 'turntable' | 'float';

interface SceneItem {
  id: string;
  name: string;
  kind: string;
  color: string;
  metalness: number;
  roughness: number;
  emissive: string;
  wireframe: boolean;
  glass: boolean;
}

const CAMERA_VIEWS: Record<string, { pos: [number, number, number]; target: [number, number, number] }> = {
  Hero: { pos: [4.2, 2.7, 5.2], target: [0, 1.0, 0] },
  Front: { pos: [0, 1.4, 6.2], target: [0, 1.0, 0] },
  Top: { pos: [0.01, 7.2, 0.01], target: [0, 0.5, 0] },
  Low: { pos: [3.2, 0.75, 4.4], target: [0, 1.35, 0] },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  g.addColorStop(0, 'rgba(0,0,0,0.58)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.2)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeText3DGroup(label: string, color: string, isSoftwareGl: boolean): THREE.Group {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 256);
  ctx.font = '700 132px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText((label || 'VISION').slice(0, 12).toUpperCase(), 512, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: new THREE.Color(color),
    metalness: 0.72,
    roughness: 0.24,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  });
  const layers = isSoftwareGl ? 6 : 10;
  for (let i = 0; i < layers; i++) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.05),
      i === layers - 1
        ? frontMat
        : new THREE.MeshStandardMaterial({
            map: tex,
            color: new THREE.Color(color).multiplyScalar(0.35 + (i / layers) * 0.45),
            metalness: 0.85,
            roughness: 0.35,
            transparent: true,
            alphaTest: 0.2,
            side: THREE.DoubleSide,
          })
    );
    plane.position.set(0, 0.9, (i - layers / 2) * 0.035);
    plane.castShadow = !isSoftwareGl;
    group.add(plane);
  }
  // Grounded plinth bar
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.14, 0.56),
    new THREE.MeshStandardMaterial({ color: '#1e2235', metalness: 0.6, roughness: 0.48 })
  );
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  plinth.castShadow = !isSoftwareGl;
  group.add(plinth);
  return group;
}

function buildCompositeSubject(
  kind: SubjectPreset,
  color: string,
  textLabel: string,
  isSoftwareGl: boolean
): THREE.Group {
  if (kind === 'text3d') return makeText3DGroup(textLabel, color, isSoftwareGl);

  const g = new THREE.Group();
  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    metalness: 0.82,
    roughness: 0.22,
    clearcoat: 0.6,
    clearcoatRoughness: 0.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#d4d8e8',
    metalness: 0.92,
    roughness: 0.18,
  });
  const matteMat = new THREE.MeshStandardMaterial({
    color: '#1b1f30',
    metalness: 0.18,
    roughness: 0.68,
  });

  if (kind === 'emblem') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.22, 48), matteMat);
    base.position.y = 0.11;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.055, 20, 64), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.22;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.11, 24, 64), primaryMat);
    ring.position.y = 1.25;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 18, 48), trimMat);
    innerRing.position.y = 1.25;
    innerRing.rotation.y = Math.PI / 4;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), primaryMat);
    core.position.y = 1.25;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.42, 24), matteMat);
    stem.position.y = 0.36;
    g.add(base, collar, stem, ring, innerRing, core);
  } else if (kind === 'camera') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.05, 0.85), matteMat);
    body.position.y = 0.92;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.98, 0.62), primaryMat);
    grip.position.set(0.75, 0.9, 0.2);
    const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.85, 36), primaryMat);
    lensBarrel.rotation.x = Math.PI / 2;
    lensBarrel.position.set(-0.1, 0.92, 0.72);
    const focusRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 14, 48), trimMat);
    focusRing.position.set(-0.1, 0.92, 0.88);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.06, 36),
      new THREE.MeshPhysicalMaterial({
        color: '#38bdf8',
        metalness: 0.1,
        roughness: 0.05,
        transmission: isSoftwareGl ? 0 : 0.85,
        transparent: true,
        opacity: isSoftwareGl ? 0.5 : 1,
        clearcoat: 1,
      })
    );
    glass.rotation.x = Math.PI / 2;
    glass.position.set(-0.1, 0.92, 1.15);
    const topMount = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.42), trimMat);
    topMount.position.set(-0.1, 1.54, 0);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 0.42, 32), matteMat);
    stand.position.y = 0.21;
    g.add(stand, body, grip, lensBarrel, focusRing, glass, topMount);
  } else if (kind === 'crystal') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.22, 8), matteMat);
    plinth.position.y = 0.11;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.08, 8), trimMat);
    cap.position.y = 0.25;
    const shardMain = new THREE.Mesh(new THREE.ConeGeometry(0.52, 2.05, 6), primaryMat);
    shardMain.position.y = 1.32;
    const shardA = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.25, 6), trimMat);
    shardA.position.set(0.44, 0.85, 0.2);
    shardA.rotation.z = -0.32;
    const shardB = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.1, 6), primaryMat);
    shardB.position.set(-0.42, 0.78, -0.18);
    shardB.rotation.z = 0.36;
    g.add(plinth, cap, shardMain, shardA, shardB);
  } else if (kind === 'mannequin') {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.12, 32), matteMat);
    stand.position.y = 0.06;
    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.72, 8, 16), matteMat);
    legL.position.set(-0.18, 0.58, 0);
    const legR = legL.clone();
    legR.position.x = 0.18;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.85, 24), primaryMat);
    torso.position.y = 1.48;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 16), trimMat);
    neck.position.y = 1.98;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), trimMat);
    head.position.y = 2.24;
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.62, 8, 14), matteMat);
    armL.position.set(-0.46, 1.45, 0);
    armL.rotation.z = 0.18;
    const armR = armL.clone();
    armR.position.x = 0.46;
    armR.rotation.z = -0.18;
    g.add(stand, legL, legR, torso, neck, head, armL, armR);
  } else if (kind === 'torus') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 1.1), matteMat);
    base.position.y = 0.07;
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.58, 0.17, 96, 16), primaryMat);
    knot.position.y = 1.15;
    g.add(base, knot);
  } else {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.14, 32), matteMat);
    base.position.y = 0.07;
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), primaryMat);
    cube.position.y = 0.85;
    cube.rotation.y = Math.PI / 6;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.12, 1.12), new THREE.MeshStandardMaterial({ color: '#e2e8f0', wireframe: true }));
    frame.position.y = 0.85;
    frame.rotation.y = Math.PI / 6;
    g.add(base, cube, frame);
  }

  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = !isSoftwareGl;
      obj.receiveShadow = true;
    }
  });
  return g;
}

export function Studio3DWorkspace() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gizmoRef = useRef<TransformControls | null>(null);
  const objectMapRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const lightsRef = useRef<{
    key: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    rim: THREE.DirectionalLight;
    softboxes: THREE.RectAreaLight[];
  } | null>(null);
  const isSoftwareGlRef = useRef(false);
  const animModeRef = useRef<AnimMode>('turntable');
  const camTransitionRef = useRef<{ pos: [number, number, number]; target: [number, number, number] } | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const selectedIdRef = useRef<string | null>(null);

  const [items, setItems] = useState<SceneItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate' | 'scale'>('translate');
  const [lighting, setLighting] = useState<LightingPreset>('studio');
  const [animMode, setAnimMode] = useState<AnimMode>('turntable');
  const [textInput, setTextInput] = useState('VISION');
  const [dockTab, setDockTab] = useState<'add' | 'material' | 'scene' | 'export'>('add');
  const [dockOpen, setDockOpen] = useState(true);
  const [transparentPng, setTransparentPng] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  selectedIdRef.current = selectedId;
  animModeRef.current = animMode;

  const selectedItem = items.find((i) => i.id === selectedId) || null;

  const attachGizmo = useCallback((id: string | null) => {
    const gizmo = gizmoRef.current;
    if (!gizmo) return;
    if (!id) {
      gizmo.detach();
      requestRenderRef.current();
      return;
    }
    const obj = objectMapRef.current.get(id);
    if (obj) {
      gizmo.attach(obj);
    } else {
      gizmo.detach();
    }
    requestRenderRef.current();
  }, []);

  const addObject = useCallback(
    (kind: SubjectPreset, label?: string, color = '#7c3aed', offsetX = 0) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const group = buildCompositeSubject(kind, color, label || textInput, isSoftwareGlRef.current);
      group.name = id;
      group.userData.itemId = id;
      group.position.x = offsetX;
      scene.add(group);
      objectMapRef.current.set(id, group);

      const nameMap: Record<SubjectPreset, string> = {
        emblem: 'Studio Emblem',
        camera: 'Cinema Camera',
        crystal: 'Crystal Sculpture',
        mannequin: 'Character Rig',
        text3d: `3D Text (${(label || textInput).slice(0, 10)})`,
        cube: 'Wireframe Cube',
        torus: 'Torus Knot',
      };

      setItems((prev) => [
        ...prev,
        {
          id,
          name: nameMap[kind],
          kind,
          color,
          metalness: 0.82,
          roughness: 0.22,
          emissive: '#000000',
          wireframe: false,
          glass: false,
        },
      ]);
      setSelectedId(id);
      attachGizmo(id);
      requestRenderRef.current();
    },
    [attachGizmo, textInput]
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const isSoftwareGl = detectSoftwareWebGL();
    isSoftwareGlRef.current = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || 800, mount.clientHeight || 520);
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleRestored = () => {
      setWebglLost(false);
      requestRenderRef.current();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0e18');
    scene.fog = new THREE.FogExp2('#0c0e18', 0.042);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, (mount.clientWidth || 800) / Math.max(1, mount.clientHeight || 520), 0.1, 100);
    camera.position.set(4.2, 2.7, 5.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2;
    controls.maxDistance = 18;
    controlsRef.current = controls;

    const gizmo = new TransformControls(camera, renderer.domElement);
    gizmo.setSize(0.85);
    scene.add(gizmo.getHelper());
    gizmoRef.current = gizmo;

    gizmo.addEventListener('dragging-changed', (ev) => {
      controls.enabled = !ev.value;
    });
    gizmo.addEventListener('change', () => requestRenderRef.current());
    controls.addEventListener('start', () => {
      camTransitionRef.current = null;
    });
    controls.addEventListener('change', () => requestRenderRef.current());

    // 3-point warm/cool studio lighting rig
    const key = new THREE.DirectionalLight('#fff2df', 2.4);
    key.position.set(5, 7, 5);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const hemi = new THREE.HemisphereLight('#b9d6ff', '#1e1b2e', 0.9);
    scene.add(hemi);

    const rim = new THREE.DirectionalLight('#60a5fa', 1.4);
    rim.position.set(-5, 4, -5);
    scene.add(rim);

    const softboxes: THREE.RectAreaLight[] = [];
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const sb1 = new THREE.RectAreaLight('#c4b5fd', 4.5, 4, 2);
      sb1.position.set(-4, 3.2, 2.5);
      sb1.lookAt(0, 1, 0);
      scene.add(sb1);
      softboxes.push(sb1);
    }
    lightsRef.current = { key, hemi, rim, softboxes };

    // Studio floor + grid + soft radial contact shadow
    const grid = new THREE.GridHelper(18, 24, '#334155', '#1e2438');
    grid.position.y = 0.005;
    scene.add(grid);

    const shadowTex = createContactShadowTexture();
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 5.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.002;
    scene.add(contactPlane);

    // Seed initial composite emblem
    const seedId = 'seed-emblem';
    const seedGroup = buildCompositeSubject('emblem', '#7c3aed', 'VISION', isSoftwareGl);
    seedGroup.name = seedId;
    seedGroup.userData.itemId = seedId;
    scene.add(seedGroup);
    objectMapRef.current.set(seedId, seedGroup);
    setItems([
      {
        id: seedId,
        name: 'Studio Emblem',
        kind: 'emblem',
        color: '#7c3aed',
        metalness: 0.82,
        roughness: 0.22,
        emissive: '#000000',
        wireframe: false,
        glass: false,
      },
    ]);
    setSelectedId(seedId);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    // Raycast click to select
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || gizmo.dragging) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const roots = Array.from(objectMapRef.current.values());
      const hits = raycaster.intersectObjects(roots, true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur && !cur.userData.itemId) cur = cur.parent;
        if (cur?.userData.itemId) {
          setSelectedId(cur.userData.itemId);
          gizmo.attach(cur);
          requestRenderRef.current();
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // Paced render scheduler
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const stepFrame = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (camTransitionRef.current) {
        _targetPos.set(...camTransitionRef.current.pos);
        _targetLook.set(...camTransitionRef.current.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7, dt);
        if (camera.position.distanceTo(_targetPos) < 0.03) camTransitionRef.current = null;
        renderDirty = true;
      }

      if (animModeRef.current === 'turntable') {
        objectMapRef.current.forEach((obj) => {
          obj.rotation.y += dt * 0.45;
        });
        renderDirty = true;
      } else if (animModeRef.current === 'float') {
        const bob = Math.sin(now * 0.0022) * 0.14;
        objectMapRef.current.forEach((obj) => {
          obj.position.y = Math.max(0, bob + 0.14);
          obj.rotation.y += dt * 0.2;
        });
        renderDirty = true;
      }

      controls.update();
      renderer.render(scene, camera);

      const done = () => {
        renderBusy = false;
        if (disposed) return;
        if (animModeRef.current !== 'none' || camTransitionRef.current || renderDirty) {
          renderDirty = false;
          requestRender();
        }
      };

      if (isSoftwareGl) afterDraw(done);
      else done();
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(stepFrame);
    };
    requestRenderRef.current = requestRender;
    requestRender();

    const ro = new ResizeObserver(() => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || 800;
      const h = mount.clientHeight || 520;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(mount);

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      gizmo.dispose();
      controls.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      objectMapRef.current.clear();
    };
  }, []);

  // Update gizmo mode
  useEffect(() => {
    gizmoRef.current?.setMode(gizmoMode);
    requestRenderRef.current();
  }, [gizmoMode]);

  // Update lighting rig
  useEffect(() => {
    const l = lightsRef.current;
    const scene = sceneRef.current;
    if (!l || !scene) return;
    if (lighting === 'studio') {
      scene.background = new THREE.Color('#0c0e18');
      scene.fog = new THREE.FogExp2('#0c0e18', 0.042);
      l.key.color.set('#fff2df');
      l.key.intensity = 2.4;
      l.hemi.intensity = 0.9;
      l.rim.color.set('#60a5fa');
      l.rim.intensity = 1.4;
    } else if (lighting === 'golden') {
      scene.background = new THREE.Color('#181116');
      scene.fog = new THREE.FogExp2('#181116', 0.045);
      l.key.color.set('#ffb86c');
      l.key.intensity = 3.0;
      l.hemi.intensity = 0.7;
      l.rim.color.set('#a855f7');
      l.rim.intensity = 1.2;
    } else if (lighting === 'noir') {
      scene.background = new THREE.Color('#06070c');
      scene.fog = new THREE.FogExp2('#06070c', 0.055);
      l.key.color.set('#e2e8f0');
      l.key.intensity = 2.8;
      l.hemi.intensity = 0.28;
      l.rim.color.set('#818cf8');
      l.rim.intensity = 2.2;
    } else {
      scene.background = new THREE.Color('#1f293b');
      scene.fog = new THREE.FogExp2('#1f293b', 0.032);
      l.key.color.set('#fffbeb');
      l.key.intensity = 2.7;
      l.hemi.intensity = 1.25;
      l.rim.color.set('#93c5fd');
      l.rim.intensity = 1.0;
    }
    requestRenderRef.current();
  }, [lighting]);

  // Trigger animation loop kick when toggling animMode
  useEffect(() => {
    requestRenderRef.current();
  }, [animMode]);

  // Keyboard shortcuts (G/R/S/H)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.key.toLowerCase() === 'g') setGizmoMode('translate');
      else if (e.key.toLowerCase() === 'r') setGizmoMode('rotate');
      else if (e.key.toLowerCase() === 's') setGizmoMode('scale');
      else if (e.key.toLowerCase() === 'h') setDockOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const updateSelectedMaterial = (patch: Partial<SceneItem>) => {
    if (!selectedId) return;
    setItems((prev) => prev.map((it) => (it.id === selectedId ? { ...it, ...patch } : it)));
    const obj = objectMapRef.current.get(selectedId);
    if (!obj) return;
    obj.traverse((child) => {
      if (!(child as THREE.Mesh).isMesh) return;
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial & THREE.MeshPhysicalMaterial;
      if (!mat) return;
      if (patch.color !== undefined) mat.color?.set(patch.color);
      if (patch.metalness !== undefined && 'metalness' in mat) mat.metalness = patch.metalness;
      if (patch.roughness !== undefined && 'roughness' in mat) mat.roughness = patch.roughness;
      if (patch.emissive !== undefined && 'emissive' in mat) mat.emissive?.set(patch.emissive);
      if (patch.wireframe !== undefined) mat.wireframe = patch.wireframe;
      if (patch.glass !== undefined && 'transparent' in mat) {
        mat.transparent = patch.glass;
        mat.opacity = patch.glass ? 0.42 : 1;
        mat.needsUpdate = true;
      }
    });
    requestRenderRef.current();
  };

  const deleteSelected = () => {
    if (!selectedId || !sceneRef.current) return;
    const obj = objectMapRef.current.get(selectedId);
    if (obj) {
      gizmoRef.current?.detach();
      sceneRef.current.remove(obj);
      objectMapRef.current.delete(selectedId);
    }
    setItems((prev) => prev.filter((i) => i.id !== selectedId));
    setSelectedId(null);
    requestRenderRef.current();
  };

  const handleImportModel = (files: FileList | null) => {
    const f = files?.[0];
    if (!f || !sceneRef.current) return;
    const url = URL.createObjectURL(f);
    const ext = f.name.split('.').pop()?.toLowerCase();
    const finalize = (obj: THREE.Object3D) => {
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const scale = 2.4 / Math.max(0.01, Math.max(size.x, size.y, size.z));
      obj.scale.setScalar(scale);
      const box2 = new THREE.Box3().setFromObject(obj);
      obj.position.y -= box2.min.y;
      const id = `imp-${Date.now()}`;
      obj.userData.itemId = id;
      sceneRef.current!.add(obj);
      objectMapRef.current.set(id, obj);
      setItems((p) => [
        ...p,
        { id, name: f.name.slice(0, 22), kind: ext || 'model', color: '#cbd5e1', metalness: 0.4, roughness: 0.5, emissive: '#000000', wireframe: false, glass: false },
      ]);
      setSelectedId(id);
      attachGizmo(id);
      setStatusMsg(`Imported ${f.name}.`);
      URL.revokeObjectURL(url);
      requestRenderRef.current();
    };

    if (ext === 'obj') {
      new OBJLoader().load(url, finalize, undefined, () => {
        setStatusMsg('Could not parse OBJ file.');
        URL.revokeObjectURL(url);
      });
    } else {
      new GLTFLoader().load(url, (gltf) => finalize(gltf.scene), undefined, () => {
        setStatusMsg('Could not parse GLTF/GLB file.');
        URL.revokeObjectURL(url);
      });
    }
    if (importRef.current) importRef.current.value = '';
  };

  const handleExportGLB = () => {
    const exporter = new GLTFExporter();
    const exportGroup = new THREE.Group();
    objectMapRef.current.forEach((o) => exportGroup.add(o.clone()));
    exporter.parse(
      exportGroup,
      (res) => {
        if (res instanceof ArrayBuffer) {
          triggerBlobDownload(new Blob([res], { type: 'model/gltf-binary' }), 'vision-scene.glb');
          setStatusMsg('Exported GLB 3D scene.');
        }
      },
      () => setStatusMsg('GLB export failed.'),
      { binary: true }
    );
  };

  const handleExportOBJ = () => {
    const exportGroup = new THREE.Group();
    objectMapRef.current.forEach((o) => exportGroup.add(o.clone()));
    const objText = new OBJExporter().parse(exportGroup);
    triggerBlobDownload(new Blob([objText], { type: 'text/plain;charset=utf-8' }), 'vision-scene.obj');
    setStatusMsg('Exported OBJ 3D mesh.');
  };

  const handleExportPNG = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;
    const prevBg = scene.background;
    const prevFog = scene.fog;
    if (transparentPng) {
      scene.background = null;
      scene.fog = null;
      renderer.setClearAlpha(0);
    }
    renderer.render(scene, camera);
    renderer.domElement.toBlob((blob) => {
      if (blob) {
        triggerBlobDownload(blob, 'vision-3d-render.png');
        setStatusMsg('Exported high-res 3D PNG snapshot.');
      }
      if (transparentPng) {
        scene.background = prevBg;
        scene.fog = prevFog;
        renderer.setClearAlpha(1);
        requestRenderRef.current();
      }
    }, 'image/png');
  };

  return (
    <div className="relative h-[calc(100vh-8rem)] min-h-[540px] w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0e18]">
      <input ref={importRef} type="file" accept=".glb,.gltf,.obj" className="hidden" onChange={(e) => handleImportModel(e.target.files)} />

      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {webglLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#09090F] p-6 text-center">
          <p className="text-sm text-white">WebGL context paused by browser. Refresh or reopen this tab to resume 3D editing.</p>
        </div>
      )}

      {/* Minimal top-left title badge */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 max-w-xs">
        <p className="font-display text-sm font-semibold text-white">3D Creation Studio</p>
        <p className="text-[11px] text-[#A1A8C0]">
          Drag to orbit · Click to select · G/R/S gizmo · H toggle dock
        </p>
        {statusMsg && <p className="mt-1 text-[11px] text-sky-300">{statusMsg}</p>}
      </div>

      {/* Unified Collapsible Bottom Control Dock (solid rgba, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-[#11131e]/95 px-3 py-1 text-[11px] font-medium text-[#CBD5E1] hover:text-white"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[940px] rounded-2xl border border-white/15 bg-[#11131e]/95 p-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
              <div className="flex flex-wrap gap-1">
                {(['add', 'material', 'scene', 'export'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDockTab(t)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize whitespace-nowrap ${
                      dockTab === t ? 'bg-violet-600 text-white' : 'text-[#A1A8C0] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {([
                  { id: 'translate' as const, icon: Move, label: 'Move' },
                  { id: 'rotate' as const, icon: RotateCw, label: 'Rotate' },
                  { id: 'scale' as const, icon: Scale, label: 'Scale' },
                ]).map((g) => {
                  const Icon = g.icon;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGizmoMode(g.id)}
                      title={g.label}
                      className={`rounded-lg p-1.5 ${gizmoMode === g.id ? 'bg-sky-600 text-white' : 'text-[#A1A8C0] hover:text-white'}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
                {selectedId && (
                  <button type="button" onClick={deleteSelected} title="Delete Selected" className="rounded-lg p-1.5 text-[#A1A8C0] hover:text-rose-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              {dockTab === 'add' && (
                <>
                  {(['emblem', 'camera', 'crystal', 'mannequin', 'cube', 'torus'] as SubjectPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => addObject(p, undefined, p === 'crystal' ? '#38bdf8' : '#7c3aed', (items.length % 3 - 1) * 1.6)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0b0d16] px-2.5 py-1.5 capitalize text-[#CBD5E1] hover:border-violet-400/40 hover:text-white whitespace-nowrap"
                    >
                      <Plus className="h-3 w-3" />
                      {p}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5">
                    <input
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="3D Text"
                      maxLength={12}
                      className="w-24 rounded-lg border border-white/10 bg-[#0b0d16] px-2 py-1.5 text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addObject('text3d', textInput, '#38bdf8', 0)}
                      className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-sky-200 hover:text-white whitespace-nowrap"
                    >
                      Add 3D Text
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => importRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0b0d16] px-2.5 py-1.5 text-[#CBD5E1] hover:text-white whitespace-nowrap"
                  >
                    <Upload className="h-3 w-3" />
                    Import GLB/OBJ
                  </button>
                </>
              )}

              {dockTab === 'material' && (
                selectedItem ? (
                  <>
                    <select
                      value={selectedId || ''}
                      onChange={(e) => {
                        setSelectedId(e.target.value);
                        attachGizmo(e.target.value);
                      }}
                      className="rounded-lg border border-white/10 bg-[#0b0d16] px-2 py-1.5 text-white outline-none"
                    >
                      {items.map((it) => (
                        <option key={it.id} value={it.id}>{it.name}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-[#A1A8C0]">
                      Color
                      <input type="color" value={selectedItem.color} onChange={(e) => updateSelectedMaterial({ color: e.target.value })} className="h-6 w-7 bg-transparent" />
                    </label>
                    <label className="flex items-center gap-1.5 text-[#A1A8C0]">
                      Metal {selectedItem.metalness.toFixed(1)}
                      <input type="range" min={0} max={1} step={0.05} value={selectedItem.metalness} onChange={(e) => updateSelectedMaterial({ metalness: Number(e.target.value) })} className="w-20 accent-violet-500" />
                    </label>
                    <label className="flex items-center gap-1.5 text-[#A1A8C0]">
                      Rough {selectedItem.roughness.toFixed(1)}
                      <input type="range" min={0.05} max={1} step={0.05} value={selectedItem.roughness} onChange={(e) => updateSelectedMaterial({ roughness: Number(e.target.value) })} className="w-20 accent-violet-500" />
                    </label>
                    <label className="flex items-center gap-1 text-[#A1A8C0]">
                      <input type="checkbox" checked={selectedItem.wireframe} onChange={(e) => updateSelectedMaterial({ wireframe: e.target.checked })} className="accent-violet-500" />
                      Wire
                    </label>
                    <label className="flex items-center gap-1 text-[#A1A8C0]">
                      <input type="checkbox" checked={selectedItem.glass} onChange={(e) => updateSelectedMaterial({ glass: e.target.checked })} className="accent-violet-500" />
                      Glass
                    </label>
                  </>
                ) : (
                  <span className="text-[#717994]">Select an object in the 3D scene to edit its material.</span>
                )
              )}

              {dockTab === 'scene' && (
                <>
                  <span className="text-[#717994]">Lighting:</span>
                  {(['studio', 'golden', 'noir', 'daylight'] as LightingPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setLighting(p)}
                      className={`rounded-lg px-2.5 py-1 capitalize ${lighting === p ? 'bg-violet-600 text-white' : 'bg-white/5 text-[#CBD5E1]'}`}
                    >
                      {p}
                    </button>
                  ))}
                  <span className="ml-2 text-[#717994]">Camera:</span>
                  {Object.keys(CAMERA_VIEWS).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        camTransitionRef.current = CAMERA_VIEWS[k];
                        requestRenderRef.current();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1 text-[#CBD5E1] hover:text-white"
                    >
                      <Camera className="h-3 w-3" />
                      {k}
                    </button>
                  ))}
                  <span className="ml-2 text-[#717994]">Motion:</span>
                  {(['none', 'turntable', 'float'] as AnimMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAnimMode(m)}
                      className={`rounded-lg px-2.5 py-1 capitalize ${animMode === m ? 'bg-sky-600 text-white' : 'bg-white/5 text-[#CBD5E1]'}`}
                    >
                      {m}
                    </button>
                  ))}
                </>
              )}

              {dockTab === 'export' && (
                <>
                  <label className="flex items-center gap-1.5 text-[#A1A8C0]">
                    <input type="checkbox" checked={transparentPng} onChange={(e) => setTransparentPng(e.target.checked)} className="accent-violet-500" />
                    Transparent PNG
                  </label>
                  <button type="button" onClick={handleExportPNG} className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-white">
                    <Download className="h-3.5 w-3.5" />
                    Render PNG
                  </button>
                  <button type="button" onClick={handleExportGLB} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b0d16] px-3 py-1.5 text-white hover:border-violet-400/40">
                    <Download className="h-3.5 w-3.5" />
                    Export GLB
                  </button>
                  <button type="button" onClick={handleExportOBJ} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b0d16] px-3 py-1.5 text-white hover:border-violet-400/40">
                    <Download className="h-3.5 w-3.5" />
                    Export OBJ
                  </button>
                  <span className="text-[11px] text-[#717994]">Watermark-free real WebGL & geometry export.</span>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
