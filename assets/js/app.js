// Monitor de Mosca de la Fruta – Neotech PWA v3
// Triple idioma, barra inclusiva, clasificación de insecto y envío a correo vía webhook (Apps Script)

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
const sendEmailBtn = document.getElementById("send-email");
const themeToggle = document.getElementById("theme-toggle");
const fontIncBtn = document.getElementById("font-inc");
const fontDecBtn = document.getElementById("font-dec");
const ttsToggleBtn = document.getElementById("tts-toggle");
const langBtns = document.querySelectorAll(".lang-btn");

let stream = null;
let baselineData = null; // imagen de referencia (fondo limpio)
let templateData = null; // plantilla mosca de la fruta
let lastResult = null;   // último análisis para TTS / envío

const HISTORY_KEY = "fruitfly_mobile_history_v3";
const BASELINE_KEY = "fruitfly_mobile_baseline_v3";
const THEME_KEY = "fruitfly_theme";
const LANG_KEY = "fruitfly_lang";
const FONT_KEY = "fruitfly_font_scale";

const EMAIL_TARGET = "neotechedulab@gmail.com";

// URL del webhook de Apps Script (REEMPLAZAR CUANDO LO TENGAS).
const APPS_SCRIPT_WEBAPP_URL = "https://script.google.com/macros/s/YOUR_WEBAPP_ID/exec";

// ---------------------- I18N ----------------------
const i18nTexts = {
  es: {
    app_title: "Monitor de Mosca de la Fruta – Versión Móvil",
    brand_title: "Monitor de Mosca de la Fruta",
    brand_subtitle: "Versión móvil + PWA para observación educativa de plagas",
    language_label: "Idioma:",
    how_use_title: "Cómo usar esta herramienta",
    how_use_step1: "Coloca tu <strong>celular o tablet</strong> frente a la trampa pegajosa o atrayente.",
    how_use_step2: "Pulsa <strong>“Iniciar cámara”</strong> y enfoca la zona donde se pegan las moscas.",
    how_use_step3: "Pulsa <strong>“Capturar y analizar”</strong> para estimar la presencia y el tipo de insecto.",
    how_use_step4: "Registra los resultados, exporta el JSON y conéctalo a tu panel en Google Sheets.",
    how_use_hint: "Este prototipo usa la imagen real capturada por la cámara, la compara con una plantilla de <em>mosca de la fruta</em> y genera indicadores estimados. No reemplaza sistemas profesionales, pero es ideal para proyectos STEM, agricultura escolar e investigación escolar.",
    camera_title: "1. Cámara y captura",
    btn_start_camera: "🎥 Iniciar cámara",
    btn_capture_analyze: "📸 Capturar y analizar",
    camera_status_idle: "Cámara no iniciada.",
    roi_label: "Zona de análisis",
    analysis_title: "2. Resultado de análisis",
    btn_set_baseline: "📌 Guardar como referencia (fondo limpio)",
    analysis_empty: "Aún no se ha realizado ningún análisis.",
    history_title: "3. Historial local & envío de datos",
    btn_send_email: "✉️ Enviar último resultado a correo",
    btn_export_json: "⬇️ Exportar JSON",
    btn_clear_history: "🧹 Limpiar historial",
    history_hint: "Los datos se guardan sólo en <strong>este dispositivo</strong> usando <code>localStorage</code>. El archivo JSON exportado se puede subir a <strong>Google Sheets</strong> o procesar con Apps Script. Opcionalmente, puedes enviar el último resultado a <strong>neotechedulab@gmail.com</strong> a través de un webhook de Apps Script.",
    history_empty: "Sin mediciones registradas todavía.",
    footer_slogan: "Educación inmersiva, IoT & sustentabilidad escolar",
    footer_rights: "Desarrollado como recurso educativo abierto para liceos, escuelas y proyectos STEM.",
    footer_focus: "🪰 Foco principal: detección educativa de mosca de la fruta, sin dejar de observar otros insectos.",
    msg_camera_need_start: "Primero debes iniciar la cámara.",
    msg_camera_wait_frame: "Esperando imagen de la cámara, intenta de nuevo.",
    msg_camera_request: "Solicitando permisos de cámara...",
    msg_camera_active: "Cámara activa. Enfoca la trampa dentro del recuadro.",
    msg_camera_error: "Error al acceder a la cámara. Revisa permisos.",
    msg_baseline_need_camera: "Para definir la referencia, inicia la cámara y enfoca la trampa limpia.",
    msg_baseline_saved: "Referencia visual guardada. Se usará para comparar cambios futuros.",
    msg_export_empty: "No hay datos en el historial para exportar.",
    msg_export_error: "No se pudo leer el historial almacenado.",
    msg_clear_confirm: "¿Seguro que deseas borrar el historial local?",
    msg_email_no_data: "No hay un resultado reciente para enviar.",
    msg_email_sent_ok: "Se envió la solicitud de correo (Apps Script).",
    msg_email_sent_fail: "No se pudo enviar la solicitud de correo. Revisa la configuración del webhook.",
    label_level_low: "Bajo",
    label_level_medium: "Medio",
    label_level_high: "Alto",
    label_insect_fruitfly: "Mosca de la fruta (prioritaria)",
    label_insect_flying_small: "Insecto volador pequeño",
    label_insect_low_activity: "Baja actividad de insectos",
    classification_fruitfly: "Alta similitud con la plantilla de mosca de la fruta. Recomendado registrar con prioridad.",
    classification_moderate: "Similitud moderada con formas similares a mosca de la fruta. Úsalo como alerta temprana.",
    classification_low: "Baja similitud con la plantilla de mosca de la fruta. Podrían ser otros insectos o manchas.",
    classification_low_activity: "Poca actividad de insectos en la zona analizada.",
    label_badge_level: "🪰 Nivel estimado de insectos:",
    label_badge_change: "Cambio relativo vs referencia:",
    label_badge_no_ref: "Sin referencia guardada",
    label_badge_similarity: "Similitud con plantilla:",
    label_badge_species: "Tipo de insecto (estimado):",
    label_dark_ratio: "Porcentaje de píxeles oscuros",
    label_luma: "Luminosidad promedio (0-255)",
    label_delta_ref: "Cambio relativo vs referencia (Δ)",
    label_similarity: "Similitud con plantilla (0–100%)",
    label_species_info: "Este tipo de insecto se estima a partir de la forma y distribución de tonos en la imagen analizada."
  },
  en: {
    app_title: "Fruit Fly Monitor – Mobile Version",
    brand_title: "Fruit Fly Monitor",
    brand_subtitle: "Mobile PWA for educational pest observation",
    language_label: "Language:",
    how_use_title: "How to use this tool",
    how_use_step1: "Place your <strong>phone or tablet</strong> in front of the sticky trap or attractant.",
    how_use_step2: "Tap <strong>“Start camera”</strong> and aim at the area where insects get stuck.",
    how_use_step3: "Tap <strong>“Capture & analyze”</strong> to estimate presence and insect type.",
    how_use_step4: "Log your results, export JSON and connect it to your Google Sheets dashboard.",
    how_use_hint: "This prototype uses the real image from the camera, compares it against a <em>fruit fly</em> template and generates estimated indicators. It is not a professional system, but it is ideal for STEM projects, school agriculture and student research.",
    camera_title: "1. Camera & capture",
    btn_start_camera: "🎥 Start camera",
    btn_capture_analyze: "📸 Capture & analyze",
    camera_status_idle: "Camera not started.",
    roi_label: "Analysis area",
    analysis_title: "2. Analysis result",
    btn_set_baseline: "📌 Save as reference (clean background)",
    analysis_empty: "No analysis has been run yet.",
    history_title: "3. Local history & data sending",
    btn_send_email: "✉️ Send last result by email",
    btn_export_json: "⬇️ Export JSON",
    btn_clear_history: "🧹 Clear history",
    history_hint: "Data is stored only on <strong>this device</strong> using <code>localStorage</code>. The JSON file can be uploaded to <strong>Google Sheets</strong> or processed with Apps Script. Optionally, you can send the last result to <strong>neotechedulab@gmail.com</strong> through an Apps Script webhook.",
    history_empty: "No measurements recorded yet.",
    footer_slogan: "Immersive education, IoT & school sustainability",
    footer_rights: "Developed as an open educational resource for schools, high schools and STEM projects.",
    footer_focus: "🪰 Main focus: educational detection of fruit fly, while also observing other insects.",
    msg_camera_need_start: "You must start the camera first.",
    msg_camera_wait_frame: "Waiting for camera frame, please try again.",
    msg_camera_request: "Requesting camera permissions...",
    msg_camera_active: "Camera active. Aim at the trap inside the frame.",
    msg_camera_error: "Error accessing camera. Check permissions.",
    msg_baseline_need_camera: "To define the reference, start the camera and aim at a clean trap.",
    msg_baseline_saved: "Reference image saved. It will be used for future comparisons.",
    msg_export_empty: "There is no history data to export.",
    msg_export_error: "Could not read stored history.",
    msg_clear_confirm: "Are you sure you want to clear the local history?",
    msg_email_no_data: "There is no recent result to send.",
    msg_email_sent_ok: "Email request sent (Apps Script).",
    msg_email_sent_fail: "Email request could not be sent. Check the webhook configuration.",
    label_level_low: "Low",
    label_level_medium: "Medium",
    label_level_high: "High",
    label_insect_fruitfly: "Fruit fly (priority)",
    label_insect_flying_small: "Small flying insect",
    label_insect_low_activity: "Low insect activity",
    classification_fruitfly: "High similarity with the fruit fly template. Recommended to register as a priority.",
    classification_moderate: "Moderate similarity with shapes similar to fruit fly. Use as early warning.",
    classification_low: "Low similarity with the fruit fly template. Could be other insects or noise.",
    classification_low_activity: "Low insect activity in the analyzed area.",
    label_badge_level: "🪰 Estimated insect level:",
    label_badge_change: "Relative change vs reference:",
    label_badge_no_ref: "No reference saved",
    label_badge_similarity: "Similarity vs template:",
    label_badge_species: "Insect type (estimated):",
    label_dark_ratio: "Percentage of dark pixels",
    label_luma: "Average luminance (0–255)",
    label_delta_ref: "Relative change vs reference (Δ)",
    label_similarity: "Similarity with template (0–100%)",
    label_species_info: "The insect type is estimated from shapes and tone distribution in the analyzed image."
  },
  fr: {
    app_title: "Moniteur de mouche des fruits – Version mobile",
    brand_title: "Moniteur de mouche des fruits",
    brand_subtitle: "PWA mobile pour l’observation pédagogique des ravageurs",
    language_label: "Langue :",
    how_use_title: "Comment utiliser cet outil",
    how_use_step1: "Place ton <strong>téléphone ou ta tablette</strong> devant le piège collant ou l’attractif.",
    how_use_step2: "Appuie sur <strong>« Démarrer la caméra »</strong> et vise la zone où les insectes restent collés.",
    how_use_step3: "Appuie sur <strong>« Capturer et analyser »</strong> pour estimer la présence et le type d’insecte.",
    how_use_step4: "Enregistre les résultats, exporte le JSON et connecte‑le à ton tableau de bord Google Sheets.",
    how_use_hint: "Ce prototype utilise l’image réelle de la caméra, la compare à un modèle de <em>mouche des fruits</em> et génère des indicateurs estimés. Il ne remplace pas un système professionnel, mais il est idéal pour des projets STEM, l’agriculture scolaire et la recherche d’élèves.",
    camera_title: "1. Caméra et capture",
    btn_start_camera: "🎥 Démarrer la caméra",
    btn_capture_analyze: "📸 Capturer et analyser",
    camera_status_idle: "Caméra non démarrée.",
    roi_label: "Zone d’analyse",
    analysis_title: "2. Résultat de l’analyse",
    btn_set_baseline: "📌 Enregistrer comme référence (fond propre)",
    analysis_empty: "Aucune analyse n’a encore été effectuée.",
    history_title: "3. Historique local & envoi des données",
    btn_send_email: "✉️ Envoyer le dernier résultat par e‑mail",
    btn_export_json: "⬇️ Exporter le JSON",
    btn_clear_history: "🧹 Effacer l’historique",
    history_hint: "Les données sont stockées uniquement sur <strong>cet appareil</strong> via <code>localStorage</code>. Le fichier JSON peut être importé dans <strong>Google Sheets</strong> ou traité avec Apps Script. Tu peux aussi envoyer le dernier résultat à <strong>neotechedulab@gmail.com</strong> via un webhook Apps Script.",
    history_empty: "Aucune mesure enregistrée pour l’instant.",
    footer_slogan: "Éducation immersive, IoT & durabilité scolaire",
    footer_rights: "Développé comme ressource éducative ouverte pour les écoles, lycées et projets STEM.",
    footer_focus: "🪰 Focal principal : détection pédagogique de la mouche des fruits, tout en observant d’autres insectes.",
    msg_camera_need_start: "Tu dois d’abord démarrer la caméra.",
    msg_camera_wait_frame: "En attente de l’image de la caméra, réessaie.",
    msg_camera_request: "Demande d’autorisation pour la caméra…",
    msg_camera_active: "Caméra active. Vise le piège à l’intérieur du cadre.",
    msg_camera_error: "Erreur d’accès à la caméra. Vérifie les autorisations.",
    msg_baseline_need_camera: "Pour définir la référence, démarre la caméra et vise un piège propre.",
    msg_baseline_saved: "Image de référence enregistrée. Elle sera utilisée pour les comparaisons futures.",
    msg_export_empty: "Aucune donnée d’historique à exporter.",
    msg_export_error: "Impossible de lire l’historique stocké.",
    msg_clear_confirm: "Es‑tu sûr de vouloir effacer l’historique local ?",
    msg_email_no_data: "Aucun résultat récent à envoyer.",
    msg_email_sent_ok: "Requête d’e‑mail envoyée (Apps Script).",
    msg_email_sent_fail: "Impossible d’envoyer la requête d’e‑mail. Vérifie la configuration du webhook.",
    label_level_low: "Faible",
    label_level_medium: "Moyen",
    label_level_high: "Élevé",
    label_insect_fruitfly: "Mouche des fruits (prioritaire)",
    label_insect_flying_small: "Petit insecte volant",
    label_insect_low_activity: "Faible activité d’insectes",
    classification_fruitfly: "Forte similarité avec le modèle de mouche des fruits. À enregistrer en priorité.",
    classification_moderate: "Similarité modérée avec des formes proches de la mouche des fruits. À utiliser comme alerte précoce.",
    classification_low: "Faible similarité avec le modèle de mouche des fruits. Il peut s’agir d’autres insectes ou de bruit.",
    classification_low_activity: "Faible activité d’insectes dans la zone analysée.",
    label_badge_level: "🪰 Niveau estimé d’insectes :",
    label_badge_change: "Variation par rapport à la référence :",
    label_badge_no_ref: "Aucune référence enregistrée",
    label_badge_similarity: "Similarité avec le modèle :",
    label_badge_species: "Type d’insecte (estimé) :",
    label_dark_ratio: "Pourcentage de pixels sombres",
    label_luma: "Luminance moyenne (0–255)",
    label_delta_ref: "Variation par rapport à la référence (Δ)",
    label_similarity: "Similarité avec le modèle (0–100 %)",
    label_species_info: "Le type d’insecte est estimé à partir de la forme et de la répartition des tons dans l’image analysée."
  }
};

let currentLang = "es";

function applyI18n(lang) {
  currentLang = lang;
  const dict = i18nTexts[lang] || i18nTexts["es"];
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    const val = dict[key];
    if (!val) return;
    if (el.tagName.toLowerCase() === "title") {
      document.title = val;
    } else {
      el.innerHTML = val;
    }
  });
  langBtns.forEach(btn => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });
  localStorage.setItem(LANG_KEY, lang);
}

// ---------------------- THEME & FONT ----------------------
(function initThemeFontLang() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  }
  const savedLang = localStorage.getItem(LANG_KEY) || "es";
  applyI18n(savedLang);

  const savedFontScale = parseFloat(localStorage.getItem(FONT_KEY) || "1");
  document.documentElement.style.fontSize = `${16 * savedFontScale}px`;
})();

themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  if (current === "light") {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem(THEME_KEY, "dark");
  } else {
    document.documentElement.setAttribute("data-theme", "light");
    localStorage.setItem(THEME_KEY, "light");
  }
});

fontIncBtn.addEventListener("click", () => changeFontScale(0.1));
fontDecBtn.addEventListener("click", () => changeFontScale(-0.1));

function changeFontScale(delta) {
  const current = parseFloat(localStorage.getItem(FONT_KEY) || "1");
  let next = current + delta;
  if (next < 0.8) next = 0.8;
  if (next > 1.4) next = 1.4;
  document.documentElement.style.fontSize = `${16 * next}px";
  localStorage.setItem(FONT_KEY, String(next));
}

// Idiomas
langBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    const lang = btn.dataset.lang;
    applyI18n(lang);
  });
});

// ---------------------- TTS ----------------------
let ttsEnabled = false;

ttsToggleBtn.addEventListener("click", () => {
  ttsEnabled = !ttsEnabled;
  if (!ttsEnabled) {
    window.speechSynthesis.cancel();
    ttsToggleBtn.classList.remove("active");
    return;
  }
  ttsToggleBtn.classList.add("active");
  if (lastResult) {
    speakAnalysis(lastResult);
  }
});

function speakAnalysis(result) {
  if (!("speechSynthesis" in window)) return;
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  let levelText = dict.label_level_low;
  if (result.level === "medio") levelText = dict.label_level_medium;
  if (result.level === "alto") levelText = dict.label_level_high;

  let insectLabel;
  if (result.insectType === "fruitfly") insectLabel = dict.label_insect_fruitfly;
  else if (result.insectType === "flying_small") insectLabel = dict.label_insect_flying_small;
  else insectLabel = dict.label_insect_low_activity;

  const similarityPercent = result.similarity !== null ? (result.similarity * 100).toFixed(1) : "0";

  let text;
  if (currentLang === "es") {
    text = `Nivel estimado de insectos ${levelText}. Tipo estimado: ${insectLabel}. Similitud con mosca de la fruta: ${similarityPercent} por ciento.`;
  } else if (currentLang === "en") {
    text = `Estimated insect level ${levelText}. Estimated type: ${insectLabel}. Similarity with fruit fly template: ${similarityPercent} percent.`;
  } else {
    text = `Niveau estimé d’insectes ${levelText}. Type estimé : ${insectLabel}. Similarité avec la mouche des fruits : ${similarityPercent} pour cent.`;
  }

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = currentLang === "es" ? "es-ES" : currentLang === "en" ? "en-US" : "fr-FR";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
}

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
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  try {
    if (stream) {
      // Toggle: detener
      stopStream();
      statusEl.textContent = dict.camera_status_idle;
      startBtn.textContent = dict.btn_start_camera;
      captureBtn.disabled = true;
      baselineBtn.disabled = !baselineData;
      return;
    }

    statusEl.textContent = dict.msg_camera_request;
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false
    });
    video.srcObject = stream;
    captureBtn.disabled = false;
    baselineBtn.disabled = !baselineData;
    statusEl.textContent = dict.msg_camera_active;
    startBtn.textContent = dict.btn_start_camera.replace("Iniciar", "⏹ Detener").replace("Start", "⏹ Stop").replace("Démarrer", "⏹ Arrêter");
  } catch (err) {
    console.error(err);
    statusEl.textContent = dict.msg_camera_error;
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
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  if (!stream) {
    statusEl.textContent = dict.msg_camera_need_start;
    return;
  }

  const videoWidth = video.videoWidth || 0;
  const videoHeight = video.videoHeight || 0;

  if (!videoWidth || !videoHeight) {
    statusEl.textContent = dict.msg_camera_wait_frame;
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

  lastResult = result;
  renderAnalysis(result);
  saveMeasurement(result);
  loadHistory();

  if (ttsEnabled) {
    speakAnalysis(result);
  }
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
    normDiff = diffScore / totalPixels / 255;
  }

  // Nivel de insectos
  let level = "bajo";
  if (darkRatio > 0.12 || normDiff > 0.4) level = "alto";
  else if (darkRatio > 0.06 || normDiff > 0.2) level = "medio";

  // Comparación con plantilla de mosca de la fruta
  let similarity = null;
  if (template && template.data && template.width && template.height) {
    const tW = template.width;
    const tH = template.height;
    const tmpCanvas = document.createElement("canvas");
    tmpCanvas.width = tW;
    tmpCanvas.height = tH;
    const tmpCtx = tmpCanvas.getContext("2d");
    tmpCtx.putImageData(imageData, 0, 0);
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
      const avgDiff = diffSum / count; // 0–255
      similarity = 1 - avgDiff / 255;  // 1 = muy parecido, 0 = muy distinto
    }
  }

  // Clasificación del tipo de insecto (estimado)
  let insectType = "low_activity";
  if (level === "bajo") {
    insectType = "low_activity";
  } else if (similarity !== null && similarity > 0.7) {
    insectType = "fruitfly";
  } else if (level !== "bajo" && similarity !== null && similarity > 0.4) {
    insectType = "flying_small";
  } else if (level !== "bajo") {
    insectType = "flying_small";
  }

  return {
    timestamp: Date.now(),
    darkRatio,
    avgLuma,
    diffScore: normDiff,
    level,
    hasBaseline: !!baselineArray,
    similarity,
    insectType
  };
}

// ---------------------- REFERENCIA (FONDO LIMPIO) ----------------------
baselineBtn.addEventListener("click", () => {
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  if (!stream) {
    statusEl.textContent = dict.msg_baseline_need_camera;
    return;
  }

  const videoWidth = video.videoWidth || 0;
  const videoHeight = video.videoHeight || 0;
  if (!videoWidth || !videoHeight) {
    statusEl.textContent = dict.msg_camera_wait_frame;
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
  statusEl.textContent = dict.msg_baseline_saved;
});

// ---------------------- UI ANÁLISIS ----------------------
function renderAnalysis(result) {
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  const { darkRatio, avgLuma, diffScore, level, hasBaseline, similarity, insectType } = result;

  let nivelTexto = dict.label_level_low;
  if (level === "medio") nivelTexto = dict.label_level_medium;
  if (level === "alto") nivelTexto = dict.label_level_high;

  let simBadgeClass = "badge badge-sim-low";
  let simText = "";
  if (similarity !== null) {
    if (similarity > 0.7) {
      simBadgeClass = "badge badge-sim-high";
      simText = `${dict.label_badge_similarity} ~${(similarity * 100).toFixed(1)}%`;
    } else if (similarity > 0.4) {
      simBadgeClass = "badge badge-sim-medium";
      simText = `${dict.label_badge_similarity} ~${(similarity * 100).toFixed(1)}%`;
    } else {
      simBadgeClass = "badge badge-sim-low";
      simText = `${dict.label_badge_similarity} ~${(similarity * 100).toFixed(1)}%`;
    }
  } else {
    simText = `${dict.label_badge_similarity} —`;
  }

  const diffBadgeClass = hasBaseline
    ? diffScore > 0.4
      ? "badge badge-diff-high"
      : "badge badge-diff-low"
    : "badge";

  const diffText = hasBaseline
    ? `${dict.label_badge_change} ${(diffScore * 100).toFixed(1)}%`
    : dict.label_badge_no_ref;

  let speciesLabel = dict.label_insect_low_activity;
  let speciesDesc = dict.classification_low_activity;
  if (insectType === "fruitfly") {
    speciesLabel = dict.label_insect_fruitfly;
    speciesDesc = dict.classification_fruitfly;
  } else if (insectType === "flying_small") {
    speciesLabel = dict.label_insect_flying_small;
    if (similarity !== null && similarity > 0.4) {
      speciesDesc = dict.classification_moderate;
    } else {
      speciesDesc = dict.classification_low;
    }
  }

  analysisOutput.innerHTML = `
    <div class="analysis-badge-row">
      <span class="badge badge-level">${dict.label_badge_level} <strong>${nivelTexto}</strong></span>
      <span class="${diffBadgeClass}">${diffText}</span>
      <span class="${simBadgeClass}">🧬 ${simText}</span>
      <span class="badge badge-species">🪰 ${dict.label_badge_species} <strong>${speciesLabel}</strong></span>
    </div>
    <p class="small muted">
      ${dict.label_species_info}
    </p>
    <ul class="small">
      <li>${dict.label_dark_ratio}: <strong>${(darkRatio * 100).toFixed(1)}%</strong></li>
      <li>${dict.label_luma}: <strong>${avgLuma.toFixed(1)}</strong></li>
      <li>${dict.label_delta_ref}: <strong>${hasBaseline ? (diffScore * 100).toFixed(1) + "%" : "—"}</strong></li>
      <li>${dict.label_similarity}: <strong>${similarity !== null ? (similarity * 100).toFixed(1) + "%" : "—"}</strong></li>
    </ul>
    <p class="small">${speciesDesc}</p>
  `;
}

// ---------------------- HISTORIAL LOCAL ----------------------
function loadHistory() {
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  const raw = localStorage.getItem(HISTORY_KEY);
  if (!raw) {
    historyList.classList.add("empty");
    historyList.innerHTML = `<p class="muted" data-i18n="history_empty">${dict.history_empty}</p>`;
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
    historyList.innerHTML = `<p class="muted" data-i18n="history_empty">${dict.history_empty}</p>`;
    return;
  }

  historyList.classList.remove("empty");
  historyList.innerHTML = "";

  entries
    .sort((a, b) => b.timestamp - a.timestamp)
    .forEach(entry => {
      const d = new Date(entry.timestamp);
      const dateStr = d.toLocaleDateString(currentLang === "fr" ? "fr-FR" : currentLang === "en" ? "en-US" : "es-CL", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit"
      });
      const timeStr = d.toLocaleTimeString(currentLang === "fr" ? "fr-FR" : currentLang === "en" ? "en-US" : "es-CL", {
        hour: "2-digit",
        minute: "2-digit"
      });

      let levelLabel = dict.label_level_low;
      if (entry.level === "medio") levelLabel = dict.label_level_medium;
      if (entry.level === "alto") levelLabel = dict.label_level_high;

      let insectLabel;
      if (entry.insectType === "fruitfly") insectLabel = dict.label_insect_fruitfly;
      else if (entry.insectType === "flying_small") insectLabel = dict.label_insect_flying_small;
      else insectLabel = dict.label_insect_low_activity;

      let simStr = "—";
      if (typeof entry.similarity === "number") {
        simStr = (entry.similarity * 100).toFixed(1) + "%";
      }

      const div = document.createElement("div");
      div.className = "history-item";
      div.innerHTML = `
        <div class="history-main">
          <span class="history-score">🪰 ${levelLabel} · ${insectLabel}</span>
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
    similarity: result.similarity,
    insectType: result.insectType
  });

  if (entries.length > 200) {
    entries = entries.slice(entries.length - 200);
  }

  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

clearHistoryBtn.addEventListener("click", () => {
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  if (!confirm(dict.msg_clear_confirm)) return;
  localStorage.removeItem(HISTORY_KEY);
  loadHistory();
});

// ---------------------- EXPORTAR JSON ----------------------
exportJsonBtn.addEventListener("click", () => {
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  const raw = localStorage.getItem(HISTORY_KEY);
  if (!raw) {
    alert(dict.msg_export_empty);
    return;
  }

  let entries;
  try {
    entries = JSON.parse(raw);
  } catch {
    alert(dict.msg_export_error);
    return;
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    source: "Monitor Mosca de la Fruta PWA Neotech",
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

// ---------------------- ENVÍO A CORREO (APPS SCRIPT) ----------------------
sendEmailBtn.addEventListener("click", async () => {
  const dict = i18nTexts[currentLang] || i18nTexts["es"];
  if (!lastResult) {
    alert(dict.msg_email_no_data);
    return;
  }

  const d = new Date(lastResult.timestamp);
  const dateStr = d.toISOString();
  let levelLabel = dict.label_level_low;
  if (lastResult.level === "medio") levelLabel = dict.label_level_medium;
  if (lastResult.level === "alto") levelLabel = dict.label_level_high;

  let insectLabel;
  if (lastResult.insectType === "fruitfly") insectLabel = dict.label_insect_fruitfly;
  else if (lastResult.insectType === "flying_small") insectLabel = dict.label_insect_flying_small;
  else insectLabel = dict.label_insect_low_activity;

  const payload = {
    timestamp: dateStr,
    level: lastResult.level,
    levelLabel,
    insectType: lastResult.insectType,
    insectLabel,
    darkRatio: lastResult.darkRatio,
    avgLuma: lastResult.avgLuma,
    diffScore: lastResult.diffScore,
    similarity: lastResult.similarity,
    targetEmail: EMAIL_TARGET
  };

  try {
    const res = await fetch(APPS_SCRIPT_WEBAPP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    // no-cors no da feedback real, pero asumimos éxito si no explota
    alert(dict.msg_email_sent_ok);
  } catch (err) {
    console.error(err);
    alert(dict.msg_email_sent_fail);
  }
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