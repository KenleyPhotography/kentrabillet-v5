import dotenv from "dotenv";
import pg from "pg";
import fs from "node:fs";

dotenv.config({path:".env"});

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL manquante");
}

const client = new pg.Client({
    connectionString: process.env.DATABASE_URL
});

try {
    await client.connect();

    const sql = fs.readFileSync(
        "migrations/0012_feedback_settings.sql",
        "utf8"
    ).replace(/^\uFEFF/, "");

    await client.query(sql);

    console.log("[OK] KENTRA FEEDBACK SETTINGS READY");
} catch(error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    await client.end();
}

