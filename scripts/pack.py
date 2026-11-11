import os
import sys
import zipfile

def pack(target):
    src_dir = os.path.join("dist", target)
    if not os.path.exists(src_dir):
        print(f"Error: {src_dir} does not exist. Run build first.")
        sys.exit(1)
    
    zip_path = os.path.join("dist", f"oge-parser-{target}-v5.7.0.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for root, dirs, files in os.walk(src_dir):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, src_dir)
                z.write(full_path, rel_path)
    print(f"Created {zip_path} ({os.path.getsize(zip_path)} bytes)")

def main():
    targets = [sys.argv[1]] if len(sys.argv) > 1 else ["chrome", "firefox"]
    for t in targets:
        pack(t)

if __name__ == "__main__":
    main()
