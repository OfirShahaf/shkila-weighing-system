const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";

// אותו Mock שיש לך בשרת – משמש כ-Fallback אם fetch נכשל
const MOCK_CONFIG = {
  tares: [
    { tareId: "00", tareName: "ללא טרה", tareWeight: 0 },
    { tareId: "01", tareName: "כלוב", tareWeight: 120 },
    { tareId: "02", tareName: "דולב", tareWeight: 95 },
    { tareId: "03", tareName: "עץ", tareWeight: 80 },
    { tareId: "04", tareName: "משטח פלסטיק", tareWeight: 35 },
  ],
  groups: [
    { groupId: "01", groupName: "מקרגל" },
    { groupId: "02", groupName: "הקמה" },
    { groupId: "03", groupName: "מכונות" },
    { groupId: "04", groupName: "שונות" },
  ],
  scrapByGroup: {
    "01": [
      { scrapCode: "10", scrapName: "יציאה" },
      { scrapCode: "11", scrapName: 'תוצ"ג' },
      { scrapCode: "12", scrapName: "כניסה" },
    ],
    "02": [
      { scrapCode: "20", scrapName: "יציאה" },
      { scrapCode: "21", scrapName: 'תוצ"ג' },
      { scrapCode: "22", scrapName: "כניסה" },
    ],
    "03": [
      { scrapCode: "30", scrapName: "יציאה" },
      { scrapCode: "31", scrapName: 'תוצ"ג' },
      { scrapCode: "32", scrapName: "כניסה" },
    ],
    "04": [
      { scrapCode: "40", scrapName: "יציאה" },
      { scrapCode: "41", scrapName: 'תוצ"ג' },
      { scrapCode: "42", scrapName: "כניסה" },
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
