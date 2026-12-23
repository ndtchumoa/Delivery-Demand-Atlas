"use strict";
// Run with node tests/density_experiment.js from the repository root.
const fs = require("node:fs");
const vm = require("node:vm");
const demand = require("../demo/data/daily_cell_demand.json");
const days = require("../demo/data/order_points.json");
const features = new Map(JSON.parse(fs.readFileSync("demo/data/h3_cells.geojson")).features.map(f=>[f.id,f]));
const source = ["density","surface","kde"].map(f=>fs.readFileSync("demo/"+f+".js","utf8")).join("\n");
const {surfaceGrid,surfaceDomain,pointDensity,interpolateDensity} = vm.runInThisContext(
  "(()=>{"+source+"\nreturn {surfaceGrid,surfaceDomain,pointDensity,interpolateDensity}})()");
const g = surfaceGrid(features);
const domain = surfaceDomain(g,new Set(features.keys()));
const calendar = Object.keys(demand.calendar).sort();
const observed = dates => dates.filter(d=>demand.calendar[d]);
function calculate(dates,h) {
  const sample = observed(dates);
  if (h) return pointDensity(sample.flatMap(d=>days[d].map(g.project)),g.width,g.height,sample.length,h,g.step);
  const counts = new Map();
  for (const d of sample) for (const [id,,,n] of demand.orders_by_date[d])
    counts.set(id,(counts.get(id)||0)+n);
  return interpolateDensity(g,domain,counts,sample.length);
}
function integrate(field) {
  const totals = new Float64Array(g.cells.length);
  for (const i of domain.pixels) totals[g.owner[i]] += field[i]*g.step**2;
  return totals;
}
const sum = xs => xs.reduce((s,v)=>s+v,0);
const train = observed(calendar).slice(0,-33), test = observed(calendar).slice(-33);
const actual = new Map();
for (const d of test) for (const [id,,,n] of demand.orders_by_date[d])
  actual.set(id,(actual.get(id)||0)+n/test.length);
console.log(train.at(-1),test[0],test.at(-1),domain.pixels.length);
for (const h of [.25,.5,.75,1,1.5,0]) {
  const field = calculate(calendar,h);
  const values = domain.pixels.map(i=>field[i]);
  const delta = integrate(calculate(train,h)).map((v,i)=>v-(actual.get(g.cells[i].id)||0));
  console.log(h||"IDW", "peak, area>=2, total, MAE, RMSE",
    Math.max(...values),values.filter(v=>v>=2).length*g.step**2,sum(integrate(field)),
    sum(delta.map(Math.abs))/delta.length,Math.sqrt(sum(delta.map(v=>v*v))/delta.length));
}
for (const length of [1,7]) for (const h of [.75,0]) {
  let peak=0, positive=0;
  const over=[6,10,15,20,30].map(limit=>({limit,n:0}));
  for (let j=0;j+length<=calendar.length;j+=length) {
    const dates = calendar.slice(j,j+length);
    if (!observed(dates).length) continue;
    const field = calculate(dates,h);
    for (const i of domain.pixels) if (field[i]>0) {
      peak = Math.max(peak,field[i]);
      positive++;
      for (const bin of over) if (field[i]>=bin.limit) bin.n++;
    }
  }
  console.log(length,h||"IDW",peak,over.map(b=>+(100*b.n/positive).toFixed(4)));
}
