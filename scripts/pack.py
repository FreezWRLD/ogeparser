# Script d'empaquetage de OGE Parser (.zip, .user.js, updates.json).
# Les bundles générés incluent `src/core/`, reconstruit par rétro-ingénierie à partir
# de l'extension originale OGE Parser v5.7 d'Helix (`helix7090`) — voir README.md (art. L122-6-1 CPI).
import json
import os
import re
import shutil
import sys
import zipfile

VERSIONS = {
    "basic": "5.7.0",
    "origin": "5.8.0",
    "max": "12.0.0"
}
TARGETS = ["chrome", "firefox"]
REPO_URL = "https://github.com/FreezWRLD/ogeparser"
SELFHOSTED_GECKO_ID = "oge-parser-max-selfhosted@iutdijon.u-bourgogne.fr"


def pack(version, target):
    src_dir = os.path.join("dist", version, target)
    if not os.path.exists(src_dir):
        print(f"Skipping: {src_dir} does not exist. (Run build first)")
        return False

    ver_str = VERSIONS.get(version, "1.0.0")
    zip_path = os.path.join("dist", f"oge-parser-{version}-{target}-v{ver_str}.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(src_dir):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, src_dir)
                z.write(full_path, rel_path)
    print(f"Created {zip_path} ({os.path.getsize(zip_path)} bytes)")
    return True


def pack_userscript(version):
    src_dir = os.path.join("dist", version, "chrome")
    manifest_path = os.path.join(src_dir, "manifest.json")
    if not os.path.exists(manifest_path):
        print(f"Skipping userscript: {manifest_path} does not exist.")
        return False

    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    cs = manifest["content_scripts"][0]
    css_parts = []
    for rel_css in cs.get("css", []):
        with open(os.path.join(src_dir, rel_css), "r", encoding="utf-8") as cf:
            css_parts.append(cf.read().strip())
    combined_css = "\n".join(css_parts)

    js_parts = []
    for rel_js in cs.get("js", []):
        with open(os.path.join(src_dir, rel_js), "r", encoding="utf-8") as jf:
            code = re.sub(r"\n?//# sourceMappingURL=.*$", "", jf.read().strip())
            js_parts.append(code)
    combined_js = "\n".join(js_parts)

    download_url = f"{REPO_URL}/releases/latest/download/oge-parser-{version}.user.js"
    match_lines = "\n".join(f"// @match        {m}" for m in cs.get("matches", []))

    header = (
        "// ==UserScript==\n"
        f"// @name         {manifest['name']}\n"
        f"// @namespace    {REPO_URL}\n"
        f"// @version      {manifest['version']}\n"
        f"// @description  {manifest['description']}\n"
        "// @author       Joachim (FreezWRLD) — basé sur OGE Parser v5.7 par Helix (helix7090)\n"
        f"{match_lines}\n"
        f"// @updateURL    {download_url}\n"
        f"// @downloadURL  {download_url}\n"
        "// @grant        none\n"
        "// @run-at       document-start\n"
        "// ==/UserScript==\n"
    )

    body = (
        "\n(function () {\n"
        "  'use strict';\n"
        "  if (!document.getElementById('oge-parser-userscript-style')) {\n"
        "    const style = document.createElement('style');\n"
        "    style.id = 'oge-parser-userscript-style';\n"
        f"    style.textContent = {json.dumps(combined_css)};\n"
        "    (document.head || document.documentElement).appendChild(style);\n"
        "  }\n"
        f"{combined_js}\n"
        "})();\n"
    )

    out_path = os.path.join("dist", f"oge-parser-{version}.user.js")
    with open(out_path, "w", encoding="utf-8", newline="\n") as out:
        out.write(header + body)
    print(f"Created {out_path} ({os.path.getsize(out_path)} bytes)")
    return True


def pack_firefox_selfhosted(version):
    if version != "max":
        return False

    src_dir = os.path.join("dist", version, "firefox")
    manifest_src = os.path.join(src_dir, "manifest.json")
    if not os.path.exists(manifest_src):
        print(f"Skipping self-hosted Firefox: {manifest_src} does not exist.")
        return False

    selfhosted_dir = os.path.join("dist", version, "firefox-selfhosted")
    if os.path.exists(selfhosted_dir):
        shutil.rmtree(selfhosted_dir)
    shutil.copytree(src_dir, selfhosted_dir)

    manifest_dst = os.path.join(selfhosted_dir, "manifest.json")
    with open(manifest_dst, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    ver_str = manifest.get("version", VERSIONS.get(version, "7.2.1"))
    gecko = manifest.setdefault("browser_specific_settings", {}).setdefault("gecko", {})
    gecko["id"] = SELFHOSTED_GECKO_ID
    gecko["update_url"] = f"{REPO_URL}/releases/latest/download/updates.json"
    strict_min = gecko.get("strict_min_version", "140.0")

    with open(manifest_dst, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
        f.write("\n")

    zip_path = os.path.join("dist", f"oge-parser-{version}-firefox-selfhosted-unsigned-v{ver_str}.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(selfhosted_dir):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, selfhosted_dir)
                z.write(full_path, rel_path)
    print(f"Created {zip_path} ({os.path.getsize(zip_path)} bytes)")

    updates_manifest = {
        "addons": {
            SELFHOSTED_GECKO_ID: {
                "updates": [
                    {
                        "version": ver_str,
                        "update_link": f"{REPO_URL}/releases/download/v{ver_str}/oge-parser-{version}-firefox-selfhosted-v{ver_str}.xpi",
                        "applications": {
                            "gecko": {
                                "strict_min_version": strict_min
                            }
                        }
                    }
                ]
            }
        }
    }
    updates_path = os.path.join("dist", "updates.json")
    with open(updates_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(updates_manifest, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"Created {updates_path} ({os.path.getsize(updates_path)} bytes)")
    return True


def pack_source(version):
    if version != "max":
        return False

    ver_str = VERSIONS.get(version, "12.0.0")
    zip_path = os.path.join("dist", f"oge-parser-{version}-source-v{ver_str}.zip")
    include_dirs = ("src", "manifests", os.path.join("assets", "icons"), "scripts", "tests")
    include_files = (
        "package.json",
        "package-lock.json",
        "tsconfig.json",
        "tsconfig.test.json",
        "webpack.config.js",
        "README.md",
        "CHANGELOG.md",
    )

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for file_name in include_files:
            if os.path.isfile(file_name):
                z.write(file_name, file_name)
        for dir_name in include_dirs:
            if not os.path.isdir(dir_name):
                continue
            for root, _, files in os.walk(dir_name):
                for file in files:
                    full_path = os.path.join(root, file)
                    z.write(full_path, full_path)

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
        pack_userscript(v)
        pack_firefox_selfhosted(v)
        pack_source(v)
    print(f"\nDone: {count} zip packages created.")


if __name__ == "__main__":
    main()
