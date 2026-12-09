"""Fetch the explicitly listed lexical inputs and verify their frozen SHA-256 values."""
import argparse
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import shutil
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "data/lexicon_sources.json"
RAW = ROOT / "data/raw/lexicon_42_6a"


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def fetch(file):
    name, url = file["name"], file["url"]
    target = RAW / name
    if not target.is_file():
        temporary = target.with_suffix(target.suffix + ".part")
        try:
            with urlopen(Request(url, headers={"User-Agent": "OBCDLE lexical research/1.0"}), timeout=40) as response:
                with temporary.open("wb") as output:
                    shutil.copyfileobj(response, output)
            if file.get("sha256") and sha(temporary) != file["sha256"]:
                raise ValueError("download does not match frozen SHA-256")
            temporary.replace(target)
        finally:
            temporary.unlink(missing_ok=True)
    result = sha(target)
    if file.get("sha256") and result != file["sha256"]:
        raise ValueError("local file does not match frozen SHA-256")
    return {"sha256": result, "bytes": target.stat().st_size}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="Verify local files without network access")
    args = parser.parse_args()
    files = [file for source in json.loads(CATALOG.read_text(encoding="utf-8"))["sources"] for file in source["files"]]
    RAW.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=6) as pool:
        if args.verify:
            results = [(file, pool.submit(sha, RAW / file["name"])) for file in files]
        else:
            results = [(file, pool.submit(fetch, file)) for file in files]
        manifest, failures = {}, 0
        for file, future in results:
            try:
                value = future.result()
                if args.verify and value != file.get("sha256"):
                    raise ValueError("missing or invalid frozen SHA-256")
                manifest[file["name"]] = value
                print(file["name"], value)
            except (OSError, ValueError) as exc:
                failures += 1
                print(file["name"], "FAILED", exc)
    if not args.verify:
        (RAW / "downloads.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return int(bool(failures))


if __name__ == "__main__":
    raise SystemExit(main())
