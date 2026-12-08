"""Export delivery completion events for the Jilin atlas."""
import argparse
import csv
from collections import defaultdict
from datetime import datetime
import json
from pathlib import Path

from . import config


OUTPUT = config.PROJECT_ROOT / "demo" / "data" / "delivery_stops.json"
REQUIRED_COLUMNS = {"courier_id", "delivery_time", "delivery_gps_lat", "delivery_gps_lng"}


def deliveryCoordinates(row: dict[str, str]) -> tuple[float | None, float | None]:
    try:
        lat = float(row["delivery_gps_lat"])
        lng = float(row["delivery_gps_lng"])
    except (ValueError, TypeError):
        return None, None
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        return None, None
    # The GPS placeholders near (0, 0) are outside the study area.
    if abs(lat) < 1 and abs(lng) < 1:
        return None, None
    return lat, lng


def readDeliveryStops(source: Path) -> dict:
    """Group completion events by date and courier, retaining missing GPS as gaps."""
    groups = defaultdict(lambda: defaultdict(list))
    with source.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        missing = REQUIRED_COLUMNS.difference(reader.fieldnames or [])
        if missing:
            raise ValueError("Missing delivery columns: " + ", ".join(sorted(missing)))
        for row in reader:
            courier = (row["courier_id"] or "").strip()
            if not courier:
                raise ValueError(f"Missing courier_id at CSV line {reader.line_num}")
            try:
                time = datetime.strptime(
                    f"{config.ASSUMED_YEAR}-{row['delivery_time']}", "%Y-%m-%d %H:%M:%S"
                )
            except ValueError as error:
                raise ValueError(f"Invalid delivery_time at CSV line {reader.line_num}") from error
            groups[time.date().isoformat()][courier].append(
                (time.strftime("%H:%M:%S"), *deliveryCoordinates(row))
            )
    return {
        day: {courier: sorted(stops, key=lambda stop: stop[0]) for courier, stops in sorted(couriers.items())}
        for day, couriers in sorted(groups.items())
    }


def writeDeliveryStops(routes: dict, output: Path) -> None:
    # Keep one line per date so regenerated data can be reviewed by day.
    lines = (
        f"{json.dumps(day)}:{json.dumps(couriers, separators=(',', ':'), allow_nan=False)}"
        for day, couriers in routes.items()
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text('{"routes_by_date":{\n' + ",\n".join(lines) + "\n}}\n", encoding="utf-8", newline="\n")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=config.RAW_DIR / config.RAW_FILE_NAME)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    writeDeliveryStops(readDeliveryStops(args.input), args.output)


if __name__ == "__main__":
    main()
