import csv
import json
import os
import re
import secrets
import subprocess
from datetime import datetime, timedelta, timezone

CSV_FILE = "collected_wifi_data.csv"
ERROR_LOG_FILE = "errors.log"
APP_LOG_FILE = "collector.log"
TZ_UTC5 = timezone(timedelta(hours=5))
FIELDNAMES = [
    "record_id",
    "timestamp",
    "session_id",
    "room_id",
    "measurement_point",
    "wifi_signal_percent",
    "band",
    "channel",
    "ping_ms",
    "download_speed_mbps",
    "upload_speed_mbps",
    "server_id",
    "data_source",
]


def now_iso_micro():
    return datetime.now(TZ_UTC5).strftime("%Y-%m-%dT%H:%M:%S.%f")


def log_error(room_id, point, error):
    line = f"{now_iso_micro()} {room_id}-{point}: {error}\n"
    with open(ERROR_LOG_FILE, mode="a", encoding="utf-8") as f:
        f.write(line)
    log_event(f"ERROR {room_id}-{point}: {error}")


def log_event(message):
    line = f"{now_iso_micro()} {message}\n"
    with open(APP_LOG_FILE, mode="a", encoding="utf-8") as f:
        f.write(line)


def get_wifi_info():
    result = subprocess.run(
        ["netsh", "wlan", "show", "interfaces"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
        check=True,
    )
    output = result.stdout

    signal_match = re.search(r"Signal\s*:\s*(\d+)%", output, re.IGNORECASE)
    if not signal_match:
        signal_match = re.search(r"Сигнал\s*:\s*(\d+)%", output, re.IGNORECASE)

    channel_match = re.search(r"Channel\s*:\s*(\d+)", output, re.IGNORECASE)
    if not channel_match:
        channel_match = re.search(r"Канал\s*:\s*(\d+)", output, re.IGNORECASE)

    band_match = re.search(r"Band\s*:\s*([0-9.]+\s*GHz)", output, re.IGNORECASE)
    if not band_match:
        band_match = re.search(r"Диапазон\s*:\s*([0-9.]+\s*ГГц)", output, re.IGNORECASE)

    signal_percent = int(signal_match.group(1)) if signal_match else None
    channel = int(channel_match.group(1)) if channel_match else None

    if band_match:
        raw_band = band_match.group(1).replace("ГГц", "GHz").replace(" ", "")
        band = "2.4 GHz" if "2.4" in raw_band else "5 GHz"
    elif channel is not None:
        band = "2.4 GHz" if channel <= 14 else "5 GHz"
    else:
        band = None

    return signal_percent, band, channel


def run_speedtest():
    result = subprocess.run(
        ["speedtest", "--format=json", "--accept-license", "--accept-gdpr"],
        capture_output=True,
        text=True,
        timeout=90,
        check=True,
    )
    data = json.loads(result.stdout)

    ping_ms = round(float(data["ping"]["latency"]), 2)
    download_mbps = round(float(data["download"]["bandwidth"]) * 8 / 1_000_000, 2)
    upload_mbps = round(float(data["upload"]["bandwidth"]) * 8 / 1_000_000, 2)
    server_id = int(data["server"]["id"])

    return ping_ms, download_mbps, upload_mbps, server_id


def append_row(row):
    file_exists = os.path.isfile(CSV_FILE) and os.path.getsize(CSV_FILE) > 0
    with open(CSV_FILE, mode="a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDNAMES)
        if not file_exists:
            writer.writeheader()
        writer.writerow(row)


def collect_measurement(session_id, room_id, point):
    signal_percent, band, channel = get_wifi_info()
    ping_ms, download_mbps, upload_mbps, server_id = run_speedtest()
    timestamp = datetime.now(TZ_UTC5).strftime("%Y-%m-%dT%H:%M:%S+05:00")

    row = {
        "record_id": secrets.token_hex(6),
        "timestamp": timestamp,
        "session_id": session_id,
        "room_id": room_id,
        "measurement_point": point,
        "wifi_signal_percent": signal_percent,
        "band": band,
        "channel": channel,
        "ping_ms": ping_ms,
        "download_speed_mbps": download_mbps,
        "upload_speed_mbps": upload_mbps,
        "server_id": server_id,
        "data_source": "laptop_collector",
    }
    append_row(row)
    return row


def main():
    session_id = "S" + datetime.now(TZ_UTC5).strftime("%Y%m%d_%H%M%S")
    print(f"Started session: {session_id}")
    print(f"Saving to: {CSV_FILE}")
    log_event(f"START session={session_id} file={CSV_FILE}")

    while True:
        room_id = input("Room (R1/R2/R3, or q to quit): ").strip().upper()
        if room_id == "Q":
            break
        if room_id not in ("R1", "R2", "R3"):
            print("Enter R1, R2, R3 or q.")
            continue

        point = input("Point (A/B/C): ").strip().upper()
        if point not in ("A", "B", "C"):
            print("Enter A, B or C.")
            continue

        print(f"Measuring {room_id}-{point}...")
        log_event(f"MEASURE {session_id} {room_id}-{point}")
        try:
            row = collect_measurement(session_id, room_id, point)
            msg = (
                f"SAVED {row['record_id']} {room_id}-{point} "
                f"signal={row['wifi_signal_percent']}% band={row['band']} ch={row['channel']} "
                f"ping={row['ping_ms']}ms down={row['download_speed_mbps']}Mbps "
                f"up={row['upload_speed_mbps']}Mbps server={row['server_id']}"
            )
            print(msg)
            log_event(msg)
        except FileNotFoundError as e:
            print(f"Error: {e}")
            log_error(room_id, point, e)
        except subprocess.TimeoutExpired as e:
            print(f"Timeout: {e}")
            log_error(room_id, point, e)
        except subprocess.CalledProcessError as e:
            print(f"Command failed: {e}")
            log_error(room_id, point, e)
        except Exception as e:
            print(f"Error: {e}")
            log_error(room_id, point, e)

    log_event(f"END session={session_id}")
    print("Session finished.")


if __name__ == "__main__":
    main()  