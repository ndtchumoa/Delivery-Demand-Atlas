"use strict";

function filteredPoints(days, result, region, aoi) {
  const points = [];
  for (const day of result.days) {
    for (const [lat, lng, r, type] of days[day] || []) {
      if ((region && String(r) !== region) || (aoi && String(type) !== aoi)) continue;
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) >= 85 || Math.abs(lng) > 180)
        throw new Error("Invalid coordinates");
      points.push([lat, lng]);
    }
  }
  if (points.length !== result.orders) throw new Error("Order count mismatch");
  return points;
}

// Bilinear deposition conserves event weight. Convolve along each axis separately.
// Pad the grid so edge points contribute even when the final field is cropped.
function pointDensity(points, width, height, observed, bandwidth = heatBandwidthKm, step = heatBandwidthKm/8) {
  const sigma = bandwidth / step, pad = Math.ceil(4*sigma);
  const stride = width + 2*pad, rows = height + 2*pad;
  const mass = new Float64Array(stride*rows);
  for (const [x,y] of points) {
    const u = x+pad-.5, v = y+pad-.5;
    const a = Math.floor(u), b = Math.floor(v);
    if (a<0 || a>=stride-1 || b<0 || b>=rows-1) continue;
    const dx = u-a, dy = v-b, i = b*stride+a;
    mass[i] += (1-dx)*(1-dy);
    mass[i+1] += dx*(1-dy);
    mass[i+stride] += (1-dx)*dy;
    mass[i+stride+1] += dx*dy;
  }
  const kernel = Float64Array.from({length: 2*pad+1}, (_,i) =>
    Math.exp(-.5*((i-pad)/sigma)**2));
  const horizontal = new Float64Array(rows*width);
  for (let y=0; y<rows; y++) for (let x=0; x<stride; x++) {
    const n = mass[y*stride+x];
    if (!n) continue;
    const end = Math.min(width,x+1);
    for (let j=Math.max(0,x-2*pad); j<end; j++)
      horizontal[y*width+j] += n*kernel[x-j];
  }
  const field = new Float32Array(height*width);
  const scale = 1/(2*Math.PI*bandwidth**2*observed);
  for (let y=0; y<rows; y++) for (let x=0; x<width; x++) {
    const n = horizontal[y*width+x]*scale;
    if (!n) continue;
    const end = Math.min(height,y+1);
    for (let j=Math.max(0,y-2*pad); j<end; j++)
      field[j*width+x] += n*kernel[y-j];
  }
  return field;
}
