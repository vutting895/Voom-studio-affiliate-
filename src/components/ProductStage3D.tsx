import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ChevronDown, ChevronUp, ArrowLeft, Camera, Layers, Sparkles } from "lucide-react";

interface ProductStage3DProps {
  onExitFullscreen?: () => void;
}

type FinishPreset = "gold" | "titanium" | "copper";
type CameraPreset = "hero" | "top" | "closeup";

// Pre-allocated module-scope math objects (Zero GC inside requestAnimationFrame)
const _targetCamPos = new THREE.Vector3(0, 2.4, 5.2);
const _targetLookAt = new THREE.Vector3(0, 0.85, 0);
const _currentLookAt = new THREE.Vector3(0, 0.85, 0);
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3(1, 1, 1);
const _dummyColor = new THREE.Color();

export const ProductStage3D: React.FC<ProductStage3DProps> = ({
  onExitFullscreen,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  // Collapsible bottom HUD state
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [explodedAmount, setExplodedAmount] = useState(0);
  const [finishPreset, setFinishPreset] = useState<FinishPreset>("gold");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("hero");
  const [autoSpin, setAutoSpin] = useState(true);

  // Mutable refs read by the 60fps loop without triggering WebGL re-mounts
  const explodedRef = useRef(0);
  const finishRef = useRef<FinishPreset>("gold");
  const autoSpinRef = useRef(true);
  const activeCameraPresetRef = useRef<CameraPreset | null>("hero");

  useEffect(() => {
    explodedRef.current = explodedAmount;
  }, [explodedAmount]);

  useEffect(() => {
    finishRef.current = finishPreset;
  }, [finishPreset]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  const handleSelectCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    activeCameraPresetRef.current = preset;
    if (preset === "hero") {
      _targetCamPos.set(0, 2.4, 5.2);
      _targetLookAt.set(0, 0.85, 0);
    } else if (preset === "top") {
      _targetCamPos.set(0, 5.4, 1.8);
      _targetLookAt.set(0, 0.7, 0);
    } else if (preset === "closeup") {
      _targetCamPos.set(1.9, 1.55, 2.55);
      _targetLookAt.set(0, 0.95, 0);
    }
  };

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // 1. Software WebGL detection from GPU renderer string
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement("canvas");
      const gl = probeCanvas.getContext("webgl2");
      if (!gl) return true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // 2. Scene, Horizon Fog & Studio RoomEnvironment Reflection
    const scene = new THREE.Scene();
    const horizonColor = new THREE.Color(0x090b12);
    scene.background = horizonColor;
    scene.fog = new THREE.FogExp2(0x090b12, 0.065);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls with Exponential Damping
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 2.4, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2.0;
    controls.maxDistance = 12.0;

    // Cancel scripted camera transition when user manually drags OrbitControls
    controls.addEventListener("start", () => {
      activeCameraPresetRef.current = null;
    });

    // 4. Balanced 3-Point Studio Lighting Rig (Warm Key + Cool Hemisphere Fill + Rim)
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e1b4b, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3d6, 2.6);
    keyLight.position.set(4.5, 6.5, 4.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    rimLight.position.set(-4.0, 3.5, -3.5);
    scene.add(rimLight);

    // 5. Procedural CanvasTextures (Brushed Hammered Bump Map + Radial Contact Shadow + Turntable Dial)
    const createProceduralBumpTexture = () => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 420; i++) {
        const x = (i * 73) % 256;
        const y = (i * 137) % 256;
        const r = 6 + (i % 10);
        const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
        grad.addColorStop(0, "#d4d4d4");
        grad.addColorStop(1, "#808080");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 2);
      return tex;
    };

    const createContactShadowTexture = () => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d")!;
      const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
      grad.addColorStop(0, "rgba(0,0,0,0.75)");
      grad.addColorStop(0.55, "rgba(0,0,0,0.3)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const createStudioGridDialTexture = () => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#10131e";
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(256, 256, 230, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 36; i++) {
        const angle = (i * Math.PI * 2) / 36;
        const r1 = i % 3 === 0 ? 205 : 218;
        const r2 = 230;
        ctx.beginPath();
        ctx.moveTo(256 + Math.cos(angle) * r1, 256 + Math.sin(angle) * r1);
        ctx.lineTo(256 + Math.cos(angle) * r2, 256 + Math.sin(angle) * r2);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    };

    const bumpTex = createProceduralBumpTexture();
    const shadowTex = createContactShadowTexture();
    const dialTex = createStudioGridDialTexture();

    // Ground Floor Plane + Soft Radial Contact Shadow Plane (Offset on Y to avoid Z-fighting)
    const groundGeo = new THREE.PlaneGeometry(40, 40);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d15,
      roughness: 0.85,
      metalness: 0.15,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.01;
    scene.add(shadowPlane);

    // 6. Composite 10-Part Procedural Hero Model (THREE.Group pivoted at bottom-center y=0)
    const heroGroup = new THREE.Group();
    heroGroup.position.set(0, 0, 0);
    scene.add(heroGroup);

    // Primary Metal Material (Dynamically tinted in render loop based on finishPreset)
    const primaryMetalMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      metalness: 0.92,
      roughness: 0.18,
      bumpMap: bumpTex,
      bumpScale: 0.012,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });

    // Secondary Contrast Trim Material (Roughness varied by >= 0.25)
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.6,
      roughness: 0.48,
    });

    // Accent Brushed Rim Material
    const rimAccentMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef08a,
      metalness: 0.96,
      roughness: 0.1,
    });

    // Optical Glass Dome Lid Material
    const glassLidMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 1.0,
      roughness: 0.08,
      ior: 1.52,
      thickness: 0.8,
      depthWrite: false,
    });

    // Part 1: Turntable Pedestal Base (Bottom flush at y=0)
    const pedestalGeo = new THREE.CylinderGeometry(1.45, 1.6, 0.22, 48);
    const pedestalMesh = new THREE.Mesh(pedestalGeo, darkTrimMat);
    pedestalMesh.position.y = 0.11;
    pedestalMesh.castShadow = true;
    pedestalMesh.receiveShadow = true;
    heroGroup.add(pedestalMesh);

    // Part 2: Turntable Top Dial Surface
    const dialPlateGeo = new THREE.CylinderGeometry(1.4, 1.4, 0.04, 48);
    const dialPlateMat = new THREE.MeshStandardMaterial({
      map: dialTex,
      roughness: 0.35,
      metalness: 0.4,
    });
    const dialPlateMesh = new THREE.Mesh(dialPlateGeo, dialPlateMat);
    dialPlateMesh.position.y = 0.24;
    heroGroup.add(dialPlateMesh);

    // Part 3: Induction Thermal Ring Emitter
    const emitterGeo = new THREE.TorusGeometry(0.88, 0.035, 16, 64);
    const emitterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const emitterMesh = new THREE.Mesh(emitterGeo, emitterMat);
    emitterMesh.rotation.x = Math.PI / 2;
    emitterMesh.position.y = 0.27;
    heroGroup.add(emitterMesh);

    // Sub-group for the Artisan Brass Pot Body (Explodes vertically)
    const potBodyGroup = new THREE.Group();
    potBodyGroup.position.y = 0.28;
    heroGroup.add(potBodyGroup);

    // Part 4: Hammered Artisan Pot Belly (LatheGeometry curved profile)
    const lathePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.72, 0.0),
      new THREE.Vector2(0.95, 0.22),
      new THREE.Vector2(1.06, 0.58),
      new THREE.Vector2(0.98, 0.88),
      new THREE.Vector2(1.08, 0.98),
      new THREE.Vector2(1.02, 0.98),
      new THREE.Vector2(0.92, 0.86),
      new THREE.Vector2(0.98, 0.55),
      new THREE.Vector2(0.68, 0.06),
      new THREE.Vector2(0.0, 0.06),
    ];
    const potBellyGeo = new THREE.LatheGeometry(lathePoints, 56);
    const potBellyMesh = new THREE.Mesh(potBellyGeo, primaryMetalMat);
    potBellyMesh.castShadow = true;
    potBellyMesh.receiveShadow = true;
    potBodyGroup.add(potBellyMesh);

    // Part 5: Beveled Lip Collar Ring
    const collarGeo = new THREE.TorusGeometry(1.04, 0.045, 20, 64);
    const collarMesh = new THREE.Mesh(collarGeo, rimAccentMat);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = 0.96;
    potBodyGroup.add(collarMesh);

    // Part 6 & 7: Left & Right Curved Loop Handles (TubeGeometry)
    const createHandleMesh = (side: 1 | -1) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.98, 0.68, -0.18),
        new THREE.Vector3(side * 1.32, 0.88, -0.12),
        new THREE.Vector3(side * 1.32, 0.88, 0.12),
        new THREE.Vector3(side * 0.98, 0.68, 0.18),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.042, 12, false);
      const mesh = new THREE.Mesh(tubeGeo, rimAccentMat);
      mesh.castShadow = true;
      return mesh;
    };
    potBodyGroup.add(createHandleMesh(1));
    potBodyGroup.add(createHandleMesh(-1));

    // Part 8: Rivet Fastener Plates on Both Sides
    const rivetGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.08, 16);
    const leftRivet = new THREE.Mesh(rivetGeo, darkTrimMat);
    leftRivet.rotation.z = Math.PI / 2;
    leftRivet.position.set(1.0, 0.68, 0);
    potBodyGroup.add(leftRivet);

    const rightRivet = new THREE.Mesh(rivetGeo, darkTrimMat);
    rightRivet.rotation.z = Math.PI / 2;
    rightRivet.position.set(-1.0, 0.68, 0);
    potBodyGroup.add(rightRivet);

    // Sub-group for the Glass Dome Lid & Crown Finial (Explodes higher vertically)
    const lidGroup = new THREE.Group();
    lidGroup.position.y = 1.24;
    heroGroup.add(lidGroup);

    // Part 9: Tempered Optical Glass Dome Lid
    const lidDomeGeo = new THREE.SphereGeometry(
      1.02,
      48,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.36
    );
    const lidDomeMesh = new THREE.Mesh(lidDomeGeo, glassLidMat);
    lidDomeMesh.position.y = -0.58;
    lidDomeMesh.renderOrder = 2;
    lidGroup.add(lidDomeMesh);

    // Part 10: Crown Finial Knob at Top of Lid
    const knobGeo = new THREE.CylinderGeometry(0.18, 0.11, 0.16, 32);
    const knobMesh = new THREE.Mesh(knobGeo, primaryMetalMat);
    knobMesh.position.y = 0.48;
    knobMesh.castShadow = true;
    lidGroup.add(knobMesh);

    // 7. InstancedMesh (>20 Repeated Studio Ring LEDs around Turntable Perimeter — 36 instances)
    const ledCount = 36;
    const ledGeo = new THREE.SphereGeometry(0.028, 12, 12);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const ledInstanced = new THREE.InstancedMesh(ledGeo, ledMat, ledCount);

    for (let i = 0; i < ledCount; i++) {
      const angle = (i * Math.PI * 2) / ledCount;
      _dummyPos.set(Math.cos(angle) * 1.48, 0.23, Math.sin(angle) * 1.48);
      _dummyQuat.identity();
      const s = 0.9 + (i % 3) * 0.1;
      _dummyScale.set(s, s, s);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      ledInstanced.setMatrixAt(i, _dummyMatrix);
      _dummyColor.setHSL(0.55 + (i / ledCount) * 0.15, 0.85, 0.6);
      ledInstanced.setColorAt(i, _dummyColor);
    }
    ledInstanced.instanceMatrix.needsUpdate = true;
    if (ledInstanced.instanceColor) ledInstanced.instanceColor.needsUpdate = true;
    ledInstanced.computeBoundingSphere();
    heroGroup.add(ledInstanced);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 8. Paced Animation Loop (Supports both Hardware GPU 60fps & Software WebGL Fence Sync)
    const clock = new THREE.Clock();
    let frameId = 0;
    let isDisposed = false;

    function afterDraw(cb: () => void) {
      if (isDisposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (isDisposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const dampFactor = 1 - Math.exp(-6.0 * dt);

      // Smoothly damp exploded view separation
      const targetPotY = 0.28 + explodedRef.current * 0.45;
      const targetLidY = 1.24 + explodedRef.current * 1.35;
      potBodyGroup.position.y = THREE.MathUtils.lerp(
        potBodyGroup.position.y,
        targetPotY,
        dampFactor
      );
      lidGroup.position.y = THREE.MathUtils.lerp(
        lidGroup.position.y,
        targetLidY,
        dampFactor
      );

      // Update finish color smoothly
      if (finishRef.current === "gold") {
        _dummyColor.setHex(0xfbbf24);
      } else if (finishRef.current === "titanium") {
        _dummyColor.setHex(0xcbd5e1);
      } else {
        _dummyColor.setHex(0xf97316);
      }
      primaryMetalMat.color.lerp(_dummyColor, dampFactor);

      // Rotate turntable smoothly when autoSpin is enabled
      if (autoSpinRef.current) {
        heroGroup.rotation.y += dt * 0.45;
      }

      // Smoothly interpolate camera preset transition if active
      if (activeCameraPresetRef.current) {
        camera.position.lerp(_targetCamPos, dampFactor);
        _currentLookAt.lerp(_targetLookAt, dampFactor);
        controls.target.copy(_currentLookAt);
        if (camera.position.distanceToSquared(_targetCamPos) < 0.002) {
          activeCameraPresetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      isDisposed = true;
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090B12] select-none">
      {/* Dedicated WebGL Mount Container (100% Unobstructed Center) */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Minimal Top-Left Title & Exit Button */}
      <div
        className="absolute top-5 left-6 z-20 flex items-center gap-4 px-4 py-2.5 rounded-xl border border-slate-800"
        style={{ backgroundColor: "rgba(15, 18, 28, 0.92)" }}
      >
        {onExitFullscreen && (
          <button
            type="button"
            onClick={onExitFullscreen}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับสู่แดชบอร์ด</span>
          </button>
        )}
        <div>
          <p className="text-xs font-bold text-white">
            3D Affiliate Product Showcase Studio (Three.js PBR)
          </p>
          <p className="text-[11px] text-slate-400 font-mono-tabular">
            10-Part Procedural Artisan Pot · 36 Instanced LEDs · ACESFilmic
          </p>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (<= 15% viewport footprint, solid rgba surface) */}
      <div
        className="fixed left-1/2 -translate-x-1/2 z-20 transition-transform duration-200"
        style={{
          bottom: "20px",
          width: "min(920px, 94vw)",
          transform: dockCollapsed
            ? "translate(-50%, calc(100% - 34px))"
            : "translate(-50%, 0)",
        }}
      >
        {/* Collapse / Expand Toggle Handle */}
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            style={{ backgroundColor: "rgba(17, 19, 28, 0.96)" }}
            className="px-4 py-1 rounded-full border border-slate-700 text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show 3D Studio Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide Controls (Zen Mode)</span>
              </>
            )}
          </button>
        </div>

        {/* Main Bottom Dock Bar */}
        <div
          style={{ backgroundColor: "rgba(17, 19, 28, 0.96)" }}
          className="border border-slate-800 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xl"
        >
          {/* Exploded View Slider */}
          <div className="flex items-center gap-3">
            <Layers className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <label className="block text-[11px] text-slate-400 font-mono-tabular">
                Exploded View: {Math.round(explodedAmount * 100)}%
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={explodedAmount}
                onChange={(e) => setExplodedAmount(parseFloat(e.target.value))}
                className="w-32 accent-sky-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Finish Presets */}
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400 mr-1" />
            {(
              [
                { id: "gold", label: "Siam Brass Gold" },
                { id: "titanium", label: "Brushed Titanium" },
                { id: "copper", label: "Artisan Copper" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFinishPreset(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  finishPreset === f.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Camera Angle Presets */}
          <div className="flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-emerald-400 mr-1" />
            {(
              [
                { id: "hero", label: "Hero Angle" },
                { id: "closeup", label: "Rim Detail" },
                { id: "top", label: "Top View" },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCameraPreset(c.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular transition-colors cursor-pointer ${
                  cameraPreset === c.id
                    ? "bg-slate-800 text-sky-300 border border-sky-500/40"
                    : "bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Turntable Rotation Toggle */}
          <button
            type="button"
            onClick={() => setAutoSpin((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              autoSpin
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "bg-slate-900 text-slate-400 border border-slate-800"
            }`}
          >
            {autoSpin ? "Turntable: ON" : "Turntable: OFF"}
          </button>
        </div>
      </div>
    </div>
  );
};
