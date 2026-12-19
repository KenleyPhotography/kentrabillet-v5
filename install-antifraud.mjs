import dotenv from "dotenv";
import pg from "pg";
import fs from "node:fs";

dotenv.config();

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL manquante");
}

const client = new pg.Client({
    connectionString: process.env.DATABASE_URL
});

try {
    await client.connect();

    const sql = fs.readFileSync(
        "migrations/0016_antifraud.sql",
        "utf8"
    ).replace(/^\uFEFF/, "");

    await client.query(sql);

    console.log("[OK] PROTECTION ANTIFRAUDE ACTIVE");

    const result = await client.query(`
        SELECT status, count(*)::int AS total
        FROM public.tickets
        GROUP BY status
    `);

    console.table(result.rows);

    const functions = await client.query(`
        SELECT proname, pg_get_functiondef(oid) AS definition
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN (
            'kb_entry',
            'kb_scanner_validate',
            'kb_scan_v9'
        )
    `);

    fs.writeFileSync(
        "Kentra-Database-Audit.txt",
        functions.rows.map(
            r => r.definition
        ).join("\n\n")
    );

} finally {
    await client.end();
}
