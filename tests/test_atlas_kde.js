"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const points = require("../demo/data/order_points.json");
const demand = require("../demo/data/daily_cell_demand.json");
const source = ["density", "kde"].map(name =>
  fs.readFileSync(require.resolve("../demo/" + name + ".js"), "utf8")).join("\n");
const {filteredPoints, pointDensity} = vm.runInNewContext(source + "\n({filteredPoints, pointDensity})");

test("destination counts match H3 by acceptance day, region and AOI", () => {
  const counts = new Map();
  for (const [day, rows] of Object.entries(demand.orders_by_date)) {
    for (const [, region, aoi, n] of rows) {
      const key = [day, region, aoi].join();
      counts.set(key, (counts.get(key) || 0) + n);
    }
  }
  for (const [key, orders] of counts) {
    const [day, region, aoi] = key.split(",");
    assert.equal(filteredPoints(points, {days:[day], orders}, region, aoi).length, orders);
  }
  assert.equal(Object.values(points).flat().length, 31415);
});

test("Gaussian integrates to orders per observed day and peaks at destination", () => {
  const p = [33.5, 33.5];
  const field = pointDensity([p,p], 67, 67, 2);
  assert.ok(Math.abs(field.reduce((a,b) => a+b) * (.75/8)**2 - 1) < .001);
  assert.ok(Math.abs(field[33*67+33] - 1/(2*Math.PI*.75**2)) < 1e-6);
});

let painted;
const surfaceSource = fs.readFileSync(require.resolve("../demo/surface.js"), "utf8");
const api = vm.runInNewContext(source + surfaceSource +
  "\n({contourPath,idwWeights,surfaceScale,surfaceGrid,surfaceDomain,surfaceSample,coverage,interpolateDensity,drawSurface,surfacePalettes})", {
    document: {createElement: () => ({
      getContext: () => ({
        createImageData: (w,h) => ({data:new Uint8ClampedArray(4*w*h)}),
        putImageData: image => {painted = image.data;}
      }),
      toDataURL: () => "png"
    })}
  });

test("local IDW is exact at centres, symmetric between neighbours and bounded", () => {
  const cells = [{id:"a",x:0,y:0},{id:"b",x:2,y:0}];
  assert.equal(api.idwWeights(0,0,cells,3)[0][1],1);
  assert.equal(api.idwWeights(1,0,cells,3)[0][1],.5);
  assert.equal(api.idwWeights(7,0,cells,3).length,0);
});

test("regional coverage retains zero counts but excludes other cells", () => {
  const features = JSON.parse(fs.readFileSync(require.resolve("../demo/data/h3_cells.geojson"))).features;
  const g = api.surfaceGrid(new Map(features.map(f=>[f.id,f])));
  const ids = api.coverage(demand,"31");
  assert.ok(ids.size>0 && ids.size<features.length);
  const domain = api.surfaceDomain(g,ids);
  assert.equal(g.pixels.length,24727);
  assert.ok(domain.outline.startsWith("M") && domain.outline.endsWith("Z"));
  assert.ok(domain.outline.split("M").length-1 < ids.size);
  for (const cell of domain.active) {
    const [u,v] = cell.ring[0];
    const sample = api.surfaceSample(g,domain,.99*u+.01*cell.x,.99*v+.01*cell.y);
    assert.equal(sample.cell.id,cell.id);
    assert.equal(g.cells[g.owner[sample.index]].id,cell.id);
  }
  assert.equal(api.surfaceSample(g,domain,0,0),null);
  const zero = api.interpolateDensity(g,domain,new Map(),1);
  assert.ok(domain.pixels.every(i=>zero[i]===0));
  assert.ok(g.pixels.some(i=>Number.isNaN(zero[i])));
  const values = new Map(domain.active.map(c=>[c.id,c.area*6]));
  const uniform = api.interpolateDensity(g,domain,values,2);
  assert.ok(domain.pixels.every(i=>Math.abs(uniform[i]-3)<1e-5));
});

test("P98 pools both fields, ignores empty pixels and leaves fixed scale unchanged", () => {
  const a = Array.from({length:50},(_,i)=>i+1);
  const b = a.map(v=>v+50);
  const pixels = a.map((_,i)=>i);
  assert.equal(api.surfaceScale([a,b],pixels,true).at(-1),98);
  assert.equal(api.surfaceScale([[NaN,0]],[0,1],true).length,0);
  assert.equal(api.surfaceScale([a,b],pixels,false).at(-1),15);
});

test("canvas receives interpolated colours, opaque zeros and transparent no-data", () => {
  api.drawSurface({width:4,height:1},{pixels:[0,1,2]},[0,.125,30,NaN],
    api.surfaceScale([],[],false),api.surfacePalettes.YlOrRd,false);
  assert.equal(painted[3],255);
  assert.ok(painted[5]>237 && painted[5]<255);
  assert.equal(painted[8],128);
  assert.equal(painted[15],0);
});

test("contours interpolate crossings and respect coverage and missing values", () => {
  const path = (values,pixels=[0,1,2,3]) =>
    api.contourPath({width:2,height:2},{pixels},values,[0,1]);
  assert.equal(path([0,4,0,4]),"M0.75,0.5L0.75,1.5");
  assert.equal(path([0,4,0,4],[0,1,2]),"");
  assert.equal(path([0,4,0,NaN]),"");
  assert.equal(path([0,4,4,0]),"M0.5,0.75L0.75,0.5M1.5,1.25L1.25,1.5");
});
