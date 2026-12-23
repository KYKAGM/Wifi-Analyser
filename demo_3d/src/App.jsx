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
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const initRoom = params.get('room') || 'R1';
  const initPt = params.get('pt') || 'A';
  const initBand = params.get('band') === '2.4' ? '2.4 GHz' : '5 GHz';
  const initTime = params.get('time') || '14:00';
  const initCam = params.get('cam') || 'overview';
  const initHeat = params.get('heat') === '1';

  const [room, setRoom] = useState(initRoom);
  const [point, setPoint] = useState(initPt);
  const [band, setBand] = useState(initBand);
  const [signal, setSignal] = useState(() => {
    const pos = POINTS_3D[initRoom]?.[initPt] || POINTS_3D.R1.A;
    return estimateSignalAt(pos[0], pos[2], initBand);
  });
  const [dateTime, setDateTime] = useState(`2026-12-24T${initTime}`);
  const [customSpot, setCustomSpot] = useState(null);
  const [showHeatmap, setShowHeatmap] = useState(initHeat);
  const [cameraPreset, setCameraPreset] = useState(initCam);
  const [weights, setWeights] = useState(null);

  useEffect(() => {
    fetch('/model_weights.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setWeights(data);
      })
      .catch(() => {});
  }, []);

  const parsedDt = useMemo(() => (dateTime ? new Date(dateTime) : new Date()), [dateTime]);
  const hour = parsedDt.getHours();
  const timeLabel = dateTime ? dateTime.slice(11, 16) : '14:00';

  const prediction = useMemo(() => {
    const dayOfWeek = (parsedDt.getDay() + 6) % 7;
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
  }, [room, point, band, signal, parsedDt, hour, weights]);

  const handleSelectRoom = (r) => {
    setCustomSpot(null);
    setRoom(r);
    const pos = POINTS_3D[r][point];
    setSignal(estimateSignalAt(pos[0], pos[2], band));
  };

  const handleSelectPoint = (pt) => {
    setCustomSpot(null);
    setPoint(pt);
    const pos = POINTS_3D[room][pt];
    setSignal(estimateSignalAt(pos[0], pos[2], band));
  };

  const handleSelectBand = (b) => {
    setBand(b);
    const pos = customSpot ? [customSpot.x, 0, customSpot.z] : POINTS_3D[room][point];
    setSignal(estimateSignalAt(pos[0], pos[2], b));
  };

  const handleSelectPoint3D = (r, pt) => {
    setCustomSpot(null);
    setRoom(r);
    setPoint(pt);
    const pos = POINTS_3D[r][pt];
    setSignal(estimateSignalAt(pos[0], pos[2], band));
  };

  const handleFloorClick = (r, wx, wz) => {
    setRoom(r);
    setCustomSpot({ room: r, x: wx, z: wz });
    setSignal(estimateSignalAt(wx, wz, band));
  };

  const handleSelectTimePreset = (hm) => {
    const datePart = dateTime ? dateTime.slice(0, 10) : '2026-12-24';
    setDateTime(`${datePart}T${hm}`);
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
          signal={signal}
          hour={hour}
          timeLabel={timeLabel}
          prediction={prediction}
          customSpot={customSpot}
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
        hour={hour}
        customSpot={customSpot}
        prediction={prediction}
        weights={weights}
        showHeatmap={showHeatmap}
        cameraPreset={cameraPreset}
        onSelectRoom={handleSelectRoom}
        onSelectPoint={handleSelectPoint}
        onSelectBand={handleSelectBand}
        onChangeSignal={setSignal}
        onChangeDateTime={setDateTime}
        onSelectTimePreset={handleSelectTimePreset}
        onToggleHeatmap={() => setShowHeatmap((v) => !v)}
        onSelectCamera={setCameraPreset}
      />
    </>
  );
}
