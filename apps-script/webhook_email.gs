/**
 * WEBHOOK PARA RECIBIR DATOS DESDE LA PWA
 * ---------------------------------------
 * 1. Configura el proyecto (Deploy > New deployment > Web app).
 * 2. Selecciona "Anyone with the link" (o tu opción preferida).
 * 3. Copia la URL generada y pégala en APPS_SCRIPT_WEBAPP_URL en app.js.
 * 4. Cada POST desde la PWA enviará un JSON con el último resultado.
 */

const SHEET_ID_WEBHOOK = "REEMPLAZAR_CON_ID_DE_HOJA_DE_CALCULO";
const SHEET_NAME_WEBHOOK = "WebhookMosca";
const EMAIL_TARGET = "neotechedulab@gmail.com";

function doPost(e) {
  try {
    const body = e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(body);

    const ss = SpreadsheetApp.openById(SHEET_ID_WEBHOOK);
    let sheet = ss.getSheetByName(SHEET_NAME_WEBHOOK);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME_WEBHOOK);
      const headers = [
        "timestamp_server",
        "timestamp_client",
        "nivel",
        "nivel_label",
        "tipo_insecto",
        "tipo_label",
        "darkRatio",
        "avgLuma",
        "diffScore",
        "similarity",
        "targetEmail"
      ];
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }

    const now = new Date();
    const row = [
      now.toISOString(),
      data.timestamp || "",
      data.level || "",
      data.levelLabel || "",
      data.insectType || "",
      data.insectLabel || "",
      data.darkRatio || "",
      data.avgLuma || "",
      data.diffScore || "",
      data.similarity || "",
      data.targetEmail || EMAIL_TARGET
    ];

    sheet.getRange(sheet.getLastRow() + 1, 1, 1, row.length).setValues([row]);

    // Armar correo
    const subject = "[Mosca de la Fruta] Nuevo registro desde PWA Neotech";
    const bodyLines = [
      "Nuevo registro desde el Monitor de Mosca de la Fruta (Neotech):",
      "",
      "Fecha/hora (cliente): " + (data.timestamp || ""),
      "Nivel: " + (data.levelLabel || data.level || ""),
      "Tipo de insecto (estimado): " + (data.insectLabel || data.insectType || ""),
      "",
      "Indicadores numéricos:",
      " - darkRatio: " + (data.darkRatio || ""),
      " - avgLuma: " + (data.avgLuma || ""),
      " - diffScore: " + (data.diffScore || ""),
      " - similarity: " + (data.similarity || ""),
      "",
      "Este correo fue generado automáticamente por un webhook de Apps Script."
    ];

    MailApp.sendEmail({
      to: EMAIL_TARGET,
      subject: subject,
      body: bodyLines.join("\n")
    });

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    Logger.log(err);
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}