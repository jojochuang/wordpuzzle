/**
 * 語詞射擊進度匯出（請整份貼進試算表的 Apps Script，覆蓋預設 Code.gs）
 * 試算表：https://docs.google.com/spreadsheets/d/10_kyqNggfezzbCTyI2O9yygSQE7luY2BXa1c9C-sgUQ/edit?gid=0#gid=0
 *
 * ★ 若瀏覽器出現「找不到 doGet」：
 *   1. 確認左側檔案裡真的有 function doGet（下面就有）
 *   2. 按 Ctrl/Cmd+S 儲存
 *   3. 部署 → 管理部署 → 鉛筆編輯 → 版本選「新版本」→ 部署
 *   4. 再用新的 /exec 網址測試（或同一網址強制重新整理）
 *
 * 部署：網頁應用程式／執行身分「我」／存取權「任何人」
 * 欄位：A 冊別｜B 單元｜C 起未一次正確的語詞
 */

var SCRIPT_VER = 3;
var SHEET_ID = "10_kyqNggfezzbCTyI2O9yygSQE7luY2BXa1c9C-sgUQ";
var SHEET_GID = 0;

/** 瀏覽器直接打開 /exec 會呼叫這個 */
function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (p.ping || p.action === "ping" || (!p.action && !p.payload && !p.book)) {
      return jsonOut_({ ok: true, service: "BlastProgress", sheetId: SHEET_ID });
    }
    var data = {};
    if (p.payload) {
      data = JSON.parse(p.payload);
    } else {
      data = {
        action: p.action || "append",
        book: p.book || "",
        unit: p.unit || "",
        missed: p.missed || "[]",
        playedAt: p.playedAt || "",
        playMode: p.playMode || "",
      };
    }
    if (data.action && data.action !== "append") {
      return jsonOut_({ ok: false, error: "未知 action" });
    }
    return jsonOut_(appendProgress_(data));
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/** 遊戲用 POST 寫入 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || "{}";
    var data = JSON.parse(raw);
    if (data.action && data.action !== "append") {
      return jsonOut_({ ok: false, error: "未知 action" });
    }
    return jsonOut_(appendProgress_(data));
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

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

function parseMissed_(raw) {
  if (Array.isArray(raw)) return raw;
  var s = String(raw || "").trim();
  if (!s) return [];
  try {
    var parsed = JSON.parse(s);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {}
  return s.split(/[,|、]/).map(function (x) {
    return String(x || "").trim();
  });
}

function appendProgress_(data) {
  var book = String((data && data.book) || "").trim();
  var unit = String((data && data.unit) || "").trim();
  var missed = parseMissed_(data && data.missed);
  if (!book && !unit) {
    return { ok: false, error: "缺少冊別／單元" };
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
  var when = String((data && data.playedAt) || new Date().toISOString());
  try {
    sheet.getRange(rowIndex, 1).setNote("練習時間：" + when);
  } catch (noteErr) {}
  SpreadsheetApp.flush();
  return {
    ok: true,
    row: rowIndex,
    missedCount: Math.max(0, row.length - 2),
    writeMode: "appendRow",
  };
}
