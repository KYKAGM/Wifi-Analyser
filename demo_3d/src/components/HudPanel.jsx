import React from 'react';
import { Wifi, Calendar, Radio, Layers, Camera } from 'lucide-react';

export function HudPanel({
  room,
  point,
  band,
  signal,
  dateTime,
  prediction,
  weights,
  cameraPreset,
  onSelectRoom,
  onSelectPoint,
  onSelectBand,
  onChangeSignal,
  onChangeDateTime,
  onSelectCamera,
}) {
  return (
    <>
      <div className="hud-header">
        <h1>3D-модель Wi-Fi покрытия в общежитии</h1>
        <p>
          Нажмите на точку (A, B, C) или любой участок пола, выберите дату и время — обученная нейросеть{' '}
          <b>M4 (DNN)</b> предскажет скорость загрузки.
        </p>
        <div className={`badge ${weights ? 'loaded' : ''}`}>
          <Wifi size={13} />
          {weights
            ? `Активна нейросеть ${weights.model_name} (Test MAE: ${weights.metrics.test_mae} Мбит/с)`
            : 'Загрузка model_weights.json...'}
        </div>
      </div>

      <div className="camera-bar">
        {[
          ['overview', 'Весь блок'],
          ['R1', 'Комната 1'],
          ['R2', 'Комната 2'],
          ['R3', 'Комната 3'],
          ['router', 'Роутер'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={`cam-btn ${cameraPreset === key ? 'active' : ''}`}
            onClick={() => onSelectCamera(key)}
          >
            <Camera size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
            {label}
          </button>
        ))}
      </div>

      <div className="hud-panel">
        <div className="section-title">Прогноз нейросети M4 (DNN)</div>
        <div className="prediction-card">
          <div className="pred-speed">
            {prediction.toFixed(1)} <span className="pred-unit">Мбит/с</span>
          </div>
          <div className="pred-meta">
            <span>
              Локация: <b>{room} · {point}</b>
            </span>
            <span>
              Сигнал: <b>{signal}%</b>
            </span>
          </div>
        </div>

        <div className="control-group">
          <label>
            <span>
              <Layers size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
              Комната
            </span>
          </label>
          <div className="btn-row three">
            {[
              ['R1', 'R1 (ближ.)'],
              ['R2', 'R2 (сред.)'],
              ['R3', 'R3 (дальн.)'],
            ].map(([id, label]) => (
              <button
                key={id}
                className={`btn ${room === id ? 'active' : ''}`}
                onClick={() => onSelectRoom(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <label>
            <span>Точка замера</span>
          </label>
          <div className="btn-row three">
            {['A', 'B', 'C'].map((pt) => (
              <button
                key={pt}
                className={`btn ${point === pt ? 'active' : ''}`}
                onClick={() => onSelectPoint(pt)}
              >
                Точка {pt}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <label>
            <span>
              <Radio size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
              Диапазон Wi-Fi
            </span>
          </label>
          <div className="btn-row">
            {['5 GHz', '2.4 GHz'].map((b) => (
              <button
                key={b}
                className={`btn ${band === b ? 'active' : ''}`}
                onClick={() => onSelectBand(b)}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <label>
            <span>
              <Calendar size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
              Дата и время прогноза
            </span>
          </label>
          <input
            type="datetime-local"
            value={dateTime}
            onChange={(e) => onChangeDateTime(e.target.value)}
          />
        </div>

        <div className="control-group">
          <label>
            <span>Уровень сигнала в точке</span>
            <b>{signal}%</b>
          </label>
          <input
            type="range"
            min="20"
            max="100"
            value={signal}
            onChange={(e) => onChangeSignal(Number(e.target.value))}
          />
        </div>

        <div>
          <div className="section-title" style={{ marginBottom: 4 }}>
            Зона покрытия роутера
          </div>
          <div className="heat-bar" />
          <div className="heat-labels">
            <span>Слабый (&lt;35%)</span>
            <span>Средний</span>
            <span>Сильный (&gt;80%)</span>
          </div>
        </div>
      </div>
    </>
  );
}
