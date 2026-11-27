const assert = require("assert");
const { SAMPLE, parseSequences, toText, align } = require("./spacer.js");

function classesOf(ch, doubleGroup, singleGroup) {
  const doubles = new Set(doubleGroup || "Rr");
  const singles = new Set(singleGroup || "CcHh5");
  for (const d of doubles) singles.delete(d);
  if (doubles.has(ch)) return "D";
  if (singles.has(ch)) return "S";
  return "N";
}

function assertValid(sequences, result, doubleGroup, singleGroup) {
  assert.strictEqual(result.lines.length, sequences.length);
  assert.ok(result.cycles >= result.lowerBound);
  assert.strictEqual(result.optimal, result.cycles === result.lowerBound);
  if (sequences.length === 0) return;
  const width = result.lines[0].length;
  assert.strictEqual(width, result.cycles);
  for (let i = 0; i < sequences.length; i++) {
    assert.strictEqual(result.lines[i].replace(/ /g, ""), sequences[i]);
    assert.strictEqual(result.lines[i].length, width);
  }
  for (let c = 0; c < width; c++) {
    const kinds = new Set();
    for (const line of result.lines) {
      if (line[c] !== " ") kinds.add(classesOf(line[c], doubleGroup, singleGroup));
    }
    assert.ok(kinds.size >= 1, "empty column " + c);
    assert.ok(kinds.size <= 1, "mixed column " + c + " " + [...kinds].join(","));
  }
}

const sample = align(SAMPLE);
assertValid(SAMPLE, sample);
assert.strictEqual(sample.cycles, 36);
assert.strictEqual(sample.optimal, true);
assert.ok(sample.cycles < 45);

const rar = align(["RAR", "ARA"]);
assertValid(["RAR", "ARA"], rar);
assert.strictEqual(rar.cycles, 4);
assert.strictEqual(rar.optimal, true);

const plain = align(["ABCDE", "XY"]);
assertValid(["ABCDE", "XY"], plain);
assert.deepStrictEqual(plain.lines, ["ABCDE", "   XY"]);

const cysteine = align(["AAAAAC", "GC"]);
assertValid(["AAAAAC", "GC"], cysteine);
assert.deepStrictEqual(cysteine.lines, ["AAAAAC", "    GC"]);

const dominated = align(["AAAAAC", "C"]);
assertValid(["AAAAAC", "C"], dominated);
assert.strictEqual(dominated.cycles, 6);
assert.deepStrictEqual(dominated.lines[1], "     C");

assert.deepStrictEqual(align(["gG"]).lines, ["gG"]);
assert.deepStrictEqual(align(["AC", "C"]).lines, ["AC", " C"]);
assert.strictEqual(align(["AAAAAC", "GC"]).schedule, [
  "1: 室温シングル",
  "2:",
  "3:",
  "4:",
  "5:",
  "6:",
].join("\r\n") + "\r\n");
assert.strictEqual(align(["R", "C"]).schedule, "1: 室温シングル\r\n2: 室温ダブル\r\n");

const exampleText = require("fs").readFileSync(require("path").join(__dirname, "reference", "sequence_example.txt"), "utf8");
const exampleSeqs = parseSequences(exampleText);
const example = align(exampleSeqs);
assertValid(exampleSeqs, example);
const exampleRows = example.schedule.trim().split(/\r\n/);
assert.strictEqual(exampleRows.length, example.cycles);
exampleRows.forEach(function (row, index) {
  assert.ok(row.startsWith((index + 1) + ":"));
  const method = row.slice(row.indexOf(":") + 1).trim();
  assert.ok(method === "" || method === "室温シングル" || method === "室温ダブル");
});
const rightmost = example.lines.map(function (line) { return line[line.length - 1]; }).find(function (ch) { return ch !== " "; });
const cycle1 = exampleRows[0].slice(exampleRows[0].indexOf(":") + 1).trim();
if (classesOf(rightmost) === "D") assert.strictEqual(cycle1, "室温ダブル");
else if (classesOf(rightmost) === "S") assert.strictEqual(cycle1, "室温シングル");
else assert.strictEqual(cycle1, "");

const overlap = align(["R", "C"], { doubleGroup: "R", singleGroup: "RC" });
assertValid(["R", "C"], overlap, "R", "RC");
assert.strictEqual(overlap.cycles, 2);
assert.deepStrictEqual(overlap.overlap, ["R"]);

assert.deepStrictEqual(parseSequences(" AA C \n\nG C\r\n"), ["AAC", "GC"]);
assert.strictEqual(toText([" RAR", "ARA "]), " RAR\r\nARA \r\n");
assert.strictEqual(toText([]), "");

const beam = align(SAMPLE, { method: "beam" });
assertValid(SAMPLE, beam);
assert.strictEqual(beam.cycles, 36);

const constructed = align(SAMPLE, { method: "construct" });
assertValid(SAMPLE, constructed);
assert.strictEqual(constructed.cycles, 36);

const duplicates = SAMPLE.concat(SAMPLE[0]);
const dup = align(duplicates);
assertValid(duplicates, dup);
assert.strictEqual(dup.cycles, 36);
assert.strictEqual(dup.lines[0], dup.lines[dup.lines.length - 1]);

assert.deepStrictEqual(align([]).lines, []);
assert.deepStrictEqual(align(["", "  "]).lines, []);

console.log("ok", sample.cycles, "cycles, lower bound", sample.lowerBound);
