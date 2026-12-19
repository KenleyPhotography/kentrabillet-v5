import dotenv from "dotenv";
import pg from "pg";
import fs from "node:fs";

dotenv.config({ path: ".env" });

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL manquante");
}

const client = new pg.Client({
    connectionString: process.env.DATABASE_URL
});

try {
    await client.connect();

    const sql = fs.readFileSync(
        "migrations/0008_purchase_requests.sql",
        "utf8"
    ).replace(/^\uFEFF/, "");

    await client.query(sql);

    console.log("[OK] KENTRA V8 PURCHASE REQUESTS READY");

} catch (error) {
    console.error("[ERROR]", error.message);
    process.exitCode = 1;
} finally {
    await client.end();
}
