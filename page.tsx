"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  PerspectiveCamera,
  RoundedBox,
  Text,
} from "@react-three/drei";
import { ref, onValue } from "firebase/database";
import { db } from "../lib/firebase";

const STOPS = [
  "PHILCOA",
  "AYALA TECHNO HUB",
  "CENTRAL AVENUE",
  "TANDANG SORA",
  "LUZON AVENUE",
  "MONTESSORI",
  "PERIA",
  "DON ANTONIO",
  "SAINT PETER",
  "SANDIGAN",
  "COA",
  "RIVERSIDE",
  "COMMONWEALTH MARKET",
  "LITEX",
] as const;

const STATION_ZS = [
  -60,
  -150,
  -240,
  -330,
  -420,
  -510,
  -600,
  -690,
  -780,
  -870,
  -960,
  -1050,
  -1140,
  -1230,
];

type PassengerMap = Record<string, number>;
type Palette = ReturnType<typeof commonwealthPalette>;

const PLAYER_LANES = [10.8, 15.6, 20.4, 25.2];

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

// Define Commonwealth-specific lanes
const LANES = {
  PUJ_YELLOW: 10.5, // The lane for your Para.ph Jeep
  BUS_RED: 15.0,
  PRIVATE: [19.5, 24.0, 28.5, 33.0],
};

function CommonwealthRoad({ palette }: { palette: Palette }) {
  return (
    <group>
      {/* 1. The Massive Road Base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 1000]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>

      {/* 2. Red Bus Lane (Iconic Commonwealth) */}
      <mesh position={[LANES.BUS_RED, 0.02, -500]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.5, 1000]} />
        <meshStandardMaterial color="#B0183D" opacity={0.6} transparent /> 
      </mesh>

      {/* 3. Center Island with heavy Vegetation */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.5, -500]}>
          <boxGeometry args={[6, 1, 1000]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        {/* Add scattered Acacia-style trees here */}
      </group>
    </group>
  );
}

function commonwealthPalette() {
  return {
    sky: "#9CCCF6",
    road: "#697987",
    roadDark: "#55636F",
    shoulder: "#A5AEB6",
    grass: "#7DBD7A",
    sidewalk: "#D8D6D1",
    lane: "#F3F4F6",
    orangeLane: "#D88928",
    medianDark: "#1E1E1E",
    medianLight: "#D8D8D8",
    hudBg: "rgba(15,23,42,0.72)",
    hudBorder: "rgba(255,255,255,0.10)",
    secondary: "#F59E0B",
    accent: "#10B981",
    text: "#F8FAFC",
    text2: "#CBD5E1",
    jeepBody: "#F8FAFC",
    jeepAccent: "#10B981",
  };
}

export default function App() {
  const palette = useMemo(commonwealthPalette, []);
  const [steerVisual, setSteerVisual] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [battery, setBattery] = useState(100);
  const [lane, setLane] = useState(3);
  const [distance, setDistance] = useState(0);
  const [currentStop, setCurrentStop] = useState(0);
  const [earnings, setEarnings] = useState(0);
  const [message, setMessage] = useState(
    "Welcome, Driver. Start your Commonwealth route.",
  );
  const [passengers, setPassengers] = useState<PassengerMap>({});

  const onboard = useMemo(
    () => Object.values(passengers).reduce((a, b) => a + b, 0),
    [passengers],
  );

  const nextStop = STOPS[Math.min(currentStop, STOPS.length - 1)] ?? "ROUTE END";
  const progress = ((currentStop + 1) / STOPS.length) * 100;

  useEffect(() => {
    const dropRef = ref(db, "dropoffs");

    const unsubscribe = onValue(dropRef, (snapshot) => {
      const data = snapshot.val() || {};
      const cleaned: PassengerMap = {};

      STOPS.forEach((stop) => {
        cleaned[stop] = Number(data[stop]) || 0;
      });

      setPassengers(cleaned);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (speed > 0) {
        setDistance((d) => d + speed * 0.0026);
        setBattery((b) => Math.max(0, b - speed * 0.0013));
      }
    }, 100);

    return () => window.clearInterval(id);
  }, [speed]);

  function stopAtStation() {
    const station = STOPS[currentStop];
    if (!station) return;

    setSpeed(0);

    const drop = passengers[station] || 0;

    if (drop > 0) {
      setPassengers((prev) => ({ ...prev, [station]: 0 }));
      setEarnings((e) => e + drop * 15);
      setMessage(`${drop} passenger(s) dropped off at ${station}.`);
    } else {
      setMessage(`No passengers dropped off at ${station}.`);
    }

    setCurrentStop((s) => {
      if (s >= STOPS.length - 1) return s;
      return s + 1;
    });
  }

  function resetTrip() {
    setSpeed(0);
    setBattery(100);
    setLane(3);
    setDistance(0);
    setCurrentStop(0);
    setEarnings(0);
    setMessage("Trip reset. Commonwealth route ready.");
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (key === "w" || e.key === "ArrowUp") {
        setSpeed((s) => clamp(s + 4, 0, 90));
      }

      if (key === "s" || e.key === "ArrowDown") {
        setSpeed((s) => clamp(s - 5, 0, 90));
      }

      if (key === "a" || e.key === "ArrowLeft") {
        setLane((l) => clamp(l - 1, 0, 3));
        setSteerVisual(-28);
      }

      if (key === "d" || e.key === "ArrowRight") {
        setLane((l) => clamp(l + 1, 0, 3));
        setSteerVisual(28);
      }

      if (e.code === "Space") {
        e.preventDefault();
        stopAtStation();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentStop, passengers]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSteerVisual((v) => {
        if (Math.abs(v) < 0.5) return 0;
        return v * 0.86;
      });
    }, 16);

    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        background: "#020617",
        overflow: "hidden",
        fontFamily: "Inter, system-ui, sans-serif",
        position: "relative",
      }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Chivo:wght@700;900&family=Inter:wght@400;500;700&family=JetBrains+Mono:wght@500;700&display=swap');`}</style>

      <div style={{ position: "absolute", inset: 0 }}>
        <Canvas shadows gl={{ antialias: true }}>
          <PerspectiveCamera makeDefault position={[18, 3.1, 10.4]} fov={76} />
          <CameraRig lane={lane} speed={speed} steerVisual={steerVisual} />

          <color attach="background" args={["#BAE6FD"]} />
          <fog attach="fog" args={["#BAE6FD", 50, 250]} />

          <ambientLight intensity={0.9} />
          <hemisphereLight args={["#F8FDFF", "#7C8A94", 1.15]} />

          <directionalLight
            position={[50, 100, 50]}
            intensity={3.5}
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-camera-left={-120}
            shadow-camera-right={120}
            shadow-camera-top={120}
            shadow-camera-bottom={-120}
            shadow-camera-near={1}
            shadow-camera-far={320}
          />

          <Environment preset="city" />

          <Scene
            speed={speed}
            currentStop={currentStop}
            palette={palette}
            distance={distance}
          />

          <DriverCab3D speed={speed} lane={lane} steerVisual={steerVisual} />

          <ContactShadows
            position={[18, 0.01, 2]}
            opacity={0.28}
            scale={90}
            blur={2.2}
            far={50}
          />
        </Canvas>
      </div>

      <Hud
        speed={speed}
        battery={battery}
        distance={distance}
        currentStop={currentStop}
        nextStop={nextStop}
        message={message}
        earnings={earnings}
        passengers={passengers}
        onboard={onboard}
        progress={progress}
        palette={palette}
        onStop={stopAtStation}
        onAccel={() => setSpeed((s) => clamp(s + 4, 0, 90))}
        onBrake={() => setSpeed((s) => clamp(s - 5, 0, 90))}
        onLeft={() => {
          setLane((l) => clamp(l - 1, 0, 3));
          setSteerVisual(-28);
        }}
        onRight={() => {
          setLane((l) => clamp(l + 1, 0, 3));
          setSteerVisual(28);
        }}
        onReset={resetTrip}
      />
    </div>
  );
}

function CameraRig({
  lane,
  speed,
  steerVisual,
}: {
  lane: number;
  speed: number;
  steerVisual: number;
}) {
  const { camera } = useThree();

  useFrame((state, delta) => {
    const laneX = PLAYER_LANES[lane] ?? PLAYER_LANES[3];
    const bob = speed > 0 ? Math.sin(state.clock.elapsedTime * 7.5) * 0.02 : 0;
    const shake = speed > 0 ? Math.sin(state.clock.elapsedTime * 14) * 0.008 : 0;
    const steerTilt = (steerVisual / 28) * 0.03;

    const targetX = laneX - 0.55;
    const targetY = 2.9 + bob;
    const targetZ = 10.2 + shake;

    const lerpAmt = Math.min(1, delta * 6);

    camera.position.x += (targetX - camera.position.x) * lerpAmt;
    camera.position.y += (targetY - camera.position.y) * lerpAmt;
    camera.position.z += (targetZ - camera.position.z) * lerpAmt;

    camera.rotation.x += ((-0.11 + bob * 0.15) - camera.rotation.x) * Math.min(1, delta * 4);
    camera.rotation.y += (steerTilt - camera.rotation.y) * Math.min(1, delta * 4);
    camera.rotation.z += ((-steerTilt * 0.45) - camera.rotation.z) * Math.min(1, delta * 4);
  });

  return null;
}

function DriverCab3D({
  speed,
  lane,
  steerVisual,
}: {
  speed: number;
  lane: number;
  steerVisual: number;
}) {
  const cabRef = useRef<THREE.Group | null>(null);
  const wheelRef = useRef<THREE.Group | null>(null);

  useFrame((state) => {
    if (!cabRef.current || !wheelRef.current) return;

    const bob = speed > 0 ? Math.sin(state.clock.elapsedTime * 7.5) * 0.012 : 0;
    const sway = speed > 0 ? Math.sin(state.clock.elapsedTime * 4.2) * 0.008 : 0;
    const laneX = PLAYER_LANES[lane] ?? PLAYER_LANES[3];
    const laneShift = (laneX - PLAYER_LANES[3]) * 0.9;

    cabRef.current.position.x = 17.35 + laneShift;
    cabRef.current.position.y = -1.75 + bob;
    cabRef.current.rotation.z = sway * 0.25;

    wheelRef.current.rotation.z = THREE.MathUtils.degToRad(-steerVisual * 1.15);
  });

  return (
    <group ref={cabRef} position={[18, -2.2, 8.4]}>
      <mesh position={[0, 2.8, -1.6]} receiveShadow>
        <boxGeometry args={[10.5, 0.28, 0.6]} />
        <meshStandardMaterial color="#1A2433" metalness={0.35} roughness={0.6} />
      </mesh>

      <mesh position={[-4.75, 1.5, -1.2]} receiveShadow>
        <boxGeometry args={[0.35, 2.8, 0.8]} />
        <meshStandardMaterial color="#121A26" />
      </mesh>

      <mesh position={[4.75, 1.5, -1.2]} receiveShadow>
        <boxGeometry args={[0.35, 2.8, 0.8]} />
        <meshStandardMaterial color="#121A26" />
      </mesh>

      <mesh position={[0, -0.25, 0.4]} receiveShadow>
        <boxGeometry args={[10.5, 0.4, 5.8]} />
        <meshStandardMaterial color="#151D29" roughness={0.95} />
      </mesh>

      <mesh position={[0, 0.55, -0.45]} rotation={[-0.42, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.7, 0.8, 3.4]} />
        <meshStandardMaterial color="#202A38" metalness={0.25} roughness={0.7} />
      </mesh>

      <RoundedBox
        args={[4.3, 0.7, 1.4]}
        radius={0.12}
        smoothness={4}
        position={[0.2, 1.17, -1.12]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#1A2230" metalness={0.22} roughness={0.64} />
      </RoundedBox>

      <mesh position={[0.2, 1.32, -1.42]} castShadow>
        <boxGeometry args={[2.4, 0.42, 0.06]} />
        <meshStandardMaterial
          color="#5BC0FF"
          emissive="#4FB8FF"
          emissiveIntensity={0.65}
          metalness={0.15}
          roughness={0.32}
        />
      </mesh>

      <mesh position={[-2.2, 1.08, -0.82]} rotation={[0.16, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.28, 1.15]} />
        <meshStandardMaterial color="#161E2B" roughness={0.7} metalness={0.2} />
      </mesh>

      <mesh position={[-2.15, 1.18, -1.34]}>
        <boxGeometry args={[0.34, 0.34, 0.08]} />
        <meshStandardMaterial color="#2563EB" emissive="#2563EB" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[-1.72, 1.18, -1.34]}>
        <boxGeometry args={[0.34, 0.34, 0.08]} />
        <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[-1.29, 1.18, -1.34]}>
        <boxGeometry args={[0.34, 0.34, 0.08]} />
        <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={0.8} />
      </mesh>

      <mesh position={[1.05, 0.56, -0.18]} rotation={[0, 0, -0.1]} castShadow receiveShadow>
        <cylinderGeometry args={[0.06, 0.08, 1.15, 12]} />
        <meshStandardMaterial color="#4B5563" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[1.13, 1.1, -0.1]} castShadow receiveShadow>
        <sphereGeometry args={[0.16, 20, 20]} />
        <meshStandardMaterial color="#111827" metalness={0.5} roughness={0.35} />
      </mesh>

      <group ref={wheelRef} position={[-2.1, 0.92, 0.42]} rotation={[0.9, 0, 0]}>
        <mesh castShadow receiveShadow>
          <torusGeometry args={[0.48, 0.07, 18, 40]} />
          <meshStandardMaterial color="#101827" metalness={0.35} roughness={0.5} />
        </mesh>

        <mesh position={[0, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.12, 18]} />
          <meshStandardMaterial color="#404A57" metalness={0.55} roughness={0.35} />
        </mesh>

        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <boxGeometry args={[0.72, 0.045, 0.045]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>

        <mesh rotation={[0, 0, Math.PI / 6]} castShadow>
          <boxGeometry args={[0.52, 0.04, 0.04]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>

        <mesh rotation={[0, 0, -Math.PI / 6]} castShadow>
          <boxGeometry args={[0.52, 0.04, 0.04]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
      </group>

      <mesh position={[-2.1, 0.48, 0.16]} rotation={[0.52, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.05, 0.065, 0.9, 12]} />
        <meshStandardMaterial color="#383F4B" metalness={0.55} roughness={0.34} />
      </mesh>

      <mesh position={[0, 0.04, 1.78]} rotation={[-0.48, 0, 0]} receiveShadow>
        <boxGeometry args={[3.1, 0.25, 1.75]} />
        <meshStandardMaterial color="#8E949C" roughness={0.9} />
      </mesh>

      <mesh position={[-0.75, 0.5, 1.25]} rotation={[0, 0, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 0.18, 1.95]} />
        <meshStandardMaterial color="#202733" />
      </mesh>

      <mesh position={[0.75, 0.5, 1.25]} rotation={[0, 0, 0.05]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 0.18, 1.95]} />
        <meshStandardMaterial color="#202733" />
      </mesh>

      <mesh position={[-0.78, 1.08, 1.65]} castShadow>
        <boxGeometry args={[0.08, 1.05, 0.08]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>
      <mesh position={[0.78, 1.08, 1.65]} castShadow>
        <boxGeometry args={[0.08, 1.05, 0.08]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>

      <mesh position={[0, 2.1, -0.9]} rotation={[0.06, 0, 0]}>
        <planeGeometry args={[8.8, 2.6]} />
        <meshStandardMaterial
          color="#DCEFFF"
          transparent
          opacity={0.08}
          metalness={0.1}
          roughness={0.05}
        />
      </mesh>
    </group>
  );
}

type HudProps = {
  speed: number;
  battery: number;
  distance: number;
  currentStop: number;
  nextStop: string;
  message: string;
  earnings: number;
  passengers: PassengerMap;
  onboard: number;
  progress: number;
  palette: Palette;
  onStop: () => void;
  onAccel: () => void;
  onBrake: () => void;
  onLeft: () => void;
  onRight: () => void;
  onReset: () => void;
};

function Hud({
  speed,
  battery,
  distance,
  currentStop,
  nextStop,
  message,
  earnings,
  passengers,
  onboard,
  progress,
  palette,
  onStop,
  onAccel,
  onBrake,
  onLeft,
  onRight,
  onReset,
}: HudProps) {
  const panel = {
    background: palette.hudBg,
    color: palette.text,
    borderRadius: 20,
    padding: 18,
    border: `1px solid ${palette.hudBorder}`,
    boxShadow: "0 16px 28px rgba(0,0,0,0.30)",
    backdropFilter: "blur(8px)",
  } as const;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "7%",
          transform: "translateX(-50%)",
          minWidth: 420,
          maxWidth: "72%",
          padding: "12px 22px",
          borderRadius: 999,
          background: palette.hudBg,
          color: palette.text,
          textAlign: "center",
          fontSize: 18,
          fontWeight: 800,
          fontFamily: "Chivo, sans-serif",
          boxShadow: "0 10px 18px rgba(0,0,0,0.25)",
          backdropFilter: "blur(6px)",
        }}
      >
        {message}
      </div>

      <div
        style={{
          position: "absolute",
          left: "3.8%",
          top: "12%",
          color: palette.accent,
          fontFamily: "JetBrains Mono, monospace",
          fontWeight: 700,
          fontSize: 22,
          textShadow: "0 0 10px rgba(0,0,0,0.55)",
        }}
      >
        {distance.toFixed(2)} km
      </div>

      <div
        style={{
          position: "absolute",
          right: "4.2%",
          top: "10.5%",
          color: palette.secondary,
          textAlign: "right",
          textShadow: "0 0 10px rgba(0,0,0,0.55)",
        }}
      >
        <div style={{ fontFamily: "Chivo, sans-serif", fontWeight: 900, fontSize: 30 }}>
          S{currentStop + 1}
        </div>
        <div style={{ fontFamily: "JetBrains Mono, monospace", fontWeight: 700, fontSize: 24 }}>
          {String(Math.round(speed)).padStart(3, "0")} KM/H
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: "18.2%",
          transform: "translateX(-50%)",
          width: 320,
          height: 126,
          color: "#0F172A",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-around",
          pointerEvents: "none",
        }}
      >
        <Metric title="Speed" value={Math.round(speed)} />
        <Metric title="Battery" value={`${battery.toFixed(0)}%`} />
        <Metric title="Earnings" value={`₱${earnings}`} />
      </div>

      <div style={{ position: "absolute", left: "5.5%", bottom: "6.5%", width: 300, ...panel }}>
        <div
          style={{
            fontSize: 26,
            fontWeight: 900,
            marginBottom: 12,
            fontFamily: "Chivo, sans-serif",
          }}
        >
          Passenger Info
        </div>

        {STOPS.slice(currentStop, currentStop + 4).map((station, i) => (
          <div
            key={station}
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 11,
              fontSize: 18,
            }}
          >
            <span>
              {i + 1}. {station}
            </span>
            <strong style={{ fontFamily: "JetBrains Mono, monospace" }}>
              {passengers[station] ?? 0}
            </strong>
          </div>
        ))}

        <div style={{ marginTop: 8, fontSize: 15, opacity: 0.85 }}>
          Onboard: <strong style={{ fontFamily: "JetBrains Mono, monospace" }}>{onboard}</strong>
        </div>
      </div>

      <div style={{ position: "absolute", right: "5.5%", bottom: "6.5%", width: 360, ...panel }}>
        <div
          style={{
            fontSize: 26,
            fontWeight: 900,
            marginBottom: 10,
            fontFamily: "Chivo, sans-serif",
          }}
        >
          Route Status
        </div>

        <div style={{ fontSize: 18, marginBottom: 10 }}>
          Next Stop: <strong style={{ fontFamily: "Chivo, sans-serif" }}>{nextStop}</strong>
        </div>

        <div
          style={{
            width: "100%",
            height: 14,
            background: "rgba(255,255,255,0.12)",
            borderRadius: 999,
            overflow: "hidden",
            marginBottom: 16,
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: "100%",
              background: palette.accent,
            }}
          />
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", pointerEvents: "auto" }}>
          <button style={button(palette.secondary)} onClick={onStop}>STOP</button>
          <button style={button(palette.accent)} onClick={onAccel}>ACCEL</button>
          <button style={button("#2563EB")} onClick={onBrake}>BRAKE</button>
          <button style={button("#F59E0B")} onClick={onLeft}>LEFT</button>
          <button style={button("#F59E0B")} onClick={onRight}>RIGHT</button>
          <button style={button("#64748B")} onClick={onReset}>RESET</button>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: "2.2%",
          transform: "translateX(-50%)",
          color: palette.text2,
          fontSize: 15,
          opacity: 0.95,
        }}
      >
        Controls: W / ↑ accelerate · S / ↓ brake · A / ← left · D / → right · Space stop at station
      </div>
    </div>
  );
}

function Metric({ title, value }: { title: string; value: string | number }) {
  return (
    <div style={{ textAlign: "center", color: "#0F172A" }}>
      <div style={{ fontSize: 12, opacity: 0.72 }}>{title}</div>
      <div
        style={{
          fontSize: 32,
          fontWeight: 800,
          fontFamily: "JetBrains Mono, monospace",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function button(bg: string) {
  return {
    background: bg,
    color: "white",
    border: "none",
    borderRadius: 14,
    padding: "12px 18px",
    fontSize: 15,
    fontWeight: 800,
    cursor: "pointer",
    minWidth: 88,
    boxShadow: "0 8px 18px rgba(0,0,0,0.28)",
  } as const;
}

function Scene({
  speed,
  currentStop,
  palette,
  distance,
}: {
  speed: number;
  currentStop: number;
  palette: Palette;
  distance: number;
}) {
  return (
    <group>
      <SkyBackdrop />

      <CommonwealthRoad palette={palette} />

      <RoadWorld
        speed={speed}
        palette={palette}
        currentStop={currentStop}
        distance={distance}
      />

      <MRT7Construction z={-140} />
      <MRT7Construction z={-320} />
      <MRT7Construction z={-500} />

      <CommonwealthOverpass z={-110} />
      <CommonwealthOverpass z={-300} />

      <FixedTerminalLayer currentStop={currentStop} />

      <Traffic playerSpeed={speed} palette={palette} />
    </group>
  );
}

function FixedTerminalLayer({
  currentStop,
}: {
  currentStop: number;
}) {
  return (
    <>
      {currentStop <= 1 && (
        <>
          <BusStopBay x={32.2} z={-92} active={currentStop === 0} />
          <TerminalStation
            x={36.4}
            z={-92}
            label={STOPS[0]}
            active={currentStop === 0}
          />
        </>
      )}

      {currentStop >= STOPS.length - 2 && (
        <>
          <BusStopBay
            x={32.2}
            z={-130}
            active={currentStop === STOPS.length - 1}
          />
          <TerminalStation
            x={36.4}
            z={-130}
            label={STOPS[STOPS.length - 1]}
            active={currentStop === STOPS.length - 1}
          />
        </>
      )}
    </>
  );
}

function SkyBackdrop() {
  return (
    <group position={[0, 20, -110]}>
      <mesh>
        <planeGeometry args={[280, 95]} />
        <meshBasicMaterial color="#C7E6FF" />
      </mesh>

      <mesh position={[-58, 13, -2]}>
        <sphereGeometry args={[6.2, 24, 24]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.2} />
      </mesh>

      <mesh position={[48, 9, -2]} scale={[1.8, 1, 1]}>
        <sphereGeometry args={[5.8, 24, 24]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.18} />
      </mesh>

      {Array.from({ length: 12 }).map((_, i) => (
        <mesh
          key={`bg-l-${i}`}
          position={[-85 - i * 8, 7 + (i % 4) * 2, -10 - i * 18]}
        >
          <boxGeometry args={[10, 16 + (i % 4) * 5, 12]} />
          <meshStandardMaterial color="#AFC0D3" transparent opacity={0.35} />
        </mesh>
      ))}

      {Array.from({ length: 12 }).map((_, i) => (
        <mesh
          key={`bg-r-${i}`}
          position={[82 + i * 8, 8 + (i % 4) * 2, -10 - i * 18]}
        >
          <boxGeometry args={[10, 18 + (i % 4) * 5, 12]} />
          <meshStandardMaterial color="#B7C6D7" transparent opacity={0.32} />
        </mesh>
      ))}
    </group>
  );
}

function MRTWall({
  refFn,
  x,
  z,
  length,
}: {
  refFn?: (el: THREE.Group | null) => void;
  x: number;
  z: number;
  length: number;
}) {
  return (
    <group ref={refFn} position={[x, 0, z]}>
      <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 7.6, length]} />
        <meshStandardMaterial color="#BCC3CA" roughness={0.85} />
      </mesh>

      <mesh position={[0.83, 1.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.22, 2.24, length]} />
        <meshStandardMaterial color="#969EA8" roughness={0.85} />
      </mesh>

      {Array.from({ length: Math.floor(length / 2.8) }).map((_, i) => (
        <group key={i} position={[0.65, 8.15, -length / 2 + 1.4 + i * 2.8]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[0.08, 1, 0.08]} />
            <meshStandardMaterial color="#6B7280" />
          </mesh>
          <mesh position={[0, 0.86, 0]} castShadow>
            <boxGeometry args={[0.05, 0.05, 1.7]} />
            <meshStandardMaterial color="#6B7280" />
          </mesh>
          <mesh position={[0, 0.57, 0]} castShadow>
            <boxGeometry args={[0.05, 0.05, 1.7]} />
            <meshStandardMaterial color="#6B7280" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function MRT7Construction({ z }) {
  return (
    <group position={[-12, 0, z]}>
      {/* Massive Pylon */}
      <mesh position={[0, 8, 0]} castShadow>
        <boxGeometry args={[3, 16, 3]} />
        <meshStandardMaterial color="#E2E8F0" />
      </mesh>
      {/* Horizontal Girder */}
      <mesh position={[0, 15, 0]}>
        <boxGeometry args={[4, 2, 40]} />
        <meshStandardMaterial color="#CBD5E1" />
      </mesh>
    </group>
  );
}

function RoadWorld({
  speed,
  palette,
  currentStop,
  distance,
}: {
  speed: number;
  palette: Palette;
  currentStop: number;
  distance: number;
}) {
  const busLaneDashes = useRef<(THREE.Mesh | null)[]>([]);
  const mainLaneDashesLeft = useRef<(THREE.Mesh | null)[]>([]);
  const mainLaneDashesMid = useRef<(THREE.Mesh | null)[]>([]);
  const mainLaneDashesRight = useRef<(THREE.Mesh | null)[]>([]);
  const mrtWalls = useRef<(THREE.Group | null)[]>([]);
  const medianBlocks = useRef<(THREE.Group | null)[]>([]);
  const buildingsR = useRef<(THREE.Group | null)[]>([]);
  const polesL = useRef<(THREE.Group | null)[]>([]);
  const polesR = useRef<(THREE.Group | null)[]>([]);
  const treesL = useRef<(THREE.Group | null)[]>([]);
  const treesR = useRef<(THREE.Group | null)[]>([]);
  const overpasses = useRef<(THREE.Group | null)[]>([]);
  const curbR = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((_, delta) => {
    const move = speed * delta * 1.15;

    const wrap = (
      arr: React.MutableRefObject<(THREE.Object3D | null)[]>,
      limit: number,
      span: number,
    ) => {
      arr.current.forEach((item) => {
        if (!item) return;
        item.position.z += move;
        if (item.position.z > limit) item.position.z -= span;
      });
    };

    wrap(busLaneDashes, 10, 420);
    wrap(mainLaneDashesLeft, 10, 420);
    wrap(mainLaneDashesMid, 10, 420);
    wrap(mainLaneDashesRight, 10, 420);
    wrap(mrtWalls, 60, 720);
    wrap(medianBlocks, 20, 520);
    wrap(buildingsR, 20, 520);
    wrap(polesL, 25, 520);
    wrap(polesR, 25, 520);
    wrap(treesL, 20, 520);
    wrap(treesR, 20, 520);
    wrap(overpasses, 40, 640);
    wrap(curbR, 24, 560);
  });

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -180]} receiveShadow>
        <planeGeometry args={[260, 560]} />
        <meshStandardMaterial color={palette.grass} roughness={1} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-22, -0.01, -180]} receiveShadow>
        <planeGeometry args={[34, 560]} />
        <meshStandardMaterial color={palette.roadDark} roughness={0.96} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2, 0.01, -180]} receiveShadow>
        <planeGeometry args={[4, 560]} />
        <meshStandardMaterial color={palette.shoulder} roughness={0.95} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18, 0, -180]} receiveShadow>
        <planeGeometry args={[30, 560]} />
        <meshStandardMaterial color={palette.road} roughness={0.94} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[31.3, 0.015, -180]} receiveShadow>
        <planeGeometry args={[1.2, 560]} />
        <meshStandardMaterial color={palette.orangeLane} roughness={0.85} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[34, 0.01, -180]} receiveShadow>
        <planeGeometry args={[5, 560]} />
        <meshStandardMaterial color={palette.shoulder} roughness={0.95} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, 0.05, -180]} receiveShadow>
        <planeGeometry args={[7, 560]} />
        <meshStandardMaterial color={palette.sidewalk} roughness={0.98} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5.8, 0.02, -180]} receiveShadow>
        <planeGeometry args={[0.18, 560]} />
        <meshStandardMaterial color={palette.orangeLane} />
      </mesh>

      {Array.from({ length: 30 }).map((_, i) => (
        <mesh
          key={`bus-${i}`}
          ref={(el) => {
            busLaneDashes.current[i] = el;
          }}
          position={[7.2, 0.05, -i * 16]}
          castShadow
        >
          <boxGeometry args={[0.14, 0.05, 5.8]} />
          <meshStandardMaterial color={palette.lane} />
        </mesh>
      ))}

      {Array.from({ length: 30 }).map((_, i) => (
        <mesh
          key={`left-${i}`}
          ref={(el) => {
            mainLaneDashesLeft.current[i] = el;
          }}
          position={[13.2, 0.05, -i * 16]}
          castShadow
        >
          <boxGeometry args={[0.24, 0.05, 5.8]} />
          <meshStandardMaterial color={palette.lane} />
        </mesh>
      ))}

      {Array.from({ length: 30 }).map((_, i) => (
        <mesh
          key={`mid-${i}`}
          ref={(el) => {
            mainLaneDashesMid.current[i] = el;
          }}
          position={[18, 0.05, -i * 16]}
          castShadow
        >
          <boxGeometry args={[0.24, 0.05, 5.8]} />
          <meshStandardMaterial color={palette.lane} />
        </mesh>
      ))}

      {Array.from({ length: 30 }).map((_, i) => (
        <mesh
          key={`right-${i}`}
          ref={(el) => {
            mainLaneDashesRight.current[i] = el;
          }}
          position={[22.8, 0.05, -i * 16]}
          castShadow
        >
          <boxGeometry args={[0.24, 0.05, 5.8]} />
          <meshStandardMaterial color={palette.lane} />
        </mesh>
      ))}

      {Array.from({ length: 28 }).map((_, i) => (
        <mesh key={`lane-shadow-${i}`} position={[18, 0.01, -i * 20]}>
          <boxGeometry args={[18, 0.01, 8]} />
          <meshStandardMaterial color="#5F6B75" transparent opacity={0.08} />
        </mesh>
))}

      {Array.from({ length: 32 }).map((_, i) => (
        <group
          key={`median-${i}`}
          ref={(el) => {
            medianBlocks.current[i] = el;
          }}
          position={[-2, 0.18, -i * 16]}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.2, 0.35, 3.5]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? palette.medianLight : palette.medianDark}
              roughness={0.92}
            />
          </mesh>

          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[0.15, 0.15, 0.15]} />
            <meshStandardMaterial
              color="#FACC15"
              emissive="#FACC15"
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>
      ))}

      {Array.from({ length: 4 }).map((_, i) => (
        <MRTWall
          key={`mrt-${i}`}
          refFn={(el) => {
            mrtWalls.current[i] = el;
          }}
          x={-38}
          z={-120 - i * 180}
          length={180}
        />
      ))}

      {[-95, -255].map((z, i) => (
        <Overpass
          key={`overpass-${i}`}
          refFn={(el) => {
            overpasses.current[i] = el;
          }}
          z={z}
        />
      ))}

                  {STOPS.map((stop, i) => {
        const z = STATION_ZS[i] ?? -60 - i * 90;
        const active = i === currentStop;
        const isTerminal = i === 0 || i === STOPS.length - 1;

        if (isTerminal) return null;

        return (
          <group key={`stop-${stop}`}>
            <BusStopBay x={31.6} z={z} active={active} />

            <group position={[39.8, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
              <mesh position={[0, 2.1, 0]} castShadow receiveShadow>
                <boxGeometry args={[4.2, 0.18, 1.8]} />
                <meshStandardMaterial color="#9CA3AF" roughness={0.9} />
              </mesh>

              <mesh position={[-1.7, 1, 0]} castShadow>
                <boxGeometry args={[0.16, 2, 0.16]} />
                <meshStandardMaterial color="#6B7280" />
              </mesh>

              <mesh position={[1.7, 1, 0]} castShadow>
                <boxGeometry args={[0.16, 2, 0.16]} />
                <meshStandardMaterial color="#6B7280" />
              </mesh>

              <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
                <boxGeometry args={[3.7, 0.12, 1.5]} />
                <meshStandardMaterial color="#D1D5DB" roughness={0.95} />
              </mesh>

              <mesh position={[0, 1.45, -0.72]} castShadow>
                <boxGeometry args={[2.4, 0.9, 0.08]} />
                <meshStandardMaterial color="#B91C1C" roughness={0.85} />
              </mesh>

              <Text
                position={[0, 1.45, -0.64]}
                fontSize={0.22}
                color="#F8FAFC"
                anchorX="center"
                anchorY="middle"
              >
                {stop}
              </Text>

              {active && (
                <mesh position={[0, 1.1, 0]}>
                  <boxGeometry args={[4.6, 2.6, 2.2]} />
                  <meshStandardMaterial
                    color="#22C55E"
                    emissive="#22C55E"
                    emissiveIntensity={0.35}
                    transparent
                    opacity={0.08}
                  />
                </mesh>
              )}
            </group>
          </group>
        );
      })}

      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={`skyline-l-${i}`} position={[-55 - i * 6, 8 + (i % 3) * 2, -120 - i * 35]}>
          <boxGeometry args={[8, 16 + (i % 3) * 4, 10]} />
          <meshStandardMaterial color="#9FB3C8" transparent opacity={0.52} />
        </mesh>
      ))}

      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={`skyline-r-${i}`} position={[65 + i * 6, 9 + (i % 4) * 2, -130 - i * 35]}>
          <boxGeometry args={[8, 17 + (i % 4) * 4, 10]} />
          <meshStandardMaterial color="#A7B8CB" transparent opacity={0.48} />
        </mesh>
      ))}

      <Building x={-52} z={-120} w={12} h={16} d={10} color="#D1D5DB" />
      <Building x={-56} z={-230} w={14} h={18} d={10} color="#C4CAD1" />

      {Array.from({ length: 10 }).map((_, i) => (
        <Building
          key={`left-bldg-${i}`}
          x={-58 - (i % 2) * 4}
          z={-i * 34 - 40}
          w={7 + (i % 2)}
          h={8 + (i % 4) * 3}
          d={7}
          color={i % 2 ? "#BCC7D1" : "#D3D8DE"}
        />
))}

            {Array.from({ length: 20 }).map((_, i) => (
        <Building
          key={`r${i}`}
          refFn={(el) => {
            buildingsR.current[i] = el;
          }}
          x={56 + (i % 2) * 3}
          z={-i * 24 - 10}
          w={5 + ((i + 1) % 2)}
          h={5 + ((i + 2) % 4) * 1.5}
          d={5}
          color={i % 2 ? "#CFC6B8" : "#AA744E"}
        />
      ))}

      {Array.from({ length: 14 }).map((_, i) => (
        <mesh
          key={`curb-r-${i}`}
          ref={(el) => {
            curbR.current[i] = el;
          }}
          position={[33.2, 0.08, -i * 28 - 10]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.45, 0.14, 6]} />
          <meshStandardMaterial color="#BFC4C8" roughness={0.96} />
        </mesh>
      ))}

      {Array.from({ length: 20 }).map((_, i) => (
        <Lamp
          key={`pl${i}`}
          refFn={(el) => {
            polesL.current[i] = el;
          }}
          x={-32}
          z={-i * 21 - 8}
        />
      ))}

      {Array.from({ length: 20 }).map((_, i) => (
        <Lamp
          key={`pr${i}`}
          refFn={(el) => {
            polesR.current[i] = el;
          }}
          x={39}
          z={-i * 21 - 18}
        />
      ))}

      {Array.from({ length: 18 }).map((_, i) => (
        <Tree
          key={`tl${i}`}
          refFn={(el) => {
            treesL.current[i] = el;
          }}
          x={-42}
          z={-i * 28 - 12}
        />
      ))}

      {Array.from({ length: 18 }).map((_, i) => (
        <Tree
          key={`tr${i}`}
          refFn={(el) => {
            treesR.current[i] = el;
          }}
          x={49}
          z={-i * 28 - 24}
        />
      ))}
    </group>
  );
}

function Overpass({
  z,
  refFn,
}: {
  z: number;
  refFn?: (el: THREE.Group | null) => void;
}) {
  return (
    <group ref={refFn} position={[0, 0, z]}>
      <mesh position={[-33, 5.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 11.6, 5]} />
        <meshStandardMaterial color="#7C3F2A" roughness={0.88} />
      </mesh>

      <mesh position={[33.5, 5.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 7.5, 3.8]} />
        <meshStandardMaterial color="#465A25" roughness={0.9} />
      </mesh>

      <mesh position={[1.5, 9.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[63, 1.2, 4.6]} />
        <meshStandardMaterial color="#677B39" roughness={0.9} />
      </mesh>

      <mesh position={[1.5, 10.4, 1.95]} castShadow receiveShadow>
        <boxGeometry args={[63, 0.18, 0.16]} />
        <meshStandardMaterial color="#8B7355" />
      </mesh>
      <mesh position={[1.5, 10.4, -1.95]} castShadow receiveShadow>
        <boxGeometry args={[63, 0.18, 0.16]} />
        <meshStandardMaterial color="#8B7355" />
      </mesh>

      {Array.from({ length: 24 }).map((_, i) => (
        <mesh key={`rail-l-${i}`} position={[-29 + i * 2.6, 9.8, -1.95]} castShadow>
          <boxGeometry args={[0.08, 1.1, 0.08]} />
          <meshStandardMaterial color="#B0B7BF" />
        </mesh>
      ))}

      {Array.from({ length: 24 }).map((_, i) => (
        <mesh key={`rail-r-${i}`} position={[-29 + i * 2.6, 9.8, 1.95]} castShadow>
          <boxGeometry args={[0.08, 1.1, 0.08]} />
          <meshStandardMaterial color="#B0B7BF" />
        </mesh>
      ))}

      <mesh position={[1.5, 9.65, -1.95]} castShadow>
        <boxGeometry args={[63, 0.08, 0.08]} />
        <meshStandardMaterial color="#9CA3AF" />
      </mesh>

      <mesh position={[1.5, 9.65, 1.95]} castShadow>
        <boxGeometry args={[63, 0.08, 0.08]} />
        <meshStandardMaterial color="#9CA3AF" />
      </mesh>

      <mesh position={[8, 8.8, 2.45]} castShadow>
        <boxGeometry args={[8, 3.5, 0.18]} />
        <meshStandardMaterial color="#2563EB" />
      </mesh>

      <mesh position={[19, 8.8, 2.45]} castShadow>
        <boxGeometry args={[11, 4, 0.18]} />
        <meshStandardMaterial color="#15803D" />
      </mesh>
    </group>
  );
}

function CommonwealthOverpass({ z }) {
  return (
    <group position={[0, 0, z]}>
      {/* Main Walkway - High enough for the Jeep to pass */}
      <mesh position={[20, 12, 0]}>
        <boxGeometry args={[80, 1.5, 4]} />
        <meshStandardMaterial color="#2563EB" /> {/* Blue Railing Color */}
      </mesh>
      {/* Yellow Support Pillars */}
      <mesh position={[35, 6, 0]}>
        <cylinderGeometry args={[0.8, 0.8, 12]} />
        <meshStandardMaterial color="#FFDE88" /> {/* Your #FFDE88 Brand Color */}
      </mesh>
    </group>
  );
}

function BusStopBay({
  x,
  z,
  active,
}: {
  x: number;
  z: number;
  active: boolean;
}) {
  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[2.6, 10]} />
        <meshStandardMaterial color={active ? "#86EFAC" : "#D5D9DE"} />
      </mesh>

      <mesh position={[0.62, 0.18, -3.2]} castShadow receiveShadow>
        <boxGeometry args={[0.08, 0.34, 2.5]} />
        <meshStandardMaterial color="#111827" />
      </mesh>

      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.35, 24]} />
        <meshStandardMaterial
          color={active ? "#22C55E" : "#94A3B8"}
          transparent
          opacity={0.35}
        />
      </mesh>
    </group>
  );
}

function shadeColor(hex: string, percent: number) {
  const num = parseInt(hex.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);
  const r = Math.min(255, Math.max(0, (num >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function Building({
  refFn,
  x,
  z,
  w,
  h,
  d,
  color,
}: {
  refFn?: (el: THREE.Group | null) => void;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
}) {
  const roofH = Math.max(0.5, h * 0.12);
  const sideColor = shadeColor(color, -18);
  const frontColor = shadeColor(color, 6);
  const roofColor = shadeColor(color, -8);

  return (
    <group ref={refFn} position={[x, h / 2, z]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={color} roughness={0.82} metalness={0.08} />
      </mesh>

      <mesh position={[0, 0, d / 2 + 0.02]}>
        <planeGeometry args={[w * 0.82, h * 0.78]} />
        <meshStandardMaterial color={frontColor} />
      </mesh>

      <mesh position={[w / 2 + 0.02, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d * 0.95, h * 0.95]} />
        <meshStandardMaterial color={sideColor} />
      </mesh>

      <mesh position={[0, h / 2 + roofH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 1.02, roofH, d * 1.02]} />
        <meshStandardMaterial color={roofColor} roughness={0.88} metalness={0.05} />
      </mesh>

      <mesh position={[0, -h / 2 + 0.05, 0]} receiveShadow>
        <boxGeometry args={[w * 1.01, 0.08, d * 1.01]} />
        <meshStandardMaterial color={shadeColor(color, -22)} roughness={0.95} />
      </mesh>

      {Array.from({ length: Math.max(2, Math.floor(h / 2.2)) }).map((_, row) => (
        <group key={row} position={[0, h * 0.32 - row * 1.5, d / 2 + 0.03]}>
          {Array.from({ length: Math.max(2, Math.floor(w / 1.4)) }).map((_, col) => (
            <mesh
              key={col}
              position={[
                -((Math.max(2, Math.floor(w / 1.4)) - 1) * 0.45) / 2 + col * 0.45,
                0,
                0,
              ]}
            >
              <planeGeometry args={[0.22, 0.42]} />
              <meshStandardMaterial color="#CFE8FF" emissive="#CFE8FF" emissiveIntensity={0.08} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Lamp({
  refFn,
  x,
  z,
}: {
  refFn: (el: THREE.Group | null) => void;
  x: number;
  z: number;
}) {
  return (
    <group ref={refFn} position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 6, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 12, 10]} />
        <meshStandardMaterial color="#7C8794" metalness={0.55} roughness={0.35} />
      </mesh>

      <mesh position={[1.8, 11.2, 0]} rotation={[0, 0, -0.35]} castShadow>
        <boxGeometry args={[3.8, 0.12, 0.12]} />
        <meshStandardMaterial color="#7C8794" metalness={0.55} roughness={0.35} />
      </mesh>

      <mesh position={[3.45, 10.95, 0]} castShadow>
        <boxGeometry args={[0.55, 0.18, 0.18]} />
        <meshStandardMaterial color="#1F2937" />
      </mesh>
    </group>
  );
}

function Tree({
  refFn,
  x,
  z,
}: {
  refFn: (el: THREE.Group | null) => void;
  x: number;
  z: number;
}) {
  const h = 0.9 + ((Math.abs(z) % 3) * 0.18);

  return (
    <group ref={refFn} position={[x, 0, z]}>
      <mesh position={[0, h * 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.16, h * 1.5]} />
        <meshStandardMaterial color="#7C4A1F" roughness={0.95} />
      </mesh>
      <mesh position={[0, h * 1.75, 0]} castShadow>
        <coneGeometry args={[0.75 + (h - 0.9) * 0.4, 1.6 + (h - 0.9) * 0.6, 8]} />
        <meshStandardMaterial color="#15803D" roughness={0.95} />
      </mesh>
      <mesh position={[0, h * 2.2, 0]} castShadow>
        <coneGeometry args={[0.55 + (h - 0.9) * 0.3, 1.1 + (h - 0.9) * 0.5, 8]} />
        <meshStandardMaterial color="#16A34A" roughness={0.95} />
      </mesh>
    </group>
  );
}

function TerminalStation({
  x,
  z,
  label,
  active,
}: {
  x: number;
  z: number;
  label: string;
  active: boolean;
}) {
  return (
    <group position={[x, 0, z]} rotation={[0, -Math.PI / 2, 0]} scale={1.38}>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[8.2, 0.18, 6.4]} />
        <meshStandardMaterial color="#C9CDD2" roughness={0.95} />
      </mesh>

      <mesh position={[0, 2.4, -2.9]} castShadow receiveShadow>
        <boxGeometry args={[7.2, 4.8, 0.25]} />
        <meshStandardMaterial color="#C9CED4" roughness={0.92} />
      </mesh>

      <mesh position={[-3.55, 2.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.25, 4.8, 5.2]} />
        <meshStandardMaterial color="#D8D5D1" roughness={0.92} />
      </mesh>

      <mesh position={[3.55, 2.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.25, 4.8, 5.2]} />
        <meshStandardMaterial color="#D8D5D1" roughness={0.92} />
      </mesh>

      <mesh position={[0, 4.95, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.6, 0.4, 5.8]} />
        <meshStandardMaterial color="#8B1E1E" roughness={0.85} />
      </mesh>

      <mesh position={[0, 4.72, 2.68]} castShadow receiveShadow>
        <boxGeometry args={[7.55, 0.55, 0.5]} />
        <meshStandardMaterial color="#A11D1D" roughness={0.82} />
      </mesh>

      <group position={[-1.7, 0.68, -1.45]}>
        <mesh castShadow>
          <boxGeometry args={[0.7, 1.35, 0.75]} />
          <meshStandardMaterial color="#C62828" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.3, 0.39]}>
          <planeGeometry args={[0.2, 0.14]} />
          <meshStandardMaterial color="#E5E7EB" />
        </mesh>
      </group>

      <group position={[0.95, 0.42, -1.2]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[1.35, 0.14, 0.4]} />
          <meshStandardMaterial color="#9A7B5F" roughness={0.9} />
        </mesh>
        <mesh position={[-0.46, -0.06, 0]} castShadow>
          <boxGeometry args={[0.1, 0.56, 0.1]} />
          <meshStandardMaterial color="#6B4F3A" />
        </mesh>
        <mesh position={[0.46, -0.06, 0]} castShadow>
          <boxGeometry args={[0.1, 0.56, 0.1]} />
          <meshStandardMaterial color="#6B4F3A" />
        </mesh>
      </group>

      <Text
        position={[0, 5.28, 1.92]}
        fontSize={0.52}
        color={active ? "#F8FAFC" : "#E5E7EB"}
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>

      {active && (
        <>
          <mesh position={[0, 2.55, 0]}>
            <boxGeometry args={[8.6, 5.4, 6.8]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={0.35}
              transparent
              opacity={0.1}
            />
          </mesh>

          <mesh position={[0, 5.95, 0]}>
            <sphereGeometry args={[0.32, 16, 16]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={1.5}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

function Traffic({
  playerSpeed,
  palette,
}: {
  playerSpeed: number;
  palette: Palette;
}) {
  const cars = useRef<(THREE.Group | null)[]>([]);

  const trafficData = useMemo(
    () =>
      Array.from({ length: 8 }).map((_, i) => ({
        lane: PLAYER_LANES[i % 4],
        speed: 22 + (i % 4) * 4 + Math.random() * 6,
        zStart: -70 - i * 38,
        color: i % 2 === 0 ? palette.jeepBody : "#111827",
      })),
    [palette.jeepBody],
  );

  useFrame((_, delta) => {
    cars.current.forEach((car, i) => {
      if (!car) return;

      const data = trafficData[i];
      if (!data) return;

      const relativeMove = (playerSpeed - data.speed) * delta * 0.9;
      car.position.z += relativeMove;
      car.position.x += (data.lane - car.position.x) * 0.08;

      if (car.position.z > 22) car.position.z = -280 - Math.random() * 120;
      if (car.position.z < -340) car.position.z = -80 - Math.random() * 80;
    });
  });

  return (
    <group>
      {trafficData.map((car, i) => (
        <group
          key={i}
          ref={(el) => {
            cars.current[i] = el;
          }}
          position={[car.lane, 0.48, car.zStart]}
          rotation={[0, Math.PI, 0]}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.65, 0.82, 3.2]} />
            <meshStandardMaterial color={car.color} metalness={0.08} roughness={0.72} />
          </mesh>

          <mesh position={[0, 0.52, 0.1]} castShadow>
            <boxGeometry args={[1.12, 0.45, 1.6]} />
            <meshStandardMaterial color="#D9F1FF" transparent opacity={0.92} />
          </mesh>

          <mesh position={[0, 0.05, 1.63]}>
            <boxGeometry args={[0.62, 0.13, 0.08]} />
            <meshStandardMaterial
              color={palette.jeepAccent}
              emissive={palette.jeepAccent}
              emissiveIntensity={0.45}
            />
          </mesh>

          <mesh position={[0, 0.05, -1.63]}>
            <boxGeometry args={[0.62, 0.13, 0.08]} />
            <meshStandardMaterial
              color="#EF4444"
              emissive="#EF4444"
              emissiveIntensity={0.35}
            />
          </mesh>

          {[
            [-0.5, -0.02, 1.2],
            [0.5, -0.02, 1.2],
            [-0.5, -0.02, -1.2],
            [0.5, -0.02, -1.2],
          ].map((p, idx) => (
            <mesh key={idx} position={p as [number, number, number]} castShadow>
              <cylinderGeometry args={[0.21, 0.21, 0.18, 18]} />
              <meshStandardMaterial color="#111827" roughness={0.86} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}