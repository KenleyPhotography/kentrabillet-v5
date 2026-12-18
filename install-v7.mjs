import dotenv from "dotenv";
import pg from "pg";
import fs from "node:fs";

dotenv.config({path:".env",quiet:true});

const {Client} = pg;

if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL manquante dans .env");
    process.exit(1);
}

const client = new Client({
    connectionString:process.env.DATABASE_URL
});

try {

    await client.connect();

    console.log("Connexion Supabase OK");

    const sql = fs.readFileSync(
        "./migrations/0007_payment_methods.sql",
        "utf8"
    ).replace(/^\uFEFF/,"");

    await client.query(sql);

    const result = await client.query(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'kb_payment_methods'
        ORDER BY ordinal_position
    `);

    console.table(result.rows);

    console.log("KENTRA V7 PAYMENT METHODS READY");

} catch(error) {

    console.error("Migration echouee:",error.message);
    process.exitCode = 1;

} finally {

    await client.end().catch(()=>{});
}
