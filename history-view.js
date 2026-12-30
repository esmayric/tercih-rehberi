const historyPeriods = [...new Set(HISTORY.map(r => r.donem))]
  .sort((a, b) => Number(b.split("/")[0]) - Number(a.split("/")[0]) ||
    Number(b.split("/")[1]) - Number(a.split("/")[1]));
for (const period of historyPeriods) byId("history-period").add(new Option(period, period));
for (const city of [...new Set(HISTORY.map(r => r.il))].sort(collator.compare)) {
  byId("history-city").add(new Option(city, city));
}
let historyPage = 1;
const historySize = 25;
const scoreValue = value => Number(value.replace(",", "."));
function updateSortHeaders(sort) {
  for (const [header, button, label, ascending, descending] of [
    ["floor-header", "sort-floor", "Taban puan", "low", "high"],
    ["ceiling-header", "sort-ceiling", "Tavan puan", "ceiling-low", "ceiling-high"]
  ]) {
    const direction = sort === ascending ? "ascending" : sort === descending ? "descending" : "none";
    byId(header).setAttribute("aria-sort", direction);
    byId(button).textContent = label + (direction === "ascending" ? " ↑" : direction === "descending" ? " ↓" : " ↕");
  }
}
function renderHistory() {
  const search = normalize(byId("history-search").value).split(/\s+/).filter(Boolean);
  const city = byId("history-city").value;
  const period = byId("history-period").value;
  const sort = byId("history-sort").value;
  updateSortHeaders(sort);
  const rawScore = byId("history-score").value.trim();
  const validScore = !rawScore || (/^\d{1,3}([,.]\d{1,5})?$/.test(rawScore) &&
    Number(rawScore.replace(",", ".")) <= 100);
  byId("score-error").textContent = validScore ? "" : "0 ile 100 arasında geçerli bir puan girin.";
  const myScore = rawScore && validScore ? Number(rawScore.replace(",", ".")) : null;
  const rows = HISTORY.filter(r => {
    if (!validScore || myScore !== null && scoreValue(r.taban) > myScore) return false;
    if (city && r.il !== city || period && r.donem !== period) return false;
    const text = normalize([r.kurum, r.ekKurum, r.il, r.ilce].join(" "));
    return search.every(word => text.includes(word));
  });
  rows.sort((a, b) => {
    if (sort === "low") return scoreValue(a.taban) - scoreValue(b.taban);
    if (sort === "high") return scoreValue(b.taban) - scoreValue(a.taban);
    if (sort === "ceiling-low") return scoreValue(a.tavan) - scoreValue(b.tavan);
    if (sort === "ceiling-high") return scoreValue(b.tavan) - scoreValue(a.tavan);
    if (sort === "quota") return b.kontenjan - a.kontenjan;
    return historyPeriods.indexOf(a.donem) - historyPeriods.indexOf(b.donem) ||
      collator.compare(a.il, b.il) || collator.compare(a.kurum, b.kurum);
  });
  const pages = Math.max(1, Math.ceil(rows.length / historySize));
  historyPage = Math.min(historyPage, pages);
  const start = (historyPage - 1) * historySize;
  const body = byId("history-rows");
  body.replaceChildren();
  for (const r of rows.slice(start, start + historySize)) {
    const row = element("tr");
    const institution = element("td");
    institution.append(element("strong", "", r.kurum));
    if (r.ekKurum) institution.append(element("span", "history-sub", r.ekKurum));
    if (r.ilce) institution.append(element("span", "history-sub", r.ilce));
    row.append(institution, element("td", "", r.il), element("td", "", String(r.kontenjan)),
      element("td", "score-cell", r.taban), element("td", "", r.tavan),
      element("td", "", "KPSS " + r.donem));
    const actions = element("td", "history-actions");
    actions.append(favoriteButton(historyIds.get(r)));
    const chart = element("button", "detail-btn", "Grafik");
    chart.type = "button";
    chart.addEventListener("click", () => showChart(r));
    actions.append(chart);
    row.append(actions);
    body.append(row);
  }
  byId("history-count").textContent = rows.length.toLocaleString("tr-TR") + " kayıt bulundu";
  byId("history-empty").hidden = rows.length > 0;
  byId("history-page-label").textContent = historyPage + " / " + pages;
  byId("history-prev").disabled = historyPage <= 1;
  byId("history-next").disabled = historyPage >= pages;
}
function refreshHistory() { historyPage = 1; renderHistory(); }
for (const [id, ascending, descending] of [
  ["sort-floor", "low", "high"], ["sort-ceiling", "ceiling-low", "ceiling-high"]
]) {
  byId(id).addEventListener("click", () => {
    const sort = byId("history-sort");
    sort.value = sort.value === descending ? ascending : descending;
    refreshHistory();
  });
}
for (const id of ["history-search", "history-city", "history-period", "history-sort", "history-score"]) {
  byId(id).addEventListener("input", refreshHistory);
}
function openHistory(cityName = "") {
  if (!byId("preference-page").hidden && draftChanged() &&
      !confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
  byId("browse-page").hidden = true;
  byId("preference-page").hidden = true;
  byId("favorites-page").hidden = true;
  byId("history-page").hidden = false;
  if (cityName) {
    byId("history-search").value = "";
    byId("history-period").value = "";
    byId("history-score").value = "";
    byId("history-city").value = [...new Set(HISTORY.map(r => r.il))]
      .find(city => normalize(city) === normalize(cityName)) || "";
  }
  refreshHistory();
  window.scrollTo(0, 0);
}
byId("open-history").addEventListener("click", () => openHistory());
byId("history-back").addEventListener("click", () => {
  byId("history-page").hidden = true;
  byId("browse-page").hidden = false;
  window.scrollTo(0, 0);
});
byId("history-reset").addEventListener("click", () => {
  for (const id of ["history-search", "history-city", "history-period", "history-score"]) byId(id).value = "";
  byId("history-sort").value = "period";
  refreshHistory();
});
for (const [id, delta] of [["history-prev", -1], ["history-next", 1]]) {
  byId(id).addEventListener("click", () => {
    historyPage += delta;
    renderHistory();
    document.querySelector(".history-panel").scrollIntoView({behavior: "smooth"});
  });
}
