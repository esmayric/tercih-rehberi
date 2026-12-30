const byId = id => document.getElementById(id);
const fields = {
  osym: "ÖSYM kodu", sb: "SB kodu", kurum: "Kurum adı",
  unvan: "Pozisyon unvanı", il: "İl adı", teskilat: "Teşkilat",
  sayi: "Pozisyon sayısı", nitelik1: "1. nitelik kodu",
  nitelik2: "2. nitelik kodu", aciklama: "Açıklamalar"
};
const normalize = value => String(value ?? "").toLocaleLowerCase("tr-TR")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").trim();
const indexed = RECORDS.map(record => ({
  record,
  search: normalize(Object.keys(fields).map(key => record[key]).join(" "))
}));
const collator = new Intl.Collator("tr");
for (const key of ["il", "unvan", "teskilat"]) {
  const options = [...new Set(RECORDS.map(r => r[key]).filter(Boolean))].sort(collator.compare);
  for (const value of options) byId(key).add(new Option(value, value));
}
for (const value of [...new Set(RECORDS.map(r => r.kurum))].sort(collator.compare)) {
  const option = document.createElement("option");
  option.value = value;
  byId("kurum-list").append(option);
}
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const storageKey = "tercih-rehberi-2026-3-list";
const recordByCode = new Map(RECORDS.map(record => [record.osym, record]));
const favoriteKey = "tercih-rehberi-favorites-v1";
const historyIds = new Map(HISTORY.map(r => [r, "h:" + encodeURIComponent(JSON.stringify(
  [r.donem, r.il, r.ilce, r.kurum, r.ekKurum, r.taban, r.tavan, r.kontenjan]))]));
const favoriteRecords = new Map([
  ...RECORDS.map(record => ["c:" + record.osym, record]),
  ...HISTORY.map(record => [historyIds.get(record), record])
]);
let favorites = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(favoriteKey) || "[]");
  if (Array.isArray(saved)) favorites = new Set(saved.filter(key => favoriteRecords.has(key)));
} catch (_) {}
function updateFavoriteCount() {
  byId("favorite-count").textContent = String(favorites.size);
}
function toggleFavorite(key) {
  if (!favoriteRecords.has(key)) return;
  if (favorites.has(key)) favorites.delete(key);
  else favorites.add(key);
  try { localStorage.setItem(favoriteKey, JSON.stringify([...favorites])); }
  catch (_) { byId("favorite-note").textContent = "Tarayıcı depolaması kullanılamıyor. Favoriler bu oturumda kalır."; }
  updateFavoriteCount();
  render();
  if (!byId("history-page").hidden) renderHistory();
  if (!byId("favorites-page").hidden) renderFavorites();
}
function favoriteButton(key) {
  const selected = favorites.has(key);
  const button = element("button", selected ? "favorite-btn selected" : "favorite-btn",
    selected ? "★ Favoride" : "☆ Favoriye ekle");
  button.type = "button";
  button.setAttribute("aria-pressed", String(selected));
  button.addEventListener("click", () => toggleFavorite(key));
  return button;
}
let preferences = [];
const maxPreferences = 30;
let draft = [];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(saved)) {
    const seen = new Set();
    preferences = trimSlots(saved.slice(0, maxPreferences).map(code => {
      if (!recordByCode.has(code) || seen.has(code)) return "";
      seen.add(code);
      return code;
    }));
  }
} catch (_) { /* Storage may be unavailable in private browsing. */ }
function trimSlots(slots) {
  const result = slots.slice();
  while (result.length && !result[result.length - 1]) result.pop();
  return result;
}
function draftChanged() {
  return JSON.stringify(trimSlots(draft)) !== JSON.stringify(trimSlots(preferences));
}
function preferenceCount() { return preferences.filter(Boolean).length; }
function savePreferences() {
  let stored = true;
  try { localStorage.setItem(storageKey, JSON.stringify(preferences)); }
  catch (_) { stored = false; }
  byId("list-count").textContent = String(preferenceCount());
  byId("list-storage-note").textContent = stored
    ? "Listeniz bu tarayıcıda saklanır."
    : "Tarayıcı depolaması kullanılamıyor. Liste yalnızca bu oturumda kalır.";
}
function togglePreference(code) {
  if (!recordByCode.has(code)) return;
  const existing = preferences.indexOf(code);
  if (existing >= 0) preferences[existing] = "";
  else {
    const free = preferences.indexOf("");
    if (free >= 0) preferences[free] = code;
    else if (preferences.length < maxPreferences) preferences.push(code);
    else return;
  }
  preferences = trimSlots(preferences);
  savePreferences();
  render();
  if (!byId("favorites-page").hidden) renderFavorites();
}
function preferenceButton(record) {
  const selected = preferences.includes(record.osym);
  const button = element("button", selected ? "pref-btn selected" : "pref-btn",
    selected ? "✓ Listede" : "+ Tercihe ekle");
  button.type = "button";
  button.disabled = !selected && preferenceCount() >= maxPreferences;
  button.setAttribute("aria-pressed", String(selected));
  button.addEventListener("click", () => togglePreference(record.osym));
  return button;
}
function loadDraft() {
  draft = Array.from({length: maxPreferences}, (_, index) => preferences[index] || "");
}
function draftErrors() {
  const seen = new Set();
  const errors = new Map();
  draft.forEach((code, index) => {
    if (!code) return;
    if (!recordByCode.has(code)) errors.set(index, "Geçerli bir ÖSYM kodu girin.");
    else if (seen.has(code)) errors.set(index, "Bu kod listede zaten var.");
    seen.add(code);
  });
  return errors;
}
function updateEditorInfo() {
  const errors = draftErrors();
  draft.forEach((code, index) => {
    const info = byId("row-info-" + index);
    const r = recordByCode.get(code);
    info.replaceChildren();
    info.className = "editor-info" + (errors.has(index) ? " invalid" : "");
    if (errors.has(index)) info.textContent = errors.get(index);
    else if (r) info.append(element("strong", "", r.unvan),
      element("span", "", r.kurum + " · " + r.il));
    else info.textContent = "—";
    byId("delete-row-" + index).disabled = !code;
  });
  byId("editor-count").textContent = draft.filter(Boolean).length + " / " + maxPreferences;
  byId("editor-message").textContent = errors.size ? "Hatalı veya tekrarlanan kodları düzeltin." : "";
}
function renderEditor() {
  const rows = byId("editor-rows");
  rows.replaceChildren();
  draft.forEach((code, index) => {
    const row = element("div", "editor-row");
    row.append(element("span", "row-number", String(index + 1).padStart(2, "0")));
    const input = element("input", "code-input");
    input.type = "text";
    input.inputMode = "numeric";
    input.maxLength = 9;
    input.placeholder = "ÖSYM kodu";
    input.value = code;
    input.setAttribute("aria-label", (index + 1) + ". tercih ÖSYM kodu");
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 9);
      draft[index] = input.value;
      updateEditorInfo();
    });
    const info = element("div", "editor-info");
    info.id = "row-info-" + index;
    const controls = element("div", "preference-controls");
    for (const [label, offset] of [["↑", -1], ["↓", 1]]) {
      const move = element("button", "move-btn", label);
      move.type = "button";
      move.disabled = index + offset < 0 || index + offset >= maxPreferences;
      move.setAttribute("aria-label", offset < 0 ? "Yukarı taşı" : "Aşağı taşı");
      move.addEventListener("click", () => {
        const target = index + offset;
        if (target < 0 || target >= maxPreferences) return;
        [draft[index], draft[target]] = [draft[target], draft[index]];
        renderEditor();
      });
      controls.append(move);
    }
    const remove = element("button", "delete-btn", "Sil");
    remove.id = "delete-row-" + index;
    remove.type = "button";
    remove.setAttribute("aria-label", (index + 1) + ". tercihi sil");
    remove.addEventListener("click", () => deleteDraftRow(index));
    controls.append(remove);
    row.append(input, info, controls);
    rows.append(row);
  });
  updateEditorInfo();
}
function deleteDraftRow(index) {
  if (index < 0 || index >= maxPreferences || !draft[index]) return;
  draft[index] = "";
  renderEditor();
  byId("editor-message").textContent = "Tercih satırı boşaltıldı. Değişikliği saklamak için listeyi kaydedin.";
}
function openEditor() {
  if (!byId("preference-page").hidden) return;
  loadDraft();
  byId("browse-page").hidden = true;
  byId("history-page").hidden = true;
  byId("favorites-page").hidden = true;
  byId("preference-page").hidden = false;
  renderEditor();
  window.scrollTo(0, 0);
}
function saveDraft() {
  if (draftErrors().size) {
    updateEditorInfo();
    return false;
  }
  preferences = trimSlots(draft);
  savePreferences();
  loadDraft();
  renderEditor();
  render();
  byId("editor-message").textContent = "Tercih listeniz kaydedildi.";
  return true;
}
function showDetail(record) {
  const content = byId("detail-content");
  content.replaceChildren();
  content.append(element("div", "eyebrow", "POZİSYON DETAYI"));
  content.append(element("h2", "", record.unvan));
  const list = element("dl");
  for (const key of Object.keys(fields).filter(k => k !== "aciklama")) {
    list.append(element("dt", "", fields[key]), element("dd", "", record[key] || "—"));
  }
  content.append(list, element("h3", "", "Açıklamalar"),
    element("p", "explanation", record.aciklama || "Bu pozisyon için açıklama bulunmuyor."),
    element("p", "meta", "Kaynak PDF · Sayfa " + record.sayfa));
  byId("detail").showModal();
}
function makeCard(record) {
  const card = element("article", "card");
  const body = element("div");
  const tags = element("div", "tags");
  tags.append(element("span", "tag", record.il), element("span", "tag secondary", record.teskilat));
  body.append(tags, element("h3", "", record.unvan), element("p", "institution", record.kurum));
  const meta = element("div", "meta");
  for (const [label, value] of [["ÖSYM", record.osym], ["SB", record.sb], ["1", record.nitelik1], ["2", record.nitelik2]]) {
    const item = element("span");
    item.append(document.createTextNode(label + " "), element("b", "", value || "—"));
    meta.append(item);
  }
  body.append(meta);
  const side = element("div", "quota");
  const number = element("div", "number", record.sayi);
  number.append(element("small", "", "Pozisyon"));
  const button = element("button", "detail-btn", "Detaylar →");
  button.type = "button";
  button.addEventListener("click", () => showDetail(record));
  side.append(number, preferenceButton(record), button);
  side.append(favoriteButton("c:" + record.osym));
  if (record.unvan === "EBE") {
    const history = element("button", "detail-btn", "İldeki geçmiş puanlar");
    history.type = "button";
    history.addEventListener("click", () => openHistory(record.il));
    side.append(history);
  }
  card.append(body, side);
  return card;
}
const pageSize = 20;
let page = 1;
let matches = [];
let view = "cards";
function makeTable(records) {
  const wrap = element("div", "table-scroll");
  const table = element("table");
  const head = element("thead");
  const header = element("tr");
  for (const label of Object.values(fields)) {
    const th = element("th", "", label);
    th.scope = "col";
    header.append(th);
  }
  header.append(element("th", "", "Tercih"));
  head.append(header);
  const body = element("tbody");
  for (const record of records) {
    const row = element("tr");
    for (const key of Object.keys(fields)) {
      const cell = element("td");
      if (key === "aciklama" && record[key]) {
        const button = element("button", "detail-btn", "Açıklamayı oku");
        button.addEventListener("click", () => showDetail(record));
        cell.append(button);
      } else cell.textContent = record[key] || "—";
      row.append(cell);
    }
    const preference = element("td");
    preference.append(preferenceButton(record), favoriteButton("c:" + record.osym));
    row.append(preference);
    body.append(row);
  }
  table.append(head, body);
  wrap.append(table);
  return wrap;
}
function render() {
  const filters = Object.fromEntries(new FormData(byId("filters")));
  const words = normalize(byId("search").value).split(/\s+/).filter(Boolean);
  matches = indexed.filter(({record: r, search}) => {
    if (!words.every(word => search.includes(word))) return false;
    for (const key of ["il", "unvan", "teskilat"]) {
      if (filters[key] && r[key] !== filters[key]) return false;
    }
    for (const key of ["kurum", "osym", "sb", "nitelik1", "nitelik2", "aciklama"]) {
      if (filters[key] && !normalize(r[key]).includes(normalize(filters[key]))) return false;
    }
    return !filters.sayi || Number(r.sayi) >= Number(filters.sayi);
  }).map(item => item.record);
  const sort = byId("sort").value;
  if (sort === "sayi") matches.sort((a, b) => Number(b.sayi) - Number(a.sayi));
  else if (sort === "il" || sort === "unvan") matches.sort((a, b) => collator.compare(a[sort], b[sort]));
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  page = Math.min(page, pages);
  const start = (page - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  byId("cards").replaceChildren(...(view === "cards" ? visible.map(makeCard) : [makeTable(visible)]));
  byId("count").textContent = matches.length.toLocaleString("tr-TR") + " kayıt bulundu";
  byId("empty").hidden = matches.length !== 0;
  byId("page-label").textContent = page + " / " + pages;
  byId("prev").disabled = page <= 1;
  byId("next").disabled = page >= pages;
}
function refresh() { page = 1; render(); }
byId("filters").addEventListener("input", refresh);
byId("filters").addEventListener("change", refresh);
byId("filters").addEventListener("submit", event => { event.preventDefault(); refresh(); });
byId("filters").addEventListener("reset", () => {
  byId("search").value = "";
  byId("sort").value = "default";
  setTimeout(refresh, 0);
});
byId("search").addEventListener("input", refresh);
byId("sort").addEventListener("change", refresh);
for (const [id, mode] of [["card-view", "cards"], ["table-view", "table"]]) {
  byId(id).addEventListener("click", () => {
    view = mode;
    byId("card-view").setAttribute("aria-pressed", String(view === "cards"));
    byId("table-view").setAttribute("aria-pressed", String(view === "table"));
    render();
  });
}
for (const [id, delta] of [["prev", -1], ["next", 1]]) {
  byId(id).addEventListener("click", () => {
    page += delta;
    render();
    document.querySelector(".results").scrollIntoView({behavior: "smooth", block: "start"});
  });
}
byId("close").addEventListener("click", () => byId("detail").close());
byId("detail").addEventListener("click", event => {
  if (event.target === byId("detail")) byId("detail").close();
});
byId("open-list").addEventListener("click", openEditor);
byId("list-close").addEventListener("click", () => {
  if (draftChanged() &&
      !confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
  byId("preference-page").hidden = true;
  byId("browse-page").hidden = false;
  window.scrollTo(0, 0);
});
byId("save-list").addEventListener("click", saveDraft);
byId("clear-list").addEventListener("click", () => {
  if (!draft.some(Boolean) || !confirm("Tüm tercih satırları temizlensin mi?")) return;
  draft = Array(maxPreferences).fill("");
  renderEditor();
  byId("editor-message").textContent = "Liste temizlendi. Değişikliği saklamak için kaydedin.";
});
byId("export-list").addEventListener("click", () => {
  if (!draft.some(Boolean) || !saveDraft()) return;
  const lines = ["KPSS 2026/3 - Tercih Listem", ""];
  preferences.forEach((code, index) => {
    if (!code) return;
    const r = recordByCode.get(code);
    lines.push((index + 1) + ". " + r.unvan, "ÖSYM: " + code + " | SB: " + r.sb,
      r.kurum, r.il + " | " + r.teskilat, "");
  });
  const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], {type: "text/plain;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "tercih-listem.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.addEventListener("keydown", event => {
  if (event.key === "/" && !byId("detail").open && !byId("chart-dialog").open && !byId("browse-page").hidden &&
      !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    byId("search").focus();
  }
});
savePreferences();
updateFavoriteCount();
render();
