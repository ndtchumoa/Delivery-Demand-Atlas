"use strict";

// Local ground kilometres in Web Mercator, aligned with Leaflet's image overlay.
function surfaceGrid(features, step = .08) {
  const cells = [...features.values()].map(cellFootprint);
  const rad = Math.PI / 180;
  const radius = earthRadiusKm * Math.cos(cells.reduce((s,c) => s + c.latitude, 0) / cells.length);
  const northing = lat => radius * Math.asinh(Math.tan(lat));
  const left = Math.min(...cells.map(c => radius*c.longitude)) - 1;
  const top = Math.max(...cells.map(c => northing(c.latitude))) + 1;
  const project = ([lat,lng]) => [(radius*lng*rad-left)/step, (top-northing(lat*rad))/step];
  const inverse = (x,y) => [Math.atan(Math.sinh((top-y*step)/radius))/rad, (left+x*step)/radius/rad];
  for (const c of cells) {
    c.x = (radius*c.longitude-left)/step;
    c.y = (top-northing(c.latitude))/step;
  }
  const width = Math.ceil(Math.max(...cells.map(c => c.x)) + 1/step);
  const height = Math.ceil(Math.max(...cells.map(c => c.y)) + 1/step);
  if (width*height > 4000000) throw new Error("Unexpected extent");

  // Scan each H3 polygon at pixel centres. Unassigned pixels stay outside the sample.
  const owner = new Int32Array(width*height).fill(-1);
  cells.forEach((c,i) => {
    const ring = features.get(c.id).geometry.coordinates[0].map(([lng,lat]) => project([lat,lng]));
    c.ring = ring;
    const ys = ring.map(p => p[1]);
    const bottom = Math.max(...ys);
    for (let y = Math.floor(Math.min(...ys)); y < bottom; y++) {
      const xs = [];
      for (let j=1; j<ring.length; j++) {
        const [a,b] = ring[j-1], [u,v] = ring[j];
        if ((b>y+.5) !== (v>y+.5)) xs.push(a+(u-a)*(y+.5-b)/(v-b));
      }
      if (xs.length === 2) owner.fill(i, y*width+Math.ceil(Math.min(...xs)-.5),
        y*width+Math.ceil(Math.max(...xs)-.5));
    }
  });
  const pixels = [];
  owner.forEach((id,index) => { if (id >= 0) pixels.push(index); });
  return {cells, width, height, owner, pixels, project, inverse, step,
    bounds: [inverse(0,0), inverse(width,height)]};
}

function coverage(demand, region) {
  const ids = new Set();
  for (const rows of Object.values(demand.orders_by_date))
    for (const [id,r] of rows) if (!region || String(r) === region) ids.add(id);
  return ids;
}

// Modified Shepard interpolation, p=2. Weights taper to zero at the search radius.
function idwWeights(x,y,cells,radius) {
  const weights = [];
  let sum = 0;
  for (const c of cells) {
    const d2 = (x-c.x)**2 + (y-c.y)**2;
    if (d2 >= radius*radius) continue;
    if (d2 < 1e-16) return [[c.id,1]];
    const w = (1/Math.sqrt(d2)-1/radius)**2;
    weights.push([c.id,w]);
    sum += w;
  }
  return weights.map(([id,w]) => [id,w/sum]);
}

function surfaceDomain(grid, ids) {
  const {cells,width,owner,step} = grid;
  const pixels = grid.pixels.filter(i => ids.has(cells[owner[i]].id));
  const active = cells.filter(c => ids.has(c.id));
  const weights = pixels.map(i => idwWeights(i%width+.5, Math.floor(i/width)+.5, active, 2.25/step));
  const outline = surfaceOutline(active);
  return {pixels, active, weights, outline};
}

// Adjacent H3 rings traverse shared edges in opposite directions. Keep only
// the perimeter so the SVG mask has no seams between neighbouring cells.
function surfaceOutline(cells) {
  const edges = new Map();
  for (const {ring} of cells) {
    for (let j=1; j<ring.length; j++) {
      const a=ring[j-1].join(","), b=ring[j].join(",");
      if (!edges.delete(b+"|"+a)) edges.set(a+"|"+b,[a,b]);
    }
  }
  const next = new Map(edges.values());
  const paths = [];
  for (const start of next.keys()) {
    const points = [];
    let p = start;
    while (next.has(p)) {
      points.push(p);
      const target = next.get(p);
      next.delete(p);
      p = target;
    }
    paths.push("M"+points.join("L")+"Z");
  }
  return paths.join("");
}

// Locate the actual polygon first, then sample its closest pixel at the edge.
function surfaceSample(grid, domain, x, y) {
  const cell = domain.active.find(c => {
    if (Math.abs(c.x-x)>1/grid.step || Math.abs(c.y-y)>1/grid.step) return false;
    let inside = false;
    for (let j=1; j<c.ring.length; j++) {
      const [a,b] = c.ring[j-1], [u,v] = c.ring[j];
      if ((b>y)!==(v>y) && x<a+(u-a)*(y-b)/(v-b)) inside = !inside;
    }
    return inside;
  });
  if (!cell) return null;
  let best = Infinity, index;
  for (let row=Math.floor(y)-1; row<=Math.floor(y)+1; row++) {
    for (let col=Math.floor(x)-1; col<=Math.floor(x)+1; col++) {
      const i = row*grid.width+col, d = (row+.5-y)**2+(col+.5-x)**2;
      if (grid.cells[grid.owner[i]]===cell && d<best) { best=d; index=i; }
    }
  }
  return index===undefined ? null : {cell,index};
}

function interpolateDensity(grid, domain, counts, observed) {
  const values = new Map(domain.active.map(c => [c.id,(counts.get(c.id)||0)/(c.area*observed)]));
  const result = new Float32Array(grid.owner.length).fill(NaN);
  domain.pixels.forEach((i,j) => {
    const weights = domain.weights[j];
    if (weights.length) result[i] = weights.reduce((s,[id,w]) => s+values.get(id)*w,0);
  });
  return result;
}

const surfacePalettes = {
  YlOrRd: ["#ffffcc","#ffeda0","#fed976","#feb24c","#fd8d3c","#e31a1c","#800026"],
  Inferno: ["#000004","#320a5e","#781c6d","#bb3754","#ed6925","#fbb61a","#fcffa4"]
};

function surfaceScale(fields,pixels,adaptive) {
  const fixed = [0,.25,1,2,4,7,15];
  if (!adaptive) return fixed;
  const values = fields.flatMap(field => pixels.map(i=>field[i]).filter(v=>v>0 && Number.isFinite(v)));
  if (!values.length) return [];
  values.sort((a,b)=>a-b);
  const top = values[Math.ceil(values.length*.98)-1];
  return fixed.map((_,i)=>top*i/6);
}

// Marching squares on pixel centres. Require all four samples inside the H3 mask.
function contourPath({width,height},domain,field,stops) {
  const mask = new Uint8Array(width*height);
  for (const i of domain.pixels) mask[i] = Number.isFinite(field[i]);
  const segments = [];
  const levels = stops.filter(s=>s>0);
  for (const i of domain.pixels) {
    if (i%width===width-1 || !mask[i] || !mask[i+1] || !mask[i+width] || !mask[i+width+1]) continue;
    const x = i%width+.5, y = Math.floor(i/width)+.5;
    const a = field[i], b = field[i+1], c = field[i+width+1], d = field[i+width];
    for (const s of levels) {
      if (s<=Math.min(a,b,c,d) || s>Math.max(a,b,c,d)) continue;
      const hits = [];
      if ((a>=s)!==(b>=s)) hits.push([x+(s-a)/(b-a),y]);
      if ((b>=s)!==(c>=s)) hits.push([x+1,y+(s-b)/(c-b)]);
      if ((d>=s)!==(c>=s)) hits.push([x+(s-d)/(c-d),y+1]);
      if ((a>=s)!==(d>=s)) hits.push([x,y+(s-a)/(d-a)]);
      // Resolve saddle cells using the bilinear interpolant.
      if (hits.length===4 && (a-s)*(c-s)<(b-s)*(d-s)) hits.unshift(hits.pop());
      for (let j=0;j<hits.length;j+=2) segments.push("M"+hits[j]+"L"+hits[j+1]);
    }
  }
  return segments.join("");
}

function surfaceOverlay(grid,url,path,palette,outline,clipId) {
  const svgNode = tag=>document.createElementNS("http://www.w3.org/2000/svg",tag);
  const svg = svgNode("svg");
  svg.setAttribute("viewBox",`0 0 ${grid.width} ${grid.height}`);
  svg.setAttribute("preserveAspectRatio","none");
  const image = svgNode("image");
  const clip = svgNode("clipPath"), border = svgNode("path");
  clip.id = clipId;
  border.setAttribute("d",outline);
  clip.append(border);
  svg.append(clip);
  image.setAttribute("clip-path","url(#"+clipId+")");
  image.setAttribute("href",url);
  image.setAttribute("width",grid.width);
  image.setAttribute("height",grid.height);
  svg.append(image);
  const dark = palette===surfacePalettes.Inferno;
  if (path) for (const [color,width] of [[dark?"#271c30":"#fffbea",3],[dark?"#fff":"#30231e",1.5]]) {
    const line = svgNode("path");
    line.setAttribute("d",path);
    line.setAttribute("fill","none");
    line.setAttribute("stroke",color);
    line.setAttribute("stroke-width",width);
    line.setAttribute("stroke-opacity",width === 3 ? .55 : 1);
    line.setAttribute("stroke-linecap","round");
    line.setAttribute("vector-effect","non-scaling-stroke");
    svg.append(line);
  }
  return L.svgOverlay(svg,grid.bounds,{pane:"surface"});
}

function drawSurface(grid,domain,field,stops,palette) {
  const canvas = document.createElement("canvas");
  canvas.width = grid.width;
  canvas.height = grid.height;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(grid.width,grid.height);
  const colors = palette.map(hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)));
  for (const i of domain.pixels) {
    const v = field[i];
    if (!Number.isFinite(v)) continue;
    let k = 1;
    while (k<6 && v>stops[k]) k++;
    const t = Math.min(1,(v-stops[k-1])/(stops[k]-stops[k-1]));
    for (let c=0; c<3; c++)
      image.data[4*i+c] = colors[k-1][c]*(1-t)+colors[k][c]*t;
    image.data[4*i+3] = 255;
  }
  // Supply a one-pixel colour margin for bilinear filtering beneath the SVG clip.
  // The numerical field, its mask and the scale statistics stay unchanged.
  if (domain.outline) {
    const rgba = new Uint32Array(image.data.buffer);
    for (const i of domain.pixels) {
      if (!rgba[i]) continue;
      for (const dy of [-grid.width,0,grid.width]) for (const dx of [-1,0,1]) {
        const j = i+dy+dx;
        if (!rgba[j]) rgba[j] = rgba[i];
      }
    }
  }
  ctx.putImageData(image,0,0);
  return canvas.toDataURL();
}

function configureSurface(map,features,demand) {
  const pane = map.createPane("surface");
  pane.style.zIndex = "350";
  pane.style.pointerEvents = "none";
  const divider = L.DomUtil.create("div","surface_divider",map.getContainer());
  divider.hidden = true;
  const tip = L.tooltip({className:"surface_tip",offset:[10,0]});
  const status = el("kde_status"), ramp = el("color_ramp");
  const format = v => v>0 && v<.001 ? v.toExponential(1).replace(".",",") :
    v.toLocaleString("vi-VN",{maximumSignificantDigits:3});
  let grid,domain,regionKey,source,version=0,state;
  let layers = [];

  function split() {
    if (layers.length!==2) return;
    const x = Number(el("split").value)/100;
    divider.style.left = x*100+"%";
    const start = map.latLngToContainerPoint(grid.bounds[0]).x;
    const end = map.latLngToContainerPoint(grid.bounds[1]).x;
    const cut = Math.max(0,Math.min(100,100*(map.getSize().x*x-start)/(end-start)));
    layers[0].getElement().style.clipPath = "inset(0 "+(100-cut)+"% 0 0)";
    layers[1].getElement().style.clipPath = "inset(0 0 0 "+cut+"%)";
  }
  map.on("move resize zoomend",split);
  el("split").addEventListener("input",split);
  function opacity() {
    const alpha = Number(el("opacity").value)/100;
    for (const layer of layers) {
      const root = layer.getElement();
      const fill = root.querySelector("image") || root;
      fill.style.opacity = alpha;
    }
    el("opacity_value").value = el("opacity").value+"%";
  }
  opacity();
  el("opacity").addEventListener("input",opacity);

  // Fit the central 90% of order locations on each axis, without changing filters.
  const focus = el("focus_density");
  focus.addEventListener("click",()=>{
    if (!state?.result.orders) return;
    const quantile = (axis,q) => {
      let n = 0;
      const ordered = [...domain.active].sort((a,b)=>a[axis]-b[axis]);
      return ordered.find(c=>{
        n += state.result.cells.get(c.id)||0;
        return n>=q*state.result.orders;
      })[axis];
    };
    map.fitBounds([grid.inverse(quantile("x",.05)-6,quantile("y",.05)-6),
      grid.inverse(quantile("x",.95)+6,quantile("y",.95)+6)],{padding:[18,18],maxZoom:15});
  });

  function inspect(event) {
    if (!state || !event.latlng) return;
    const sample = surfaceSample(grid,domain,...grid.project([event.latlng.lat,event.latlng.lng]));
    const label = document.createElement("span");
    if (!sample) label.textContent = "Ngoài phạm vi dữ liệu H3";
    else {
      const {cell,index:i} = sample;
      const n = state.result.cells.get(cell.id)||0;
      const lines = state.fields.map(([name,field])=>name+" ≈ "+format(field[i])+" đơn/km²/ngày");
      label.textContent = [...lines,n+" đơn ghi nhận trong ô · "+state.result.observed+" ngày quan sát"].join("\n");
    }
    tip.setContent(label).setLatLng(event.latlng);
    if (!map.hasLayer(tip)) tip.addTo(map);
  }
  map.on("mousemove click",inspect);
  map.on("mouseout dragstart",()=>tip.remove());

  function clear() {
    version++;
    state = null;
    focus.disabled = true;
    layers.forEach(layer=>layer.remove());
    layers = [];
    divider.hidden = true;
    tip.remove();
    ramp.replaceChildren();
    ramp.style.backgroundImage = "none";
    for (const id of ["scale_name","scale_note","sample_note","kde_status"]) el(id).textContent="";
  }

  async function render(result,region,aoi,ids) {
    const current = version;
    const method = el("method").value;
    const adaptive = el("scale_mode").value==="adaptive";
    el("scale_note").textContent = adaptive ?
      "Thang thay đổi theo bộ lọc và phương pháp. Chỉ so màu trong cùng lần hiển thị." :
      "Thang cố định · Giá trị từ 15 trở lên dùng cùng màu.";
    if (!result?.observed) {
      status.textContent = "Không có ngày quan sát.";
      return;
    }
    el("sample_note").textContent = (ids.size-result.cells.size)+"/"+ids.size+
      " ô ghi nhận 0 đơn theo bộ lọc. Mật độ có thể dương do lân cận. Ngoài phạm vi H3 của vùng, dữ liệu chưa đủ để ước lượng.";
    status.textContent = "Đang tính mật độ…";
    try {
      let points = [];
      if (method!=="idw" && result.orders) {
        source ??= loadJSON("./data/order_points.json");
        const days = await source;
        if (current!==version) return;
        points = filteredPoints(days,result,region,aoi);
      }
      grid ??= surfaceGrid(features);
      if (regionKey!==region) {
        domain = surfaceDomain(grid,ids);
        regionKey = region;
      }
      const fields = [];
      if (method!=="idw") fields.push(["KDE",pointDensity(points.map(grid.project),grid.width,
        grid.height,result.observed,Number(el("band").value)/1000,grid.step)]);
      if (method!=="kde") fields.push(["IDW",interpolateDensity(grid,domain,result.cells,result.observed)]);
      const stops = surfaceScale(fields.map(pair=>pair[1]),domain.pixels,adaptive);
      state = {fields,ids,result};
      focus.disabled = !result.orders;
      const fallback = !stops.length;
      if (fallback) stops.push(...surfaceScale([],[],false));
      const palette = surfacePalettes[el("palette").value];
      const contours = el("contours").checked;
      el("scale_name").textContent = adaptive && !fallback ? "P98"+(fields.length===2?" chung":"") : "Cố định";
      if (contours) el("scale_name").textContent += " · Đồng mức theo vạch màu";
      ramp.style.backgroundImage = "linear-gradient(to right,"+palette.join(",")+")";
      stops.forEach((v,i)=>{
        const tick = document.createElement("span");
        tick.textContent = (i===6?"≥":"")+format(v);
        ramp.append(tick);
      });
      for (const [,field] of fields) {
        const url = drawSurface(grid,domain,field,stops,palette);
        const path = contours ? contourPath(grid,domain,field,stops) : "";
        const layer = surfaceOverlay(grid,url,path,palette,domain.outline,"density-mask-"+layers.length);
        layers.push(layer.addTo(map));
      }
      opacity();
      divider.hidden = layers.length!==2;
      split();
      if (fallback) el("scale_note").textContent = "Không có mật độ dương để tính P98. Đang dùng thang cố định.";
      status.textContent = "";
    } catch (error) {
      if (current!==version) return;
      source = null;
      clear();
      console.error(error);
      status.textContent = "Không thể hiển thị mật độ. Kiểm tra dữ liệu bản đồ.";
    }
  }
  return {clear,render};
}
