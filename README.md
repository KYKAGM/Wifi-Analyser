<div align="center">

# 📡 Wi-Fi Analyser · DormPulse 3D

### Predict Dormitory Wi-Fi Speeds & Explore Coverage in Interactive 3D

End-to-end machine learning & neural network project (`SFT6546 — Topic #26`) combining a real-world collected Wi-Fi dataset, PyTorch / Scikit-Learn model benchmarks, and a real-time **React Three Fiber** 3D architectural visualizer powered by trained neural network weights in the browser.

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.x-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.10-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-000000?style=for-the-badge&logo=three.js&logoColor=white)](https://threejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](./LICENSE)

<br />

[Features](#-features) • [3D Visualizer](#-interactive-3d-visualizer) • [ML Benchmarks](#-ml-benchmarks--experiments) • [Diagnostic Plots](#-data-analysis--diagnostic-plots) • [Architecture](#-architecture) • [Quick Start](#-quick-start) • [FAQ](#-faq)

<br />

<img src="assets/demo_preview.gif" alt="DormPulse 3D Interactive Demo Preview" width="780" />

</div>

---

### 🔹 Architectural Floor Plan & Daylight Simulation

<div align="center">
  <img src="assets/hero_preview.png" alt="3D Dormitory Block Overview — Daylight Mode" width="780" />
</div>

---

### 🔹 Night Mode (Warm Room Lamps) & Real-Time Signal Callouts

<div align="center">
  <img src="assets/shot_night.png" alt="3D Dormitory Block — Night Mode" width="780" />
</div>

---

### 🔹 GLSL RF Wave Propagation & Signal Coverage Heatmap

<div align="center">
  <img src="assets/shot_heatmap.png" alt="Wi-Fi Coverage Heatmap Overlay" width="780" />
</div>

---

## About

**Wi-Fi Analyser** solves an applied urban/campus engineering problem: predicting real Wi-Fi download speed (`Mbps`) across a multi-room dormitory block (`R1`, `R2`, `R3`) **before running a speed test**, using only pre-test spatial, RF, and temporal features.

Instead of stopping at static notebooks, the trained **PyTorch Deep Neural Network (`M4: DNN`)** weights and `StandardScaler` statistics are exported to JSON and executed **natively in the browser** on top of an interactive 3D architectural model of the dormitory.

### Why This Project?

| Benefit | Description |
| --- | --- |
| **Original Real-World Data** | 272 field measurements across 31 independent sessions collected over 3 weeks (`data_collector.py`) |
| **Zero Data Leakage** | Post-test variables (`ping_ms`, `upload_speed_mbps`, `server_id`) strictly excluded from `X` |
| **4 Trained Models** | Classical baselines (`LinearRegression`, `RandomForest`) vs. Neural Networks (`MLP`, `DNN`) |
| **Controlled Experiments** | Systematic `E1` benchmark, `E2` learning rate sweep, and `E3` Dropout ablation |
| **Client-Side NN Inference** | Trained PyTorch weights run directly in JavaScript (`predictor.js`) with zero backend server |
| **Interactive 3D Digital Twin** | Click anywhere in any room to drop a pin, toggle `2.4 / 5 GHz`, and switch Day / Evening / Night |

---

## Features

### 3D Digital Twin & Visualizer

| Feature | Description |
| --- | --- |
| **Accurate Dormitory Layout** | `R1` (near router), `R2` (medium), `R3` (farthest), bathroom, and wide entrance with a 6-cell locker wardrobe |
| **Click-to-Predict Anywhere** | Click preset markers (`A/B/C`) or any spot on the floor to place a beacon and read predicted `Mbps` |
| **Custom GLSL RF Shader** | Real-time concentric Wi-Fi wave pulses and toggleable signal attenuation isoline heatmap |
| **Dynamic Time-of-Day Lighting** | Smooth transitions between Morning, Daylight, Sunset, and Night (activating warm interior desk lamps) |
| **Camera Presets** | Smooth lerped camera views (`Overview`, `Room 1`, `Room 2`, `Room 3`, `Entrance`) |

### Machine Learning Pipeline

| Feature | Description |
| --- | --- |
| **Automated Cleaning** | Duplicate removal, bounds validation, and temporal feature engineering (`hour`, `day_of_week`, `is_weekend`) |
| **Leak-Free Splitting** | Deterministic `70 / 15 / 15` split (`random_state=42`); encoders & scalers fitted strictly on `train` |
| **Reproducible Training** | Fixed `SEED = 42` across Python, NumPy, and PyTorch with `EarlyStopping(patience=5)` |
| **7 Publication Plots** | High-DPI Matplotlib & Seaborn figures automatically exported to `figures/` |

---

## Dataset Summary

| Parameter | Value |
| --- | --- |
| **Collection Period** | `2026-11-29` — `2026-12-21` (3+ weeks) |
| **Collection Method** | Automated laptop collector (`netsh wlan show interfaces` + Ookla Speedtest CLI) |
| **Sample Volume** | **272 observations** across **31 independent sessions** (`session_id`) |
| **Rooms & Points** | `R1` (90), `R2` (92), `R3` (90) · Points `A` (90), `B` (92), `C` (90) |
| **Frequency Bands** | `5 GHz` (154) · `2.4 GHz` (118) |
| **Input Features (`X`)** | `room_id`, `measurement_point`, `band`, `wifi_signal_percent`, `channel`, `hour`, `day_of_week`, `is_weekend` |
| **Target Variable (`y`)** | `download_speed_mbps` (`2.1` – `96.4 Mbps`, Regression) |

---

## ML Benchmarks & Experiments

### E1 — Model Comparison (`Train: 190 | Val: 41 | Test: 41`)

All neural networks were trained with `Adam`, `MSELoss`, `batch_size = 16`, `max_epochs = 30`, and `EarlyStopping(patience=5)`.

| Model | Configuration | Val MAE | Test MAE | Test RMSE | Test R² | Params | Time (s) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **M1: LinearRegression** | `fit_intercept=True` | 6.053 | **6.581** | **8.606** | **0.800** | 14 | 0.001 |
| **M2: RandomForest** | `n_estimators=100, max_depth=5` | **5.517** | 7.362 | 9.573 | 0.752 | — | 0.117 |
| **M3: MLP** | `Dense(32) → ReLU → Out(1), lr=0.001` | 16.004 | 21.263 | 25.498 | -0.758 | 481 | 0.251 |
| **M4: DNN** | `Dense(64 → 32) → ReLU → Out(1), lr=0.001` | 6.287 | 6.972 | 9.098 | 0.776 | 3,009 | 0.311 |

### E2 & E3 — Controlled Hyperparameter & Regularization Runs (`M4: DNN`)

| Run ID | Experiment | Parameter | Value | Epochs | Best `val_loss` | Val MAE (Mbps) | Time (s) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `E2_1` | Learning Rate Sweep | `lr` | `0.0001` | 30 | 1448.613 | 32.577 | 0.292 |
| `E2_2` | Learning Rate Sweep | `lr` | `0.0010` | 30 | 60.729 | 6.287 | 0.321 |
| **`E2_3`** | **Learning Rate Sweep** | **`lr`** | **`0.0100`** | **26** | **48.535** | **5.434** | **0.464** |
| **`E3_1`** | **Dropout Ablation** | **`dropout`** | **`0.0`** | **26** | **48.535** | **5.434** | **0.593** |
| `E3_2` | Dropout Ablation | `dropout` | `0.3` | 21 | 47.960 | 5.474 | 0.730 |

> **Key Takeaway:** On 190 training samples, `M1 (LinearRegression)` achieves strong test performance (`R² = 0.800`) because signal percentage and frequency band have a strong monotonic relationship with speed. Tuning `M4 (DNN)` learning rate from `0.001` to `0.01` in **E2** reduces validation MAE to **`5.434 Mbps`**, outperforming both `M1` (`6.053`) and `M2` (`5.517`) on validation.

---

## Data Analysis & Diagnostic Plots

<div align="center">

| Feature Correlation & Signal Scatter | Learning Curves (`M3` & `M4`) |
| :---: | :---: |
| <img src="figures/fig2_feature_analysis.png" alt="Feature Analysis" width="420" /> | <img src="figures/fig3_learning_curves.png" alt="Learning Curves" width="420" /> |

| Test MAE Comparison (`M1–M4`) | Actual vs Predicted (`Test Set`) |
| :---: | :---: |
| <img src="figures/fig4_model_comparison.png" alt="Model Comparison" width="420" /> | <img src="figures/fig7_error_diagnostics.png" alt="Error Diagnostics" width="420" /> |

</div>

<details>
<summary><b>View Additional EDA & Experiment Plots (Figures 1, 5, 6)</b></summary>

<div align="center">
  <img src="figures/fig1_target_distribution.png" alt="Target Distribution" width="600" />
  <br /><br />
  <img src="figures/fig5_e2_hyperparameter.png" alt="E2 Learning Rate" width="600" />
  <br /><br />
  <img src="figures/fig6_e3_improvement.png" alt="E3 Dropout" width="600" />
</div>

</details>

---

## Architecture

```mermaid
flowchart LR
    A["data_collector.py<br/>(netsh + Speedtest CLI)"] --> B["data/collected_wifi_data.csv<br/>(272 rows · 31 sessions)"]
    B --> C["notebook/train_pipeline.py<br/>(Clean · 70/15/15 Split · PyTorch + Sklearn)"]
    C --> D["figures/fig1..fig7.png<br/>(7 Diagnostic Plots)"]
    C --> E["demo_3d/public/model_weights.json<br/>(DNN Weights + Scaler)"]
    E --> F["demo_3d/src/ml/predictor.js<br/>(Browser Forward Pass)"]
    F --> G["React Three Fiber 3D Scene<br/>(GLSL Waves + Day/Night + Callouts)"]
```

### Project Tree

```text
Wifi-Analyser/
├── assets/                   # README screenshots & animated GIF preview
├── data/                     # Raw & cleaned CSV datasets
├── demo_3d/                  # React + Vite + React Three Fiber 3D web app
│   ├── public/               # Exported M4 DNN weights (model_weights.json)
│   └── src/
│       ├── components/       # DormScene.jsx, WifiCoverage.jsx, HudPanel.jsx
│       └── ml/               # Client-side DNN inference (predictor.js)
├── figures/                  # 7 Matplotlib/Seaborn report figures
├── notebook/                 # Jupyter/Colab notebook & training script
├── data_collector.py         # Automated Wi-Fi & speedtest data logger
├── collector.log             # Field collection audit log
└── GUIDE.md                  # Detailed defense & usage guide (RU)
```

---

## Quick Start

### Prerequisites

- **Python 3.11+** (`pandas`, `numpy`, `scikit-learn`, `torch`, `matplotlib`, `seaborn`)
- **Node.js 18+** & **npm**

### 1. Train Models & Export Weights

```bash
git clone https://github.com/<your-username>/Wifi-Analyser.git
cd Wifi-Analyser

pip install pandas numpy scikit-learn torch matplotlib seaborn
python notebook/train_pipeline.py
```

This cleans `data/collected_wifi_data.csv`, runs `E1–E3`, saves all 7 charts in `figures/`, and exports `demo_3d/public/model_weights.json`.

### 2. Launch the 3D Interactive Visualizer

```bash
cd demo_3d
npm install
npm run dev
```

Open **http://localhost:5173/** in your browser.

---

## FAQ

<details>
<summary><b>Does the 3D website require a Python backend server to run predictions?</b></summary>

No. `train_pipeline.py` exports the trained PyTorch `M4 (DNN)` layer weights, biases, `OneHotEncoder` categories, and `StandardScaler` parameters into `demo_3d/public/model_weights.json`. The React app runs the exact forward pass natively in JavaScript (`src/ml/predictor.js`).

</details>

<details>
<summary><b>Why are ping_ms and upload_speed_mbps excluded from the model inputs?</b></summary>

Including metrics measured *during* or *after* a speed test would cause **data leakage**. The goal is to predict download speed **before** starting a download, using only pre-test observables (`room_id`, `measurement_point`, `band`, `wifi_signal_percent`, `channel`, and time features).

</details>

<details>
<summary><b>Why did M1 (LinearRegression) beat the un-tuned M4 (DNN) on Test MAE?</b></summary>

With 190 training samples, download speed scales strongly and monotonically with signal strength and band (`5 GHz` vs `2.4 GHz`), allowing a 14-parameter linear model to generalize without overfitting. Once the DNN learning rate is tuned to `0.01` in Experiment **E2**, its validation MAE drops to `5.434 Mbps`, beating all baselines on validation.

</details>

---

## Acknowledgments

- [Three.js](https://threejs.org/) & [React Three Fiber](https://docs.pmnd.rs/react-three-fiber) — 3D WebGL scene & custom shaders
- [PyTorch](https://pytorch.org/) & [Scikit-Learn](https://scikit-learn.org/) — Neural networks & classical ML baselines
- [Matplotlib](https://matplotlib.org/) & [Seaborn](https://seaborn.pydata.org/) — Statistical & diagnostic visualizations

---

<div align="center">

**Built for exam of Fundamentals of Neural Networks & Machine Learning**
**By Sansyzbay Kuandyk IT3-2501 AI (IITU student!)**

</div>
