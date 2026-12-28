-- Lesetest in der Projektdatenbank. IDs 1 bis 16 entsprechen den Länderschlüsseln.
-- Ein gültiger Test liefert je Punkt zehn verschiedene Jahre und je Jahr genau einen Treffer.
WITH coords(id, lon, lat) AS (
  VALUES
    (1, 10.30953, 53.93629),
    (2, 9.99239, 53.55041),
    (3, 9.9402, 51.52838),
    (4, 8.808, 53.07594),
    (5, 6.95809, 50.94131),
    (6, 8.68163, 50.11057),
    (7, 8.27313, 49.99973),
    (8, 8.41212, 49.0094),
    (9, 11.57831, 48.13904),
    (10, 6.99662, 49.23483),
    (11, 13.35326, 52.5445),
    (12, 12.96496, 52.45827),
    (13, 11.41613, 53.62649),
    (14, 13.73517, 51.05453),
    (15, 11.64005, 52.13144),
    (16, 11.02439, 50.97821)
), points AS (
  SELECT id, extensions.ST_SetSRID(extensions.ST_MakePoint(lon::float8, lat::float8),4326) AS pt
  FROM coords
), editions AS (
  SELECT DISTINCT s.boundary, s.level_code, extract(year FROM e.day)::int AS year
  FROM registry.wm_sets s
  JOIN registry.wm_elections e USING (election)
  WHERE s.variant = 'original' AND s.published AND e.country = 'DE' AND e.kind = 'BT'
), hits AS (
  SELECT p.id, e.year, r.nr
  FROM points p CROSS JOIN editions e
  JOIN registry.wm_regions r USING (boundary, level_code)
  WHERE e.year < 2009 AND extensions.ST_Covers(r.geom,p.pt)
  UNION ALL
  SELECT p.id, e.year, r.nr
  FROM points p CROSS JOIN editions e
  JOIN registry.wm_wk_detail r USING (boundary, level_code)
  WHERE e.year >= 2009 AND extensions.ST_Covers(r.geom,p.pt)
)
SELECT p.id, count(h.nr) AS n,
       count(h.nr) = 10 AND count(DISTINCT h.year) = 10 AS eindeutig,
       jsonb_object_agg(h.year::text,h.nr) FILTER (WHERE h.year IS NOT NULL) AS years
FROM points p LEFT JOIN hits h USING (id)
GROUP BY p.id ORDER BY p.id;
