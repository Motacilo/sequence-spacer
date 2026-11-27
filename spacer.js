(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.SequenceSpacer = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CLASS_ORDER = ["D", "S", "N"];
  const DEFAULT_DOUBLE = "Rr";
  const DEFAULT_SINGLE = "CcHh5";

  const SAMPLE = [
    "IWLTALKFLGKHAAKHLAKQQLSKLGGC",
    "IWLTALKFLGKHAAKHLAKLSKLGGC",
    "IWLTALKFLGKHAAKHLAKQQLSKLC",
    "IWLTALKFLGKHAAKHLAKQQLC",
    "IWLTALKFLGKHAAKHLAKC",
    "IWLTALKFLGKHAAKHEAKQQRGGRGGC",
    "IWLTALKFLGKHAAKHEARGGRGGRGGC",
    "IWLTALKFLGKHAARGGARGGRGGRGGC",
    "IWLTALKFLGRGGARGGARGGRGGRGGC",
    "IWLTALKFLGKHAAKHEAKQQRGGRGGRGGC",
    "IWLTALKFLGKHAAKHEAKQQRGGRGGRGGRGGC",
    "GCGCGC",
    "GCGC",
  ];

  function parseGroup(text) {
    return new Set(String(text || "").replace(/[\s,、]/g, ""));
  }

  function makeClassifier(doubleGroup, singleGroup) {
    const doubleRaw = parseGroup(doubleGroup);
    const singleRaw = parseGroup(singleGroup);
    const overlap = [];
    for (const ch of doubleRaw) {
      if (singleRaw.has(ch)) overlap.push(ch);
    }
    const singles = new Set(singleRaw);
    for (const ch of doubleRaw) singles.delete(ch);
    return {
      overlap,
      classOf(ch) {
        if (doubleRaw.has(ch)) return "D";
        if (singles.has(ch)) return "S";
        return "N";
      },
    };
  }

  function parseSequences(text) {
    return String(text || "")
      .split(/\r?\n/)
      .map(function (line) { return line.replace(/\s+/g, ""); })
      .filter(function (line) { return line.length > 0; });
  }

  function toText(lines) {
    if (!lines.length) return "";
    return lines.join("\r\n") + "\r\n";
  }

  function isSubsequence(a, b) {
    let i = 0;
    for (let j = 0; j < b.length && i < a.length; j++) {
      if (a[i] === b[j]) i++;
    }
    return i === a.length;
  }

  function maximalClassStrings(strings) {
    const keep = [];
    for (let i = 0; i < strings.length; i++) {
      const a = strings[i];
      let dominated = false;
      for (let j = 0; j < strings.length; j++) {
        if (i === j) continue;
        const b = strings[j];
        if (a.length > b.length) continue;
        if (isSubsequence(a, b) && (a.length < b.length || i > j)) {
          dominated = true;
          break;
        }
      }
      if (!dominated) keep.push(a);
    }
    return keep;
  }

  function scsTable(a, b) {
    const n = a.length;
    const m = b.length;
    const dp = Array.from({ length: n + 1 }, function () { return new Uint16Array(m + 1); });
    for (let i = n - 1; i >= 0; i--) dp[i][m] = n - i;
    for (let j = m - 1; j >= 0; j--) dp[n][j] = m - j;
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = 1 + dp[i + 1][j + 1];
        else dp[i][j] = 1 + Math.min(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    return dp;
  }

  function scsPair(a, b, preferA) {
    const dp = scsTable(a, b);
    const n = a.length;
    const m = b.length;
    let i = 0;
    let j = 0;
    let out = "";
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) {
        out += a[i];
        i++;
        j++;
      } else if (i < n && j < m) {
        const takeA = dp[i + 1][j];
        const takeB = dp[i][j + 1];
        if (takeA < takeB || (takeA === takeB && preferA)) {
          out += a[i];
          i++;
        } else {
          out += b[j];
          j++;
        }
      } else if (i < n) {
        out += a[i];
        i++;
      } else {
        out += b[j];
        j++;
      }
    }
    return out;
  }

  function pairwiseLowerBound(strings) {
    let lb = 0;
    for (let i = 0; i < strings.length; i++) lb = Math.max(lb, strings[i].length);
    for (let i = 0; i < strings.length; i++) {
      for (let j = i + 1; j < strings.length; j++) {
        lb = Math.max(lb, scsTable(strings[i], strings[j])[0][0]);
      }
    }
    return lb;
  }

  function progressive(strings, preferA, order) {
    const idx = strings.map(function (_, i) { return i; });
    if (order === "long") idx.sort(function (a, b) { return strings[b].length - strings[a].length; });
    if (order === "short") idx.sort(function (a, b) { return strings[a].length - strings[b].length; });
    let acc = strings[idx[0]];
    for (let t = 1; t < idx.length; t++) acc = scsPair(acc, strings[idx[t]], preferA);
    return acc;
  }

  function hierarchical(strings, preferA) {
    let pool = strings.slice();
    while (pool.length > 1) {
      let bestI = 0;
      let bestJ = 1;
      let bestStr = null;
      let bestExtra = Infinity;
      let bestLen = Infinity;
      for (let i = 0; i < pool.length; i++) {
        for (let j = i + 1; j < pool.length; j++) {
          const merged = scsPair(pool[i], pool[j], preferA);
          const extra = merged.length - Math.max(pool[i].length, pool[j].length);
          if (extra < bestExtra || (extra === bestExtra && merged.length < bestLen)) {
            bestExtra = extra;
            bestLen = merged.length;
            bestStr = merged;
            bestI = i;
            bestJ = j;
          }
        }
      }
      const next = [];
      for (let i = 0; i < pool.length; i++) {
        if (i !== bestI && i !== bestJ) next.push(pool[i]);
      }
      next.push(bestStr);
      pool = next;
    }
    return pool[0];
  }

  function bestOfConstructions(strings) {
    let best = null;
    const orders = ["long", "short", "given"];
    for (let p = 0; p < 2; p++) {
      const preferA = p === 0;
      for (let o = 0; o < orders.length; o++) {
        const merged = progressive(strings, preferA, orders[o]);
        if (best === null || merged.length < best.length) best = merged;
      }
      const hier = hierarchical(strings, preferA);
      if (best === null || hier.length < best.length) best = hier;
    }
    return best;
  }

  function frontierClasses(strings, pos) {
    const present = new Set();
    for (let i = 0; i < strings.length; i++) {
      if (pos[i] < strings[i].length) present.add(strings[i][pos[i]]);
    }
    return CLASS_ORDER.filter(function (ch) { return present.has(ch); });
  }

  function isGoal(strings, pos) {
    for (let i = 0; i < strings.length; i++) {
      if (pos[i] !== strings[i].length) return false;
    }
    return true;
  }

  function stateSpace(strings) {
    let prod = 1;
    for (let i = 0; i < strings.length; i++) {
      prod *= strings[i].length + 1;
      if (prod > 1e12) return prod;
    }
    return prod;
  }

  function exactBfs(strings) {
    const k = strings.length;
    const start = Array(k).fill(0);
    if (isGoal(strings, start)) return "";
    const startKey = start.join(",");
    const prev = new Map([[startKey, null]]);
    let layer = [start];
    let foundKey = null;
    while (layer.length && foundKey === null) {
      const next = [];
      for (let s = 0; s < layer.length; s++) {
        const pos = layer[s];
        const key = pos.join(",");
        const classes = frontierClasses(strings, pos);
        for (let c = 0; c < classes.length; c++) {
          const ch = classes[c];
          const np = pos.slice();
          for (let i = 0; i < k; i++) {
            if (np[i] < strings[i].length && strings[i][np[i]] === ch) np[i]++;
          }
          const nkey = np.join(",");
          if (prev.has(nkey)) continue;
          prev.set(nkey, { p: key, c: ch });
          if (isGoal(strings, np)) {
            foundKey = nkey;
            break;
          }
          next.push(np);
        }
        if (foundKey) break;
      }
      layer = next;
    }
    if (!foundKey) return null;
    const chars = [];
    let key = foundKey;
    while (prev.get(key)) {
      chars.push(prev.get(key).c);
      key = prev.get(key).p;
    }
    chars.reverse();
    return chars.join("");
  }

  function buildTables(strings) {
    const k = strings.length;
    const tables = Array.from({ length: k }, function () { return Array(k); });
    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) tables[i][j] = scsTable(strings[i], strings[j]);
    }
    return tables;
  }

  function heuristic(tables, strings, pos) {
    let h = 0;
    for (let i = 0; i < strings.length; i++) h = Math.max(h, strings[i].length - pos[i]);
    for (let i = 0; i < strings.length; i++) {
      for (let j = i + 1; j < strings.length; j++) {
        h = Math.max(h, tables[i][j][pos[i]][pos[j]]);
      }
    }
    return h;
  }

  function defaultWidth(k) {
    if (k <= 6) return 500;
    if (k <= 12) return 300;
    if (k <= 24) return 150;
    return 60;
  }

  function beamSearch(strings, width) {
    const k = strings.length;
    const tables = buildTables(strings);
    let beam = [{ pos: Array(k).fill(0), seq: "" }];
    if (isGoal(strings, beam[0].pos)) return "";
    const maxDepth = strings.reduce(function (sum, s) { return sum + s.length; }, 0);
    for (let depth = 0; depth <= maxDepth && beam.length; depth++) {
      const next = new Map();
      for (let b = 0; b < beam.length; b++) {
        const state = beam[b];
        const classes = frontierClasses(strings, state.pos);
        for (let c = 0; c < classes.length; c++) {
          const ch = classes[c];
          const pos = state.pos.slice();
          for (let i = 0; i < k; i++) {
            if (pos[i] < strings[i].length && strings[i][pos[i]] === ch) pos[i]++;
          }
          const seq = state.seq + ch;
          if (isGoal(strings, pos)) return seq;
          const key = pos.join(",");
          if (!next.has(key)) next.set(key, { pos: pos, seq: seq });
        }
      }
      const ranked = [];
      next.forEach(function (state) {
        ranked.push({ state: state, f: state.seq.length + heuristic(tables, strings, state.pos) });
      });
      ranked.sort(function (a, b) {
        if (a.f !== b.f) return a.f - b.f;
        if (a.state.seq.length !== b.state.seq.length) return a.state.seq.length - b.state.seq.length;
        return a.state.seq < b.state.seq ? -1 : a.state.seq > b.state.seq ? 1 : 0;
      });
      const limit = width || defaultWidth(k);
      beam = ranked.slice(0, limit).map(function (item) { return item.state; });
    }
    return null;
  }

  function consider(best, candidate) {
    if (!candidate) return best;
    if (best === null || candidate.length < best.length) return candidate;
    return best;
  }

  function shortestColumns(classStrings, options) {
    const unique = [];
    const seen = new Set();
    for (let i = 0; i < classStrings.length; i++) {
      if (!seen.has(classStrings[i])) {
        seen.add(classStrings[i]);
        unique.push(classStrings[i]);
      }
    }
    const lowerBound = pairwiseLowerBound(unique);
    const reduced = maximalClassStrings(unique);
    if (reduced.length === 0) return { columns: "", lowerBound: 0 };
    if (reduced.length === 1) return { columns: reduced[0], lowerBound: lowerBound };

    const method = options.method || "auto";
    let best = null;
    if (method !== "beam") {
      best = bestOfConstructions(reduced);
      if (best.length === lowerBound) return { columns: best, lowerBound: lowerBound };
    }

    const cap = options.maxExactStates == null ? 250000 : options.maxExactStates;
    const useExact = method === "exact" || (method === "auto" && stateSpace(reduced) <= cap);
    if (useExact) {
      best = consider(best, exactBfs(reduced));
      if (best && best.length === lowerBound) return { columns: best, lowerBound: lowerBound };
    }

    if (method !== "construct" && method !== "exact") {
      best = consider(best, beamSearch(reduced, options.beamWidth));
    }
    return { columns: best || "", lowerBound: lowerBound };
  }

  function placeRight(seq, columns, classOf) {
    const cells = new Array(columns.length);
    let si = seq.length - 1;
    for (let c = columns.length - 1; c >= 0; c--) {
      if (si >= 0 && classOf(seq[si]) === columns[c]) {
        cells[c] = seq[si];
        si--;
      } else {
        cells[c] = " ";
      }
    }
    if (si !== -1) throw new Error("配列を列に載せきれませんでした");
    return cells.join("");
  }

  function align(sequences, options) {
    const opts = options || {};
    const clf = makeClassifier(
      opts.doubleGroup == null ? DEFAULT_DOUBLE : opts.doubleGroup,
      opts.singleGroup == null ? DEFAULT_SINGLE : opts.singleGroup
    );
    const seqs = (sequences || [])
      .map(function (s) { return String(s).replace(/\s+/g, ""); })
      .filter(function (s) { return s.length > 0; });
    if (seqs.length === 0) {
      return { lines: [], cycles: 0, lowerBound: 0, optimal: true, overlap: clf.overlap, schedule: "" };
    }
    const classes = seqs.map(function (s) {
      let out = "";
      for (const ch of s) out += clf.classOf(ch);
      return out;
    });
    const found = shortestColumns(classes, opts);
    const lines = seqs.map(function (s) { return placeRight(s, found.columns, clf.classOf); });
    return {
      lines: lines,
      cycles: found.columns.length,
      lowerBound: found.lowerBound,
      optimal: found.columns.length === found.lowerBound,
      overlap: clf.overlap,
      schedule: scheduleText(lines, clf.classOf),
    };
  }

  function methodName(kind) {
    if (kind === "D") return "室温ダブル";
    if (kind === "S") return "室温シングル";
    return "";
  }

  function scheduleText(lines, classOf) {
    if (!lines.length) return "";
    const width = lines[0].length;
    const rows = [];
    for (let cycle = 1; cycle <= width; cycle++) {
      const index = width - cycle;
      let kind = "N";
      for (let row = 0; row < lines.length; row++) {
        const ch = lines[row][index];
        if (ch !== " ") {
          kind = classOf(ch);
          break;
        }
      }
      const name = methodName(kind);
      rows.push(name ? cycle + ": " + name : cycle + ":");
    }
    return rows.join("\r\n") + "\r\n";
  }

  return {
    SAMPLE: SAMPLE,
    parseSequences: parseSequences,
    toText: toText,
    align: align,
  };
});
