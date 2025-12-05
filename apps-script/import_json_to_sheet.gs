/**
 * IMPORTAR JSON DE HISTORIAL A HOJA DE CÁLCULO
 * -------------------------------------------
 * 1. Sube el JSON exportado desde la PWA a tu Google Drive.
 * 2. Copia el ID del archivo (desde la URL).
 * 3. Crea una hoja de cálculo y copia su ID también.
 * 4. Completa las constantes FILE_ID y SHEET_ID.
 * 5. Ejecuta importFruitflyJSON() desde el editor de Apps Script.
 */

const FILE_ID = "REEMPLAZAR_CON_ID_DE_ARCHIVO_JSON";
const SHEET_ID = "REEMPLAZAR_CON_ID_DE_HOJA_DE_CALCULO";
const SHEET_NAME = "HistorialMosca";

function importFruitflyJSON() {
  const file = DriveApp.getFileById(FILE_ID);
  const content = file.getBlob().getDataAsString("UTF-8");
  const data = JSON.parse(content);

  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  } else {
    // Opcional: limpia contenido previo
    // sheet.clearContents();
  }

  const entries = data.entries || [];
  const headers = [
    "timestamp_raw",
    "fecha_local",
    "hora_local",
    "nivel",
    "tipo_insecto",
    "darkRatio",
    "avgLuma",
    "diffScore",
    "similarity"
  ];

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }

  const tz = Session.getScriptTimeZone();
  const rows = entries.map(e => {
    const d = new Date(e.timestamp);
    const fechaLocal = Utilities.formatDate(d, tz, "yyyy-MM-dd");
    const horaLocal = Utilities.formatDate(d, tz, "HH:mm:ss");

    return [
      e.timestamp,
      fechaLocal,
      horaLocal,
      e.level || "",
      e.insectType || "",
      e.darkRatio || "",
      e.avgLuma || "",
      e.diffScore || "",
      e.similarity || ""
    ];
  });

  if (rows.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
  }
}