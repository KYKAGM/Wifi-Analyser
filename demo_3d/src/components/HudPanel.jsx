import React from 'react';

export function HudPanel({
  room,
  point,
  band,
  signal,
  dateTime,
  prediction,
  weights,
  showHeatmap,
  cameraPreset,
  onSelectRoom,
  onSelectPoint,
  onSelectBand,
  onChangeSignal,
  onChangeDateTime,
  onToggleHeatmap,
  onSelectCamera,
}) {
  return (
    <>
      <div className="top-bar">
        <div className={`status-dot ${weights ? 'ready' : ''}`} />
        <div>
          <div className="top-bar-title">Модель покрытия Wi-Fi · Общежитие (блок R1–R3)</div>
          <div className="top-bar-sub">
            {weights
              ? `Нейросеть ${weights.model_name} · Test MAE ${weights.metrics.test_mae} Мбит/с`
              : 'Загрузка весов нейросети...'}
          </div>
        </div>
      </div>

      <div className="cam-bar">
        {[
          ['overview', 'Обзор'],
          ['R1', 'Комната 1'],
          ['R2', 'Комната 2'],
          ['R3', 'Комната 3'],
          ['entrance', 'Прихожая'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={`cam-btn ${cameraPreset === key ? 'active' : ''}`}
            onClick={() => onSelectCamera(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <aside className="inspector">
        <div className="metric-block">
          <div>
            <div className="metric-label">Прогноз скорости</div>
            <div className="metric-value">
              {prediction.toFixed(1)}
              <span className="metric-unit">Мбит/с</span>
            </div>
          </div>
          <div className="metric-meta">
            <div>
              Точка <b>{room}-{point}</b>
            </div>
            <div>
              Сигнал <b>{signal}%</b>
            </div>
          </div>
        </div>

        <div className="field">
          <div className="field-head">
            <span>Комната</span>
          </div>
          <div className="seg cols-3">
            {[
              ['R1', 'R1'],
              ['R2', 'R2'],
              ['R3', 'R3'],
            ].map(([id, label]) => (
              <button
                key={id}
                className={`seg-btn ${room === id ? 'active' : ''}`}
                onClick={() => onSelectRoom(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <div className="field-head">
            <span>Точка замера</span>
          </div>
          <div className="seg cols-3">
            {['A', 'B', 'C'].map((pt) => (
              <button
                key={pt}
                className={`seg-btn ${point === pt ? 'active' : ''}`}
                onClick={() => onSelectPoint(pt)}
              >
                {pt}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <div className="field-head">
            <span>Диапазон</span>
          </div>
          <div className="seg cols-2">
            {['5 GHz', '2.4 GHz'].map((b) => (
              <button
                key={b}
                className={`seg-btn ${band === b ? 'active' : ''}`}
                onClick={() => onSelectBand(b)}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <div className="field-head">
            <span>Дата и время</span>
          </div>
          <input
            className="dt-input"
            type="datetime-local"
            value={dateTime}
            onChange={(e) => onChangeDateTime(e.target.value)}
          />
        </div>

        <div className="field">
          <div className="field-head">
            <span>Уровень сигнала</span>
            <b>{signal}%</b>
          </div>
          <input
            className="range-input"
            type="range"
            min="20"
            max="100"
            value={signal}
            onChange={(e) => onChangeSignal(Number(e.target.value))}
          />
        </div>

        <div className="toggle-row">
          <span>Тепловая карта сигнала</span>
          <button
            type="button"
            className={`switch ${showHeatmap ? 'on' : ''}`}
            onClick={onToggleHeatmap}
            aria-label="Переключить тепловую карту"
          />
        </div>

        {weights && (
          <div className="model-foot">
            <span>R² = {weights.metrics.test_r2}</span>
            <span>RMSE = {weights.metrics.test_rmse} Мбит/с</span>
          </div>
        )}
      </aside>
    </>
  );
}
