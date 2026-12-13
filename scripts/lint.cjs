const { execFileSync }=require("node:child_process")
for(const args of [["node_modules/typescript/bin/tsc","--noEmit","--noUnusedLocals"],["node_modules/prettier/bin/prettier.cjs","--check","app/game","e2e/game.spec.ts"]])execFileSync(process.execPath,args,{stdio:"inherit"})
