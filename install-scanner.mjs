import dotenv from "dotenv";
import pg from "pg";
import fs from "node:fs";

dotenv.config({ path: ".env" });

const { Client } = pg;

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL introuvable");
}

const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 15000
});

try {
    await client.connect();

    console.log("Connexion PostgreSQL OK");

    const existing = await client.query(`
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
        AND tablename LIKE 'kb_scanner_%'
    `);

    if (existing.rows.length === 0) {
        const sql = fs.readFileSync(
            "./migrations/0006_scanner_agents.sql",
            "utf8"
        );

        await client.query(sql);

        console.log("Migration scanner executee.");
    } else {
        console.log("Tables existantes : migration non relancee.");
        console.table(existing.rows);
    }

    const result = await client.query(`
        SELECT
            to_regclass('public.kb_scanner_agents') AS agents,
            to_regclass('public.kb_scanner_sessions') AS sessions,
            to_regclass('public.kb_scanner_events') AS events,
            to_regclass('public.kb_scanner_activity') AS activity,
            to_regprocedure(
                'public.kb_scanner_connect(uuid,text,text)'
            ) AS connexion,
            to_regprocedure(
                'public.kb_scanner_validate(text,text)'
            ) AS validation
    `);

    console.table(result.rows);

    if (Object.values(result.rows[0]).every(Boolean)) {
        console.log("SUCCESS : base scanner operationnelle.");
    } else {
        console.log("ATTENTION : migration incomplete.");
        process.exitCode = 1;
    }

} catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("ERREUR :", error.message);
    process.exitCode = 1;
} finally {
    await client.end().catch(() => {});
}
