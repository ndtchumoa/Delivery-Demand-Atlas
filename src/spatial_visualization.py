"""Static Atlas maps with a vector H3 boundary and shared colour scale."""
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
from matplotlib.colors import FuncNorm, LinearSegmentedColormap
from matplotlib.path import Path
import numpy as np
from scipy.ndimage import distance_transform_edt


def plot_surfaces(grid, fields, adaptive=False, *, include_h3=False):
    """Draw the central order cluster. Scale statistics use the entire domain."""
    stops = np.array([0, .25, 1, 2, 4, 7, 15])
    colors = ["#ffffcc", "#ffeda0", "#fed976", "#feb24c", "#fd8d3c", "#e31a1c", "#800026"]
    if adaptive:
        positive = np.concatenate([a[a > 0] for a in fields.values()])
        if positive.size:
            stops = np.linspace(0, np.quantile(positive, .98, method="inverted_cdf"), 7)
        colors = ["#000004", "#320a5e", "#781c6d", "#bb3754", "#ed6925", "#fbb61a", "#fcffa4"]
    # Atlas gives each interval equal space, including the narrow 0–0.25 band.
    levels = np.linspace(0, 1, len(stops))
    cmap = LinearSegmentedColormap.from_list("Atlas", colors)
    norm = FuncNorm((lambda v: np.interp(v, stops, levels),
                     lambda v: np.interp(v, levels, stops)), 0, stops[-1], clip=True)
    boundary = Path.make_compound_path(*(Path(np.vstack([p, p[0]]), closed=True)
                                         for p in grid.polygons))
    # Match the demo's focus button using count-weighted H3 centre quantiles.
    limits = list(grid.extent)
    if len(grid.points):
        limits = []
        for axis in ("x", "y"):
            cells = grid.cells.sort_values(axis)
            idx = cells.orders.cumsum().searchsorted(np.array([.05, .95]) * len(grid.points))
            limits.extend(cells[axis].to_numpy()[idx] + np.array([-6, 6]) * grid.step)
    count = len(fields) + int(include_h3)
    fig, axes = plt.subplots(1, count, figsize=(5*count+1, 5.5),
                             layout="constrained", squeeze=False)
    panels = iter(axes.flat)
    if include_h3:
        ax = next(panels)
        cells = PolyCollection(grid.polygons, array=grid.cells.density.to_numpy(),
                               cmap=cmap, norm=norm, edgecolors="white", linewidths=.35)
        ax.add_collection(cells)
        ax.set_aspect("equal")
        ax.set_title("Mật độ theo ô H3")
    # Fill the interpolation margin only. The vector clip bounds visible pixels.
    nearest = distance_transform_edt(~grid.mask, return_distances=False, return_indices=True)
    for ax, (title, field) in zip(panels, fields.items()):
        image = ax.imshow(field[tuple(nearest)], origin="lower", extent=grid.extent,
                          interpolation="bilinear", cmap=cmap, norm=norm)
        image.set_clip_path(boundary, ax.transData)
        ax.set_title(title)
    for ax in axes.flat:
        ax.axis(limits)
        ax.set(xlabel="Đông (km)", ylabel="Bắc (km)", facecolor="#efede8")
    bar = fig.colorbar(image, ax=axes, ticks=stops, shrink=.85, extend="max")
    bar.set_label("Đơn/km²/ngày quan sát")
    bar.set_ticklabels([f"{s:.3g}".replace(".", ",") for s in stops])
    plt.show()
