const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
class Node {
  constructor() { this.children = []; this.value = ""; this.handlers = {}; this.attributes = {}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  add(node) { this.children.push(node); }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  setAttribute(name, value) { this.attributes[name] = value; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  set id(value) { nodes.set(value, this); }
}
const nodes = new Map();
const get = id => { if (!nodes.has(id)) nodes.set(id, new Node()); return nodes.get(id); };
const document = {
  getElementById: get, createElement: () => new Node(),
  createElementNS: () => new Node(),
  createTextNode: text => ({text}), addEventListener() {},
  querySelector: () => ({scrollIntoView() {}})
};
for (const id of ["history-page", "preference-page", "favorites-page"]) get(id).hidden = true;
const filters = {};
const storage = new Map();
const context = vm.createContext({
  document, Intl, Option: class { constructor(text, value) { this.text = text; this.value = value; } },
  window: {scrollTo() {}}, confirm: () => true,
  localStorage: {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)},
  FormData: class { *[Symbol.iterator]() { yield* Object.entries(filters); } }
});
for (const file of ["data.js", "history.js", "app.js", "history-view.js", "extras.js"]) {
  vm.runInContext(fs.readFileSync(__dirname + "/" + file, "utf8"), context, {filename:file});
}
assert.match(get("count").textContent, /3\.252/);
assert.equal(get("cards").children.length, 20);
filters.il = "ADANA";
get("filters").handlers.input();
assert.ok(Number(vm.runInContext("matches.length", context)) > 0);
assert.equal(vm.runInContext('matches.every(r => r.il === "ADANA")', context), true);
get("search").value = "olmayanxyz";
get("search").handlers.input();
assert.equal(get("empty").hidden, false);
get("search").value = "";
get("search").handlers.input();
get("table-view").handlers.click();
assert.equal(vm.runInContext("view", context), "table");
vm.runInContext("showDetail(RECORDS[0])", context);
assert.equal(get("detail").open, true);
vm.runInContext("togglePreference(RECORDS[0].osym); togglePreference(RECORDS[1].osym)", context);
assert.equal(get("list-count").textContent, "2");
assert.equal(JSON.parse(storage.get("tercih-rehberi-2026-3-list")).length, 2);
vm.runInContext("togglePreference(RECORDS[0].osym)", context);
assert.equal(get("list-count").textContent, "1");
get("preference-page").hidden = true;
vm.runInContext("openEditor()", context);
assert.equal(get("editor-rows").children.length, 30);
vm.runInContext("draft[0] = RECORDS[2].osym; saveDraft()", context);
assert.equal(get("list-count").textContent, "2");
assert.equal(vm.runInContext("draft[1] = draft[0]; saveDraft()", context), false);
assert.equal(vm.runInContext('draft[1] = "999999999"; saveDraft()', context), false);
vm.runInContext("loadDraft(); deleteDraftRow(0); saveDraft()", context);
assert.equal(get("list-count").textContent, "1");
assert.equal(vm.runInContext('preferences[0] === "" && preferences[1] === RECORDS[1].osym', context), true);
assert.equal(JSON.parse(storage.get("tercih-rehberi-2026-3-list"))[0], "");
vm.runInContext("loadDraft()", context);
assert.equal(vm.runInContext('draft[0] === "" && draft[1] === RECORDS[1].osym', context), true);
assert.equal(vm.runInContext("HISTORY.length", context), 3298);
get("history-period").value = "2025/5";
get("history-city").value = "İstanbul";
get("history-sort").value = "low";
vm.runInContext("renderHistory()", context);
assert.ok(get("history-rows").children.length > 0);
get("history-search").value = "Arnavutköy";
vm.runInContext("renderHistory()", context);
assert.ok(get("history-rows").children.length > 0);
vm.runInContext('toggleFavorite("c:" + RECORDS[0].osym); toggleFavorite(historyIds.get(HISTORY[0]))', context);
assert.equal(get("favorite-count").textContent, "2");
vm.runInContext("renderFavorites(); showChart(HISTORY[0])", context);
assert.equal(get("chart-dialog").open, true);
assert.ok(vm.runInContext("chartSeries(HISTORY[0]).length", context) > 0);
get("history-search").value = "";
get("history-city").value = "";
get("history-period").value = "";
get("history-score").value = "75,00";
vm.runInContext("renderHistory()", context);
assert.ok(get("history-rows").children.length > 0);
get("history-score").value = "abc";
vm.runInContext("renderHistory()", context);
assert.equal(get("history-rows").children.length, 0);
get("history-score").value = "";
get("sort-floor").handlers.click();
assert.equal(get("history-sort").value, "high");
get("sort-floor").handlers.click();
assert.equal(get("history-sort").value, "low");
get("sort-ceiling").handlers.click();
assert.equal(get("history-sort").value, "ceiling-high");
assert.equal(get("ceiling-header").attributes["aria-sort"], "descending");
get("sort-ceiling").handlers.click();
assert.equal(get("history-sort").value, "ceiling-low");
console.log("Veri, filtre, arama, tablo, detay ve tercih listesi testleri başarılı.");
