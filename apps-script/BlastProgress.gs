/**
 * 語詞射擊進度匯出
 * 試算表：https://docs.google.com/spreadsheets/d/10_kyqNggfezzbCTyI2O9yygSQE7luY2BXa1c9C-sgUQ/edit?gid=0#gid=0
 *
 * 欄位：
 *   A 冊別｜B 單元｜C 起：沒有一次就正確的語詞（可空白＝該課全一次對）
 * 另在列備註寫入練習時間，方便對照每日練習。
 *
 * 部署步驟（在此試算表內操作）：
 * 1. 擴充功能 → Apps Script，貼上本檔（專案內只留這一份含 doPost 的 .gs）
 * 2. 部署 → 新部署 → 類型「網頁應用程式」
 *    - 執行身分：我
 *    - 具有存取權的使用者：任何人
 * 3. 部署後複製網頁應用程式網址，貼到語詞射擊頁「匯出進度」旁的設定，
 *    或寫入 gravity.html 的 BLAST_PROGRESS_SCRIPT_URL
 */

var SCRIPT_VER = 1;
var SHEET_ID = "10_kyqNggfezzbCTyI2O9yygSQE7luY2BXa1c9C-sgUQ";
var SHEET_GID = 0;

function jsonOut_(obj) {
  obj.ver = SCRIPT_VER;
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getTargetSheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (Number(sheets[i].getSheetId()) === Number(SHEET_GID)) {
      return sheets[i];
    }
  }
  return sheets[0];
}

function ensureHeader_(sheet) {
  if (sheet.getLastRow() > 0) return;
  sheet.getRange(1, 1, 1, 3).setValues([["冊別", "單元", "未一次正確的語詞…"]]);
  sheet.getRange(1, 1, 1, 3).setFontWeight("bold");
}

/**
 * POST body（text/plain JSON）:
 * { action: "append", book: "…", unit: "…", missed: ["詞1","詞2"], playedAt?: "ISO" }
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || "{}";
    var data = JSON.parse(raw);
    if (data.action && data.action !== "append") {
      return jsonOut_({ ok: false, error: "未知 action" });
    }
    var book = String(data.book || "").trim();
    var unit = String(data.unit || "").trim();
    var missed = Array.isArray(data.missed) ? data.missed : [];
    if (!book && !unit) {
      return jsonOut_({ ok: false, error: "缺少冊別／單元" });
    }
    var sheet = getTargetSheet_();
    ensureHeader_(sheet);
    var row = [book, unit];
    for (var i = 0; i < missed.length; i++) {
      var t = String(missed[i] || "").trim();
      if (t) row.push(t);
    }
    sheet.appendRow(row);
    var rowIndex = sheet.getLastRow();
    var when = String(data.playedAt || new Date().toISOString());
    try {
      sheet.getRange(rowIndex, 1).setNote("練習時間：" + when);
    } catch (noteErr) {}
    SpreadsheetApp.flush();
    return jsonOut_({
      ok: true,
      row: rowIndex,
      missedCount: Math.max(0, row.length - 2),
      writeMode: "appendRow",
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doGet() {
  return jsonOut_({ ok: true, service: "BlastProgress", sheetId: SHEET_ID });
}
