"""Local smoke test for the site's Compose service. Only uses the standard library."""
from http.client import HTTPConnection
from pathlib import Path
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def docker(*args):
    return subprocess.check_output(
        ["docker", *args], cwd=ROOT, text=True, encoding="utf-8"
    ).strip()


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def request(path, status=200, method="GET"):
    connection = HTTPConnection("127.0.0.1", 8091, timeout=5)
    try:
        connection.request(method, path)
        response = connection.getresponse()
        data = response.read()
        check(response.status == status, f"{method} {path}: {response.status}")
        for key, value in {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer",
            "Cross-Origin-Resource-Policy": "same-origin",
        }.items():
            check(response.getheader(key) == value, f"{path}: {key}")
        csp = response.getheader("Content-Security-Policy", "")
        for rule in ("default-src 'none'", "script-src 'self'", "style-src 'self'",
                     "base-uri 'none'", "frame-ancestors 'none'", "form-action 'none'"):
            check(rule in csp.split("; ") and "unsafe-" not in csp, f"{path}: {rule}")
        return data
    finally:
        connection.close()


def main():
    cid = docker("compose", "ps", "-q", "web")
    check(bool(cid), "Run docker compose up -d --build --wait first")
    info = json.loads(docker("inspect", cid))[0]
    host = info["HostConfig"]
    check(info["State"]["Health"]["Status"] == "healthy", "Health check")
    check(info["Config"]["User"] == "101:101", "Runtime UID/GID")
    check(not host["Privileged"] and host["ReadonlyRootfs"], "Root filesystem")
    check("ALL" in host["CapDrop"] and not host["CapAdd"], "Capabilities")
    check("no-new-privileges:true" in host["SecurityOpt"], "Privileges")
    check(not host["Binds"], "Unexpected host bind")
    check(host["PidsLimit"] == 64 and host["Memory"] == 128 * 1024**2
          and host["NanoCpus"] == 10**9, "CPU, memory or PID limit")
    check({"nodev", "nosuid", "noexec", "size=8m"} <= set(host["Tmpfs"]["/tmp"].split(",")),
          "Temporary filesystem")
    check(host["LogConfig"]["Type"] == "local", "Log driver")
    check(host["PortBindings"] == {"8080/tcp": [{"HostIp": "127.0.0.1", "HostPort": "8091"}]},
          "Unexpected published ports")
    manifest = (ROOT / ".dockerignore").read_text(encoding="utf-8").splitlines()
    expected = {line[1:] for line in manifest if line.startswith("!") and not line.startswith("!deploy/")}
    files = docker("exec", cid, "find", "/srv/site", "-type", "f").splitlines()
    actual = {name.removeprefix("/srv/site/") for name in files}
    check(expected == actual, f"Unexpected or missing files: {expected ^ actual}")
    for path in sorted(expected):
        check(request("/" + path) == (ROOT / path).read_bytes(), f"Stale content: {path}")
    check(request("/") == (ROOT / "index.html").read_bytes(), "Home page")
    check(request("/", method="HEAD") == b"", "HEAD response")
    request("/", 405, "POST")
    for path in ("README.md", "Dockerfile", "compose.yaml", "deploy/nginx.conf",
                 "deploy/Caddyfile", "SECURITY.md", ".dockerignore", "js/"):
        request("/" + path, 404)
    print(f"OK: container limits, headers, methods and {len(expected)} public files")


if __name__ == "__main__":
    main()
