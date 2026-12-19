import 'dotenv/config'; import pg from 'pg'; import fs from 'node:fs';
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL absent');
const c=new pg.Client({connectionString:process.env.DATABASE_URL}); await c.connect();try{await c.query(fs.readFileSync('migrations/0015_codes_scanner.sql','utf8'));console.log('[OK] V9 migration');}finally{await c.end();}

