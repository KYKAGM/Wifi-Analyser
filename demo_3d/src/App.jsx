import React, { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { DormScene, ROUTER_POS, POINTS_3D, CAMERA_PRESETS } from './components/DormScene.jsx';
import { HudPanel } from './components/HudPanel.jsx';
import { runDNN, fallbackPredict } from './ml/predictor.js';

function estimateSignalAt(wx, wz, band) {
  const dist = Math.hypot(wx - ROUTER_POS[0], wz - ROUTER_POS[2]);
  const wallPenalty = wz > 2.2 ? 14 : wx < 1.5 ? 6 : 2;
  const atten = band === '5 GHz' ? 5.6 : 3.9;
  return Math.max(22, Math.min(98, Math.round(98 - dist * atten - wallPenalty)));
}

export default function App() {
  const [room, setRoom] = useState('R1');
  const [point, setPoint] = useState('A');
  const [band, setBand] = useState('5 GHz');
  const [signal, setSignal] = useState(90);
  const [dateTime, setDateTime] = useState('2026-12-24T21:00');
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [cameraPreset, setCameraPreset] = useState('overview');
  const [weights, setWeights] = useState(null);

  useEffect(() => {
    fetch('/model_weights.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setWeights(data);
      })
      .catch(() => {});
  }, []);

  const prediction = useMemo(() => {
    const dt = dateTime ? new Date(dateTime) : new Date();
    const hour = dt.getHours();
    const dayOfWeek = (dt.getDay() + 6) % 7;
    const f = {
      room_id: room,
      measurement_point: point,
      band,
      wifi_signal_percent: signal,
      channel: band === '5 GHz' ? 48 : 6,
      hour,
      day_of_week: dayOfWeek,
      is_weekend: dayOfWeek >= 5 ? 1 : 0,
    };
    return weights ? runDNN(weights, f) : fallbackPredict(f);
  }, [room, point, band, signal, dateTime, weights]);

  const handleSelectRoom = (r) => {
    setRoom(r);
    const pos = POINTS_3D[r][point];
    setSignal(estimateSignalAt(pos[0], pos[2], band));
  };

  const handleSelectPoint = (pt) => {
    setPoint(pt);
    const pos = POINTS_3D[room][pt];
    setSignal(estimateSignalAt(pos[0], pos[2], band));
  };

  const handleSelectBand = (b) => {
    setBand(b);
    const pos = POINTS_3D[room][point];
    setSignal(estimateSignalAt(pos[0], pos[2], b));
  };

  const handleSelectPoint3D = (r, pt) => {
    setRoom(r);
    setPoint(pt);
    const pos = POINTS_3D[r][pt];
    setSignal(estimateSignalAt(pos[0], pos[2], band));
  };

  const handleFloorClick = (r, wx, wz) => {
    setRoom(r);
    setSignal(estimateSignalAt(wx, wz, band));
  };

  return (
    <>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: CAMERA_PRESETS.overview.pos, fov: 42, near: 0.1, far: 90 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <DormScene
          room={room}
          point={point}
          band={band}
          showHeatmap={showHeatmap}
          cameraPreset={cameraPreset}
          onClearPreset={() => setCameraPreset(null)}
          onSelectPoint3D={handleSelectPoint3D}
          onFloorClick={handleFloorClick}
        />
      </Canvas>

      <HudPanel
        room={room}
        point={point}
        band={band}
        signal={signal}
        dateTime={dateTime}
        prediction={prediction}
        weights={weights}
        showHeatmap={showHeatmap}
        cameraPreset={cameraPreset}
        onSelectRoom={handleSelectRoom}
        onSelectPoint={handleSelectPoint}
        onSelectBand={handleSelectBand}
        onChangeSignal={setSignal}
        onChangeDateTime={setDateTime}
        onToggleHeatmap={() => setShowHeatmap((v) => !v)}
        onSelectCamera={setCameraPreset}
      />
    </>
  );
}
