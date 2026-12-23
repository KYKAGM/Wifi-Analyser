/**
 * Real-time M4 (DNN) inference in JavaScript.
 * Loads exported weights from demo_3d/model_weights.json or uses
 * a dataset-calibrated fallback until weights are provided.
 */

function relu(x) {
  return x > 0 ? x : 0;
}

export function runDNN(weights, featuresObj) {
  const vec = [];

  // 1. One-hot encode categoricals in exact scikit-learn order
  weights.cat_features.forEach((col, i) => {
    weights.cat_categories[i].forEach((cat) => {
      vec.push(featuresObj[col] === cat ? 1.0 : 0.0);
    });
  });

  // 2. Standard-scale numericals
  weights.num_features.forEach((col, i) => {
    vec.push((featuresObj[col] - weights.scaler_mean[i]) / weights.scaler_scale[i]);
  });

  // 3. Forward pass through Linear -> ReLU -> ... -> Linear
  let act = vec;
  weights.layers.forEach((layer, idx) => {
    const out = new Array(layer.bias.length).fill(0);
    for (let r = 0; r < layer.weight.length; r++) {
      let sum = layer.bias[r];
      const row = layer.weight[r];
      for (let c = 0; c < act.length; c++) {
        sum += row[c] * act[c];
      }
      out[r] = idx < weights.layers.length - 1 ? relu(sum) : sum;
    }
    act = out;
  });

  return Math.max(1.0, act[0]);
}

export function fallbackPredict(f) {
  const roomBonus = f.room_id === 'R1' ? 14 : f.room_id === 'R2' ? 6 : -6;
  const bandBonus = f.band === '5 GHz' ? 16 : -4;
  const eveningDrop = f.hour >= 19 && f.hour <= 23 ? -7 : 2;
  const base = 0.72 * f.wifi_signal_percent + roomBonus + bandBonus + eveningDrop - 12;
  return Math.max(3.5, Math.min(96.0, base));
}
