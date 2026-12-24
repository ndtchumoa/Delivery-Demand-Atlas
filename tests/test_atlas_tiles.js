const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

test("slow tiles, partial failures, manual retry and network recovery", () => {
  const handlers = {}, nodes = {};
  const on = (event, handler) => { handlers[event] = handler; };
  const get = id => nodes[id] ??= {hidden: true, addEventListener: on};
  let timeout, redraws = 0;
  const source = fs.readFileSync(require.resolve("../demo/app.js"), "utf8");
  const monitor = vm.runInNewContext(source.split("(async function run()")[0] + "\nmonitorTiles", {
    document: {getElementById: get}, window: {addEventListener: on},
    setTimeout(fn) { timeout = fn; }, clearTimeout() { timeout = null; },
  });
  monitor({on, isLoading: () => false, redraw() { redraws++; handlers.loading(); }});
  const status = get("tile_status");
  handlers.loading();
  timeout();
  assert.equal(status.hidden, false);
  handlers.load();
  assert.equal(status.hidden, true);
  const failed = {tile: {style: {}}};
  handlers.tileerror(failed);
  handlers.load();
  assert.equal(status.hidden, false);
  handlers.click();
  assert.equal(redraws, 1);
  handlers.load();
  assert.equal(status.hidden, true);
  handlers.online();
  assert.equal(redraws, 1);
  handlers.tileerror(failed);
  handlers.online();
  assert.equal(redraws, 2);
  handlers.load();
  assert.equal(status.hidden, true);
  handlers.tileerror(failed);
  handlers.tileunload(failed);
  assert.equal(status.hidden, true);
});
