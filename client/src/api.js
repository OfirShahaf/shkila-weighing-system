const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";

// אותו Mock שיש לך בשרת – משמש כ-Fallback אם fetch נכשל
const MOCK_CONFIG = {
  tares: [
    { tareId: "00", tareName: "ללא טרה", tareWeight: 0 },
    { tareId: "01", tareName: "מיכל לדוגמה", tareWeight: 100 },
    { tareId: "02", tareName: "משטח לדוגמה", tareWeight: 50 },
  ],
  groups: [
    { groupId: "01", groupName: "קבוצה א" },
    { groupId: "02", groupName: "קבוצה ב" },
  ],
  scrapByGroup: {
    "01": [
      { scrapCode: "A1", scrapName: "מקור לדוגמה 1" },
      { scrapCode: "A2", scrapName: "מקור לדוגמה 2" },
    ],
    "02": [
      { scrapCode: "B1", scrapName: "מקור לדוגמה 1" },
      { scrapCode: "B2", scrapName: "מקור לדוגמה 2" },
    ],
  },
};

async function safeFetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP_${res.status}`);
  return await res.json();
}

/**
 * ✅ weigh: לא זורק על 503/500 כדי שנוכל להציג הודעה מסודרת במסך
 * תמיד מנסה להחזיר את ה-JSON מהשרת:
 * { ok: true, grossWeight, raw } או { ok: false, error, message }
 */
export async function weigh() {
  const res = await fetch(`${API_BASE}/api/weigh`);

  // תמיד ננסה לקרוא JSON
  let data = null;
  try {
    data = await res.json();
  } catch {
    // אין JSON
  }

  // אם יש JSON — נחזיר אותו גם אם status לא 200
  if (data) return data;

  // אם אין JSON בכלל — נזרוק שגיאה רגילה
  throw new Error(`HTTP_${res.status}`);
}

export async function getGross() {
  try {
    const data = await safeFetchJson(`${API_BASE}/api/gross`);
    return data; // { grossWeight: number, hasRealWeigh?: boolean }
  } catch {
    return { grossWeight: 560 };
  }
}

export async function getConfig() {
  try {
    const data = await safeFetchJson(`${API_BASE}/api/config`);
    if (data && data.tares && data.groups && data.scrapByGroup) return data;
    return MOCK_CONFIG;
  } catch {
    return MOCK_CONFIG;
  }
}

export async function submit(payload) {
  const res = await fetch(`${API_BASE}/api/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let msg = "SUBMIT_FAILED";
    try {
      const j = await res.json();
      msg = j?.error || msg;
    // eslint-disable-next-line no-empty
    } catch {}
    throw new Error(msg);
  }

  return await res.json();
}
