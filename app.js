(() => {
  const DEFAULT_SHEET_ID = "1MxROi0vIZ2Dk1doq3jJWlP28_t2R7j7q8N4h1YCs8Qc";
  const VOCAB_SHEET_ID = "17bjNhzlQH43hE3k27ZzRVLZYX3Vt1vEqQXSncy2ADI4";
  const VOCAB_GID = "1950889734";
  const VOCAB_RANGE = "A2:CZ2882";
  /** 語詞造句庫（已有解釋／句子的語詞） */
  const BANK_SHEET_ID = "12tOoECKZELXUdhrJzTQP3h0DgDmS4oM80DdIvIGLpGM";
  const BANK_GID = "257311027";

  /**
   * 冊別選單
   * - rows：A 欄單元、B+C+D 欄生字（一～五冊，同繁體字帖）
   * - columns：第 1 列為單元名，其下各列為該欄生字（TK）
   */
  /**
   * 美洲一～五用於「已學生字」累計（不含 TK）。
   * 美洲二含美洲一、美洲三含一+二…以此類推。
   */
  const BOOKS = [
    {
      id: "book1",
      sheetId: DEFAULT_SHEET_ID,
      gid: "1085808977",
      name: "美洲一",
      layout: "rows",
    },
    {
      id: "book2",
      sheetId: DEFAULT_SHEET_ID,
      gid: "1601198504",
      name: "美洲二",
      layout: "rows",
    },
    {
      id: "book3",
      sheetId: DEFAULT_SHEET_ID,
      gid: "1424562399",
      name: "美洲三",
      layout: "rows",
    },
    {
      id: "book4",
      sheetId: DEFAULT_SHEET_ID,
      gid: "1127835491",
      name: "美洲四",
      layout: "rows",
    },
    {
      id: "book5",
      sheetId: DEFAULT_SHEET_ID,
      gid: "1033469457",
      name: "美洲五",
      layout: "rows",
    },
    {
      id: "tk",
      sheetId: "18VNo2yeCM9x_IVds85WkIV2ueyKc-IAj60UNvOglGxM",
      gid: "761917648",
      name: "TK",
      layout: "rows",
    },
  ];

  const TILE_COLORS = [
    "#C0C0C0", // Silver
    "#FF0000", // Red
    "#C6A68F", // 淺咖啡
    "#00FF00", // Lime
    "#008000", // Green
    "#0000FF", // Blue
    "#000080", // Navy
    "#FFFF00", // Yellow
    "#808000", // Olive
    "#00FFFF", // Aqua
    "#FF5F1F", // 橘
    "#E0218A", // 粉紅
    "#800080", // Purple
    "#000000", // Black
    "#808080", // Gray
    "#FFFFFF", // White
  ];

  const GRID = 4;
  const TAB_RATIO = 0.22; // 凸起相對單片邊長

  const ADDED_SHEETS_KEY = "wordpuzzle_added_sheets_v1";

  const els = {
    setup: document.getElementById("setup"),
    teach: document.getElementById("teach"),
    bookSelect: document.getElementById("book-select"),
    unitSelect: document.getElementById("unit-select"),
    bookLinkList: document.getElementById("book-link-list"),
    preview: document.getElementById("preview"),
    startBtn: document.getElementById("start-btn"),
    customSheetBtn: document.getElementById("custom-sheet-btn"),
    reloadBtn: document.getElementById("reload-btn"),
    status: document.getElementById("status"),
    teachUnit: document.getElementById("teach-unit"),
    teachProgress: document.getElementById("teach-progress"),
    board: document.getElementById("board"),
    charLayer: document.getElementById("char-layer"),
    tiles: document.getElementById("tiles"),
    hint: document.getElementById("hint"),
    revealBtn: document.getElementById("reveal-btn"),
    autoRevealBtn: document.getElementById("auto-reveal-btn"),
    stopAutoBtn: document.getElementById("stop-auto-btn"),
    revealSpeed: document.getElementById("reveal-speed"),
    autoNextBtn: document.getElementById("auto-next-btn"),
    manualNextBtn: document.getElementById("manual-next-btn"),
    menuBtn: document.getElementById("menu-btn"),
    exitBtn: document.getElementById("exit-btn"),
    answerToast: document.getElementById("answer-toast"),
    answerChar: document.getElementById("answer-char"),
    doneOverlay: document.getElementById("done-overlay"),
    confettiCanvas: document.getElementById("confetti-canvas"),
    prevUnitBtn: document.getElementById("prev-unit-btn"),
    replayUnitBtn: document.getElementById("replay-unit-btn"),
    nextUnitBtn: document.getElementById("next-unit-btn"),
    doneMenuBtn: document.getElementById("done-menu-btn"),
    termPoolBtn: document.getElementById("term-pool-btn"),
    termPoolFab: document.getElementById("term-pool-fab"),
    blastBtn: document.getElementById("blast-btn"),
    homeBlastBtn: document.getElementById("home-blast-btn"),
    fabStack: document.getElementById("fab-stack"),
    vocabBtn: document.getElementById("vocab-btn"),
    vocabPanel: document.getElementById("vocab-panel"),
    vocabCloseBtn: document.getElementById("vocab-close-btn"),
    vocabPanelSub: document.getElementById("vocab-panel-sub"),
    vocabStatus: document.getElementById("vocab-status"),
    vocabList: document.getElementById("vocab-list"),
  };

  /** @type {Record<string, {unit: string, chars: string[]}[]>} */
  const cache = {};

  let currentUnits = [];
  let queue = [];
  let index = 0;
  let currentChar = "";
  /** 教學中選到的冊／單元（用於判斷常用語詞是否全由已學生字組成） */
  let teachBookId = "";
  let teachUnitIndex = 0;
  let autoRevealTimer = null;
  let confettiRaf = null;
  let nextBusy = false;
  /** @type {string[] | null} */
  let vocabTerms = null;
  let vocabLoading = null;
  /** @type {Set<string> | null} */
  let learnedCharCache = null;
  let learnedCharCacheKey = "";
  /** @type {Set<string> | null} 已有造句資料的語詞（比對用，已去 IVS） */
  let bankPlainSet = null;
  let bankLoading = null;
  /** @type {string[]} */
  let termPool = [];
  try {
    const raw = localStorage.getItem("wordpuzzle-term-pool");
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) termPool = parsed.filter(Boolean);
  } catch (e) {}
  const correctAudio = new Audio("sounds/correct.mp3");
  correctAudio.preload = "auto";
  correctAudio.load();

  /**
   * 4x4 揭開順序：中間 4 片順時針，再外圍 12 片順時針
   *  0  1  2  3
   *  4  5  6  7
   *  8  9 10 11
   * 12 13 14 15
   */
  const AUTO_REVEAL_ORDER = [
    5, 6, 10, 9, // 中間
    0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4, // 外圍
  ];

  function sheetCsvUrl(sheetId, gid) {
    return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}`;
  }

  function normalizeGid(gid) {
    if (gid === 0 || gid === "0") return "0";
    if (gid == null || gid === "") return "0";
    return String(gid);
  }

  function customBookId(sheetId, gid) {
    return `custom::${sheetId}::${normalizeGid(gid)}`;
  }

  function readAddedSheets() {
    try {
      const list = JSON.parse(localStorage.getItem(ADDED_SHEETS_KEY) || "[]");
      if (!Array.isArray(list)) return [];
      return list
        .filter((s) => s && s.id)
        .map((s) => ({
          id: String(s.id),
          gid: normalizeGid(s.gid),
          title: String(s.title || "自訂試算表"),
        }));
    } catch (e) {
      return [];
    }
  }

  function writeAddedSheets(list) {
    try {
      localStorage.setItem(ADDED_SHEETS_KEY, JSON.stringify(list || []));
    } catch (e) {}
  }

  function addedSheetToBook(s) {
    return {
      id: customBookId(s.id, s.gid),
      sheetId: s.id,
      gid: normalizeGid(s.gid),
      name: s.title || "自訂試算表",
      layout: "rows",
      custom: true,
    };
  }

  function getAllBooks() {
    return BOOKS.concat(readAddedSheets().map(addedSheetToBook));
  }

  function getBookById(bookId) {
    if (!bookId) return null;
    return getAllBooks().find((b) => b.id === bookId) || null;
  }

  function upsertAddedSheet(sheetId, gid, titleHint) {
    const gidNorm = normalizeGid(gid);
    const list = readAddedSheets().filter(
      (s) => !(s.id === sheetId && normalizeGid(s.gid) === gidNorm)
    );
    const title = (titleHint || "").trim() || "自訂試算表";
    list.push({ id: sheetId, gid: gidNorm, title });
    writeAddedSheets(list);
    return customBookId(sheetId, gidNorm);
  }

  function extractSheetIdFromPaste(text) {
    const t = (text || "").trim();
    const m = t.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/i);
    if (m) return m[1];
    if (/^[a-zA-Z0-9-_]{20,}$/.test(t)) return t;
    return "";
  }

  function extractGidFromUrl(url) {
    if (!url || typeof url !== "string") return "0";
    const m = url.match(/[?&#]gid=(\d+)/i);
    return m ? m[1] : "0";
  }

  function buildCustomShareUrl(sheetIdVal, gidVal, lessonNum) {
    const q = new URLSearchParams();
    q.set("sheet_id", sheetIdVal);
    q.set("gid", normalizeGid(gidVal));
    if (lessonNum >= 1) q.set("lesson", String(lessonNum));
    const u = new URL(window.location.href);
    u.search = "";
    u.hash = "";
    if (u.pathname.endsWith("/")) u.pathname += "index.html";
    u.search = q.toString();
    return u.toString();
  }

  function uniqueHanChars(raw) {
    const seen = new Set();
    const out = [];
    for (const ch of extractChars(raw)) {
      if (seen.has(ch)) continue;
      seen.add(ch);
      out.push(ch);
    }
    return out;
  }

  /** 一～五冊：A=單元；生字讀 B+C+D（同繁體字帖） */
  function parseRowUnits(rows) {
    const start = /課次|週數|單元/.test(rows[0]?.[0] || "") ? 1 : 0;
    const units = [];
    for (let i = start; i < rows.length; i += 1) {
      const unit = (rows[i][0] || "").trim();
      const raw = [1, 2, 3]
        .map((c) => rows[i][c] || "")
        .join("")
        .replace(/\s/g, "");
      const chars = uniqueHanChars(raw);
      if (!unit || !chars.length) continue;
      units.push({ unit, chars });
    }
    return units;
  }

  /** TK：第 1 列為單元名，其下各列串成該欄生字 */
  function parseColumnUnits(rows) {
    if (!rows.length) return [];
    const headers = rows[0] || [];
    const units = [];
    for (let col = 0; col < headers.length; col += 1) {
      const unit = String(headers[col] || "").trim();
      if (!unit) continue;
      let raw = "";
      for (let r = 1; r < rows.length; r += 1) {
        raw += rows[r][col] || "";
      }
      const chars = uniqueHanChars(raw);
      if (!chars.length) continue;
      units.push({ unit, chars });
    }
    return units;
  }

  async function loadBook(bookId) {
    if (cache[bookId]) return cache[bookId];
    const book = getBookById(bookId);
    if (!book) throw new Error("找不到冊別");

    const res = await fetch(sheetCsvUrl(book.sheetId, book.gid), {
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`讀取試算表失敗（HTTP ${res.status}）`);
    }

    const text = await res.text();
    const rows = parseCsv(text);
    if (!rows.length) {
      throw new Error("試算表是空的");
    }

    const units =
      book.layout === "columns" ? parseColumnUnits(rows) : parseRowUnits(rows);

    cache[bookId] = units;
    return units;
  }

  function setStatus(msg) {
    els.status.textContent = msg || "";
  }

  function fillBookSelect(selectedId) {
    const books = getAllBooks();
    const presetOpts = BOOKS.map(
      (b) => `<option value="${b.id}">${b.name}</option>`
    ).join("");
    const customBooks = books.filter((b) => b.custom);
    const customOpts = customBooks.length
      ? `<optgroup label="自製內容">${customBooks
          .map((b) => `<option value="${b.id}">${b.name}</option>`)
          .join("")}</optgroup>`
      : "";
    els.bookSelect.innerHTML = presetOpts + customOpts;
    els.bookSelect.disabled = false;
    if (selectedId && getBookById(selectedId)) {
      els.bookSelect.value = selectedId;
    }
    renderBookLinkButtons();
  }

  const PUBLIC_BASE_URL = "https://jojochuang.github.io/wordpuzzle/";

  function bookEntryUrl(bookId, lessonOneBased) {
    const book = getBookById(bookId);
    if (book && book.custom) {
      return buildCustomShareUrl(book.sheetId, book.gid, lessonOneBased || 0);
    }
    const u = new URL(PUBLIC_BASE_URL);
    u.searchParams.set("book", bookId);
    if (lessonOneBased >= 1) u.searchParams.set("lesson", String(lessonOneBased));
    return u.toString();
  }

  function syncBookQuery(bookId, lessonOneBased) {
    if (!(window.history && window.history.replaceState)) return;
    try {
      const u = new URL(window.location.href);
      const book = getBookById(bookId);
      if (book && book.custom) {
        u.searchParams.set("sheet_id", book.sheetId);
        u.searchParams.set("gid", normalizeGid(book.gid));
        u.searchParams.delete("book");
      } else {
        if (bookId) u.searchParams.set("book", bookId);
        else u.searchParams.delete("book");
        u.searchParams.delete("sheet_id");
        u.searchParams.delete("gid");
      }
      if (lessonOneBased >= 1) u.searchParams.set("lesson", String(lessonOneBased));
      else u.searchParams.delete("lesson");
      u.searchParams.delete("unit");
      window.history.replaceState({}, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function clearMenuQueryFlag() {
    if (!(window.history && window.history.replaceState)) return;
    try {
      const u = new URL(window.location.href);
      if (!u.searchParams.has("menu") && !u.searchParams.has("setup")) return;
      u.searchParams.delete("menu");
      u.searchParams.delete("setup");
      window.history.replaceState({}, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function getBookIdFromQuery() {
    try {
      const p = new URLSearchParams(window.location.search);
      const sid = (p.get("sheet_id") || "").trim();
      if (sid) {
        const gid = normalizeGid(p.get("gid"));
        return upsertAddedSheet(sid, gid, "自訂試算表");
      }
      const id = p.get("book");
      if (id && getBookById(id)) return id;
    } catch (e) {}
    return BOOKS[0]?.id || "";
  }

  /** 課次：1 起算；也接受 unit= */
  function getLessonFromQuery() {
    try {
      const p = new URLSearchParams(window.location.search);
      const raw = p.get("lesson") || p.get("unit");
      const n = parseInt(raw, 10);
      if (!isNaN(n) && n >= 1) return n;
    } catch (e) {}
    return 0;
  }

  /** 從射擊／回選單回來：保留冊別單元，不要自動進教學 */
  function getStayOnMenuFromQuery() {
    try {
      const p = new URLSearchParams(window.location.search);
      const v = (p.get("menu") || p.get("setup") || "").toLowerCase();
      return v === "1" || v === "true" || v === "yes";
    } catch (e) {
      return false;
    }
  }

  /** 通關後「下一個單元」：選好課次後直接開射擊 */
  function getAutoBlastFromQuery() {
    try {
      const p = new URLSearchParams(window.location.search);
      const v = (p.get("blast") || "").toLowerCase();
      return v === "1" || v === "true" || v === "yes";
    } catch (e) {
      return false;
    }
  }

  function clearBlastQueryFlag() {
    if (!(window.history && window.history.replaceState)) return;
    try {
      const u = new URL(window.location.href);
      if (!u.searchParams.has("blast")) return;
      u.searchParams.delete("blast");
      window.history.replaceState({}, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function selectUnitFromLesson(lessonOneBased) {
    if (!currentUnits.length || !(lessonOneBased >= 1)) return -1;
    const idx = Math.min(lessonOneBased - 1, currentUnits.length - 1);
    els.unitSelect.value = String(idx);
    updatePreview();
    return idx;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function renderBookLinkButtons() {
    if (!els.bookLinkList) return;
    els.bookLinkList.innerHTML = "";
    BOOKS.forEach((book) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "book-link-btn";
      btn.textContent = `複製${book.name}`;
      btn.title = bookEntryUrl(book.id);
      btn.addEventListener("click", async () => {
        const url = bookEntryUrl(book.id);
        const ok = await copyText(url);
        if (ok) {
          btn.classList.add("copied");
          btn.textContent = `已複製${book.name}`;
          setStatus(`${book.name}網址已複製`);
          setTimeout(() => {
            btn.classList.remove("copied");
            btn.textContent = `複製${book.name}`;
          }, 1600);
        } else {
          setStatus("複製失敗，請手動選取網址列");
          window.prompt("複製此網址：", url);
        }
      });
      els.bookLinkList.appendChild(btn);
    });
  }

  async function refreshCurrentBook() {
    const bookId = els.bookSelect.value;
    if (!bookId) return;

    syncBookQuery(bookId, getLessonFromQuery() || 0);
    setStatus("正在讀取試算表…");
    els.unitSelect.disabled = true;
    els.startBtn.disabled = true;
    learnedCharCache = null;
    learnedCharCacheKey = "";

    try {
      delete cache[bookId];
      const units = await loadBook(bookId);
      fillUnitSelect(units);
      const lesson = getLessonFromQuery();
      if (lesson >= 1 && units.length) {
        selectUnitFromLesson(lesson);
        syncBookQuery(bookId, lesson);
      }
      setStatus(units.length ? "" : "此冊找不到生字資料");
    } catch (err) {
      console.error(err);
      fillUnitSelect([]);
      setStatus(
        "無法讀取試算表。請確認已設為「知道連結的任何人可檢視」，並檢查網路。"
      );
    }
  }

  function vocabGvizUrl() {
    return `https://docs.google.com/spreadsheets/d/${VOCAB_SHEET_ID}/gviz/tq?gid=${VOCAB_GID}&range=${encodeURIComponent(VOCAB_RANGE)}&tqx=out:json`;
  }

  function parseGvizJson(text) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("GViz 回應格式不正確");
    const obj = JSON.parse(text.slice(start, end + 1));
    const rows = obj?.table?.rows || [];
    return rows.map((row) =>
      (row?.c || []).map((c) =>
        c && (c.v ?? c.f) != null ? String(c.v ?? c.f) : ""
      )
    );
  }

  /** 與語詞搜尋工具相同：去括號、去數字；保留 IVS 以對應注音字形 */
  function tokenizeVocabCell(cellText) {
    return String(cellText || "")
      .replace(/\r/g, "\n")
      .split(/[\n,，、；;]+/g)
      .map((s) =>
        s
          .replace(/\([^)]*\)/g, "")
          .replace(/（[^）]*）/g, "")
          .replace(/[0-9０-９]+/g, "")
          .replace(/[\u200B-\u200D\uFEFF]/g, "")
          .trim()
      )
      .filter(Boolean);
  }

  async function loadVocabTerms() {
    if (vocabTerms) return vocabTerms;
    if (vocabLoading) return vocabLoading;

    vocabLoading = (async () => {
      const res = await fetch(vocabGvizUrl(), { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = parseGvizJson(await res.text());
      const terms = [];
      for (const row of rows) {
        for (let j = 6; j < row.length; j += 1) {
          if (!row[j]) continue;
          terms.push(...tokenizeVocabCell(row[j]));
        }
      }
      vocabTerms = Array.from(new Set(terms));
      return vocabTerms;
    })();

    try {
      return await vocabLoading;
    } finally {
      vocabLoading = null;
    }
  }

  function findVocabForChar(ch) {
    if (!ch || !vocabTerms) return [];
    // 比對時忽略 IVS，顯示時保留 IVS 讓注音字型選對讀音
    return vocabTerms.filter((term) => {
      const plain = term
        .replace(/[\uFE00-\uFE0F]/g, "")
        .replace(/[\u{E0100}-\u{E01EF}]/gu, "");
      return plain.length >= 2 && plain.includes(ch);
    });
  }

  /**
   * 已學過的生字＝前面美洲各冊全部 ＋ 本冊當前課次（含）以前。
   * 不算 TK；若目前在 TK／自製內容，只算本冊當前課以前。
   */
  async function getLearnedCharSet(bookId, unitIndex) {
    const key = `${bookId}:${unitIndex}`;
    if (learnedCharCache && learnedCharCacheKey === key) return learnedCharCache;

    const set = new Set();
    const ui = Math.max(0, unitIndex);
    const americaBooks = BOOKS.filter((b) => b.id !== "tk");
    const curBook = getBookById(bookId) || americaBooks[0];
    const onlySelf = !curBook || curBook.id === "tk" || curBook.custom;

    if (!onlySelf) {
      const bi = americaBooks.findIndex((b) => b.id === curBook.id);
      for (let b = 0; b < bi; b += 1) {
        const units = await loadBook(americaBooks[b].id);
        for (const u of units) {
          for (const ch of u.chars) set.add(ch);
        }
      }
    }
    if (curBook) {
      const curUnits = await loadBook(curBook.id);
      const end = Math.min(ui, curUnits.length - 1);
      for (let i = 0; i <= end; i += 1) {
        for (const ch of curUnits[i].chars) set.add(ch);
      }
    }

    learnedCharCache = set;
    learnedCharCacheKey = key;
    return set;
  }

  /** 語詞裡每個漢字都屬於已學生字集合 */
  function isLearnedTerm(term, learned) {
    if (!learned || !learned.size) return false;
    const chars = extractChars(term);
    if (!chars.length) return false;
    return chars.every((ch) => learned.has(ch));
  }

  function closeVocabPanel() {
    els.vocabPanel.hidden = true;
  }

  const TERM_POOL_KEY = "wordpuzzle-term-pool";

  function persistTermPool() {
    try {
      localStorage.setItem(TERM_POOL_KEY, JSON.stringify(termPool));
      sessionStorage.setItem(TERM_POOL_KEY, JSON.stringify(termPool));
    } catch (err) {
      console.error(err);
    }
  }

  /** 從儲存重新讀取語詞庫（語詞庫分頁刪除後，遊戲頁要跟著更新） */
  function loadTermPoolFromStorage() {
    try {
      // 有寫過 localStorage（含空陣列 []）就以它為準，避免 session 舊資料蓋回
      let raw = localStorage.getItem(TERM_POOL_KEY);
      if (raw === null) raw = sessionStorage.getItem(TERM_POOL_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      termPool = Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch (e) {
      termPool = [];
    }
    return termPool;
  }

  function updateTermPoolBtn() {
    const label = `語詞庫（${termPool.length}）`;
    const empty = termPool.length === 0;
    if (els.termPoolBtn) {
      els.termPoolBtn.textContent = label;
      els.termPoolBtn.disabled = empty;
    }
    if (els.termPoolFab) {
      els.termPoolFab.textContent = label;
      els.termPoolFab.disabled = empty;
    }
  }

  function addToTermPool(term) {
    loadTermPoolFromStorage();
    if (!term || termPool.includes(term)) return false;
    termPool.push(term);
    persistTermPool();
    updateTermPoolBtn();
    return true;
  }

  function removeFromTermPool(term) {
    loadTermPoolFromStorage();
    const idx = termPool.indexOf(term);
    if (idx === -1) {
      // 也可能是 IVS／空白差異，改用去 IVS 比對
      const key = plainTermKey(term);
      const next = termPool.filter((t) => plainTermKey(t) !== key);
      if (next.length === termPool.length) return;
      termPool = next;
    } else {
      termPool.splice(idx, 1);
    }
    persistTermPool();
    updateTermPoolBtn();
  }

  function toggleTermPool(term) {
    loadTermPoolFromStorage();
    const key = plainTermKey(term);
    const exists = termPool.some((t) => plainTermKey(t) === key);
    if (exists) removeFromTermPool(term);
    else addToTermPool(term);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let termPoolWin = null;

  function openTermPoolPage() {
    // 先跟儲存同步，避免用遊戲頁舊記憶體把語詞庫剛刪掉的字又寫回去
    loadTermPoolFromStorage();
    updateTermPoolBtn();
    if (!termPool.length) return;

    const url = `term-pool.html?t=${Date.now()}`;
    // 同一個瀏覽器視窗開新分頁；具名視窗重用時靠 localStorage + 重新載入
    if (termPoolWin && !termPoolWin.closed) {
      try {
        termPoolWin.focus();
        termPoolWin.location.href = url;
        return;
      } catch (e) {
        termPoolWin = null;
      }
    }

    termPoolWin = window.open(url, "wordpuzzleTermPool");
    if (!termPoolWin) {
      window.alert("瀏覽器擋住新分頁，請允許此網站的彈出式視窗後再試。");
    }
  }

  const BLAST_TERMS_KEY = "wordpuzzle-blast-terms-v1";
  const BLAST_META_KEY = "wordpuzzle-blast-meta-v1";
  const BLAST_UNLOCK_KEY = "wordpuzzle-blast-unlocked";
  const BLAST_PASSWORD = "Jet99";
  let blastWin = null;

  function isBlastUnlocked() {
    try {
      if (localStorage.getItem(BLAST_UNLOCK_KEY) === "1") return true;
      // 舊版用 sessionStorage，遷移到本機永久記住
      if (sessionStorage.getItem(BLAST_UNLOCK_KEY) === "1") {
        localStorage.setItem(BLAST_UNLOCK_KEY, "1");
        sessionStorage.removeItem(BLAST_UNLOCK_KEY);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function syncBlastButtonsVisibility() {
    const show = isBlastUnlocked();
    if (els.homeBlastBtn) els.homeBlastBtn.hidden = !show;
    if (els.blastBtn) els.blastBtn.hidden = !show;
  }

  function tryUnlockBlast() {
    if (isBlastUnlocked()) {
      syncBlastButtonsVisibility();
      return true;
    }
    const input = window.prompt("請輸入密碼以顯示射擊遊戲");
    if (input === BLAST_PASSWORD) {
      try {
        localStorage.setItem(BLAST_UNLOCK_KEY, "1");
        sessionStorage.removeItem(BLAST_UNLOCK_KEY);
      } catch (e) {}
      syncBlastButtonsVisibility();
      setStatus("已解鎖射擊遊戲（本機會記住）");
      return true;
    }
    if (input != null && input !== "") {
      window.alert("密碼不正確");
    }
    return false;
  }

  /**
   * 本課每個生字：有淺藍（已學可組）語詞就全部納入；
   * 若該字沒有任何藍色語詞，就只用該生字本身（不是每個字都一定有語詞）。
   */
  async function collectLearnedVocabForUnit(bookId, unitIndex) {
    await loadVocabTerms();
    const units = await loadBook(bookId);
    const unit = units[unitIndex];
    if (!unit || !unit.chars?.length) return { terms: [], unitName: "" };
    const learned = await getLearnedCharSet(bookId, unitIndex);
    const seen = new Set();
    const out = [];
    for (const ch of unit.chars) {
      const blue = [];
      for (const term of findVocabForChar(ch)) {
        const key = plainTermKey(term);
        if (!key || seen.has(key)) continue;
        if (!isLearnedTerm(term, learned)) continue;
        blue.push(term);
      }
      if (blue.length) {
        for (const term of blue) {
          const key = plainTermKey(term);
          if (!key || seen.has(key)) continue;
          seen.add(key);
          out.push(term);
        }
      } else {
        // 該生字沒有藍色語詞 → 以單字本身當作題目
        const key = plainTermKey(ch);
        if (key && !seen.has(key)) {
          seen.add(key);
          out.push(ch);
        }
      }
    }
    out.sort((a, b) => a.localeCompare(b, "zh-Hant"));
    return { terms: out, unitName: unit.unit || "" };
  }

  function setBlastBusy(busy) {
    const buttons = [els.blastBtn, els.homeBlastBtn].filter(Boolean);
    for (const btn of buttons) {
      btn.disabled = !!busy;
      if (btn === els.blastBtn) {
        btn.textContent = busy ? "整理語詞…" : "語詞射擊";
      } else if (btn === els.homeBlastBtn) {
        btn.textContent = busy ? "整理語詞…" : "射擊遊戲";
      }
    }
  }

  async function openGravityBlast(opts = {}) {
    if (!isBlastUnlocked()) {
      if (!tryUnlockBlast()) return;
    }
    const sameTab = !!opts.sameTab;
    // 一律以選單上的冊／單元為準（教學中 startUnitAt 會同步更新）
    const bookId = els.bookSelect.value || teachBookId;
    const unitIndex = Number(els.unitSelect.value);
    if (!bookId) {
      window.alert("請先選擇冊別與單元。");
      return;
    }
    if (!Number.isFinite(unitIndex) || unitIndex < 0) {
      window.alert("請先選擇單元。");
      return;
    }
    setBlastBusy(true);
    try {
      const units = await loadBook(bookId);
      const { terms, unitName } = await collectLearnedVocabForUnit(bookId, unitIndex);
      if (terms.length < 2) {
        window.alert(
          "本課可玩語詞不足 2 個（藍色語詞＋無語詞的生字），無法開射擊。請換有更多生字的課次。"
        );
        return;
      }
      const book = getBookById(bookId);
      const meta = {
        bookId,
        unitIndex,
        unitName,
        bookName: (book && book.name) || bookId,
        unitCount: Array.isArray(units) ? units.length : 0,
        savedAt: Date.now(),
      };
      if (book && book.custom) {
        meta.sheetId = book.sheetId;
        meta.gid = normalizeGid(book.gid);
      }
      try {
        // localStorage 跨分頁共享；session 只作同頁備援，並先清掉以免舊課殘留
        sessionStorage.removeItem(BLAST_TERMS_KEY);
        sessionStorage.removeItem(BLAST_META_KEY);
        localStorage.setItem(BLAST_TERMS_KEY, JSON.stringify(terms));
        localStorage.setItem(BLAST_META_KEY, JSON.stringify(meta));
        sessionStorage.setItem(BLAST_TERMS_KEY, JSON.stringify(terms));
        sessionStorage.setItem(BLAST_META_KEY, JSON.stringify(meta));
      } catch (e) {
        console.warn(e);
      }
      const url = `gravity.html?book=${encodeURIComponent(bookId)}&lesson=${unitIndex + 1}&t=${Date.now()}`;
      // 通關「下一個單元」走同頁導向，避免被擋彈出視窗
      if (sameTab) {
        window.location.href = url;
        return;
      }
      // 舊分頁若已導去首頁，不要再覆寫；改開新的射擊分頁
      let reuse = false;
      if (blastWin && !blastWin.closed) {
        try {
          const path = String(blastWin.location.pathname || "");
          reuse = /gravity\.html$/i.test(path) || path.endsWith("/gravity.html");
        } catch (e) {
          reuse = false;
          blastWin = null;
        }
      }
      if (reuse) {
        try {
          blastWin.focus();
          blastWin.location.href = url;
          return;
        } catch (e) {
          blastWin = null;
        }
      }
      blastWin = window.open(url, "wordpuzzleBlast");
      if (!blastWin) {
        window.alert("瀏覽器擋住新分頁，請允許此網站的彈出式視窗後再試。");
      }
    } catch (err) {
      console.error(err);
      window.alert("整理語詞失敗，請稍後再試。");
    } finally {
      setBlastBusy(false);
    }
  }

  function syncTermPoolFromOtherTab() {
    loadTermPoolFromStorage();
    updateTermPoolBtn();
    if (!els.vocabPanel.hidden && currentChar) {
      openVocabPanel();
    }
  }

  function plainTermKey(term) {
    return String(term || "")
      .replace(/[\uFE00-\uFE0F]/g, "")
      .replace(/[\u{E0100}-\u{E01EF}]/gu, "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
  }

  function bankGvizUrl(tq) {
    const base = `https://docs.google.com/spreadsheets/d/${BANK_SHEET_ID}/gviz/tq?tqx=out:csv&gid=${BANK_GID}`;
    return tq ? `${base}&tq=${encodeURIComponent(tq)}` : base;
  }

  async function loadBankPlainSet() {
    if (bankPlainSet) return bankPlainSet;
    if (bankLoading) return bankLoading;

    bankLoading = (async () => {
      // 遊戲頁只需判斷「是否已建檔」，只讀 A 欄
      const res = await fetch(bankGvizUrl("select A"), { cache: "no-store" });
      if (!res.ok) throw new Error(`bank HTTP ${res.status}`);
      const rows = parseCsv(await res.text());
      const set = new Set();
      for (const row of rows) {
        const key = plainTermKey(row[0] || "");
        if (!key || key === "語詞") continue;
        set.add(key);
      }
      bankPlainSet = set;
      return bankPlainSet;
    })();

    try {
      return await bankLoading;
    } finally {
      bankLoading = null;
    }
  }

  function termHasBankData(term) {
    return !!(bankPlainSet && bankPlainSet.has(plainTermKey(term)));
  }

  async function renderVocabList(terms, ch) {
    els.vocabPanelSub.textContent = `含「${ch}」的語詞`;
    els.vocabList.innerHTML = "";
    if (!terms.length) {
      const empty = document.createElement("p");
      empty.className = "vocab-empty";
      empty.textContent = "找不到相關常用語詞";
      els.vocabList.appendChild(empty);
      els.vocabStatus.textContent = "0 筆";
      return;
    }

    let learned = null;
    try {
      learned = await getLearnedCharSet(teachBookId || els.bookSelect.value, teachUnitIndex);
    } catch (err) {
      console.warn("載入已學生字失敗，略過淺藍標記", err);
    }

    const ranked = [...terms].sort((a, b) => {
      const la = isLearnedTerm(a, learned) ? 0 : 1;
      const lb = isLearnedTerm(b, learned) ? 0 : 1;
      if (la !== lb) return la - lb;
      return a.localeCompare(b, "zh-Hant");
    });

    const poolSet = new Set(termPool);
    let bankCount = 0;
    let learnedCount = 0;
    ranked.forEach((term) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const inPool = poolSet.has(term);
      const hasBank = termHasBankData(term);
      const learnedOk = isLearnedTerm(term, learned);
      if (hasBank) bankCount += 1;
      if (learnedOk) learnedCount += 1;
      btn.className =
        "vocab-chip" +
        (learnedOk ? " vocab-chip--learned" : "") +
        (inPool ? " in-pool" : "") +
        (hasBank ? " has-bank" : "");
      btn.textContent = term;
      const learnedHint = learnedOk ? "已學過的字可組成 · " : "";
      btn.title = hasBank
        ? learnedHint + (inPool
          ? `已有造句 · 從語詞庫移除「${term}」`
          : `已有造句 · 加入語詞庫「${term}」`)
        : learnedHint + (inPool
          ? `從語詞庫移除「${term}」`
          : `加入語詞庫「${term}」`);
      btn.addEventListener("click", () => {
        toggleTermPool(term);
        btn.classList.toggle("in-pool", termPool.includes(term));
        const nowInPool = termPool.includes(term);
        btn.title = hasBank
          ? learnedHint + (nowInPool
            ? `已有造句 · 從語詞庫移除「${term}」`
            : `已有造句 · 加入語詞庫「${term}」`)
          : learnedHint + (nowInPool
            ? `從語詞庫移除「${term}」`
            : `加入語詞庫「${term}」`);
        els.vocabStatus.textContent =
          `共 ${terms.length} 筆 · 淺藍(已學可組) ${learnedCount} · 語詞庫 ${termPool.length} · 已造句 ${bankCount}`;
      });
      els.vocabList.appendChild(btn);
    });
    els.vocabStatus.textContent =
      `共 ${terms.length} 筆 · 淺藍(已學可組) ${learnedCount} · 語詞庫 ${termPool.length} · 已造句 ${bankCount}（點選加入）`;
  }

  async function openVocabPanel() {
    if (!currentChar) return;
    els.vocabPanel.hidden = false;
    els.vocabPanelSub.textContent = `含「${currentChar}」的語詞`;
    els.vocabStatus.textContent = "資料載入中…";
    els.vocabList.innerHTML = "";

    try {
      await Promise.all([loadVocabTerms(), loadBankPlainSet().catch(() => null)]);
      await renderVocabList(findVocabForChar(currentChar), currentChar);
    } catch (err) {
      console.error(err);
      els.vocabStatus.textContent =
        "載入失敗。請確認語詞試算表為「知道連結的任何人可檢視」。";
    }
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
        continue;
      }

      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else if (ch === "\r") {
        // ignore CR
      } else {
        cell += ch;
      }
    }

    if (cell.length || row.length) {
      row.push(cell);
      rows.push(row);
    }

    return rows;
  }

  /** 從格子文字取出可猜的漢字（去掉變體選擇符等） */
  function extractChars(raw) {
    if (!raw) return [];
    const cleaned = String(raw)
      .normalize("NFC")
      .replace(/[\uFE00-\uFE0F]/g, "")
      .replace(/[\u{E0100}-\u{E01EF}]/gu, "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "");

    return [...cleaned].filter((ch) => /\p{Script=Han}/u.test(ch));
  }

  function shuffle(arr) {
    const list = [...arr];
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function fillUnitSelect(units) {
    currentUnits = units;
    els.unitSelect.innerHTML = units.length
      ? units
          .map(
            (u, i) =>
              `<option value="${i}">${escapeHtml(u.unit)}（${escapeHtml(u.chars.join(""))} 共${u.chars.length}字）</option>`
          )
          .join("")
      : `<option value="">此冊沒有可玩的單元</option>`;
    els.unitSelect.disabled = !units.length;
    updatePreview();
  }

  function updatePreview() {
    const idx = Number(els.unitSelect.value);
    const unit = currentUnits[idx];
    if (!unit) {
      els.preview.textContent = "請選擇單元";
      els.startBtn.disabled = true;
      return;
    }
    els.preview.textContent = `本單元生字（共 ${unit.chars.length} 字）：${unit.chars.join("、")}`;
    els.startBtn.disabled = unit.chars.length === 0;
  }

  function makeJigsawEdges() {
    const hEdges = [];
    const vEdges = [];
    for (let r = 0; r < GRID - 1; r += 1) {
      hEdges[r] = [];
      for (let c = 0; c < GRID; c += 1) {
        hEdges[r][c] = Math.random() < 0.5 ? 1 : -1;
      }
    }
    for (let r = 0; r < GRID; r += 1) {
      vEdges[r] = [];
      for (let c = 0; c < GRID - 1; c += 1) {
        vEdges[r][c] = Math.random() < 0.5 ? 1 : -1;
      }
    }
    return { hEdges, vEdges };
  }

  function pieceEdgeSigns(row, col, edges) {
    return {
      top: row === 0 ? 0 : -edges.hEdges[row - 1][col],
      right: col === GRID - 1 ? 0 : edges.vEdges[row][col],
      bottom: row === GRID - 1 ? 0 : edges.hEdges[row][col],
      left: col === 0 ? 0 : -edges.vEdges[row][col - 1],
    };
  }

  function round(n) {
    return Math.round(n * 100) / 100;
  }

  /** 順時針畫出拼圖輪廓；knop +1=向外凸、 -1=向內凹 */
  function buildJigsawPath(size, signs, tabRatio = TAB_RATIO) {
    const tab = size * tabRatio;
    const parts = [];
    let x = 0;
    let y = 0;
    parts.push(`M ${round(x)} ${round(y)}`);

    function drawSide(knop, angleDeg) {
      const rad = (angleDeg * Math.PI) / 180;
      const ax = Math.cos(rad);
      const ay = Math.sin(rad);
      // 順時針外輪廓：行進方向左側 = 向外
      const ox = Math.sin(rad);
      const oy = -Math.cos(rad);

      if (knop === 0) {
        x += size * ax;
        y += size * ay;
        parts.push(`L ${round(x)} ${round(y)}`);
        return;
      }

      const startX = x;
      const startY = y;
      const p = (u, out) => {
        const px = startX + size * u * ax + tab * knop * out * ox;
        const py = startY + size * u * ay + tab * knop * out * oy;
        return `${round(px)} ${round(py)}`;
      };

      parts.push(`L ${p(0.34, 0)}`);
      parts.push(`C ${p(0.37, 0)} ${p(0.4, 0.85)} ${p(0.43, 1)}`);
      parts.push(`C ${p(0.47, 1.18)} ${p(0.53, 1.18)} ${p(0.57, 1)}`);
      parts.push(`C ${p(0.6, 0.85)} ${p(0.63, 0)} ${p(0.66, 0)}`);
      x = startX + size * ax;
      y = startY + size * ay;
      parts.push(`L ${round(x)} ${round(y)}`);
    }

    drawSide(signs.top, 0);
    drawSide(signs.right, 90);
    drawSide(signs.bottom, 180);
    drawSide(signs.left, 270);
    parts.push("Z");
    return parts.join(" ");
  }

  function buildTiles() {
    els.tiles.innerHTML = "";
    const colors = shuffle(TILE_COLORS);
    const edges = makeJigsawEdges();
    const size = 100;
    const pad = size * TAB_RATIO;
    const view = size + pad * 2;

    for (let i = 0; i < GRID * GRID; i += 1) {
      const row = Math.floor(i / GRID);
      const col = i % GRID;
      const signs = pieceEdgeSigns(row, col, edges);
      const d = buildJigsawPath(size, signs);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile";
      btn.dataset.index = String(i);
      btn.style.setProperty("--r", String(row));
      btn.style.setProperty("--c", String(col));
      btn.style.zIndex = String(row * GRID + col + 1);
      btn.setAttribute("aria-label", `拼圖第 ${i + 1} 片`);

      const stroke =
        colors[i] === "#FFFFFF" || colors[i] === "#FFFF00" || colors[i] === "#00FF00"
          ? "rgba(0,0,0,0.28)"
          : "rgba(0,0,0,0.2)";

      btn.innerHTML = `
        <svg viewBox="${-pad} ${-pad} ${view} ${view}" aria-hidden="true">
          <path d="${d}" fill="${colors[i]}" stroke="${stroke}" stroke-width="1.2" vector-effect="non-scaling-stroke" />
        </svg>
      `;

      btn.addEventListener("click", () => {
        if (btn.classList.contains("gone")) return;
        btn.classList.add("gone");
        updateHint();
      });

      els.tiles.appendChild(btn);
    }
  }

  function updateHint() {
    const left = els.tiles.querySelectorAll(".tile:not(.gone)").length;
    if (left === 0) {
      els.hint.textContent = "全部揭開了！猜猜看這是什麼字？";
    } else if (left === 16) {
      els.hint.textContent = "點選彩色拼圖，露出底下的字";
    } else {
      els.hint.textContent = `還剩 ${left} 片遮住 · 猜得出來了嗎？`;
    }
  }

  function showChar(char) {
    stopAutoReveal();
    currentChar = char;
    const base = els.charLayer.querySelector(".char-base");
    const radical = els.charLayer.querySelector(".char-radical");
    if (base) base.textContent = char;
    if (radical) radical.textContent = char;
    els.answerToast.hidden = true;
    els.board.style.animation = "none";
    // restart board animation
    void els.board.offsetWidth;
    els.board.style.animation = "";
    buildTiles();
    updateHint();
    els.teachProgress.textContent = `${index + 1} / ${queue.length}`;
    const atEnd = index + 1 >= queue.length;
    if (els.autoNextBtn) {
      els.autoNextBtn.textContent = atEnd ? "自動完成" : "自動下一字";
    }
    if (els.manualNextBtn) {
      els.manualNextBtn.textContent = atEnd ? "手動完成" : "手動下一字";
    }
    if (!els.vocabPanel.hidden) {
      openVocabPanel();
    }
  }

  async function startUnitAt(unitIndex, { requestFs = false } = {}) {
    const unit = currentUnits[unitIndex];
    if (!unit) return;

    els.unitSelect.value = String(unitIndex);
    updatePreview();
    syncBookQuery(els.bookSelect.value, unitIndex + 1);

    teachBookId = els.bookSelect.value || "";
    teachUnitIndex = unitIndex;
    learnedCharCache = null;
    learnedCharCacheKey = "";
    clearMenuQueryFlag();

    queue = shuffle(unit.chars);
    index = 0;
    nextBusy = false;

    els.teachUnit.textContent = unit.unit;
    els.doneOverlay.hidden = true;
    stopConfetti();
    stopAutoReveal();
    els.setup.hidden = true;
    els.teach.hidden = false;
    if (els.fabStack) els.fabStack.hidden = false;
    if (els.vocabBtn) els.vocabBtn.hidden = false;
    closeVocabPanel();

    showChar(queue[index]);

    if (requestFs) {
      try {
        if (!document.fullscreenElement && els.teach.requestFullscreen) {
          await els.teach.requestFullscreen();
        }
      } catch {
        // 瀏覽器可能阻擋全螢幕；仍可正常教學
      }
    }
    updateFullscreenBtn();
  }

  async function enterTeach() {
    await startUnitAt(Number(els.unitSelect.value), { requestFs: true });
  }

  function updateCelebrateActions() {
    const idx = Number(els.unitSelect.value);
    els.prevUnitBtn.disabled = idx <= 0;
    els.nextUnitBtn.disabled = idx >= currentUnits.length - 1;
    updateTermPoolBtn();
  }

  function celebrateComplete() {
    closeVocabPanel();
    updateCelebrateActions();
    els.doneOverlay.hidden = false;
    startConfetti(3200);
    nextBusy = false;
  }

  async function leaveFullscreen() {
    if (!document.fullscreenElement) return;
    try {
      await document.exitFullscreen();
    } catch {
      // ignore
    }
  }

  function updateFullscreenBtn() {
    if (!els.exitBtn) return;
    const on = !!document.fullscreenElement;
    els.exitBtn.textContent = on ? "退出全螢幕" : "進入全螢幕";
    els.exitBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (els.teach?.requestFullscreen) {
        await els.teach.requestFullscreen();
      }
    } catch {
      // 瀏覽器可能阻擋全螢幕
    }
    updateFullscreenBtn();
  }

  async function exitTeach() {
    stopAutoReveal();
    stopConfetti();
    els.teach.hidden = true;
    els.setup.hidden = false;
    els.doneOverlay.hidden = true;
    els.answerToast.hidden = true;
    els.vocabBtn.hidden = true;
    if (els.fabStack) els.fabStack.hidden = true;
    closeVocabPanel();
    nextBusy = false;
    // 回選單時固定顯示剛教的冊／單元
    const bookId = teachBookId || els.bookSelect.value;
    const unitIdx = Number.isFinite(teachUnitIndex) ? teachUnitIndex : Number(els.unitSelect.value);
    if (bookId && els.bookSelect.value !== bookId) {
      els.bookSelect.value = bookId;
    }
    if (currentUnits.length && Number.isFinite(unitIdx) && unitIdx >= 0) {
      els.unitSelect.value = String(Math.min(unitIdx, currentUnits.length - 1));
      updatePreview();
      syncBookQuery(bookId, unitIdx + 1);
      const unit = currentUnits[Number(els.unitSelect.value)];
      if (unit) setStatus(`目前單元：${unit.unit}`);
    }
    await leaveFullscreen();
  }

  function playCorrect() {
    return new Promise((resolve) => {
      let settled = false;
      let fallbackTimer = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
        correctAudio.removeEventListener("ended", finish);
        correctAudio.removeEventListener("error", finish);
        resolve();
      };

      try {
        correctAudio.pause();
        correctAudio.currentTime = 0;
        correctAudio.addEventListener("ended", finish);
        correctAudio.addEventListener("error", finish);

        const armFallback = () => {
          const ms = Number.isFinite(correctAudio.duration) && correctAudio.duration > 0
            ? Math.ceil(correctAudio.duration * 1000) + 50
            : 2400;
          fallbackTimer = setTimeout(finish, ms);
        };

        if (correctAudio.readyState >= 1) armFallback();
        else correctAudio.addEventListener("loadedmetadata", armFallback, { once: true });

        const p = correctAudio.play();
        if (p && typeof p.then === "function") {
          p.catch(() => finish());
        }
      } catch {
        finish();
      }
    });
  }

  function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * @param {{ autoRevealNext?: boolean }} [opts]
   * autoRevealNext：換下一字後是否自動依序揭開（自動下一字＝true，手動下一字＝false）
   */
  async function handleNextOrFinish(opts = {}) {
    const autoRevealNext = opts.autoRevealNext !== false;
    if (nextBusy || els.teach.hidden) return;
    nextBusy = true;
    stopAutoReveal();

    try {
      // 先揭開剩餘拼圖，同時播音效，再等 2 秒換下一字／完成
      revealAll();
      playCorrect();
      await waitMs(2000);

      if (els.teach.hidden) return; // 等待期間可能已離開教學

      if (index + 1 >= queue.length) {
        celebrateComplete();
      } else {
        index += 1;
        showChar(queue[index]);
        if (autoRevealNext) autoRevealSequential();
      }
    } finally {
      nextBusy = false;
    }
  }

  function setAutoRevealUi(running) {
    if (els.stopAutoBtn) els.stopAutoBtn.hidden = !running;
    if (els.autoRevealBtn) els.autoRevealBtn.disabled = !!running;
  }

  function stopAutoReveal() {
    if (autoRevealTimer) {
      clearTimeout(autoRevealTimer);
      autoRevealTimer = null;
    }
    setAutoRevealUi(false);
  }

  function removeTileByIndex(i) {
    const tile = els.tiles.querySelector(`.tile[data-index="${i}"]`);
    if (tile && !tile.classList.contains("gone")) {
      tile.classList.add("gone");
      updateHint();
    }
  }

  /** 速度 1(慢)～10(快) → 間隔毫秒；預設 4 = 1680ms */
  const REVEAL_DELAYS = [0, 3600, 2800, 2200, 1680, 1400, 1100, 900, 700, 520, 350];

  function getRevealDelay() {
    const level = Number(els.revealSpeed?.value) || 4;
    return REVEAL_DELAYS[Math.min(10, Math.max(1, level))] || 1680;
  }

  function autoRevealSequential() {
    if (autoRevealTimer) {
      clearTimeout(autoRevealTimer);
      autoRevealTimer = null;
    }
    const pending = AUTO_REVEAL_ORDER.filter((i) => {
      const tile = els.tiles.querySelector(`.tile[data-index="${i}"]`);
      return tile && !tile.classList.contains("gone");
    });
    if (!pending.length) {
      setAutoRevealUi(false);
      return;
    }

    let step = 0;
    setAutoRevealUi(true);
    const tick = () => {
      if (step >= pending.length) {
        autoRevealTimer = null;
        setAutoRevealUi(false);
        return;
      }
      removeTileByIndex(pending[step]);
      step += 1;
      autoRevealTimer = setTimeout(tick, getRevealDelay());
    };
    tick();
  }

  function revealAll() {
    stopAutoReveal();
    els.tiles.querySelectorAll(".tile").forEach((tile) => {
      tile.classList.add("gone");
    });
    updateHint();
  }

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
    const ctx = els.confettiCanvas?.getContext?.("2d");
    if (ctx && els.confettiCanvas) {
      ctx.clearRect(0, 0, els.confettiCanvas.width, els.confettiCanvas.height);
    }
  }

  function startConfetti(durationMs = 2800) {
    const canvas = els.confettiCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const colors = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#E0218A", "#FF5F1F", "#00FFFF", "#C6A68F"];
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    const pieces = Array.from({ length: 160 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height * -0.4,
      w: 6 + Math.random() * 8,
      h: 8 + Math.random() * 12,
      vx: -3 + Math.random() * 6,
      vy: 2 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: -0.2 + Math.random() * 0.4,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const start = performance.now();
    const frame = (now) => {
      const t = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (t < durationMs) {
        confettiRaf = requestAnimationFrame(frame);
      } else {
        confettiRaf = null;
      }
    };
    confettiRaf = requestAnimationFrame(frame);
  }

  function initCustomSheetDialog() {
    const dialog = document.getElementById("custom-sheet-dialog");
    const openBtn = els.customSheetBtn;
    const closeBtn = document.getElementById("custom-sheet-dialog-close");
    const backdrop = document.getElementById("custom-sheet-dialog-backdrop");
    const pasteEl = document.getElementById("custom-sheet-url");
    const nameEl = document.getElementById("custom-sheet-name");
    const lessonEl = document.getElementById("custom-sheet-lesson");
    const genBtn = document.getElementById("custom-sheet-gen-btn");
    const addBtn = document.getElementById("custom-sheet-add-btn");
    const errEl = document.getElementById("custom-sheet-err");
    const resultBox = document.getElementById("custom-sheet-result");
    const outEl = document.getElementById("custom-sheet-output");
    const copyBtn = document.getElementById("custom-sheet-copy-btn");
    const openLinkBtn = document.getElementById("custom-sheet-open-btn");
    if (!dialog || !openBtn) return;

    function showDialog(show) {
      if (show) {
        dialog.classList.remove("hidden");
        document.body.style.overflow = "hidden";
        if (pasteEl) pasteEl.focus();
      } else {
        dialog.classList.add("hidden");
        document.body.style.overflow = "";
      }
    }

    function showErr(msg) {
      if (!errEl) return;
      errEl.hidden = !msg;
      errEl.textContent = msg || "";
      if (msg && resultBox) resultBox.classList.remove("show");
    }

    function parsePaste() {
      const raw = (pasteEl && pasteEl.value) || "";
      if (!raw.trim()) {
        showErr("請貼上試算表網址。");
        return null;
      }
      const sid = extractSheetIdFromPaste(raw);
      if (!sid) {
        showErr("無法辨識試算表。請貼上 Google 試算表連結（網址中需有 /spreadsheets/d/…）。");
        return null;
      }
      const gidParsed = extractGidFromUrl(raw) || "0";
      let lessonNum = parseInt(lessonEl && lessonEl.value ? lessonEl.value : "1", 10);
      if (isNaN(lessonNum) || lessonNum < 1) lessonNum = 1;
      const title = ((nameEl && nameEl.value) || "").trim();
      return {
        sid,
        gidParsed,
        lessonNum,
        title,
        shareUrl: buildCustomShareUrl(sid, gidParsed, lessonNum),
      };
    }

    openBtn.addEventListener("click", () => {
      showErr("");
      if (resultBox) resultBox.classList.remove("show");
      showDialog(true);
    });
    closeBtn && closeBtn.addEventListener("click", () => showDialog(false));
    backdrop && backdrop.addEventListener("click", () => showDialog(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && dialog && !dialog.classList.contains("hidden")) {
        showDialog(false);
      }
    });

    genBtn &&
      genBtn.addEventListener("click", () => {
        showErr("");
        const parsed = parsePaste();
        if (!parsed) return;
        if (outEl) outEl.value = parsed.shareUrl;
        if (resultBox) resultBox.classList.add("show");
      });

    addBtn &&
      addBtn.addEventListener("click", async () => {
        showErr("");
        const parsed = parsePaste();
        if (!parsed) return;
        if (!parsed.title) {
          showErr("請輸入新冊別名稱，方便在選單辨識。");
          if (nameEl) nameEl.focus();
          return;
        }
        if (outEl) outEl.value = parsed.shareUrl;
        if (resultBox) resultBox.classList.add("show");
        const bookId = upsertAddedSheet(parsed.sid, parsed.gidParsed, parsed.title);
        fillBookSelect(bookId);
        showDialog(false);
        if (window.history && window.history.replaceState) {
          try {
            const u = new URL(parsed.shareUrl);
            window.history.replaceState({}, "", u.pathname + u.search + u.hash);
          } catch (e) {}
        }
        els.bookSelect.value = bookId;
        await refreshCurrentBook();
        if (parsed.lessonNum >= 1 && currentUnits.length) {
          const idx = Math.min(parsed.lessonNum - 1, currentUnits.length - 1);
          els.unitSelect.value = String(idx);
          updatePreview();
          syncBookQuery(bookId, parsed.lessonNum);
        }
        setStatus(`已加入選單：${parsed.title}`);
      });

    copyBtn &&
      copyBtn.addEventListener("click", async () => {
        const text = (outEl && outEl.value) || "";
        if (!text) return;
        const ok = await copyText(text);
        if (ok) {
          const label = copyBtn.textContent;
          copyBtn.textContent = "已複製";
          setTimeout(() => {
            copyBtn.textContent = label;
          }, 1500);
        }
      });

    openLinkBtn &&
      openLinkBtn.addEventListener("click", () => {
        const text = (outEl && outEl.value) || "";
        if (text) window.location.href = text;
      });
  }

  function bindEvents() {
    els.bookSelect.addEventListener("change", refreshCurrentBook);
    els.unitSelect.addEventListener("change", () => {
      updatePreview();
      const idx = Number(els.unitSelect.value);
      if (Number.isFinite(idx) && idx >= 0) {
        syncBookQuery(els.bookSelect.value, idx + 1);
      }
    });
    els.startBtn.addEventListener("click", enterTeach);
    els.reloadBtn.addEventListener("click", async () => {
      Object.keys(cache).forEach((k) => delete cache[k]);
      learnedCharCache = null;
      learnedCharCacheKey = "";
      vocabTerms = null;
      await refreshCurrentBook();
    });
    // 語詞庫分頁按 × 刪除後，同步遊戲頁計數／標記
    window.addEventListener("storage", (e) => {
      if (e.key === TERM_POOL_KEY) syncTermPoolFromOtherTab();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncTermPoolFromOtherTab();
    });
    window.addEventListener("focus", syncTermPoolFromOtherTab);
    els.revealBtn.addEventListener("click", revealAll);
    els.autoRevealBtn.addEventListener("click", autoRevealSequential);
    if (els.stopAutoBtn) {
      els.stopAutoBtn.addEventListener("click", stopAutoReveal);
    }
    if (els.autoNextBtn) {
      els.autoNextBtn.addEventListener("click", () => {
        handleNextOrFinish({ autoRevealNext: true });
      });
    }
    if (els.manualNextBtn) {
      els.manualNextBtn.addEventListener("click", () => {
        handleNextOrFinish({ autoRevealNext: false });
      });
    }
    els.menuBtn.addEventListener("click", exitTeach);
    els.exitBtn.addEventListener("click", toggleFullscreen);
    els.prevUnitBtn.addEventListener("click", () => {
      const idx = Number(els.unitSelect.value);
      if (idx > 0) startUnitAt(idx - 1);
    });
    els.replayUnitBtn.addEventListener("click", () => {
      startUnitAt(Number(els.unitSelect.value));
    });
    els.nextUnitBtn.addEventListener("click", () => {
      const idx = Number(els.unitSelect.value);
      if (idx < currentUnits.length - 1) startUnitAt(idx + 1);
    });
    els.doneMenuBtn.addEventListener("click", exitTeach);
    els.termPoolBtn.addEventListener("click", openTermPoolPage);
    if (els.termPoolFab) {
      els.termPoolFab.addEventListener("click", openTermPoolPage);
    }
    if (els.blastBtn) {
      els.blastBtn.addEventListener("click", () => {
        openGravityBlast();
      });
    }
    if (els.homeBlastBtn) {
      els.homeBlastBtn.addEventListener("click", () => {
        openGravityBlast();
      });
    }
    const brandMark = document.getElementById("brand-mark");
    if (brandMark) {
      brandMark.addEventListener("dblclick", (e) => {
        e.preventDefault();
        tryUnlockBlast();
      });
    }
    if (els.teachUnit) {
      els.teachUnit.addEventListener("dblclick", (e) => {
        e.preventDefault();
        tryUnlockBlast();
      });
      els.teachUnit.title = (els.teachUnit.title || "") + "（連點兩下可解鎖射擊）";
    }
    els.vocabBtn.addEventListener("click", () => {
      if (els.vocabPanel.hidden) openVocabPanel();
      else closeVocabPanel();
    });
    els.vocabCloseBtn.addEventListener("click", closeVocabPanel);

    document.addEventListener("fullscreenchange", () => {
      updateFullscreenBtn();
      if (!document.fullscreenElement && !els.teach.hidden) {
        // 使用者按 Esc 離開全螢幕時，仍留在教學畫面
      }
    });

    document.addEventListener("keydown", (e) => {
      if (els.teach.hidden) return;
      if (e.key === " " || e.key === "Enter") {
        // 空白鍵揭開一片隨機未開的拼圖，方便老師遙控
        if (e.target.closest("button, select, input, textarea")) return;
        e.preventDefault();
        const remaining = [...els.tiles.querySelectorAll(".tile:not(.gone)")];
        if (remaining.length) {
          const pick = remaining[Math.floor(Math.random() * remaining.length)];
          pick.click();
        }
      } else if (e.key === "n" || e.key === "N" || e.key === "ArrowRight") {
        handleNextOrFinish({ autoRevealNext: true });
      } else if (e.key === "m" || e.key === "M") {
        handleNextOrFinish({ autoRevealNext: false });
      } else if (e.key === "a" || e.key === "A") {
        autoRevealSequential();
      } else if (e.key === "r" || e.key === "R") {
        revealAll();
      }
    });
  }

  async function init() {
    bindEvents();
    initCustomSheetDialog();
    updateTermPoolBtn();
    syncBlastButtonsVisibility();
    const fromQuery = getBookIdFromQuery();
    fillBookSelect(fromQuery);
    await refreshCurrentBook();

    const lesson = getLessonFromQuery();
    const stayOnMenu = getStayOnMenuFromQuery();
    const autoBlast = getAutoBlastFromQuery();
    if (lesson >= 1 && currentUnits.length) {
      const idx = selectUnitFromLesson(lesson);
      syncBookQuery(els.bookSelect.value, lesson);
      if (autoBlast && isBlastUnlocked()) {
        clearBlastQueryFlag();
        const unit = currentUnits[idx];
        if (unit) {
          setStatus(`準備射擊：${els.bookSelect.selectedOptions[0]?.textContent || ""} · ${unit.unit}`);
        }
        await openGravityBlast({ sameTab: true });
      } else if (autoBlast && !isBlastUnlocked()) {
        clearBlastQueryFlag();
        const unit = currentUnits[idx];
        if (unit) {
          setStatus(`已選單元（${unit.unit}）。解鎖射擊後再進入。`);
        }
      } else if (stayOnMenu) {
        // 從射擊回來：留在首頁選單，冊別／單元已選好
        const unit = currentUnits[idx];
        if (unit) {
          setStatus(`已回到選單（${els.bookSelect.selectedOptions[0]?.textContent || ""} · ${unit.unit}）`);
        }
      } else {
        // ?book=book1&lesson=1 → 直接進入該課教學
        await startUnitAt(idx, { requestFs: false });
      }
    }
  }

  init();
})();
