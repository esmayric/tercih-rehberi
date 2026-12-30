function renderFavorites() {
  const current = byId("favorite-current");
  const past = byId("favorite-history");
  current.replaceChildren();
  past.replaceChildren();
  const currentKeys = [...favorites].filter(key => key.startsWith("c:"));
  const pastKeys = [...favorites].filter(key => key.startsWith("h:"));
  if (!currentKeys.length) current.append(element("p", "empty", "Henüz güncel pozisyon favoriniz yok."));
  for (const key of currentKeys) current.append(makeCard(favoriteRecords.get(key)));
  if (!pastKeys.length) past.append(element("p", "empty", "Henüz geçmiş kayıt favoriniz yok."));
  for (const key of pastKeys) {
    const r = favoriteRecords.get(key);
    const card = element("article", "favorite-history-card");
    card.append(element("strong", "", r.kurum),
      element("p", "institution", [r.ekKurum, r.ilce, r.il, "KPSS " + r.donem].filter(Boolean).join(" · ")),
      element("p", "meta", "Taban " + r.taban + " · Tavan " + r.tavan + " · Kontenjan " + r.kontenjan));
    const actions = element("div", "preference-controls");
    const chart = element("button", "detail-btn", "Geçmiş grafiği");
    chart.addEventListener("click", () => showChart(r));
    actions.append(favoriteButton(key), chart);
    card.append(actions);
    past.append(card);
  }
}
byId("open-favorites").addEventListener("click", () => {
  if (!byId("preference-page").hidden && draftChanged() &&
      !confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
  for (const id of ["browse-page", "history-page", "preference-page"]) byId(id).hidden = true;
  byId("favorites-page").hidden = false;
  renderFavorites();
  window.scrollTo(0, 0);
});
byId("favorites-back").addEventListener("click", () => {
  byId("favorites-page").hidden = true;
  byId("browse-page").hidden = false;
  window.scrollTo(0, 0);
});

function chartSeries(record) {
  const same = HISTORY.filter(r => normalize(r.kurum) === normalize(record.kurum) &&
    normalize(r.il) === normalize(record.il) && normalize(r.ilce) === normalize(record.ilce));
  const groups = new Map();
  for (const r of same) {
    const point = groups.get(r.donem) || {period: r.donem, low: Infinity, high: -Infinity, quota: 0};
    point.low = Math.min(point.low, scoreValue(r.taban));
    point.high = Math.max(point.high, scoreValue(r.tavan));
    point.quota += r.kontenjan;
    groups.set(r.donem, point);
  }
  return [...groups.values()].sort((a, b) => historyPeriods.indexOf(b.period) - historyPeriods.indexOf(a.period));
}
function svgNode(tag, attrs, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = text;
  return node;
}
function showChart(record) {
  const points = chartSeries(record);
  byId("chart-title").textContent = record.kurum;
  const content = byId("chart-content");
  content.replaceChildren(element("p", "list-help", [record.ekKurum, record.ilce, record.il].filter(Boolean).join(" · ")));
  const min = Math.max(0, Math.floor(Math.min(...points.map(p => p.low)) - 2));
  const max = Math.min(100, Math.ceil(Math.max(...points.map(p => p.high)) + 2));
  const left = 48, right = 456, top = 20, bottom = 192;
  const x = i => points.length === 1 ? (left + right) / 2 : left + i * (right - left) / (points.length - 1);
  const y = value => bottom - (value - min) * (bottom - top) / Math.max(1, max - min);
  const svg = svgNode("svg", {viewBox: "0 0 480 228", class: "score-chart", role: "img",
    "aria-label": "Dönemlere göre taban ve tavan puan grafiği"});
  for (let i = 0; i <= 4; i++) {
    const value = min + (max - min) * i / 4;
    svg.append(svgNode("line", {x1: left, x2: right, y1: y(value), y2: y(value), stroke: "#dce5e8"}),
      svgNode("text", {x: left - 7, y: y(value) + 4, "text-anchor": "end", fill: "#5d707d", "font-size": 11},
        value.toLocaleString("tr-TR", {maximumFractionDigits: 1})));
  }
  for (const [key, color] of [["low", "#087c78"], ["high", "#5068ae"]]) {
    svg.append(svgNode("polyline", {points: points.map((p, i) => x(i) + "," + y(p[key])).join(" "),
      fill: "none", stroke: color, "stroke-width": 2.5}));
    points.forEach((p, i) => svg.append(svgNode("circle", {cx: x(i), cy: y(p[key]), r: 4, fill: color})));
  }
  points.forEach((p, i) => svg.append(svgNode("text", {x: x(i), y: 212, "text-anchor": "middle",
    fill: "#5d707d", "font-size": 10}, p.period)));
  const legend = element("p", "chart-legend");
  legend.append(element("span", "legend-low", "● Taban puan"),
    element("span", "legend-high", "● Tavan puan"));
  content.append(svg, legend);
  const table = element("table", "chart-table");
  const head = element("tr");
  for (const label of ["Dönem", "Taban", "Tavan", "Kontenjan"]) head.append(element("th", "", label));
  const thead = element("thead");
  thead.append(head);
  const tbody = element("tbody");
  for (const p of points) {
    const row = element("tr");
    for (const value of [p.period, p.low.toFixed(5).replace(".", ","), p.high.toFixed(5).replace(".", ","), String(p.quota)]) {
      row.append(element("td", "", value));
    }
    tbody.append(row);
  }
  table.append(thead, tbody);
  content.append(table, element("p", "list-help",
    "Eşleşme kurum adı, il ve ilçe üzerinden yapılır. Aynı dönemde birden fazla kayıt varsa en düşük taban, en yüksek tavan ve toplam kontenjan gösterilir."));
  byId("chart-dialog").showModal();
}
byId("chart-close").addEventListener("click", () => byId("chart-dialog").close());
byId("chart-dialog").addEventListener("click", event => {
  if (event.target === byId("chart-dialog")) byId("chart-dialog").close();
});
