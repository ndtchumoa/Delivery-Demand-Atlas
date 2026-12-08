"use strict";

const heatBandwidthKm = .75;
const earthRadiusKm = 6371.0088;
const densityNumber = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const densityBins = [
  { max: 1, label: ">0–1", color: "#fff3ad" },
  { max: 5, label: ">1–5", color: "#fec96b" },
  { max: 15, label: ">5–15", color: "#f88743" },
  { max: 30, label: ">15–30", color: "#cd4335" },
  { max: Infinity, label: ">30", color: "#861c35" },
];

function cellFootprint(feature) {
  const ring = feature.geometry.coordinates[0].slice(0, -1);
  const radians = Math.PI / 180;
  const center = [0, 1].map(axis => ring.reduce((sum, spot) => sum + spot[axis], 0) / ring.length);
  const [longitude, latitude] = center.map(value => value * radians);
  // Project each small H3 polygon onto the local plane before measuring its area.
  const projected = ring.map(([lng, lat]) => [
    (lng * radians - longitude) * earthRadiusKm * Math.cos(latitude),
    (lat * radians - latitude) * earthRadiusKm,
  ]);
  const area = Math.abs(projected.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = projected[(index + 1) % projected.length];
    return sum + x * nextY - nextX * y;
  }, 0)) / 2;
  return { id: feature.id, longitude, latitude, area };
}

function indexDensity(features) {
  const footprints = [...features.values()].map(cellFootprint);
  return new Map(footprints.map(cell => {
    const neighbors = [];
    let area = 0;
    for (const neighbor of footprints) {
      const dy = cell.latitude - neighbor.latitude;
      const dx = (cell.longitude - neighbor.longitude) * Math.cos((cell.latitude + neighbor.latitude) / 2);
      const distanceSquared = (dx * dx + dy * dy) * earthRadiusKm ** 2;
      const scaledDistanceSquared = distanceSquared / heatBandwidthKm ** 2;
      if (scaledDistanceSquared > 9) continue;
      const weight = Math.exp(-scaledDistanceSquared / 2);
      neighbors.push([neighbor.id, weight]);
      area += weight * neighbor.area;
    }
    return [cell.id, { neighbors, area }];
  }));
}

function smoothDensity(footprints, result) {
  const density = new Map();
  if (!result?.observed || !result.orders) return density;
  for (const [id, { neighbors, area }] of footprints) {
    const weightedOrders = neighbors.reduce((sum, [neighbor, weight]) =>
      sum + weight * (result.cells.get(neighbor) || 0), 0);
    if (weightedOrders > 0) density.set(id, weightedOrders / (area * result.observed));
  }
  return density;
}
