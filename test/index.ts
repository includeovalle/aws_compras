import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = new URL("../src/", import.meta.url).pathname;

async function findTestFiles(dir: string): Promise<string[]> {
  const files = await readdir(dir);
  const matches: string[] = [];

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const fileStat = await stat(fullPath);

    if (fileStat.isDirectory()) {
      const subMatches = await findTestFiles(fullPath);
      matches.push(...subMatches);
    } else if (file.endsWith(".test.ts")) {
      matches.push(fullPath);
    }
  }

  return matches;
}

const testFiles = await findTestFiles(rootDir);

console.log(`📦 STARTING TESTS`);
for (const file of testFiles) {
  console.log(`📦 Running ${file.replace(rootDir, "")}`);
  await import(pathToFileURL(file).toString());
}
