"""Build or verify a portable ZIP. Use a fixed timestamp and an explicit public file list."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MEMBERS = {
    "WarpReview.html": "WarpReview.html",
    "README.txt": "docs/guide.md",
    "LICENSE.txt": "LICENSE",
    "THIRD_PARTY_NOTICES.txt": "THIRD_PARTY_NOTICES.txt",
}


def digest(content):
    return hashlib.sha256(content).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check existing files without writing")
    args = parser.parse_args()
    version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("A stable three-part version is required")
    dist = ROOT / "dist"
    archive = dist / f"WarpReview-{version}-Windows.zip"
    checksums = dist / "SHA256SUMS.txt"
    files = {name: (ROOT / source).read_bytes() for name, source in MEMBERS.items()}
    if not args.check:
        dist.mkdir(exist_ok=True)
        with zipfile.ZipFile(archive, "w") as package:
            for name, contents in files.items():
                entry = zipfile.ZipInfo(name, (2026, 12, 14, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                package.writestr(entry, contents, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(archive) as package:
        if package.namelist() != list(files) or package.testzip() is not None:
            raise ValueError("Unexpected archive members or CRC error")
        for name, expected in files.items():
            info = package.getinfo(name)
            if (info.file_size != len(expected) or info.external_attr >> 16 != 0o100644
                    or package.read(name) != expected):
                raise ValueError(f"Packaged file differs from source: {name}")
    manifest = (f"{digest(archive.read_bytes())}  {archive.name}\n"
                f"{digest(files['WarpReview.html'])}  WarpReview.html\n").encode("ascii")
    if args.check:
        if checksums.read_bytes() != manifest:
            raise ValueError("Unexpected release digest")
    else:
        checksums.write_bytes(manifest)
    print(manifest.decode("ascii"), end="")


if __name__ == "__main__":
    main()
