import os
import sys
import json
import time
import random
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

import sklearn
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader

SEED = 42

def set_seed(seed=SEED):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)

set_seed(SEED)
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

os.makedirs("data", exist_ok=True)
os.makedirs("figures", exist_ok=True)
os.makedirs("demo_3d/public", exist_ok=True)

sns.set_theme(style="whitegrid", font_scale=1.1)
print(f"Python: {sys.version.split()[0]} | Device: {DEVICE}")
print(f"NumPy: {np.__version__}, Pandas: {pd.__version__}, Sklearn: {sklearn.__version__}, PyTorch: {torch.__version__}")

# 1. Load & Clean Raw Dataset
df_raw = pd.read_csv("data/collected_wifi_data.csv")
df = df_raw.copy()
df = df.dropna(subset=["room_id", "measurement_point", "wifi_signal_percent", "band", "channel", "download_speed_mbps", "timestamp"])
df = df.drop_duplicates(subset=["record_id"]).drop_duplicates(subset=["timestamp", "room_id", "measurement_point"])
valid_mask = (
    df["wifi_signal_percent"].between(1, 100)
    & (df["download_speed_mbps"] > 0)
    & df["room_id"].isin(["R1", "R2", "R3"])
    & df["measurement_point"].isin(["A", "B", "C"])
    & df["band"].isin(["2.4 GHz", "5 GHz"])
)
df = df[valid_mask].reset_index(drop=True)

df["dt"] = pd.to_datetime(df["timestamp"])
df["hour"] = df["dt"].dt.hour
df["day_of_week"] = df["dt"].dt.dayofweek
df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)

df.drop(columns=["dt"]).to_csv("data/wifi_cleaned.csv", index=False)
print(f"Cleaned dataset saved: {df.shape}, unique sessions: {df['session_id'].nunique()}")

# 2. EDA Figures (1 & 2)
fig, ax = plt.subplots(figsize=(8, 4.8))
sns.histplot(df["download_speed_mbps"], bins=22, kde=True, color="#2563eb", ax=ax)
mean_y = df["download_speed_mbps"].mean()
med_y = df["download_speed_mbps"].median()
ax.axvline(mean_y, color="#dc2626", linestyle="--", linewidth=1.8, label=f"Среднее: {mean_y:.1f} Мбит/с")
ax.axvline(med_y, color="#16a34a", linestyle=":", linewidth=2.0, label=f"Медиана: {med_y:.1f} Мбит/с")
ax.set_title("Рисунок 1. Распределение скорости загрузки Wi-Fi (целевая переменная y)")
ax.set_xlabel("Скорость загрузки, Мбит/с")
ax.set_ylabel("Количество замеров, шт.")
ax.legend()
plt.tight_layout()
plt.savefig("figures/fig1_target_distribution.png", dpi=200)
plt.close()

fig, axes = plt.subplots(1, 2, figsize=(13, 5))
num_cols_eda = ["wifi_signal_percent", "channel", "hour", "day_of_week", "is_weekend", "download_speed_mbps"]
sns.heatmap(df[num_cols_eda].corr(), annot=True, fmt=".2f", cmap="coolwarm", center=0, ax=axes[0])
axes[0].set_title("Рисунок 2а. Корреляционная матрица признаков")
sns.scatterplot(
    data=df, x="wifi_signal_percent", y="download_speed_mbps",
    hue="band", style="room_id", palette={"2.4 GHz": "#f59e0b", "5 GHz": "#2563eb"},
    s=65, alpha=0.85, ax=axes[1]
)
axes[1].set_title("Рисунок 2б. Зависимость скорости от уровня сигнала и диапазона")
axes[1].set_xlabel("Уровень сигнала Wi-Fi, %")
axes[1].set_ylabel("Скорость загрузки, Мбит/с")
axes[1].legend(title="Диапазон / Комната", bbox_to_anchor=(1.02, 1), loc="upper left")
plt.tight_layout()
plt.savefig("figures/fig2_feature_analysis.png", dpi=200, bbox_inches="tight")
plt.close()

# 3. Split 70/15/15 & Preprocess (Fit ONLY on Train)
CAT_FEATURES = ["room_id", "measurement_point", "band"]
NUM_FEATURES = ["wifi_signal_percent", "channel", "hour", "day_of_week", "is_weekend"]
FEATURES = CAT_FEATURES + NUM_FEATURES
TARGET = "download_speed_mbps"

X = df[FEATURES].copy()
y = df[TARGET].values.astype(np.float32)

X_train, X_temp, y_train, y_temp, idx_train, idx_temp = train_test_split(
    X, y, df.index.values, test_size=0.30, random_state=SEED
)
X_val, X_test, y_val, y_test, idx_val, idx_test = train_test_split(
    X_temp, y_temp, idx_temp, test_size=0.50, random_state=SEED
)
print(f"Split -> Train: {len(X_train)}, Val: {len(X_val)}, Test: {len(X_test)}")

preprocessor = ColumnTransformer(
    transformers=[
        ("cat", OneHotEncoder(sparse_output=False, handle_unknown="ignore"), CAT_FEATURES),
        ("num", StandardScaler(), NUM_FEATURES),
    ]
)
X_train_proc = preprocessor.fit_transform(X_train).astype(np.float32)
X_val_proc = preprocessor.transform(X_val).astype(np.float32)
X_test_proc = preprocessor.transform(X_test).astype(np.float32)

def calc_metrics(y_true, y_pred):
    return (
        float(mean_absolute_error(y_true, y_pred)),
        float(np.sqrt(mean_squared_error(y_true, y_pred))),
        float(r2_score(y_true, y_pred)),
    )

results_e1 = []

# M1: LinearRegression
t0 = time.perf_counter()
m1 = LinearRegression(fit_intercept=True)
m1.fit(X_train_proc, y_train)
t_m1 = time.perf_counter() - t0
m1_val = calc_metrics(y_val, m1.predict(X_val_proc))
m1_test = calc_metrics(y_test, m1.predict(X_test_proc))
results_e1.append({"model": "M1: LinearRegression", "settings": "fit_intercept=True", "val_mae": m1_val[0], "test_mae": m1_test[0], "test_rmse": m1_test[1], "test_r2": m1_test[2], "params": X_train_proc.shape[1]+1, "time_s": t_m1})

# M2: RandomForestRegressor
t0 = time.perf_counter()
m2 = RandomForestRegressor(n_estimators=100, max_depth=5, random_state=SEED)
m2.fit(X_train_proc, y_train)
t_m2 = time.perf_counter() - t0
m2_val = calc_metrics(y_val, m2.predict(X_val_proc))
m2_test = calc_metrics(y_test, m2.predict(X_test_proc))
results_e1.append({"model": "M2: RandomForest", "settings": "n_estimators=100, max_depth=5", "val_mae": m2_val[0], "test_mae": m2_test[0], "test_rmse": m2_test[1], "test_r2": m2_test[2], "params": "-", "time_s": t_m2})

# NN Models
class MLPModel(nn.Module):
    def __init__(self, in_dim, hidden=32, dropout=0.0):
        super().__init__()
        layers = [nn.Linear(in_dim, hidden), nn.ReLU()]
        if dropout > 0:
            layers.append(nn.Dropout(dropout))
        layers.append(nn.Linear(hidden, 1))
        self.net = nn.Sequential(*layers)
    def forward(self, x):
        return self.net(x).squeeze(-1)

class DNNModel(nn.Module):
    def __init__(self, in_dim, h1=64, h2=32, dropout=0.0):
        super().__init__()
        layers = [nn.Linear(in_dim, h1), nn.ReLU()]
        if dropout > 0:
            layers.append(nn.Dropout(dropout))
        layers += [nn.Linear(h1, h2), nn.ReLU()]
        if dropout > 0:
            layers.append(nn.Dropout(dropout))
        layers.append(nn.Linear(h2, 1))
        self.net = nn.Sequential(*layers)
    def forward(self, x):
        return self.net(x).squeeze(-1)

def train_nn(model_fn, lr=0.001, batch_size=16, max_epochs=30, patience=5, seed=SEED):
    set_seed(seed)
    model = model_fn().to(DEVICE)
    criterion = nn.MSELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)
    loader = DataLoader(TensorDataset(torch.tensor(X_train_proc), torch.tensor(y_train)), batch_size=batch_size, shuffle=True)
    X_v, y_v = torch.tensor(X_val_proc, device=DEVICE), torch.tensor(y_val, device=DEVICE)

    history = {"train_loss": [], "val_loss": []}
    best_vloss = float("inf")
    best_state = None
    wait = 0
    t0 = time.perf_counter()
    for _ in range(1, max_epochs + 1):
        model.train()
        bl = []
        for xb, yb in loader:
            xb, yb = xb.to(DEVICE), yb.to(DEVICE)
            optimizer.zero_grad()
            loss = criterion(model(xb), yb)
            loss.backward()
            optimizer.step()
            bl.append(loss.item())
        model.eval()
        with torch.no_grad():
            vloss = criterion(model(X_v), y_v).item()
        history["train_loss"].append(float(np.mean(bl)))
        history["val_loss"].append(float(vloss))
        if vloss < best_vloss - 1e-5:
            best_vloss = vloss
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}
            wait = 0
        else:
            wait += 1
            if wait >= patience:
                break
    elapsed = time.perf_counter() - t0
    if best_state is not None:
        model.load_state_dict({k: v.to(DEVICE) for k, v in best_state.items()})
    model.eval()
    with torch.no_grad():
        val_preds = model(X_v).cpu().numpy()
        test_preds = model(torch.tensor(X_test_proc, device=DEVICE)).cpu().numpy()
    n_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
    return model, history, best_vloss, val_preds, test_preds, elapsed, n_params, len(history["val_loss"])

in_dim = X_train_proc.shape[1]
m3_model, m3_hist, _, m3_val_pred, m3_test_pred, t_m3, p_m3, _ = train_nn(lambda: MLPModel(in_dim, 32))
m3_val = calc_metrics(y_val, m3_val_pred)
m3_test = calc_metrics(y_test, m3_test_pred)
results_e1.append({"model": "M3: MLP", "settings": "Dense(32)->ReLU, Adam lr=0.001", "val_mae": m3_val[0], "test_mae": m3_test[0], "test_rmse": m3_test[1], "test_r2": m3_test[2], "params": p_m3, "time_s": t_m3})

m4_model, m4_hist, _, m4_val_pred, m4_test_pred, t_m4, p_m4, _ = train_nn(lambda: DNNModel(in_dim, 64, 32))
m4_val = calc_metrics(y_val, m4_val_pred)
m4_test = calc_metrics(y_test, m4_test_pred)
results_e1.append({"model": "M4: DNN", "settings": "Dense(64->32)->ReLU, Adam lr=0.001", "val_mae": m4_val[0], "test_mae": m4_test[0], "test_rmse": m4_test[1], "test_r2": m4_test[2], "params": p_m4, "time_s": t_m4})

df_e1 = pd.DataFrame(results_e1)
print("\n=== E1 RESULTS (M1-M4) ===")
print(df_e1.round(3).to_string(index=False))

# E2 & E3
exp_runs = []
e2_lrs = [0.0001, 0.001, 0.01]
e2_val_maes = []
for i, lr_val in enumerate(e2_lrs, 1):
    _, _, bvloss, vpred, _, el, _, eps = train_nn(lambda: DNNModel(in_dim, 64, 32, 0.0), lr=lr_val)
    v_mae = float(mean_absolute_error(y_val, vpred))
    e2_val_maes.append(v_mae)
    exp_runs.append({"id": f"E2_{i}", "exp": "E2 (LR)", "param": "lr", "val": lr_val, "epochs": eps, "best_vloss": bvloss, "val_mae": v_mae, "time_s": el})

best_lr = e2_lrs[int(np.argmin(e2_val_maes))]
e3_dropouts = [0.0, 0.3]
e3_histories = {}
e3_val_maes = []
for i, dp in enumerate(e3_dropouts, 1):
    _, hist, bvloss, vpred, _, el, _, eps = train_nn(lambda dp=dp: DNNModel(in_dim, 64, 32, dp), lr=best_lr)
    v_mae = float(mean_absolute_error(y_val, vpred))
    e3_histories[dp] = hist
    e3_val_maes.append(v_mae)
    exp_runs.append({"id": f"E3_{i}", "exp": "E3 (Dropout)", "param": "dropout", "val": dp, "epochs": eps, "best_vloss": bvloss, "val_mae": v_mae, "time_s": el})

df_exp = pd.DataFrame(exp_runs)
print("\n=== E2 & E3 RUNS ===")
print(df_exp.round(4).to_string(index=False))

# Figures 3-7
fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))
axes[0].plot(m3_hist["train_loss"], label="Train MSE", marker="o", markersize=3)
axes[0].plot(m3_hist["val_loss"], label="Val MSE", marker="s", markersize=3)
axes[0].set_title("Рисунок 3а. Кривые обучения M3 (MLP)")
axes[0].set_xlabel("Эпоха"); axes[0].set_ylabel("MSE Loss"); axes[0].legend()
axes[1].plot(m4_hist["train_loss"], label="Train MSE", marker="o", markersize=3)
axes[1].plot(m4_hist["val_loss"], label="Val MSE", marker="s", markersize=3)
axes[1].set_title("Рисунок 3б. Кривые обучения M4 (DNN)")
axes[1].set_xlabel("Эпоха"); axes[1].set_ylabel("MSE Loss"); axes[1].legend()
plt.tight_layout(); plt.savefig("figures/fig3_learning_curves.png", dpi=200); plt.close()

fig, ax = plt.subplots(figsize=(8, 4.8))
bars = ax.bar(df_e1["model"], df_e1["test_mae"], color=["#64748b", "#0ea5e9", "#8b5cf6", "#2563eb"])
for bar, mae, r2 in zip(bars, df_e1["test_mae"], df_e1["test_r2"]):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.15, f"{mae:.2f} Мбит/с\n(R²={r2:.2f})", ha="center", va="bottom", fontsize=9.5)
ax.set_title("Рисунок 4. Сравнение моделей M1–M4 на тестовой выборке (MAE)")
ax.set_ylabel("MAE, Мбит/с"); ax.set_ylim(0, df_e1["test_mae"].max() * 1.25)
plt.xticks(rotation=10); plt.tight_layout(); plt.savefig("figures/fig4_model_comparison.png", dpi=200); plt.close()

fig, ax = plt.subplots(figsize=(7, 4.5))
bars = ax.bar([str(x) for x in e2_lrs], e2_val_maes, color=["#94a3b8", "#2563eb", "#f59e0b"])
for bar, val in zip(bars, e2_val_maes):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.15, f"{val:.2f}", ha="center", va="bottom")
ax.set_title("Рисунок 5. Эксперимент E2: влияние Learning Rate на Val MAE (M4 DNN)")
ax.set_xlabel("Learning Rate"); ax.set_ylabel("Validation MAE, Мбит/с"); ax.set_ylim(0, max(e2_val_maes) * 1.25)
plt.tight_layout(); plt.savefig("figures/fig5_e2_hyperparameter.png", dpi=200); plt.close()

fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))
for dp, col in [(0.0, "#2563eb"), (0.3, "#16a34a")]:
    axes[0].plot(e3_histories[dp]["val_loss"], label=f"Dropout = {dp}", color=col, marker="o", markersize=3)
axes[0].set_title("Рисунок 6а. E3: Val MSE при Dropout 0.0 и 0.3")
axes[0].set_xlabel("Эпоха"); axes[0].set_ylabel("Validation MSE Loss"); axes[0].legend()
axes[1].bar(["Dropout = 0.0", "Dropout = 0.3"], e3_val_maes, color=["#2563eb", "#16a34a"])
for i, v in enumerate(e3_val_maes):
    axes[1].text(i, v + 0.15, f"{v:.2f}", ha="center", va="bottom")
axes[1].set_title("Рисунок 6б. E3: Сравнение Val MAE"); axes[1].set_ylabel("Validation MAE, Мбит/с"); axes[1].set_ylim(0, max(e3_val_maes) * 1.25)
plt.tight_layout(); plt.savefig("figures/fig6_e3_improvement.png", dpi=200); plt.close()

preds_map = {"M1: LinearRegression": m1.predict(X_test_proc), "M2: RandomForest": m2.predict(X_test_proc), "M3: MLP": m3_test_pred, "M4: DNN": m4_test_pred}
best_row = df_e1.loc[df_e1["test_mae"].idxmin()]
best_name = best_row["model"]
best_preds = preds_map[best_name]

fig, ax = plt.subplots(figsize=(6.5, 6))
ax.scatter(y_test, best_preds, alpha=0.8, color="#2563eb", edgecolors="white", s=65)
lims = [min(y_test.min(), best_preds.min()) - 3, max(y_test.max(), best_preds.max()) + 3]
ax.plot(lims, lims, "r--", linewidth=1.8, label="Идеальный прогноз (y = x)")
ax.set_xlim(lims); ax.set_ylim(lims)
ax.set_title(f"Рисунок 7. Факт vs Прогноз ({best_name}, Test MAE={best_row['test_mae']:.2f})")
ax.set_xlabel("Фактическая скорость, Мбит/с"); ax.set_ylabel("Предсказанная скорость, Мбит/с"); ax.legend()
plt.tight_layout(); plt.savefig("figures/fig7_error_diagnostics.png", dpi=200); plt.close()

# Error analysis
df_err = df.loc[idx_test, ["room_id", "measurement_point", "band", "wifi_signal_percent", "hour", "download_speed_mbps"]].copy()
df_err["predicted_mbps"] = np.round(best_preds, 2)
df_err["abs_error_mbps"] = np.round(np.abs(df_err["download_speed_mbps"] - df_err["predicted_mbps"]), 2)
print(f"\n=== TOP 5 ERRORS ({best_name}) ===")
print(df_err.sort_values("abs_error_mbps", ascending=False).head(5).to_string(index=False))

# Export weights for React 3D app
ohe = preprocessor.named_transformers_["cat"]
scaler = preprocessor.named_transformers_["num"]
linear_layers = [m for m in m4_model.net if isinstance(m, nn.Linear)]
weights_export = {
    "model_name": "M4_DNN_64_32",
    "cat_features": CAT_FEATURES,
    "cat_categories": [list(c) for c in ohe.categories_],
    "num_features": NUM_FEATURES,
    "scaler_mean": scaler.mean_.tolist(),
    "scaler_scale": scaler.scale_.tolist(),
    "layers": [
        {"weight": layer.weight.detach().cpu().numpy().tolist(), "bias": layer.bias.detach().cpu().numpy().tolist()}
        for layer in linear_layers
    ],
    "metrics": {
        "test_mae": round(float(m4_test[0]), 3),
        "test_rmse": round(float(m4_test[1]), 3),
        "test_r2": round(float(m4_test[2]), 3),
    },
}
with open("demo_3d/public/model_weights.json", "w", encoding="utf-8") as f:
    json.dump(weights_export, f, ensure_ascii=False, indent=2)
print("\nSaved demo_3d/public/model_weights.json and all 7 figures!")

