"""Numerical checks on small, independent fixtures."""
from io import StringIO
import unittest

import numpy as np
import pandas as pd

from src.spatial_surfaces import Grid, build_grid, idw, kde, load_orders


class SurfaceTests(unittest.TestCase):
    def setUp(self):
        self.orders = load_orders(StringIO(
            "north,east,stamp\n"
            "43.9,126.5,2023-01-01 08:00\n"
            "43.9,126.5,2023-01-01 09:00\n"
            "43.91,126.51,2023-01-03 11:00\n"
        ), {"north": "lat", "east": "lng", "stamp": "accept_dt"})

    def test_fixed_coverage_and_observed_days(self):
        grid = build_grid(self.orders, hours=(8, 9))
        self.assertEqual(grid.days, 2)
        self.assertEqual(len(grid.points), 1)
        self.assertEqual(sorted(grid.cells.orders), [0, 1])
        self.assertAlmostEqual((grid.cells.density * grid.cells.km2).sum(), .5)
        empty = build_grid(self.orders, hours=(12, 13))
        np.testing.assert_array_equal(empty.owner, grid.owner)
        for field in [idw(empty), kde(empty)]:
            self.assertTrue(np.isnan(field[~grid.mask]).all())
            self.assertTrue((field[grid.mask] == 0).all())
        with self.assertRaises(ValueError):
            build_grid(self.orders, start="2023-01-02", end="2023-01-02")

    def test_kde_integral(self):
        axis = np.arange(-10, 11) * .1
        grid = Grid(axis, axis, np.zeros((21, 21)), np.array([[.03, .025]]),
                    pd.DataFrame(), 2, .1)
        # Atlas truncates the continuous kernel at four sigma without renormalizing.
        density = kde(grid, 150)
        self.assertAlmostEqual(density.sum() * .01, .5, delta=.0001)
        grid.points = np.array([[0., 0.]])
        self.assertAlmostEqual(kde(grid, 150)[10, 10], 1 / (4 * np.pi * .15**2))

    def test_shepard_weights_and_radius(self):
        cells = pd.DataFrame({"x": [0., 3.], "y": [0., 0.], "density": [2., 12.]})
        grid = Grid(np.array([0., 1., 3., 7.]), np.array([0.]), np.zeros((1, 4)),
                    np.empty((0, 2)), cells, 1, 1.)
        # At x=1, modified weights are 9:1, ordinary weights are 4:1.
        np.testing.assert_allclose(idw(grid, 4000), [[2., 3., 12., np.nan]])
        np.testing.assert_allclose(idw(grid, 4000, modified=False), [[2., 4., 12., np.nan]])
