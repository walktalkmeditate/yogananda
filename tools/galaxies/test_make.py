import numpy as np
from make import toward


def heading(ra: float, dec: float) -> tuple[float, float]:
    x, y, z = toward(np.array([ra]), np.array([dec]))[:, 0]
    return float(np.degrees(np.arctan2(y, x)) % 360), float(np.degrees(np.arcsin(z)))


def test_the_virgo_cluster_is_where_astronomers_have_it():
    along, over = heading(187.7059, 12.3911)
    assert abs(along - 102.88) < 0.1
    assert abs(over - -2.35) < 0.1


def test_the_coma_cluster_too():
    along, over = heading(194.9531, 27.9807)
    assert abs(along - 89.6) < 0.2
    assert abs(over - 8.3) < 0.2


def test_every_way_is_one_long():
    ways = toward(np.array([0.0, 90.0, 200.0]), np.array([0.0, -45.0, 80.0]))
    assert np.allclose(np.linalg.norm(ways, axis=0), 1, atol=1e-6)
