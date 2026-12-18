import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { ObjectsSnapshot, RiskLevel } from '@roadguard/shared';

interface Props {
  objectsSnapshot: ObjectsSnapshot | null;
  leanAngleDeg: number;
  accentHex?: string;
}

function riskHex(risk: RiskLevel): number {
  switch (risk) {
    case 'CRITICAL':
      return 0xef4444;
    case 'HIGH':
      return 0xf97316;
    case 'MODERATE':
      return 0xf59e0b;
    case 'UNKNOWN':
      return 0x64748b;
    default:
      return 0x22d3ee;
  }
}

export const MotorcycleScene3D: React.FC<Props> = ({
  objectsSnapshot,
  leanAngleDeg,
  accentHex = '#06b6d4',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const objectsRef = useRef<ObjectsSnapshot | null>(objectsSnapshot);
  const leanRef = useRef<number>(leanAngleDeg);

  objectsRef.current = objectsSnapshot;
  leanRef.current = leanAngleDeg;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 460;
    const height = 320;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06090f);
    scene.fog = new THREE.Fog(0x06090f, 35, 95);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 200);
    camera.position.set(0, 12, -16);
    camera.lookAt(0, 0.5, 14);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(10, 20, 10);
    scene.add(dirLight);

    // Road grid & lane lines
    const grid = new THREE.GridHelper(120, 24, 0x1e293b, 0x0f172a);
    scene.add(grid);

    const laneMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const laneLeft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 120), laneMat);
    laneLeft.position.set(-2.2, 0.01, 20);
    const laneRight = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 120), laneMat);
    laneRight.position.set(2.2, 0.01, 20);
    scene.add(laneLeft, laneRight);

    // Ego motorcycle group
    const egoGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      metalness: 0.4,
      roughness: 0.3,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 2.0), bodyMat);
    chassis.position.y = 0.65;
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
    const fWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 16), wheelMat);
    fWheel.rotation.z = Math.PI / 2;
    fWheel.position.set(0, 0.32, 0.75);
    const rWheel = fWheel.clone();
    rWheel.position.set(0, 0.32, -0.75);
    egoGroup.add(chassis, fWheel, rWheel);
    scene.add(egoGroup);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      egoGroup.rotation.z = THREE.MathUtils.degToRad(-leanRef.current * 0.6);

      while (dynamicGroup.children.length > 0) {
        const child = dynamicGroup.children[0];
        dynamicGroup.remove(child);
      }

      const snap = objectsRef.current;
      if (snap && snap.cameraAvailable) {
        for (const obj of snap.objects) {
          const isLarge = obj.type === 'TRUCK' || obj.type === 'BUS';
          const isPed = obj.type === 'PEDESTRIAN';
          const geo = isPed
            ? new THREE.CylinderGeometry(0.35, 0.35, 1.7, 12)
            : new THREE.BoxGeometry(
                isLarge ? 2.3 : obj.type === 'MOTORCYCLE' ? 0.7 : 1.8,
                isLarge ? 2.6 : 1.4,
                isLarge ? 6.5 : obj.type === 'MOTORCYCLE' ? 2.0 : 4.2
              );
          const mat = new THREE.MeshStandardMaterial({
            color: riskHex(obj.riskLevel),
            transparent: true,
            opacity: 0.85,
          });
          const mesh = new THREE.Mesh(geo, mat);
          // Three.js: +Z is forward ahead of ego, -X is right (since camera looks down +Z)
          mesh.position.set(
            -obj.relativePosition.rightM,
            isLarge ? 1.3 : 0.75,
            obj.relativePosition.forwardM
          );
          dynamicGroup.add(mesh);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 460;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [accentHex]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[320px] rounded-xl overflow-hidden border border-slate-800/80"
    />
  );
};
