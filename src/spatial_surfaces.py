"""City-scale demand surfaces. Coordinates and distances are in local kilometres."""
from dataclasses import dataclass

from matplotlib.path import Path
import numpy as np
import pandas as pd
from scipy.ndimage import convolve1d
from scipy.spatial import cKDTree

from .data_loader import loadRawDelivery
from .map_data import cellFeature
from .preprocessing import validateDemandOrders
from .spatial_aggregation import assignH3Cells, auditCoordinates


@dataclass
class Grid:
    x: np.ndarray
    y: np.ndarray
    owner: np.ndarray
    points: np.ndarray
    cells: pd.DataFrame
    days: int
    step: float
    polygons: tuple = ()

    @property
    def mask(self):
        return self.owner >= 0

    @property
    def extent(self):
        half = self.step / 2
        return (self.x[0]-half, self.x[-1]+half, self.y[0]-half, self.y[-1]+half)

    def raster(self, values):
        result = np.full(self.owner.shape, np.nan)
        result[self.mask] = values
        return result


def load_orders(path, columns=None):
    """Read LaDe-D or a CSV with one row per event and a mapped timestamp."""
    if columns is None:
        orders = validateDemandOrders(loadRawDelivery(path))
    else:
        orders = pd.read_csv(path).rename(columns=columns)
        if not {"lat", "lng", "accept_dt"} <= set(orders):
            raise ValueError("Map CSV columns to lat, lng and accept_dt.")
        orders["accept_dt"] = pd.to_datetime(orders["accept_dt"], errors="raise")
        orders["ds_date"] = orders.accept_dt.dt.normalize()
        if "region_id" not in orders:
            orders["region_id"] = "all"
    if orders.empty or orders.accept_dt.isna().any():
        raise ValueError("Expected nonempty orders with valid acceptance times.")
    return orders


def build_grid(orders, *, start=None, end=None, hours=(0, 24), region=None,
               aoi=None, resolution=8, step_m=80):
    """Hold coverage fixed by region across time, hour and AOI filters."""
    if not (0 <= hours[0] < hours[1] <= 24) or not np.isfinite(step_m) or step_m <= 0:
        raise ValueError("Expected a positive grid step and hours within [0, 24].")
    dates = orders.ds_date
    start = dates.min() if start is None else pd.Timestamp(start)
    end = dates.max() if end is None else pd.Timestamp(end)
    days = dates[dates.between(start, end)].nunique()
    if not days:
        raise ValueError("No observed city days in this period.")
    base = orders if region is None else orders.loc[orders.region_id == region]
    if base.empty:
        raise ValueError("Unknown region.")
    base, _ = auditCoordinates(base)
    if base.empty or base.lat.abs().max() >= 85:
        raise ValueError("Expected valid coordinates within ±85 degrees latitude.")
    base["cell"] = assignH3Cells(base, resolution)
    selected = base.ds_date.between(start, end) & base.accept_dt.dt.hour.between(
        hours[0], hours[1], inclusive="left")
    if aoi is not None:
        selected &= base["aoi_type"] == aoi
    events = base.loc[selected]
    cells = pd.DataFrame(index=sorted(base.cell.unique()))
    cells["orders"] = events.cell.value_counts().reindex(cells.index, fill_value=0)
    # Same rounded vertices, mean vertex centres and planar areas as Atlas.
    rings = [np.array(cellFeature(i)["geometry"]["coordinates"][0][:-1]) for i in cells.index]
    centres = np.array([ring.mean(axis=0) for ring in rings])
    lon, lat = centres.T
    areas = []
    for ring, centre in zip(rings, centres):
        u, v = (6371.0088 * np.deg2rad(ring - centre)).T
        u *= np.cos(np.deg2rad(centre[1]))
        areas.append(abs(u @ np.roll(v, -1) - v @ np.roll(u, -1)) / 2)
    cells["km2"] = areas
    cells["density"] = cells.orders / (cells.km2 * days)
    phi, lam = np.deg2rad([lat.mean(), lon.mean()])
    radius = 6371.0088 * np.cos(phi)
    origin = np.arcsinh(np.tan(phi))

    def project(latitudes, longitudes):
        east = radius * (np.deg2rad(longitudes) - lam)
        north = radius * (np.arcsinh(np.tan(np.deg2rad(latitudes))) - origin)
        return np.column_stack((east, north))

    cells[["x", "y"]] = project(lat, lon)
    points = project(events.lat.to_numpy(), events.lng.to_numpy())
    step = step_m / 1000
    polygons = tuple(project(ring[:, 1], ring[:, 0]) for ring in rings)
    margin = max(1., max(abs(p - c).max() for p, c in zip(polygons, cells[["x", "y"]].to_numpy())))
    left, top = cells.x.min() - margin, cells.y.max() + margin
    size = np.ceil((np.ptp(cells[["x", "y"]].to_numpy(), axis=0) + 2*margin) / step)
    if np.prod(size) > 4_000_000 or max(size * step) > 500:
        raise ValueError("Use a city-scale extent and a coarser raster.")
    x = left + (np.arange(size[0]) + .5) * step
    y = top - (np.arange(size[1])[::-1] + .5) * step
    owner = np.full((len(y), len(x)), -1, dtype=np.int32)
    for i, polygon in enumerate(polygons):
        lo, hi = polygon.min(axis=0), polygon.max(axis=0)
        cols = np.flatnonzero((x >= lo[0]) & (x <= hi[0]))
        rows = np.flatnonzero((y >= lo[1]) & (y <= hi[1]))
        c, r = np.meshgrid(cols, rows)
        inside = Path(polygon).contains_points(np.c_[x[c.ravel()], y[r.ravel()]])
        owner[r.ravel()[inside], c.ravel()[inside]] = i
    if not (owner >= 0).any():
        raise ValueError("Grid too coarse for the selected H3 resolution.")
    return Grid(x, y, owner, points, cells, days, step, polygons)


def kde(grid, bandwidth_m=750):
    """Bilinear mass assignment and a Gaussian truncated at four sigma."""
    sigma = bandwidth_m / 1000 / grid.step
    if not np.isfinite(sigma) or sigma <= 0:
        raise ValueError("Bandwidth must be positive.")
    mass = np.zeros_like(grid.owner, dtype=float)
    u, v = ((grid.points - [grid.x[0], grid.y[0]]) / grid.step).T
    # One guard pixel per side keeps edge events in the convolution.
    mass = np.pad(mass, 1)
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    for dx, wx in [(0, 1-(u-i)), (1, u-i)]:
        for dy, wy in [(0, 1-(v-j)), (1, v-j)]:
            np.add.at(mass, (j+dy+1, i+dx+1), wx*wy)
    pad = int(np.ceil(4*sigma))
    kernel = np.exp(-.5 * (np.arange(-pad, pad+1) / sigma)**2)
    smooth = convolve1d(mass, kernel, axis=1, mode="constant")
    smooth = convolve1d(smooth, kernel, axis=0, mode="constant")[1:-1, 1:-1]
    return grid.raster(smooth[grid.mask] / (2*np.pi*(bandwidth_m/1000)**2 * grid.days))


def idw(grid, radius_m=2250, power=2, modified=True):
    """Modified Shepard or ordinary IDW, with a strict finite search radius."""
    radius = radius_m / 1000
    if not np.isfinite([power, radius]).all() or min(power, radius) <= 0:
        raise ValueError("Radius and power must be positive.")
    row, col = np.nonzero(grid.mask)
    queries = cKDTree(np.column_stack((grid.x[col], grid.y[row])))
    centres = cKDTree(grid.cells[["x", "y"]].to_numpy())
    pairs = queries.sparse_distance_matrix(centres, radius, output_type="coo_matrix")
    near = (pairs.data > 1e-10) & (pairs.data < radius)
    weights = (1 / pairs.data[near] - (1 / radius if modified else 0)) ** power
    values = grid.cells.density.to_numpy()
    total = np.bincount(pairs.row[near], weights, minlength=len(row))
    sums = np.bincount(pairs.row[near], weights * values[pairs.col[near]], minlength=len(row))
    result = np.divide(sums, total, out=np.full(len(row), np.nan), where=total > 0)
    exact = pairs.data <= 1e-10
    result[pairs.row[exact]] = values[pairs.col[exact]]
    return grid.raster(result)
