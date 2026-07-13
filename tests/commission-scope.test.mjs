import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const scriptSource = await readFile(new URL("../script.js", import.meta.url), "utf8");
const homeSource = await readFile(new URL("../index.html", import.meta.url), "utf8");
const notFoundSource = await readFile(new URL("../404.html", import.meta.url), "utf8");
const pureLogicSource = scriptSource.split("function updateResults()", 1)[0];
const context = {
  document: { getElementById: () => ({}) },
  results: null,
};

vm.runInNewContext(
  `${pureLogicSource}\nresults = {
    coveredHigh: commissionAssessment("Gojek", 9),
    coveredNormal: commissionAssessment("Grab", 8),
    otherPlatform: commissionAssessment("Maxim", 9),
  };`,
  context,
);

assert.equal(context.results.coveredHigh.warning, true);
assert.equal(context.results.coveredHigh.status, "Cek potongan");
assert.equal(context.results.coveredNormal.warning, false);
assert.equal(context.results.coveredNormal.status, "Sesuai batas");
assert.equal(context.results.otherPlatform.warning, false);
assert.equal(context.results.otherPlatform.status, "Aturan berbeda");
assert.match(homeSource, /mulai 1 Juli 2026/);
assert.match(homeSource, /layanan penumpang roda dua Gojek dan Grab/);
assert.match(homeSource, /Terakhir diperiksa: 13 Juli 2026/);
assert.match(notFoundSource, /<meta name="robots" content="noindex,follow">/);
assert.match(notFoundSource, /Halaman tidak ditemukan/);

console.log("ojol commission scope regression passed");
