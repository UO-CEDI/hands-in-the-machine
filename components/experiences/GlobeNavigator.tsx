"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ExperienceProps } from "./types";

export function GlobeNavigator({ hands, resetVersion }: ExperienceProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const handsRef = useRef(hands);
  const resetRef = useRef(resetVersion);

  useEffect(() => { handsRef.current = hands; }, [hands]);
  useEffect(() => { resetRef.current = resetVersion; }, [resetVersion]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, stage.clientWidth / stage.clientHeight, 0.1, 100);
    camera.position.set(0, 0, 7.2);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(stage.clientWidth, stage.clientHeight); renderer.outputColorSpace = THREE.SRGBColorSpace; stage.appendChild(renderer.domElement);
    const globe = new THREE.Group(); scene.add(globe);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(2.05, 64, 48), new THREE.MeshStandardMaterial({ color: "#102c35", roughness: 0.72, metalness: 0.12 })); globe.add(sphere);
    const grid = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(2.065, 28, 18)), new THREE.LineBasicMaterial({ color: "#3fae9c", transparent: true, opacity: 0.19 })); globe.add(grid);
    const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(2.13, 48, 32), new THREE.MeshBasicMaterial({ color: "#72f2d3", transparent: true, opacity: 0.055, side: THREE.BackSide })); globe.add(atmosphere);
    const landMaterial = new THREE.MeshBasicMaterial({ color: "#e7c66b", transparent: true, opacity: 0.9 });
    const land = [
      [-0.9, 0.85, 0.95], [-1.25, 0.25, 1.32], [-0.65, -0.25, 1.55], [0.35, 0.9, 1.32], [0.9, 0.45, 1.45], [1.05, -0.45, 1.35], [0.55, -1.0, 1.35],
    ];
    for (const [x, y, z] of land) { const patch = new THREE.Mesh(new THREE.CircleGeometry(0.24 + Math.random() * 0.25, 7), landMaterial.clone()); patch.position.set(x, y, z); patch.lookAt(0, 0, 0); patch.rotateY(Math.PI); globe.add(patch); }
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), new THREE.MeshBasicMaterial({ color: "#ff6a45" })); marker.position.set(0.45, -0.85, 1.82); globe.add(marker);
    scene.add(new THREE.HemisphereLight("#dffbf5", "#071015", 2.4)); const key = new THREE.DirectionalLight("#fff1c4", 3.2); key.position.set(-3, 4, 6); scene.add(key);

    const rotations = { x: -0.12, y: 0.35, zoom: 1 };
    const grabStart = new Map<number, { x: number; y: number }>();
    let previousReset = resetRef.current; let twoStart: { distance: number; angle: number; zoom: number; z: number } | null = null; let frame = 0;
    const resize = () => { camera.aspect = stage.clientWidth / stage.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(stage.clientWidth, stage.clientHeight); };
    window.addEventListener("resize", resize);
    const animate = () => {
      if (previousReset !== resetRef.current) { rotations.x = -0.12; rotations.y = 0.35; rotations.zoom = 1; camera.position.z = 7.2; previousReset = resetRef.current; }
      const grabbed = handsRef.current.filter((hand) => hand.visible && (hand.gesture === "fist" || hand.gesture === "pinch"));
      for (const hand of handsRef.current) if (hand.visible && hand.gesture === "open") grabStart.set(hand.id, { x: hand.x, y: hand.y });
      if (grabbed.length === 1) {
        const hand = grabbed[0]; const previous = grabStart.get(hand.id);
        if (previous) { rotations.y += (hand.x - previous.x) * 2.4; rotations.x += (hand.y - previous.y) * 1.8; rotations.x = Math.max(-1.15, Math.min(1.15, rotations.x)); grabStart.set(hand.id, { x: hand.x, y: hand.y }); }
        twoStart = null;
      } else if (grabbed.length >= 2) {
        const [a, b] = grabbed; const d = Math.hypot(a.x - b.x, a.y - b.y); const angle = Math.atan2(b.y - a.y, b.x - a.x);
        if (!twoStart) twoStart = { distance: d, angle, zoom: rotations.zoom, z: camera.position.z };
        rotations.zoom = Math.max(0.65, Math.min(1.65, twoStart.zoom * d / Math.max(twoStart.distance, 0.03)));
        camera.position.z += ((twoStart.z / rotations.zoom) - camera.position.z) * 0.14; rotations.y += (angle - twoStart.angle) * 0.025;
      } else { twoStart = null; rotations.y += 0.0008; }
      globe.rotation.x += (rotations.x - globe.rotation.x) * 0.12; globe.rotation.y += (rotations.y - globe.rotation.y) * 0.12;
      renderer.render(scene, camera); frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); renderer.dispose(); sphere.geometry.dispose(); stage.removeChild(renderer.domElement); };
  }, []);

  return <section className="globe-experience"><div ref={stageRef} className="globe-stage" /><div className="globe-copy"><p>ORBITAL NAVIGATOR · LOCAL MODE</p><h2>Hold the<br />whole world.</h2><span>Close one hand to turn<br />Close two hands to zoom</span></div><div className="globe-coordinates"><i /> 41.2865° S<br />174.7762° E</div></section>;
}
