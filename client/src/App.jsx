import { useEffect, useMemo, useState } from "react";
import { getConfig, weigh, submit } from "./api";
import "./styles.css";

export default function App() {
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState("");

  // ✅ משקל ברוטו שנמדד רק בלחיצה על "שקול"
  const [grossWeight, setGrossWeight] = useState(0);

  const [tares, setTares] = useState([]);
  const [groups, setGroups] = useState([]);
  const [scrapByGroup, setScrapByGroup] = useState({});

  const [tareId, setTareId] = useState("1"); // ברירת מחדל: ללא טרה
  const [groupId, setGroupId] = useState("");
  const [scrapCode, setScrapCode] = useState("");

  const [destination, setDestination] = useState(""); // "RECYCLE" | "GRIND"

  // ✅ הודעת הצלחה לאחר שליחה
  const [successText, setSuccessText] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setErrorText("");

        // ✅ טוענים רק קונפיג — לא מושכים משקל בהתחלה
        const config = await getConfig();

        setTares(config?.tares ?? []);
        setGroups(config?.groups ?? []);
        setScrapByGroup(config?.scrapByGroup ?? {});

        // ודא ש"1" קיים, אחרת קח ראשון
        const hasDefault = (config?.tares ?? []).some((t) => t.tareId === "1");
        if (!hasDefault && (config?.tares ?? []).length > 0) {
          setTareId(config.tares[0].tareId);
        } else {
          setTareId("1");
        }

        // ✅ ברירת מחדל עד שלוחצים "שקול"
        setGrossWeight(0);
      } catch (e) {
        setErrorText(`שגיאה: ${e?.message || "Failed to load"}`);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selectedTare = useMemo(() => {
    return tares.find((t) => t.tareId === tareId) || { tareWeight: 0 };
  }, [tares, tareId]);

  const netWeight = useMemo(() => {
    const tareW = Number(selectedTare?.tareWeight ?? 0);
    const grossW = Number(grossWeight ?? 0);
    const n = grossW - tareW;
    return Number.isFinite(n) ? n : 0;
  }, [grossWeight, selectedTare]);

  const scrapOptions = useMemo(() => {
    return scrapByGroup?.[groupId] ?? [];
  }, [scrapByGroup, groupId]);

  // ✅ לא מאפשרים Submit בלי שקילה אמיתית
  const canSubmit =
    grossWeight > 0 &&
    tareId &&
    groupId &&
    scrapCode &&
    (destination === "RECYCLE" || destination === "GRIND");

  // ✅ כפתור "שקול" – משיכה חד פעמית של משקל
  async function onWeigh() {
    try {
      setErrorText("");
      setSuccessText("");

      const result = await weigh();

      // ✅ אם אין תקשורת / לא הצליח – מציגים הודעה ולא משנים משקל
      if (!result?.ok) {
        const msg = result?.message || "אין תקשורת לשקילה";
        setErrorText(`אין תקשורת לשקילה: ${msg}`);
        return;
      }

      const w = Number(result?.grossWeight ?? 0);

      // ספרה אחת אחרי הנקודה
      const oneDecimal = Number.isFinite(w) ? Number(w.toFixed(1)) : 0;

      setGrossWeight(oneDecimal);
    } catch (e) {
      setErrorText(`שגיאה: ${e?.message || "Failed to read weight"}`);
    }
  }

  async function onSubmit() {
    try {
      setErrorText("");
      setSuccessText("");

      await submit({ tareId, groupId, scrapCode, destination });

      // ✅ הודעת הצלחה במסך
      setSuccessText("שקילה בוצעה בהצלחה");

      // ✅ איפוס שדות
      setGroupId("");
      setScrapCode("");
      setDestination("");
      setTareId("1");
      setGrossWeight(0); // ✅ כדי שיאלץ ללחוץ שוב "שקול" לשקילה הבאה

      // ✅ להסתיר את ההודעה אחרי 2 שניות
      setTimeout(() => setSuccessText(""), 2000);
    } catch (e) {
      // אם השרת מחזיר NEED_WEIGH_FIRST
      if (e?.message === "NEED_WEIGH_FIRST") {
        setErrorText("צריך לבצע שקילה (לחיצה על 'שקול') לפני אישור");
        return;
      }
      setErrorText(`שגיאה: ${e?.message || "Submit failed"}`);
    }
  }

  return (
    <div className="page">
      <div className="card">
        {/* משקל עליון */}
        <div className="weightHeader" aria-label="משקל">
          <div className="weightRow">
            {/* שמאל: ריק (מאזן את הימין כדי שהאמצע יהיה באמת באמצע) */}
            <div className="weightSlot" />

            {/* אמצע: משקל */}
            <div className="weightCenter">
              <span className="kg">KG</span>
              <span className="weightValue">{netWeight}</span>
            </div>

            {/* ימין: כפתור */}
            <div className="weightSlot weightSlotRight">
              <button type="button" className="btnWeigh" onClick={onWeigh}>
                שקול
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="hint">טוען…</div>
        ) : (
          <>
            {successText && <div className="successBar">{successText}</div>}
            {errorText && <div className="errorBar">{errorText}</div>}

            <div className="block rtlField">
              <label className="label rtlLabel">בחר טרה</label>
              <select
                className="select rtlSelect"
                value={tareId}
                onChange={(e) => setTareId(e.target.value)}
              >
                {tares.map((t) => (
                  <option key={t.tareId} value={t.tareId}>
                    {t.tareName} ({t.tareWeight || 0})
                  </option>
                ))}
              </select>
            </div>

            <div className="block rtlField">
              <label className="label rtlLabel">בחר קבוצה</label>
              <select
                className="select rtlSelect"
                value={groupId}
                onChange={(e) => {
                  const newGroup = e.target.value;
                  setGroupId(newGroup);
                  setScrapCode("");
                }}
              >
                <option value="">-- בחר קבוצה --</option>
                {groups.map((g) => (
                  <option key={g.groupId} value={g.groupId}>
                    {g.groupName}
                  </option>
                ))}
              </select>
            </div>

            <div className="block rtlField">
              <label className="label rtlLabel">בחר מקור פחת </label>
              <select
                className="select rtlSelect"
                value={scrapCode}
                onChange={(e) => setScrapCode(e.target.value)}
                disabled={!groupId}
              >
                <option value="">
                  {groupId ? "-- בחר מקור פחת --" : "בחר קודם קבוצה"}
                </option>
                {scrapOptions.map((s) => (
                  <option key={s.scrapCode} value={s.scrapCode}>
                    {s.scrapCode} - {s.scrapName}
                  </option>
                ))}
              </select>
            </div>

            <div className="block">
              <label className="label rtlLabel">יעד</label>
              <div className="twoButtons">
                <button
                  type="button"
                  className={`btnChoice ${
                    destination === "GRIND" ? "selected" : ""
                  }`}
                  onClick={() => setDestination("GRIND")}
                >
                  גריסה
                </button>

                <button
                  type="button"
                  className={`btnChoice ${
                    destination === "RECYCLE" ? "selected" : ""
                  }`}
                  onClick={() => setDestination("RECYCLE")}
                >
                  הנצלה
                </button>
              </div>
            </div>

            <div className="bottomActions">
              <button
                type="button"
                className="btnConfirm"
                onClick={onSubmit}
                disabled={!canSubmit}
              >
                אישור
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
