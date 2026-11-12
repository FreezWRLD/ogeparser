import os
import sys
import zipfile

VERSIONS = {
    "origin": "5.7.0",
    "fixed": "5.7.1",
    "mixed": "5.8.0",
    "max": "6.0.0"
}
TARGETS = ["chrome", "firefox"]

def pack(version, target):
    src_dir = os.path.join("dist", version, target)
    if not os.path.exists(src_dir):
        print(f"Skipping: {src_dir} does not exist. (Run build first)")
        return False
    
    ver_str = VERSIONS.get(version, "1.0.0")
    zip_path = os.path.join("dist", f"oge-parser-{version}-{target}-v{ver_str}.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for root, dirs, files in os.walk(src_dir):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, src_dir)
                z.write(full_path, rel_path)
    print(f"Created {zip_path} ({os.path.getsize(zip_path)} bytes)")
    return True

def main():
    selected_version = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != "all" else None
    selected_target = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != "all" else None

    versions = [selected_version] if selected_version else list(VERSIONS.keys())
    targets = [selected_target] if selected_target else TARGETS

    count = 0
    for v in versions:
        for t in targets:
            if pack(v, t):
                count += 1
    print(f"\nDone: {count} zip packages created.")

if __name__ == "__main__":
    main()
