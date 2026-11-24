"""Convert the official CBS 2023 coordinate field (ITM / EPSG:2039) to WGS84.

Usage: python generate-locality-coordinates.py SOURCE.json
SOURCE is the data.gov.il datastore_search response for the resource below.
Requires pyproj==3.7.2 only when regenerating this committed browser dataset.
"""
import json
import sys
from pathlib import Path
from pyproj import Transformer

root = Path(__file__).resolve().parents[1]
source = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
known = {row["id"] for row in json.loads((root / "data/localities-cbs-2023.json").read_text(encoding="utf-8"))["localities"]}
legacy = {5000: "tel-aviv", 3000: "jerusalem", 4000: "haifa", 70: "ashdod", 7100: "ashkelon", 9000: "beer-sheva", 7400: "netanya", 6200: "bat-yam", 8300: "rishon-lezion", 7900: "petah-tikva"}
transform = Transformer.from_crs("EPSG:2039", "EPSG:4326", always_xy=True)
points = []
for row in source["result"]["records"]:
    locality = row["סמל יישוב"]
    coordinate = row.get("קואורדינטות")
    if locality not in known or not coordinate:
        continue
    raw = str(int(coordinate))
    if len(raw) != 12:
        continue
    longitude, latitude = transform.transform(int(raw[:6]), int(raw[6:]))
    if not (29.4 <= latitude <= 33.4 and 34.2 <= longitude <= 35.95):
        continue
    points.append([legacy.get(locality, f"il-{locality}"), round(latitude, 5), round(longitude, 5)])
points.sort(key=lambda point: point[0])
assert len(points) > 1000
output = {"source": "https://data.gov.il/he/datasets/lamas/localities-in-israel/d47a54ff-87f0-44b3-b33a-f284c0c38e5a", "year": 2023, "source_crs": "EPSG:2039", "crs": "EPSG:4326", "points": points}
target = root / "src/features/locations/coordinates.json"
target.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"Generated {len(points)} locality coordinates")
print([point for point in points if point[0] in ("tel-aviv", "haifa", "jerusalem")])
