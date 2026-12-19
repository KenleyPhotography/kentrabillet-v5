import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";

let passed = 0;
let failed = 0;

function walk(dir){
    for(const item of fs.readdirSync(dir,{withFileTypes:true})){

        const file = path.join(dir,item.name);

        if(item.isDirectory()){
            if(item.name !== "vendor") walk(file);
            continue;
        }

        if(!/\.(js|mjs)$/.test(file)) continue;

        const result = spawnSync(
            process.execPath,
            ["--check",file],
            {encoding:"utf8"}
        );

        if(result.status === 0){
            console.log("[OK]",file);
            passed++;
        }else{
            console.error("[ERROR]",file);
            console.error(result.stderr);
            failed++;
        }
    }
}

walk("src");
walk("public");
walk("tests");

console.log("\n========== RESULTATS ==========");
console.log("Valides :",passed);
console.log("Erreurs :",failed);

process.exitCode = failed ? 1 : 0;
