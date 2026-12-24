const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const data = require("../demo/data/delivery_routes.json");
const source = fs.readFileSync(require.resolve("../demo/routes.js"), "utf8");
const api = vm.runInNewContext(source + "\n({validateRoutes, routeWindow, routeDuration})");

test("delivery export covers the full sample, grouped by delivery day and courier", () => {
  const days = api.validateRoutes(data);
  assert.equal(Object.keys(days).length, 164);
  assert.equal(new Set(Object.values(days).flatMap(Object.keys)).size, 57);
  assert.equal(Object.values(days).flatMap(Object.values).flat().length, 31415);
});

test("include whole end minute, distinguish empty, single and invalid windows", () => {
  const rows = [["08:00:00"], ["08:01:59"], ["08:02:00"]];
  assert.deepEqual(api.routeWindow(rows, "08:00", "08:01"), rows.slice(0, 2));
  assert.equal(api.routeWindow(rows, "08:01", "08:01").length, 1);
  assert.equal(api.routeWindow(rows, "09:00", "10:00").length, 0);
  assert.equal(api.routeWindow(rows, "10:00", "09:00"), null);
  assert.equal(api.routeDuration("08:59:55", "09:01:01"), "1 phút 6 giây");
});

test("reject ambiguous order and invalid coordinates", () => {
  const row = ["11:00:00", 43, 126, 31, 1];
  const check = rows => api.validateRoutes({...data, days: {"2022-05-12": {ABCD: rows}}});
  assert.throws(() => check([row, row]));
  assert.throws(() => check([[row[0], 100, 126, 31, 1]]));
});

test("route controls, graph size, pause and teardown", async () => {
  const nodes = {};
  const el = id => nodes[id] ??= {
    checked: true, validity: {valid: true}, style: {},
    addEventListener(type, fn) { this[type] = fn; },
    replaceChildren(...options) { this.value = options[0]?.value || ""; this.options = options; },
    add(option) { this.options.push(option); },
    append(option) { this.options.push(option); },
  };
  const layers = [];
  const layer = {addTo() { return this; }, clearLayers() { layers.length = 0; }};
  const shape = () => ({bindTooltip() { return this; }, on(type, fn) { this[type] = fn; return this; }, addTo() { layers.push(this); }});
  const point = {equals: () => false, add() { return this; }, divideBy() { return this; }};
  let tick;
  const configure = vm.runInNewContext(source + "\nconfigureRoutes", {
    el, loadJSON: async () => data,
    Option: function(label, value) { this.value = value; },
    document: {querySelector: el, createElement: () => ({style: {setProperty(key,value) { this[key] = value; }}})},
    L: {layerGroup: () => layer, latLng: () => point, latLngBounds: () => ({extend() {}}),
      canvas: () => ({}), circleMarker: shape, marker: shape, polyline: shape, divIcon() {}},
    setInterval(fn) { tick = fn; return 1; }, clearInterval() { tick = null; },
  });
  const routes = configure({getCenter() {}, getZoom() {}, closePopup() {}, fitBounds() {},
    project: () => point, unproject() {}, setView() {}});
  await routes.setActive(true);
  const n = data.days[el("route_day").value][el("route_driver").value].length;
  assert.equal(el("route_item").options.length, 2*n-1);
  assert.equal(layers.length, n+3*(n-1));
  el("route_play").click();
  assert.equal(layers.length, 1);
  tick();
  el("route_play").click();
  assert.equal(tick, null);
  el("route_play").click();
  el("route_scope").value = "all";
  el("route_scope").change();
  assert.equal(tick, null);
  assert.equal(el("route_driver").value, "*");
  assert.equal(el("route_totals").textContent, "31415 điểm giao · 29482 chặng");
  assert.equal(new Set(el("route_colors").options.map(b => b.style["--courier"])).size, 57);
  layers[0].click();
  assert.equal(el("route_scope").value, "day");
  assert.ok(data.days[el("route_day").value][el("route_driver").value]);
  el("route_scope").value = "range";
  el("route_start").value = "2022-08-07";
  el("route_end").value = "2022-08-08";
  el("route_scope").change();
  assert.match(el("route_calendar").textContent, /2 ngày có dữ liệu/);
  el("route_weekday").value = "1";
  el("route_weekday").change();
  el("route_driver").value = "FB5B";
  el("route_driver").change();
  assert.equal(el("route_totals").textContent, "51 điểm giao · 50 chặng");
  el("route_from").value = el("route_to").value = "09:19";
  el("route_from").change();
  assert.equal(el("route_totals").textContent, "1 điểm giao · 0 chặng");
  el("route_start").value = "2022-08-09";
  el("route_start").change();
  assert.equal(layers.length, 0);
  assert.equal(el("route_totals").textContent, "—");
  el("route_reset").click();
  el("route_play").click();
  await routes.setActive(false);
  assert.equal(tick, null);
  assert.equal(layers.length, 0);
});
