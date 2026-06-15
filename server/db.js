import "dotenv/config";
import sql from "mssql";

const CONNECTION_STRING = process.env.SQL_CONNECTION_STRING;

if (!CONNECTION_STRING) {
  throw new Error("Missing SQL_CONNECTION_STRING in server/.env");
}

// Create a single shared pool (recommended)
const poolPromise = new sql.ConnectionPool(CONNECTION_STRING)
  .connect()
  .then((pool) => {
    console.log("✅ Connected to SQL Server");
    return pool;
  })
  .catch((err) => {
    console.error("❌ SQL Connection Error:", err);
    throw err;
  });

/**
 * Simple query helper
 * @param {string} text - SQL query
 * @param {Object} [params] - optional named parameters: { name: { type: sql.VarChar, value: "x" } }
 */
export async function query(text, params = null) {
  const pool = await poolPromise;
  const request = pool.request();

  if (params) {
    for (const [name, def] of Object.entries(params)) {
      request.input(name, def.type, def.value);
    }
  }

  const result = await request.query(text);
  return result.recordset;
}

export { sql };



