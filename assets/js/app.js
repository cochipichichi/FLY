// Monitor de Mosca de la Fruta – Versión móvil PWA (cámara + similitud con plantilla)
// Pancho + ChatGPT – prototipo educativo con datos reales

const video = document.getElementById("video");
const startBtn = document.getElementById("start-camera");
const captureBtn = document.getElementById("capture-frame");
const baselineBtn = document.getElementById("set-baseline");
const statusEl = document.getElementById("camera-status");
const canvas = document.getElementById("capture-canvas");
const templateCanvas = document.getElementById("template-canvas");
const templateImg = document.getElementById("fruitfly-template");
const analysisOutput = document.getElementById("analysis-output");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history");
const exportJsonBtn = document.getElementById("export-json");
const themeToggle = document.getElementById("theme-toggle");

let stream = null;
let baselineData = null; // imagen de referencia (fondo limpio)
let templateData = null; // datos procesados de la plantilla de mosca de la fruta

const HISTORY_KEY = "fruitfly_mobile_history_v2";
const BASELINE_KEY = "fruitfly_mobile_baseline_v2";

// ---------------------- TEMA CLARO / OSCURO ----------------------
(function initTheme() {
  const saved = localStorage.getItem("fruitfly_theme");
  if (saved === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();

themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  if (current === "light") {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("fruitfly_theme", "dark");
  } else {
    document.documentElement.setAttribute("data-theme", "light");
    localStorage.setItem("fruitfly_theme", "light");
  }
});

// ---------------------- PLANTILLA MOSCA DE LA FRUTA ----------------------
templateImg.addEventListener("load", () => {
  try {
    const targetW = 96;
    const ratio = templateImg.naturalHeight / templateImg.naturalWidth || 1;
    const targetH = Math.round(targetW * ratio);

    templateCanvas.width = targetW;
    templateCanvas.height = targetH;

    const tctx = templateCanvas.getContext("2d");
    tctx.drawImage(templateImg, 0, 0, targetW, targetH);
    const imgData = tctx.getImageData(0, 0, targetW, targetH);

    templateData = {
      width: imgData.width,
      height: imgData.height,
      data: Array.from(imgData.data)
    };
    console.log("Plantilla de mosca de la fruta cargada para comparación.");
  } catch (err) {
    console.error("Error al procesar plantilla:", err);
  }
});

// ---------------------- CÁMARA ----------------------
startBtn.addEventListener("click", async () => {
  try {
    if (stream) {
      // Toggle: detener
      stopStream();
      statusEl.textContent = "Cámara detenida.";
      startBtn.textContent = "🎥 Iniciar cámara";
      captureBtn.disabled = true;
      baselineBtn.disabled = !baselineData;
      return;
    }

    statusEl.textContent = "Solicitando permisos de cámara...";
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "environment"
      },
      audio: false
    });
    video.srcObject = stream;
    captureBtn.disabled = false;
    baselineBtn.disabled = !baselineData;
    statusEl.textContent = "Cámara activa. Enfoca la trampa dentro del recuadro.";
    startBtn.textContent = "⏹ Detener cámara";
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Error al acceder a la cámara. Revisa permisos.";
  }
});

function stopStream() {
  if (!stream) return;
  const tracks = stream.getTracks();
  tracks.forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
}

// ---------------------- CAPTURA Y ANÁLISIS ----------------------
captureBtn.addEventListener("click", () => {
  if (!stream) {
    statusEl.textContent = "Primero debes iniciar la cámara.";
    return;
  }

  const videoWidth = video.videoWidth || 0;
  const videoHeight = video.videoHeight || 0;

  if (!videoWidth || !videoHeight) {
    statusEl.textContent = "Esperando imagen de la cámara, intenta de nuevo.";
    return;
  }

  const targetWidth = 320;
  const ratio = videoHeight / videoWidth;
  const targetHeight = Math.round(targetWidth * ratio);

  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

  // ROI central
  const roiX = Math.round(targetWidth * 0.2);
  const roiY = Math.round(targetHeight * 0.2);
  const roiW = Math.round(targetWidth * 0.6);
  const roiH = Math.round(targetHeight * 0.6);

  const imageData = ctx.getImageData(roiX, roiY, roiW, roiH);
  const result = analyzeRegion(imageData, baselineData, templateData);

  renderAnalysis(result);
  saveMeasurement(result);
  loadHistory();
});

function analyzeRegion(imageData, baseline, template) {
  const { data, width, height } = imageData;
  let darkCount = 0;
  let sumLuma = 0;
  let diffScore = 0;

  const baselineArray = baseline?.data || null;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    sumLuma += y;

    if (y < 70) {
      darkCount++;
    }

    if (baselineArray && baselineArray.length === data.length) {
      const br = baselineArray[i];
      const bg = baselineArray[i + 1];
      const bb = baselineArray[i + 2];
      const by = 0.299 * br + 0.587 * bg + 0.114 * bb;
      const diff = Math.abs(y - by);
      diffScore += diff;
    }
  }

  const totalPixels = data.length / 4;
  const darkRatio = totalPixels ? darkCount / totalPixels : 0;
  const avgLuma = totalPixels ? (sumLuma / totalPixels) : 0;
  let normDiff = 0;
  if (baselineArray && totalPixels) {
    normDiff = diffScore / totalPixels / 255; // 0–1 aprox
  }

  // Nivel de insectos (muy simplificado)
  let level = "bajo";
  if (darkRatio > 0.12 || normDiff > 0.4) level = "alto";
  else if (darkRatio > 0.06 || normDiff > 0.2) level = "medio";

  // ---- Comparación con plantilla de mosca de la fruta ----
  let similarity = null;
  let classification = "Sin comparación (plantilla no cargada)";
  if (template && template.data && template.width && template.height) {
    // Escalar ROI a tamaño de plantilla
    const tW = template.width;
    const tH = template.height;
    const tmpCanvas = document.createElement("canvas");
    tmpCanvas.width = tW;
    tmpCanvas.height = tH;
    const tmpCtx = tmpCanvas.getContext("2d");
    tmpCtx.putImageData(imageData, 0, 0);
    // Reescalar
    const scaledCanvas = document.createElement("canvas");
    scaledCanvas.width = tW;
    scaledCanvas.height = tH;
    const scaledCtx = scaledCanvas.getContext("2d");
    scaledCtx.drawImage(tmpCanvas, 0, 0, tW, tH);
    const scaledData = scaledCtx.getImageData(0, 0, tW, tH).data;

    const tpl = template.data;
    const len = Math.min(tpl.length, scaledData.length);
    let diffSum = 0;
    let count = 0;

    for (let i = 0; i < len; i += 4) {
      const r1 = scaledData[i];
      const g1 = scaledData[i + 1];
      const b1 = scaledData[i + 2];
      const r2 = tpl[i];
      const g2 = tpl[i + 1];
      const b2 = tpl[i + 2];

      const y1 = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
      const y2 = 0.299 * r2 + 0.587 * g2 + 0.114 * b2;

      diffSum += Math.abs(y1 - y2);
      count++;
    }

    if (count > 0) {
      const avgDiff = diffSum / count; // 0–255 aprox
      similarity = 1 - avgDiff / 255;  // 1 = idéntico, 0 = muy distinto

      if (similarity > 0.7 && level !== "bajo") {
        classification = "Alta similitud con la plantilla de mosca de la fruta (prototipo).";
      } else if (similarity > 0.4 && level !== "bajo") {
        classification = "Similitud moderada: podría haber insectos similares a la mosca de la fruta.";
      } else if (level === "bajo") {
        classification = "Poca actividad de insectos en la zona analizada.";
      } else {
        classification = "Baja similitud con la plantilla de mosca de la fruta.";
      }
    }
  }

  return {
    timestamp: Date.now(),
    darkRatio,
    avgLuma,
    diffScore: normDiff,
    level,
    hasBaseline: !!baselineArray,
    similarity,
    classification
  };
}

// ---------------------- REFERENCIA (FONDO LIMPIO) ----------------------
baselineBtn.addEventListener("click", () => {
  if (!stream) {
    statusEl.textContent = "Para definir la referencia, inicia la cámara y enfoca la trampa limpia.";
    return;
  }

  const videoWidth = video.videoWidth || 0;
  const videoHeight = video.videoHeight || 0;
  if (!videoWidth || !videoHeight) {
    statusEl.textContent = "Esperando imagen de la cámara, intenta de nuevo.";
    return;
  }

  const targetWidth = 320;
  const ratio = videoHeight / videoWidth;
  const targetHeight = Math.round(targetWidth * ratio);

  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

  const roiX = Math.round(targetWidth * 0.2);
  const roiY = Math.round(targetHeight * 0.2);
  const roiW = Math.round(targetWidth * 0.6);
  const roiH = Math.round(targetHeight * 0.6);

  const roiData = ctx.getImageData(roiX, roiY, roiW, roiH);

  baselineData = {
    width: roiData.width,
    height: roiData.height,
    data: Array.from(roiData.data)
  };

  localStorage.setItem(BASELINE_KEY, JSON.stringify(baselineData));
  baselineBtn.disabled = false;
  statusEl.textContent = "Referencia visual guardada. Se usará para comparar cambios futuros.";
});

// ---------------------- UI ANÁLISIS ----------------------
function renderAnalysis(result) {
  const { darkRatio, avgLuma, diffScore, level, hasBaseline, similarity, classification } = result;

  let nivelTexto = "Bajo";
  if (level === "medio") nivelTexto = "Medio";
  if (level === "alto") nivelTexto = "Alto";

  let simBadgeClass = "badge badge-sim-low";
  let simText = "Sin comparación con plantilla.";
  if (similarity !== null) {
    if (similarity > 0.7) {
      simBadgeClass = "badge badge-sim-high";
      simText = `Similitud alta con la plantilla (~${(similarity * 100).toFixed(1)}%)`;
    } else if (similarity > 0.4) {
      simBadgeClass = "badge badge-sim-medium";
      simText = `Similitud moderada (~${(similarity * 100).toFixed(1)}%)`;
    } else {
      simBadgeClass = "badge badge-sim-low";
      simText = `Similitud baja (~${(similarity * 100).toFixed(1)}%)`;
    }
  }

  const diffBadgeClass = hasBaseline
    ? diffScore > 0.4
      ? "badge badge-diff-high"
      : "badge badge-diff-low"
    : "badge";

  const diffText = hasBaseline
    ? `Cambio relativo vs referencia: ${(diffScore * 100).toFixed(1)}%`
    : "Sin referencia guardada";

  analysisOutput.innerHTML = `
    <div class="analysis-badge-row">
      <span class="badge badge-level">🪰 Nivel estimado de insectos: <strong>${nivelTexto}</strong></span>
      <span class="${diffBadgeClass}">${diffText}</span>
      <span class="${simBadgeClass}">🧬 ${simText}</span>
    </div>
    <p class="small muted">
      Este indicador usa:<br>
      1) <strong>porcentaje de píxeles oscuros</strong> en el recuadro (actividad de insectos),<br>
      2) <strong>cambios respecto a la referencia limpia</strong> (si existe), y<br>
      3) <strong>similitud visual</strong> entre la región analizada y una plantilla de mosca de la fruta.
    </p>
    <ul class="small">
      <li>Porcentaje de píxeles oscuros: <strong>${(darkRatio * 100).toFixed(1)}%</strong></li>
      <li>Luminosidad promedio (0-255): <strong>${avgLuma.toFixed(1)}</strong></li>
      <li>Cambio relativo vs referencia (Δ): <strong>${hasBaseline ? (diffScore * 100).toFixed(1) + "%" : "—"}</strong></li>
      <li>Similitud con plantilla (0–100%): <strong>${similarity !== null ? (similarity * 100).toFixed(1) + "%" : "—"}</strong></li>
    </ul>
    <p class="small">${classification}</p>
  `;
}

// ---------------------- HISTORIAL LOCAL ----------------------
function loadHistory() {
  const raw = localStorage.getItem(HISTORY_KEY);
  if (!raw) {
    historyList.classList.add("empty");
    historyList.innerHTML = `<p class="muted">Sin mediciones registradas todavía.</p>`;
    return;
  }

  let entries;
  try {
    entries = JSON.parse(raw);
  } catch {
    entries = [];
  }

  if (!entries || !entries.length) {
    historyList.classList.add("empty");
    historyList.innerHTML = `<p class="muted">Sin mediciones registradas todavía.</p>`;
    return;
  }

  historyList.classList.remove("empty");
  historyList.innerHTML = "";

  entries
    .sort((a, b) => b.timestamp - a.timestamp)
    .forEach(entry => {
      const d = new Date(entry.timestamp);
      const dateStr = d.toLocaleDateString("es-CL", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit"
      });
      const timeStr = d.toLocaleTimeString("es-CL", {
        hour: "2-digit",
        minute: "2-digit"
      });

      let badgeText = "Bajo";
      if (entry.level === "medio") badgeText = "Medio";
      if (entry.level === "alto") badgeText = "Alto";

      let simStr = "—";
      if (typeof entry.similarity === "number") {
        simStr = (entry.similarity * 100).toFixed(1) + "%";
      }

      const div = document.createElement("div");
      div.className = "history-item";
      div.innerHTML = `
        <div class="history-main">
          <span class="history-score">🪰 Nivel: ${badgeText}</span>
          <span class="history-meta">
            Oscuros: ${(entry.darkRatio * 100).toFixed(1)}% ·
            Luma: ${entry.avgLuma.toFixed(0)} ·
            Δ ref: ${entry.diffScore !== null && entry.diffScore >= 0 ? (entry.diffScore * 100).toFixed(1) + "%" : "—"} ·
            Sim: ${simStr}
          </span>
        </div>
        <div class="history-meta">
          <div class="history-date">${dateStr}</div>
          <div class="history-date">${timeStr}</div>
        </div>
      `;
      historyList.appendChild(div);
    });
}

function saveMeasurement(result) {
  const raw = localStorage.getItem(HISTORY_KEY);
  let entries = [];
  if (raw) {
    try {
      entries = JSON.parse(raw) || [];
    } catch {
      entries = [];
    }
  }

  entries.push({
    timestamp: result.timestamp,
    darkRatio: result.darkRatio,
    avgLuma: result.avgLuma,
    diffScore: result.hasBaseline ? result.diffScore : null,
    level: result.level,
    similarity: result.similarity
  });

  if (entries.length > 200) {
    entries = entries.slice(entries.length - 200);
  }

  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

clearHistoryBtn.addEventListener("click", () => {
  if (!confirm("¿Seguro que deseas borrar el historial local?")) return;
  localStorage.removeItem(HISTORY_KEY);
  loadHistory();
});

// ---------------------- EXPORTAR JSON ----------------------
exportJsonBtn.addEventListener("click", () => {
  const raw = localStorage.getItem(HISTORY_KEY);
  if (!raw) {
    alert("No hay datos en el historial para exportar.");
    return;
  }

  let entries;
  try {
    entries = JSON.parse(raw);
  } catch {
    alert("No se pudo leer el historial almacenado.");
    return;
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    source: "Monitor Mosca de la Fruta PWA",
    entries
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  a.href = url;
  a.download = `mosca_historial_${y}${m}${d}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

// ---------------------- CARGA INICIAL ----------------------
(function initBaseline() {
  const raw = localStorage.getItem(BASELINE_KEY);
  if (!raw) return;
  try {
    const obj = JSON.parse(raw);
    if (obj && obj.data && Array.isArray(obj.data)) {
      baselineData = obj;
      baselineBtn.disabled = false;
    }
  } catch {
    baselineData = null;
  }
})();

loadHistory();

window.addEventListener("beforeunload", () => {
  stopStream();
});