"""Create a local, unpublished Pages candidate from the verified Chain and RC4 snapshots."""
import hashlib
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/processed/lexicon_production_rc4"
OUT = ROOT / "data/processed/github-pages-release/sekizle-rc4"
SOURCE_NAMES = ("ud-boun", "tr-wiktionary")
VERSION = "2026-12-11-rc4"


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def checks(directory):
    entries = dict(line.split("  ", 1)[::-1] for line in (directory / "SHA256SUMS").read_text(encoding="utf-8").splitlines())
    for name, digest in entries.items():
        path = (directory / name).resolve()
        if not path.is_relative_to(directory.resolve()) or sha(path) != digest:
            raise ValueError(f"Checksum mismatch: {name}")
    return entries


def write_checks(directory, files):
    hashes = {name: sha(directory / name) for name in files}
    (directory / "SHA256SUMS").write_text(
        "".join(f"{digest}  {name}\n" for name, digest in sorted(hashes.items())), encoding="utf-8", newline="\n",
    )
    return hashes


def copy_file(source, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)


def write_dictionary(target):
    original = read_json(SOURCE / "manifest.json")
    root_hashes = checks(SOURCE)
    inputs = {name: checks(SOURCE / name) for name in SOURCE_NAMES}
    if original["version"] != VERSION or original["source_manifests"] != {
        name: hashes["manifest.json"] for name, hashes in inputs.items()
    }:
        raise ValueError("Unrecognized RC4 inputs")
    for name in ("sekizle_guesses.txt", "sekizle_answers.txt", "ATTRIBUTION.md"):
        if original["files"][name] != root_hashes[name]:
            raise ValueError(f"RC4 manifest mismatch: {name}")
        copy_file(SOURCE / name, target / name)
    guess_rows = (target / "sekizle_guesses.txt").read_text(encoding="utf-8").splitlines()
    answer_rows = (target / "sekizle_answers.txt").read_text(encoding="utf-8").splitlines()
    guesses, answers = set(guess_rows), set(answer_rows)
    if len(guess_rows) != len(guesses) or len(answer_rows) != len(answers) or not answers <= guesses:
        raise ValueError("Invalid RC4 lists")
    source_manifests = {}
    for name in SOURCE_NAMES:
        directory = target / name
        for filename in ("ATTRIBUTION.md", "LICENSE.txt"):
            if filename not in inputs[name]:
                raise ValueError(f"Missing source attestation: {name}/{filename}")
            copy_file(SOURCE / name / filename, directory / filename)
        filenames = ["ATTRIBUTION.md", "LICENSE.txt"]
        if name == "tr-wiktionary":
            page_file = "PAGE_ATTRIBUTION.tsv"
            if page_file not in inputs[name]:
                raise ValueError("Wiktionary attribution is unverified")
            with (SOURCE / name / page_file).open(encoding="utf-8") as stream:
                header = next(stream)
                rows = [line for line in stream if line.split("\t", 1)[0] in guesses]
            (directory / page_file).write_text(header + "".join(rows), encoding="utf-8", newline="\n")
            filenames.append(page_file)
        manifest = read_json(SOURCE / name / "manifest.json")
        write_json(directory / "manifest.json", {
            "version": VERSION, "license": "CC-BY-SA-4.0", "status": "candidate_not_approved",
            "source": manifest["source"], "upstream_package_manifest_sha256": inputs[name]["manifest.json"],
            "files": {file: sha(directory / file) for file in filenames},
        })
        source_manifests[name] = write_checks(directory, filenames + ["manifest.json"])["manifest.json"]
    filenames = ["sekizle_guesses.txt", "sekizle_answers.txt", "ATTRIBUTION.md"]
    write_json(target / "manifest.json", {
        "version": VERSION, "scope": "sekizle-pages-rc4", "license": "CC-BY-SA-4.0",
        "status": "candidate_not_approved", "human_review": "pending",
        "counts": {"guesses": len(guesses), "answers": len(answers)},
        "upstream_package_manifest_sha256": root_hashes["manifest.json"],
        "source_manifests": source_manifests, "files": {file: sha(target / file) for file in filenames},
    })
    write_checks(target, filenames + ["manifest.json"])


def build():
    if OUT.exists():
        raise FileExistsError(f"Candidate already exists: {OUT.relative_to(ROOT)}")
    chain = ROOT / "release/pages"
    chain_files = checks(chain)
    write_dictionary(OUT / "release/sekizle-dictionary")
    for name in (*chain_files, "README.md", "SHA256SUMS"):
        copy_file(chain / name, OUT / "release/pages" / name)
    for name in (".env.example", ".gitattributes", ".gitignore", "index.html", "package.json", "package-lock.json",
                 "eslint.config.js", "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json", "vite.config.ts",
                 "scripts/validate_release_data.py", "scripts/sekizleDictionary.ts", "tests/test_validate_release_data.py",
                 "supabase/migrations/202612110001_word_reports.sql", "supabase/tests/word_reports.sql"):
        copy_file(ROOT / name, OUT / name)
    for path in sorted((ROOT / "tests").glob("*.test.mjs")):
        copy_file(path, OUT / "tests" / path.name)
    for directory, extensions in (("src", {".tsx", ".ts", ".css"}), ("public", {".svg"})):
        for path in sorted((ROOT / directory).rglob("*")):
            if path.is_file() and path.suffix in extensions:
                copy_file(path, OUT / path.relative_to(ROOT))
    copy_file(ROOT / "scripts/sekizle-pages-workflow.yml", OUT / ".github/workflows/pages.yml")
    copy_file(ROOT / "docs/SEKIZLE_PAGES_CANDIDATE.md", OUT / "README.md")
    files = {path.relative_to(OUT).as_posix(): sha(path) for path in sorted(OUT.rglob("*")) if path.is_file()}
    write_json(OUT / "FILES.json", {"version": VERSION, "status": "candidate_not_approved", "files": files})
    write_checks(OUT, list(files) + ["FILES.json"])
    print(f"{len(files) + 2} files, including FILES.json and SHA256SUMS")


if __name__ == "__main__":
    build()
