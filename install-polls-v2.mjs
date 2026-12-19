import "dotenv/config";
import pg from "pg";
import fs from "node:fs";

const { Client } = pg;

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL manquante");
}

const client = new Client({
    connectionString: process.env.DATABASE_URL
});

try {
    await client.connect();

    const sql = fs.readFileSync(
        "./migrations/0014_multi_questions.sql",
        "utf8"
    ).replace(/^\uFEFF/, "");

    await client.query(sql);

    console.log(
        "[OK] KENTRA MULTI QUESTIONS READY"
    );

} finally {
    await client.end();
}
