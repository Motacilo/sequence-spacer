(function () {
  const input = document.getElementById("input");
  const doubleInput = document.getElementById("double");
  const singleInput = document.getElementById("single");
  const convertButton = document.getElementById("convert");
  const downloadButton = document.getElementById("download");
  const sampleButton = document.getElementById("sample");
  const status = document.getElementById("status");
  const overlap = document.getElementById("overlap");
  const resultBox = document.getElementById("result");
  const preview = document.getElementById("preview");
  const schedule = document.getElementById("schedule");

  let spacedText = "";
  let scheduleText = "";
  let sourceName = "sequences";
  let busy = false;

  function escapeHtml(value) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function classNameFor(ch, doubleGroup, singleGroup) {
    const doubles = new Set(doubleGroup.replace(/[\s,、]/g, ""));
    const singles = new Set(singleGroup.replace(/[\s,、]/g, ""));
    if (doubles.has(ch)) return "d";
    for (const item of doubles) singles.delete(item);
    if (singles.has(ch)) return "s";
    return "n";
  }

  function renderSequence(line, doubleGroup, singleGroup) {
    let html = "";
    for (const ch of line) {
      if (ch === " ") html += '<span class="gap"> </span>';
      else html += '<span class="' + classNameFor(ch, doubleGroup, singleGroup) + '">' + escapeHtml(ch) + "</span>";
    }
    return html;
  }

  function renderRuler(width) {
    const digits = width >= 100 ? 3 : 2;
    const rows = [];
    for (let d = 0; d < digits; d++) rows.push([]);
    for (let i = 0; i < width; i++) {
      const cycle = String(width - i).padStart(digits, " ");
      for (let d = 0; d < digits; d++) rows[d].push(cycle[d]);
    }
    return rows.map(function (row) {
      const cells = row.map(function (ch) {
        return "<span>" + (ch === " " ? " " : ch) + "</span>";
      }).join("");
      return '<div class="line ruler"><span class="idx"></span><span class="seq">' + cells + "</span></div>";
    }).join("");
  }

  function showOverlap(chars) {
    if (!chars.length) {
      overlap.hidden = true;
      overlap.textContent = "";
      return;
    }
    overlap.hidden = false;
    overlap.textContent = chars.join("、") + " は両方に入っているため、室温ダブルとして扱います。";
  }

  function clearResult() {
    spacedText = "";
    scheduleText = "";
    downloadButton.disabled = true;
    resultBox.hidden = true;
    preview.innerHTML = "";
    schedule.textContent = "";
  }

  function fileBaseName(filename) {
    const leaf = String(filename || "").replace(/^.*[\\/]/, "");
    const stem = leaf.replace(/\.[^.]+$/, "") || "sequences";
    return stem.replace(/[\\/:*?"<>|]/g, "_");
  }

  function downloadFile(text, filename) {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
  }

  function downloadBoth() {
    if (!spacedText) return;
    downloadFile(spacedText, sourceName + "_spaced.txt");
    downloadFile(scheduleText, sourceName + "_cycles.txt");
  }

  function renderResult(aligned, doubleGroup, singleGroup) {
    spacedText = SequenceSpacer.toText(aligned.lines);
    scheduleText = aligned.schedule;
    downloadButton.disabled = aligned.lines.length === 0;
    if (aligned.lines.length === 0) {
      resultBox.hidden = true;
      preview.innerHTML = "";
      schedule.textContent = "";
      return;
    }
    schedule.textContent = aligned.schedule;
    const lines = aligned.lines.map(function (line, index) {
      return '<div class="line"><span class="idx">' + (index + 1) + '</span><span class="seq">' +
        renderSequence(line, doubleGroup, singleGroup) + "</span></div>";
    }).join("");
    preview.innerHTML = '<div class="head">' + renderRuler(aligned.cycles) + "</div>" + lines;
    resultBox.hidden = false;
  }

  function statusText(count, aligned) {
    const base = count + " 本を " + aligned.cycles + " サイクルに揃えました。下限は " + aligned.lowerBound + " です。";
    if (aligned.optimal) return base + "これが最短です。";
    return base + "これより短い並びがある可能性があります。";
  }

  function convert(autoDownload) {
    if (busy) return;
    const sequences = SequenceSpacer.parseSequences(input.value);
    showOverlap([]);
    if (sequences.length === 0) {
      clearResult();
      status.textContent = "配列を入力してください。";
      return;
    }
    busy = true;
    convertButton.disabled = true;
    status.textContent = "計算しています。";
    const doubleGroup = doubleInput.value;
    const singleGroup = singleInput.value;
    setTimeout(function () {
      try {
        const aligned = SequenceSpacer.align(sequences, {
          doubleGroup: doubleGroup,
          singleGroup: singleGroup,
        });
        showOverlap(aligned.overlap);
        status.textContent = statusText(sequences.length, aligned);
        renderResult(aligned, doubleGroup, singleGroup);
        if (autoDownload) downloadBoth();
      } catch (error) {
        clearResult();
        status.textContent = error && error.message ? error.message : "変換できませんでした。";
      } finally {
        busy = false;
        convertButton.disabled = false;
      }
    }, 30);
  }

  let dragDepth = 0;
  document.addEventListener("dragenter", function (event) {
    if (!event.dataTransfer || ![].includes.call(event.dataTransfer.types, "Files")) return;
    event.preventDefault();
    dragDepth += 1;
    document.body.classList.add("dragover");
  });
  document.addEventListener("dragover", function (event) {
    if (!event.dataTransfer) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  });
  document.addEventListener("dragleave", function () {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) document.body.classList.remove("dragover");
  });
  document.addEventListener("drop", function (event) {
    event.preventDefault();
    dragDepth = 0;
    document.body.classList.remove("dragover");
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (!file) return;
    file.text().then(function (text) {
      sourceName = fileBaseName(file.name);
      input.value = text.replace(/^\uFEFF/, "");
      convert(true);
    }).catch(function () {
      status.textContent = "ファイルを読めませんでした。";
    });
  });

  convertButton.addEventListener("click", function () { convert(false); });
  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      convert();
    }
  });
  sampleButton.addEventListener("click", function () {
    sourceName = "sample";
    input.value = SequenceSpacer.SAMPLE.join("\n");
    convert(false);
  });
  downloadButton.addEventListener("click", downloadBoth);
})();
