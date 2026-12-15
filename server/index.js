import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { query, sql } from "./db.js";

const app = express();

app.use(cors());
app.use(express.json());

// ===============================
// ✅ Serve React (Vite) build: client/dist
// ===============================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// חשוב: Express יגיש את קבצי ה-frontend (HTML/CSS/JS) מתוך dist
app.use(express.static(path.join(__dirname, "..", "client", "dist")));

// ✅ Force UTF-8 for JSON responses (Hebrew safe)
// ⚠️ רק ל-API, כדי לא לשבור את ה-HTML/CSS/JS של ה-frontend
app.use("/api", (req, res, next) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  next();
});

// ===============================
// ✅ Shkila WebService (Gross Weight) - ON DEMAND
// ===============================

const SHKILA_ASMX_URL = process.env.SHKILA_ASMX_URL;
const SCALE_IP = process.env.SCALE_IP;

// ===== fallback constant (לא משתמשים בו לשמירה/submit) =====
const MOCK_GROSS_WEIGHT = 560;

// נשמר כאן המשקל האחרון שנשקל (ברירת מחדל: 560 עד שקילה אמיתית)
let CURRENT_GROSS_WEIGHT = MOCK_GROSS_WEIGHT;
// האם כבר הייתה שקילה אמיתית (כדי לא לשמור 560 בטעות)
let HAS_REAL_WEIGH = false;

// חילוץ הערך מתוך <string ...>33,U</string>
function extractStringValue(xmlText) {
  const m = String(xmlText).match(/<string[^>]*>(.*?)<\/string>/s);
  return m ? m[1].trim() : "";
}

// לוקח רק את המספר לפני הפסיק ומתעלם מהאות
function parseWeightOnly(raw) {
  // raw example: "33,U" / "12,S" / "33.4,U" / "82"
  const beforeComma = String(raw).split(",")[0].trim();
  const w = Number(beforeComma);
  return Number.isFinite(w) ? w : null;
}

// ✅ קריאה ל-ASMX כמו Invoke (HTTP POST form-urlencoded)
async function callAsmx(methodName, ip) {
  if (!SHKILA_ASMX_URL || !ip) {
    throw new Error("Missing weighing service configuration");
  }

  const url = `${SHKILA_ASMX_URL}/${methodName}`;

  const controller = new AbortController();
  const timeoutMs = 5000;
  const t = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      },
      body: new URLSearchParams({ ip }).toString(),
      signal: controller.signal,
    });

    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } finally {
    clearTimeout(t);
  }
}

async function getWeightFromIP(ip) {
  const r = await callAsmx("GetWeightFromIP", ip);
  const raw = extractStringValue(r.text); // יכול להיות ריק אם זה stacktrace
  const weight = parseWeightOnly(raw); // מספר או null
  return { ...r, raw, weight };
}

async function zeroWeightFromIP(ip) {
  const r = await callAsmx("ZeroWeightFromIP", ip);
  const raw = extractStringValue(r.text); // כאן ראינו שזה מחזיר הודעת שגיאה תקינה
  return { ...r, raw };
}

// ✅ endpoint: שקילה לפי דרישה
app.get("/api/weigh", async (req, res) => {
  try {
      const w = await getWeightFromIP(SCALE_IP);

      // ✅ TEST MODE: return constant mock weight (no scale call)
      const MOCK_MODE = String(process.env.MOCK_MODE || "0") === "1";
      const MOCK_GROSS_WEIGHT_ENV = Number(process.env.MOCK_GROSS_WEIGHT || 560);

      if (MOCK_MODE) {
          const rounded = Math.round(MOCK_GROSS_WEIGHT_ENV * 10) / 10;
          CURRENT_GROSS_WEIGHT = rounded;
          HAS_REAL_WEIGH = true; // כדי שתוכל גם לעשות submit בבדיקות
          return res.json({ ok: true, grossWeight: rounded, raw: "MOCK" });
      }

    // ✅ הצלחה אמיתית: קיבלנו מספר
    if (w.ok && w.weight !== null) {
      const rounded = Math.round(w.weight * 10) / 10;

      CURRENT_GROSS_WEIGHT = rounded;
      HAS_REAL_WEIGH = true;

      return res.json({
        ok: true,
        grossWeight: rounded,
        raw: w.raw,
      });
    }

    // ❌ לא הצליח (500 / או raw לא מספרי)
    // נביא הודעת מצב מ-ZeroWeightFromIP כדי להבין "אין תקשורת"
    const z = await zeroWeightFromIP(SCALE_IP);

    return res.status(503).json({
      ok: false,
      error: "NO_CONNECTION",
      message: z.raw || "No connection to scale",
      debug: {
        getWeightStatus: w.status,
        zeroStatus: z.status,
      },
    });
  } catch (err) {
    const msg =
      err?.name === "AbortError" ? "WEIGH_TIMEOUT" : err?.message || "WEIGH_FAILED";

    console.error("❌ /api/weigh error:", err);
    return res.status(503).json({ ok: false, error: msg });
  }
});

// ===== Gross weight (last known) =====
app.get("/api/gross", (req, res) => {
  res.json({
    grossWeight: CURRENT_GROSS_WEIGHT,
    hasRealWeigh: HAS_REAL_WEIGH,
  });
});

// ===== Load config from SQL =====
app.get("/api/config", async (req, res) => {
  try {
    const tares = await query(`
      SELECT
        LTRIM(RTRIM(TareId))   AS tareId,
        LTRIM(RTRIM(TareName)) AS tareName,
        TRY_CONVERT(int, LTRIM(RTRIM(TareWeight))) AS tareWeight
      FROM dbo.Tares
      ORDER BY LTRIM(RTRIM(TareId));
    `);

    const groups = await query(`
      SELECT
        LTRIM(RTRIM(GroupId))   AS groupId,
        LTRIM(RTRIM(GroupName)) AS groupName
      FROM dbo.Groups
      ORDER BY LTRIM(RTRIM(GroupId));
    `);

    const wasteRows = await query(`
      SELECT
        LTRIM(RTRIM(GroupId))   AS groupId,
        LTRIM(RTRIM(ScrapCode)) AS scrapCode,
        LTRIM(RTRIM(ScrapName)) AS scrapName
      FROM dbo.Waste_BY_Group
      ORDER BY LTRIM(RTRIM(GroupId)), LTRIM(RTRIM(ScrapCode));
    `);

    const scrapByGroup = {};
    for (const row of wasteRows) {
      if (!scrapByGroup[row.groupId]) scrapByGroup[row.groupId] = [];
      scrapByGroup[row.groupId].push({
        scrapCode: row.scrapCode,
        scrapName: row.scrapName,
      });
    }

    console.log("CONFIG COUNTS:", {
      tares: tares.length,
      groups: groups.length,
      wasteRows: wasteRows.length,
    });

    res.json({ tares, groups, scrapByGroup });
  } catch (err) {
    console.error("CONFIG ERROR:", err);
    res.status(500).json({ error: "Failed to load config from SQL" });
  }
});

// ===== Submit (validations against SQL) =====
app.post("/api/submit", async (req, res) => {
  try {
    const { tareId, groupId, scrapCode, destination } = req.body || {};

    if (!tareId || !groupId || !scrapCode || !destination) {
      return res.status(400).json({ error: "MISSING_FIELDS" });
    }

    if (!["RECYCLE", "GRIND"].includes(destination)) {
      return res.status(400).json({ error: "INVALID_DESTINATION" });
    }

    // ✅ חייבת להיות שקילה אמיתית לפני submit (כדי לא לשמור 560)
    if (!HAS_REAL_WEIGH) {
      return res.status(400).json({ error: "NEED_WEIGH_FIRST" });
    }

    // ✅ Validate tare
    const tareRows = await query(
      `
      SELECT
        LTRIM(RTRIM(TareId)) AS tareId,
        TRY_CONVERT(int, LTRIM(RTRIM(TareWeight))) AS tareWeight
      FROM dbo.Tares
      WHERE LTRIM(RTRIM(TareId)) = @tareId;
      `,
      {
        tareId: { type: sql.VarChar, value: String(tareId) },
      }
    );

    if (tareRows.length === 0) return res.status(400).json({ error: "INVALID_TARE" });

    const tareWeight = Number.isFinite(tareRows[0].tareWeight) ? tareRows[0].tareWeight : 0;

    // ✅ Validate group
    const groupRows = await query(
      `
      SELECT LTRIM(RTRIM(GroupId)) AS groupId
      FROM dbo.Groups
      WHERE LTRIM(RTRIM(GroupId)) = @groupId;
      `,
      {
        groupId: { type: sql.VarChar, value: String(groupId) },
      }
    );

    if (groupRows.length === 0) return res.status(400).json({ error: "INVALID_GROUP" });

    // ✅ Validate scrap belongs to group
    const scrapRows = await query(
      `
      SELECT
        LTRIM(RTRIM(GroupId)) AS groupId,
        LTRIM(RTRIM(ScrapCode)) AS scrapCode
      FROM dbo.Waste_BY_Group
      WHERE LTRIM(RTRIM(GroupId)) = @groupId
        AND LTRIM(RTRIM(ScrapCode)) = @scrapCode;
      `,
      {
        groupId: { type: sql.VarChar, value: String(groupId) },
        scrapCode: { type: sql.VarChar, value: String(scrapCode) },
      }
    );

    if (scrapRows.length === 0) return res.status(400).json({ error: "INVALID_SCRAP" });

    const grossToUse = Number(CURRENT_GROSS_WEIGHT);
    const netWeightNumber = grossToUse - tareWeight;

    if (netWeightNumber < 0) return res.status(400).json({ error: "NEGATIVE_NET" });

    const netWeightToSave = Number(netWeightNumber.toFixed(1));

    // ✅ להביא ScrapName מה-DB
    const scrapNameRows = await query(
      `
      SELECT TOP 1
        LTRIM(RTRIM(ScrapName)) AS scrapName
      FROM dbo.Waste_BY_Group
      WHERE LTRIM(RTRIM(GroupId)) = @groupId
        AND LTRIM(RTRIM(ScrapCode)) = @scrapCode;
      `,
      {
        groupId: { type: sql.VarChar, value: String(groupId) },
        scrapCode: { type: sql.VarChar, value: String(scrapCode) },
      }
    );

    if (scrapNameRows.length === 0) return res.status(400).json({ error: "INVALID_SCRAP" });

    const scrapName = scrapNameRows[0].scrapName;

    await query(
      `
      INSERT INTO dbo.WeighingLog (NetWeight, ScrapCode, ScrapName, Destination)
      VALUES (@netWeight, @scrapCode, @scrapName, @destination);
      `,
      {
        netWeight: { type: sql.Decimal(10, 1), value: netWeightToSave },
        scrapCode: { type: sql.NVarChar(50), value: String(scrapCode) },
        scrapName: { type: sql.NVarChar(200), value: String(scrapName) },
        destination: { type: sql.NVarChar(20), value: String(destination) },
      }
    );

    res.json({ ok: true, netWeight: netWeightNumber, grossWeight: grossToUse });
  } catch (err) {
    console.error("SUBMIT ERROR:", err);
    res.status(500).json({ error: "SUBMIT_FAILED" });
  }
});

// ===============================
// ✅ Fallback: React Router support
// (חייב להיות ממש בסוף, אחרי ה-API)
// ===============================
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "client", "dist", "index.html"));
});

// ✅ Listen on all network interfaces (so other PCs can access)
app.listen(4000, "0.0.0.0", () => {
  console.log("Server running on: http://0.0.0.0:4000");
});