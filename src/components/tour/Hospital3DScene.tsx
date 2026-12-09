import React, { Component, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';
import { Pause, Play, Video } from 'lucide-react';
import type { FacilityFloor, FacilityLayout, FacilityResource } from '../../types';
import { Button, TagBadge } from '../ui/Primitives';

interface Hospital3DSceneProps {
  layout: FacilityLayout;
  activeFloorLevel: number;
  selectedSeatIds: string[];
  onToggleSelectResource: (res: FacilityResource) => void;
  onFallbackTo2D: () => void;
}

const FLOOR_PRESETS: Record<number, Array<{ id: string; label: string; pos: [number, number, number]; target: [number, number, number]; caption: string }>> = {
  0: [
    { id: 'overview', label: 'Full Floor Overview', pos: [0, 18, 17], target: [0, 0, 0], caption: 'Ground floor overview showing reception, OPD chairs, and emergency stretcher bays.' },
    { id: 'reception', label: 'Reception Desk', pos: [-9, 6, -3], target: [-8, 1, -6], caption: 'Reception & QR Check-In Desk with Priority counter for senior citizens.' },
    { id: 'waiting', label: 'OPD Waiting Chairs', pos: [-6, 6.5, 8], target: [-6, 0.5, 2], caption: 'Air-conditioned Waiting Hall — green chairs are free, blue are priority/wheelchair spots.' },
    { id: 'emergency', label: 'Emergency Stretcher Bays', pos: [2, 7, -1], target: [1, 0.6, -5], caption: 'Emergency Stretcher Bays with medical rails & oxygen ports — tap any free bed to pick it.' },
  ],
  1: [
    { id: 'overview', label: 'Full Ward Floor', pos: [0, 18, 17], target: [0, 0, 0], caption: '1st Floor Wards & Day Care — hospital beds on top, recliner chairs below.' },
    { id: 'general-ward', label: 'General & Oxygen Ward', pos: [-6, 6.5, -1], target: [-6, 0.6, -4], caption: 'General & Oxygen Ward beds with headboards, safety rails & nurse-call stations.' },
    { id: 'maternity', label: 'Maternity & Child Wing', pos: [5, 6.5, -1], target: [5, 0.6, -4], caption: 'Maternity & Pediatric inpatient beds.' },
    { id: 'daycare', label: 'Day Care Recliners', pos: [0, 6.5, 9], target: [0, 0.5, 4], caption: 'Day care lounge chairs for dialysis & short infusions.' },
  ],
  2: [
    { id: 'overview', label: 'Full Critical Care', pos: [0, 18, 17], target: [0, 0, 0], caption: '2nd Floor ICU, NICU/PICU beds & Family Waiting Chairs.' },
    { id: 'icu', label: 'ICU Critical Care Beds', pos: [-6, 6.5, -1], target: [-6, 0.8, -4], caption: 'ICU Beds with bedside monitors, oxygen lines & ventilator readiness.' },
    { id: 'nicu', label: 'NICU / PICU & Isolation', pos: [5, 6.5, -1], target: [5, 0.8, -4], caption: 'Pediatric & Isolation beds.' },
    { id: 'family-wait', label: 'Family Lounge Chairs', pos: [0, 6.5, 9], target: [0, 0.5, 4], caption: 'Quiet family waiting hall chairs.' },
  ],
};

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode; onError: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onError: () => void }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function get3DResourceColor(res: FacilityResource, isSelected: boolean): string {
  if (isSelected || res.status === 'selected') return '#22C55E';
  if (res.status === 'available') {
    return res.type === 'PrioritySeat' || res.type === 'WheelchairSpot' ? '#0284C7' : '#15803D';
  }
  if (res.status === 'reserved') return '#D97706';
  if (res.status === 'maintenance') return '#64748B';
  return '#94A3B8';
}

function CameraRig({ targetPos, lookAt }: { targetPos: [number, number, number]; lookAt: [number, number, number] }) {
  const { camera } = useThree();
  const desired = useRef(new THREE.Vector3(...targetPos));
  const look = useRef(new THREE.Vector3(...lookAt));

  useEffect(() => {
    desired.current.set(...targetPos);
    look.current.set(...lookAt);
  }, [targetPos, lookAt]);

  useFrame((_, delta) => {
    camera.position.lerp(desired.current, Math.min(1, delta * 3));
    camera.lookAt(look.current);
  });

  return null;
}

function ChairMesh({
  x,
  z,
  color,
  onClick,
  isSelectable,
}: {
  x: number;
  z: number;
  color: string;
  onClick: () => void;
  isSelectable: boolean;
}) {
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation();
        if (isSelectable) onClick();
      }}
    >
      {/* Seat Cushion */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.09, 0.46]} />
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.05} />
      </mesh>
      {/* Backrest */}
      <mesh position={[0, 0.62, -0.18]} castShadow>
        <boxGeometry args={[0.46, 0.48, 0.08]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      {/* Left & Right Armrests */}
      <mesh position={[-0.25, 0.46, 0.02]} castShadow>
        <boxGeometry args={[0.05, 0.06, 0.4]} />
        <meshStandardMaterial color="#0B1F3A" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0.25, 0.46, 0.02]} castShadow>
        <boxGeometry args={[0.05, 0.06, 0.4]} />
        <meshStandardMaterial color="#0B1F3A" roughness={0.4} metalness={0.2} />
      </mesh>
      {/* Frame legs */}
      <mesh position={[0, 0.16, 0]} castShadow>
        <boxGeometry args={[0.4, 0.32, 0.36]} />
        <meshStandardMaterial color="#0B1F3A" metalness={0.4} roughness={0.5} />
      </mesh>
    </group>
  );
}

function BedMesh({
  x,
  z,
  color,
  isIcu,
  onClick,
  isSelectable,
}: {
  x: number;
  z: number;
  color: string;
  isIcu: boolean;
  onClick: () => void;
  isSelectable: boolean;
}) {
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation();
        if (isSelectable) onClick();
      }}
    >
      {/* Bed Frame Base */}
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.96, 0.14, 1.68]} />
        <meshStandardMaterial color="#0B1F3A" metalness={0.35} roughness={0.4} />
      </mesh>
      {/* Headboard & Footboard Rails */}
      <mesh position={[0, 0.56, -0.82]} castShadow>
        <boxGeometry args={[0.98, 0.46, 0.07]} />
        <meshStandardMaterial color="#0B1F3A" metalness={0.35} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.46, 0.82]} castShadow>
        <boxGeometry args={[0.96, 0.28, 0.06]} />
        <meshStandardMaterial color="#0B1F3A" metalness={0.35} roughness={0.35} />
      </mesh>
      {/* Side Safety Rails */}
      <mesh position={[-0.47, 0.52, -0.05]} castShadow>
        <boxGeometry args={[0.04, 0.14, 1.1]} />
        <meshStandardMaterial color="#64748B" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0.47, 0.52, -0.05]} castShadow>
        <boxGeometry args={[0.04, 0.14, 1.1]} />
        <meshStandardMaterial color="#64748B" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* White Sheet Top & Colored Status Blanket */}
      <mesh position={[0, 0.42, -0.35]} castShadow receiveShadow>
        <boxGeometry args={[0.84, 0.18, 0.8]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.43, 0.24]} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.19, 1.02]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* Pillow */}
      <mesh position={[0, 0.55, -0.58]} castShadow>
        <boxGeometry args={[0.58, 0.11, 0.28]} />
        <meshStandardMaterial color="#F0F9FF" roughness={0.7} />
      </mesh>
      {/* ICU Monitor Post */}
      {isIcu && (
        <group position={[0.58, 0.92, -0.6]}>
          <mesh position={[0, -0.3, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.7]} />
            <meshStandardMaterial color="#64748B" metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <boxGeometry args={[0.32, 0.24, 0.08]} />
            <meshStandardMaterial color="#0B1F3A" emissive="#0284C7" emissiveIntensity={0.55} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function FloorArchitecture({
  floor,
  selectedSeatIds,
  onToggleSelectResource,
}: {
  floor: FacilityFloor;
  selectedSeatIds: string[];
  onToggleSelectResource: (res: FacilityResource) => void;
}) {
  const scaleX = (svgX: number) => (svgX - floor.width / 2) / 34;
  const scaleZ = (svgY: number) => (svgY - floor.height / 2) / 34;

  return (
    <group>
      {/* Floor Slab */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 17]} />
        <meshStandardMaterial color="#E0F2FE" roughness={0.85} />
      </mesh>

      {/* Outer Perimeter Walls */}
      <mesh position={[0, 1.1, -8.4]} receiveShadow castShadow>
        <boxGeometry args={[26, 2.2, 0.2]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.7} />
      </mesh>
      <mesh position={[-12.9, 1.1, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.2, 2.2, 17]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.7} />
      </mesh>
      <mesh position={[12.9, 1.1, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.2, 2.2, 17]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.7} />
      </mesh>

      {/* Zones & Furniture */}
      {floor.zones.map((zone) => {
        const zx = scaleX(zone.x + zone.width / 2);
        const zz = scaleZ(zone.y + zone.height / 2);
        const zw = zone.width / 34;
        const zd = zone.height / 34;
        const isCritical = zone.type === 'Emergency/Triage' || zone.type === 'ICU';

        return (
          <group key={zone.id}>
            {/* Zone Floor Pad */}
            <mesh position={[zx, 0.02, zz]} receiveShadow>
              <boxGeometry args={[zw, 0.04, zd]} />
              <meshStandardMaterial
                color={isCritical ? '#FEE2E2' : '#FFFFFF'}
                roughness={0.75}
              />
            </mesh>

            {/* Zone Floating Label */}
            <Text
              position={[zx, 1.8, zz - zd / 2 + 0.3]}
              fontSize={0.34}
              color="#0B1F3A"
              anchorX="center"
              anchorY="middle"
            >
              {zone.name}
            </Text>

            {/* Zone Resources */}
            {zone.resources.map((res) => {
              const rx = scaleX(res.x);
              const rz = scaleZ(res.y);
              const isSelected = selectedSeatIds.includes(res.id) || res.status === 'selected';
              const color = get3DResourceColor(res, isSelected);
              const isSelectable = res.status === 'available' || isSelected;

              if (res.type === 'CounterWindow') {
                return (
                  <mesh key={res.id} position={[rx, 0.55, rz]} castShadow receiveShadow>
                    <boxGeometry args={[1.2, 1.1, 0.6]} />
                    <meshStandardMaterial color="#0B1F3A" roughness={0.35} />
                  </mesh>
                );
              }
              if (res.type.startsWith('Bed') || res.type === 'StretcherBay') {
                return (
                  <BedMesh
                    key={res.id}
                    x={rx}
                    z={rz}
                    color={color}
                    isIcu={res.type === 'BedICU' || res.type === 'BedPediatric'}
                    isSelectable={isSelectable}
                    onClick={() => onToggleSelectResource(res)}
                  />
                );
              }
              return (
                <ChairMesh
                  key={res.id}
                  x={rx}
                  z={rz}
                  color={color}
                  isSelectable={isSelectable}
                  onClick={() => onToggleSelectResource(res)}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

export function Hospital3DScene({
  layout,
  activeFloorLevel,
  selectedSeatIds,
  onToggleSelectResource,
  onFallbackTo2D,
}: Hospital3DSceneProps) {
  const [presetIdx, setPresetIdx] = useState(0);
  const [autoTour, setAutoTour] = useState(false);

  const floor = layout.floors.find((f) => f.level === activeFloorLevel) ?? layout.floors[0];
  const presets = FLOOR_PRESETS[floor.level] ?? FLOOR_PRESETS[0];
  const activePreset = presets[presetIdx % presets.length];

  useEffect(() => {
    if (!autoTour) return;
    const timer = setInterval(() => {
      setPresetIdx((prev) => (prev + 1) % presets.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [autoTour, presets.length]);

  return (
    <WebGLErrorBoundary onError={onFallbackTo2D}>
      <div className="space-y-3">
        {/* Camera Preset & Guided Tour Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surfaceSoft border border-borderSoft text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setAutoTour(false);
                  setPresetIdx(idx);
                }}
                className={`px-2.5 py-1.5 rounded-lg font-medium border cursor-pointer ${
                  presetIdx % presets.length === idx
                    ? 'bg-nav text-on-dark border-nav-border'
                    : 'bg-surface text-body border-borderSoft hover:bg-pageAlt'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="care" onClick={() => setAutoTour((v) => !v)}>
              {autoTour ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoTour ? 'Pause Tour' : 'Guided Auto-Tour'}</span>
            </Button>
            <Button size="sm" variant="secondary" onClick={onFallbackTo2D}>
              Switch to 2D Plan
            </Button>
          </div>
        </div>

        {/* 3D Canvas */}
        <div className="relative h-[440px] w-full rounded-2xl border border-borderSoft overflow-hidden bg-pageAlt">
          <Canvas
            shadows
            camera={{ position: [0, 18, 17], fov: 46 }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', () => onFallbackTo2D());
            }}
          >
            <ambientLight intensity={0.7} />
            <directionalLight position={[10, 18, 10]} intensity={1.1} castShadow />
            <CameraRig targetPos={activePreset.pos} lookAt={activePreset.target} />
            <FloorArchitecture
              floor={floor}
              selectedSeatIds={selectedSeatIds}
              onToggleSelectResource={onToggleSelectResource}
            />
            <OrbitControls enableDamping maxPolarAngle={Math.PI / 2.15} minDistance={5} maxDistance={32} />
          </Canvas>

          {/* Caption Overlay */}
          <div className="absolute bottom-3 left-3 right-3 bg-surface/95 backdrop-blur-xs border border-borderSoft rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-md">
            <div className="flex items-center gap-2 text-strong font-medium">
              <Video className="w-4 h-4 text-info shrink-0" />
              <span>{activePreset.caption}</span>
            </div>
            <TagBadge tone="info">Drag to orbit · Click seat/bed to select</TagBadge>
          </div>
        </div>
      </div>
    </WebGLErrorBoundary>
  );
}
