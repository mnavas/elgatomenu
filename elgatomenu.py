#!/usr/bin/env python3
"""ElGatoMenu CLI — install, start, stop, update, and manage your server."""

import base64
import getpass
import hashlib
import hmac
import json
import os
import platform
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path
from urllib.parse import urlparse

# ── Platform ──────────────────────────────────────────────────────────────────

def _cmd():
    return "elgatomenu" if platform.system() == "Windows" else "./elgatomenu"

# ── Colors ────────────────────────────────────────────────────────────────────

def _supports_color():
    if platform.system() == "Windows":
        try:
            import ctypes
            ctypes.windll.kernel32.SetConsoleMode(
                ctypes.windll.kernel32.GetStdHandle(-11), 7)
            return True
        except Exception:
            return False
    return sys.stdout.isatty()

_COLOR = _supports_color()

for _stream in (sys.stdout, sys.stderr):          # ✓ and accents, also when Windows redirects the output
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")

def _c(text, code): return f"\033[{code}m{text}\033[0m" if _COLOR else text
def green(t):  return _c(t, "32")
def yellow(t): return _c(t, "33")
def red(t):    return _c(t, "31")
def cyan(t):   return _c(t, "36")
def bold(t):   return _c(t, "1")
def dim(t):    return _c(t, "2")

def ok(msg):      print(green("✓ ") + msg)
def warn(msg):    print(yellow("⚠ ") + msg)
def err(msg):     print(red("✗ ") + msg)
def info(msg):    print(cyan("→ ") + msg)
def step(n, msg): print(f"\n{bold(str(n) + '.')} {msg}")

# ── Helpers ───────────────────────────────────────────────────────────────────

HERE = Path(__file__).parent.resolve()

# Files are always UTF-8 with Unix line endings: Windows would otherwise use its own.
def _read(path) -> str:
    return path.read_text(encoding="utf-8")

def _write(path, text: str):
    path.write_bytes(text.encode("utf-8"))

def run(cmd, check=True):
    subprocess.run(cmd, shell=True, check=check, cwd=HERE)

def run_ok(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, cwd=HERE)
    return r.returncode == 0

def ask(prompt, default=None):
    suffix = f" [{default}]" if default else ""
    val = input(f"  {prompt}{suffix}: ").strip()
    return val or default or ""

def ask_password(prompt="Password (min 6 chars)"):
    """Prompt for a password twice and return it. Enforces the 6-char minimum
    up front — GoTrue would otherwise reject it much later, after the build."""
    while True:
        pw = getpass.getpass(f"  {prompt}: ")
        if len(pw) < 6:
            print(f"  {red('Password must be at least 6 characters — try again.')}")
            continue
        pw2 = getpass.getpass(f"  Confirm password: ")
        if pw == pw2:
            return pw
        print(f"  {red('Passwords do not match — try again.')}")

def ask_email(prompt="Owner email"):
    """Prompt for an email until it looks valid. A typo here is unrecoverable
    from the web UI (self-hosted installs can't send reset emails)."""
    while True:
        email = ask(prompt).strip()
        if re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            return email
        print(f"  {red('That does not look like a valid email — try again.')}")

def ask_yes(prompt, default=True):
    suffix = "[Y/n]" if default else "[y/N]"
    val = input(f"  {prompt} {suffix} ").strip().lower()
    return (val in ("y", "yes")) if val else default

def pick(prompt, options):
    """Show a numbered list of options and return the index of the selection."""
    print(f"\n  {prompt}")
    for i, label in enumerate(options):
        print(f"  {bold(str(i + 1) + '.')} {label}")
    print()
    while True:
        raw = input(f"  Enter number (1–{len(options)}): ").strip()
        try:
            n = int(raw)
            if 1 <= n <= len(options):
                return n - 1
        except ValueError:
            pass
        print(f"  Please enter a number between 1 and {len(options)}.")

# ── JWT generation (pure Python — no Node.js needed on host) ─────────────────

def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def _make_jwt(payload: dict, secret: str) -> str:
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    body   = _b64url(json.dumps(payload, separators=(",", ":")).encode())
    signing_input = f"{header}.{body}"
    sig = _b64url(
        hmac.new(secret.encode("utf-8"), signing_input.encode("utf-8"), hashlib.sha256).digest()
    )
    return f"{signing_input}.{sig}"

def generate_supabase_keys(jwt_secret: str):
    iat = int(time.time())
    exp = iat + 5 * 365 * 24 * 60 * 60
    anon_key    = _make_jwt({"role": "anon",         "iss": "supabase-demo", "iat": iat, "exp": exp}, jwt_secret)
    service_key = _make_jwt({"role": "service_role", "iss": "supabase-demo", "iat": iat, "exp": exp}, jwt_secret)
    return anon_key, service_key

# ── Docker ────────────────────────────────────────────────────────────────────

def ensure_docker():
    if not run_ok("docker --version"):
        err("Docker is not installed.")
        sys_name = platform.system()
        if sys_name == "Linux":
            if ask_yes("Install Docker now?"):
                info("Running the official Docker install script…")
                run("curl -fsSL https://get.docker.com | sh")
                user = os.environ.get("USER", "")
                if user:
                    run(f"sudo usermod -aG docker {user}", check=False)
                ok("Docker installed.")
                print("  " + dim(f"You may need to log out and back in, then run: {_cmd()} install"))
                sys.exit(0)
        else:
            print(f"  Download Docker Desktop: {cyan('https://www.docker.com/products/docker-desktop/')}")
        sys.exit(1)

    if not run_ok("docker info"):
        err("Docker is installed but not running.")
        if platform.system() == "Linux":
            if ask_yes("Start Docker now?"):
                run("sudo systemctl start docker", check=False)
                time.sleep(2)
                if not run_ok("docker info"):
                    err("Could not start Docker. Try: sudo systemctl start docker")
                    sys.exit(1)
                ok("Docker started.")
                return
        else:
            print("  Please open Docker Desktop and wait for it to start, then try again.")
        sys.exit(1)

    if not run_ok("docker compose version"):
        err("Docker Compose plugin not found. Please update Docker Desktop.")
        sys.exit(1)

    ok("Docker is ready.")

# ── Git ───────────────────────────────────────────────────────────────────────

def ensure_git():
    if run_ok("git --version"):
        ok("Git is ready.")
        return
    err("Git is not installed.")
    if platform.system() == "Linux":
        if ask_yes("Install Git now?"):
            if run_ok("which apt-get"):
                run("sudo apt-get install -y git")
            elif run_ok("which yum"):
                run("sudo yum install -y git")
            else:
                print(f"  Install Git from: {cyan('https://git-scm.com/downloads')}")
                sys.exit(1)
            ok("Git installed.")
            return
    else:
        print(f"  Install Git from: {cyan('https://git-scm.com/downloads')}")
    sys.exit(1)

def _get_latest():
    """Bring this folder up to date: with git if it was cloned, else by download."""
    if (HERE / ".git").exists():
        ensure_git()
        run("git pull origin main")
        return
    import shutil, tarfile, tempfile
    info("Downloading the latest version…")
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / "latest.tar.gz"
        subprocess.run(["curl", "-fsSL", "-o", str(file),
                        "https://github.com/mnavas/elgatomenu/archive/refs/heads/main.tar.gz"], check=True)
        with tarfile.open(file) as t:
            t.extractall(tmp)
        new = next(p for p in Path(tmp).iterdir() if p.is_dir())
        shutil.copytree(new, HERE, dirs_exist_ok=True)   # your settings and data are not in it

# ── Network ───────────────────────────────────────────────────────────────────

def get_local_ips():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0)
        s.connect(("10.254.254.254", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except Exception:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except Exception:
        pass
    # Drop every loopback address: Ubuntu maps the hostname to 127.0.1.1, which looks
    # real but no phone or other computer can open.
    return sorted(ip for ip in ips if not ip.startswith("127."))

def port_free(port: int) -> bool:
    """True if nothing on this computer is listening on the port."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) != 0


def pick_port(name: str, default: int, taken=()) -> int:
    """The default port, or the next free one if another app (QuizBuilder,
    GameTable…) already uses it."""
    port = default
    while port in taken or not port_free(port):
        port += 1
    if port != default:
        warn(f"Port {default} is in use by another app; {name} will use {bold(str(port))}.")
    return port

# ── .env helpers ──────────────────────────────────────────────────────────────

def _env_file():
    return HERE / ".env"

def _check_installed():
    if not _env_file().exists():
        err("ElGatoMenu is not set up yet.")
        print("  Run " + bold(f"{_cmd()} install") + " first.")
        sys.exit(1)

def _print_urls(app_url=None):
    """Both links, every time: this computer, and the address phones on the network use."""
    web_port = _read_env_value("WEB_PORT") or "3000"
    studio_port = _read_env_value("STUDIO_PORT") or "3001"
    if not app_url:
        ips = get_local_ips()
        app_url = f"http://{ips[0]}:{web_port}" if ips else None
    print()
    print("  On this computer:  " + bold(cyan(f"http://localhost:{web_port}/dashboard")) + "   staff dashboard")
    if app_url and "localhost" not in app_url:
        print("  On your network:   " + bold(cyan(app_url)) + "   phones, tablets, the menu QR")
        print("                     " + cyan(app_url.rstrip("/") + "/dashboard") + "   dashboard from another device")
    else:
        print("  On your network:   " + yellow("not set") + f" — run {bold(_cmd() + ' hostname')} so phones can open the menu")
    print("  Database admin:    " + cyan(f"http://localhost:{studio_port}") + dim("   only on this computer"))
    print()

def _read_env_value(key: str) -> str:
    env = _env_file()
    if not env.exists():
        return ""
    for line in _read(env).splitlines():
        if line.startswith(f"{key}="):
            return line[len(key) + 1:].strip()
    return ""

def _local_api_url() -> str:
    """The Supabase API as this computer reaches it (the CLI runs here, so
    localhost always works, even if the network address has changed)."""
    return f"http://localhost:{_read_env_value('API_PORT') or '8000'}"

# ── Commands ──────────────────────────────────────────────────────────────────

def _wait_for_supabase(max_wait=120):
    """Poll GoTrue health endpoint until Supabase is ready."""
    import urllib.request
    import urllib.error
    health_url = f"{_local_api_url()}/auth/v1/health"
    info(f"Waiting for Supabase to be ready…")
    # The gateway answers 401 without the public key, which looked like "not ready"
    anon = _read_env_value("ANON_KEY")
    req = urllib.request.Request(health_url, headers={"apikey": anon} if anon else {})
    for _ in range(max_wait // 3):
        try:
            urllib.request.urlopen(req, timeout=2)
            ok("Supabase is ready.")
            return
        except Exception:
            time.sleep(3)
    warn("Supabase did not become ready in time. You may need to run seed/add-owner manually.")


def _parse_accepted_payments(raw: str) -> str:
    """Convert 'deuna,cash' → PostgreSQL array literal '{deuna,cash}'."""
    if not raw:
        raw = "deuna,cash"
    methods = [m.strip() for m in raw.split(",") if m.strip()]
    return "{" + ",".join(methods) + "}"


def _run_sql(sql: str):
    subprocess.run(["docker", "compose", "exec", "-T", "db", "bash", "-c",
                    "PGPASSWORD=$POSTGRES_PASSWORD psql -v ON_ERROR_STOP=1 -U postgres -d postgres"],
                   input=sql.encode(), check=True, cwd=HERE)


def cmd_seed():
    """Insert (or update) the restaurant row from .env values."""
    _check_installed()
    name            = _read_env_value("RESTAURANT_NAME")
    address         = _read_env_value("RESTAURANT_ADDRESS")
    phone           = _read_env_value("RESTAURANT_PHONE")
    ruc             = _read_env_value("RESTAURANT_RUC")
    # Payment config
    payment_policy  = _read_env_value("RESTAURANT_PAYMENT_POLICY") or "upfront"
    accepted_raw    = _read_env_value("RESTAURANT_ACCEPTED_PAYMENTS") or "deuna,cash"
    accepted_arr    = _parse_accepted_payments(accepted_raw)
    # DeUna
    deuna_qr        = _read_env_value("RESTAURANT_DEUNA_QR_URL")
    deuna_acct      = _read_env_value("RESTAURANT_DEUNA_ACCOUNT_NAME")
    # Sipi
    sipi_qr         = _read_env_value("RESTAURANT_SIPI_QR_URL")
    sipi_acct       = _read_env_value("RESTAURANT_SIPI_ACCOUNT_NAME")
    # Transfer
    transfer_bank   = _read_env_value("RESTAURANT_TRANSFER_BANK")
    transfer_num    = _read_env_value("RESTAURANT_TRANSFER_ACCOUNT_NUMBER")
    transfer_name   = _read_env_value("RESTAURANT_TRANSFER_ACCOUNT_NAME")

    if not name:
        err("RESTAURANT_NAME not set in .env. Run: ./elgatomenu install")
        sys.exit(1)

    sql = (
        "INSERT INTO restaurant ("
        "  name, address, phone, ruc,"
        "  payment_policy, accepted_payment_methods,"
        "  deuna_qr_url, deuna_account_name,"
        "  sipi_qr_url, sipi_account_name,"
        "  transfer_bank, transfer_account_number, transfer_account_name"
        ") VALUES ("
        f"  {_sql_str(name)}, {_sql_str(address)}, {_sql_str(phone)}, {_sql_str(ruc)},"
        f"  {_sql_str(payment_policy)}, '{accepted_arr}',"
        f"  {_sql_str(deuna_qr)}, {_sql_str(deuna_acct)},"
        f"  {_sql_str(sipi_qr)}, {_sql_str(sipi_acct)},"
        f"  {_sql_str(transfer_bank)}, {_sql_str(transfer_num)}, {_sql_str(transfer_name)}"
        ") ON CONFLICT DO NOTHING;"
    )
    _run_sql(sql)

    # Also run an UPDATE in case the row already exists
    update_sql = (
        "UPDATE restaurant SET"
        f"  name={_sql_str(name)}, address={_sql_str(address)}, phone={_sql_str(phone)}, ruc={_sql_str(ruc)},"
        f"  payment_policy={_sql_str(payment_policy)}, accepted_payment_methods='{accepted_arr}',"
        f"  deuna_qr_url={_sql_str(deuna_qr)}, deuna_account_name={_sql_str(deuna_acct)},"
        f"  sipi_qr_url={_sql_str(sipi_qr)}, sipi_account_name={_sql_str(sipi_acct)},"
        f"  transfer_bank={_sql_str(transfer_bank)}, transfer_account_number={_sql_str(transfer_num)},"
        f"  transfer_account_name={_sql_str(transfer_name)};"
    )
    _run_sql(update_sql)
    ok(f"Restaurant row seeded: {bold(name)} — policy: {payment_policy} — methods: {accepted_raw}")


def _sql_str(val: str) -> str:
    if not val:
        return "NULL"
    return "'" + val.replace("'", "''") + "'"


def cmd_add_owner():
    """Create a Supabase auth user as the restaurant owner."""
    import urllib.request
    import urllib.error
    _check_installed()

    print()
    print(bold("Add restaurant owner account"))
    print()
    email    = ask_email()
    password = ask_password()

    service_key = _read_env_value("SERVICE_ROLE_KEY") or _read_env_value("SUPABASE_SERVICE_ROLE_KEY")
    api_url     = f"{_local_api_url()}/auth/v1/admin/users"

    payload = json.dumps({"email": email, "password": password, "email_confirm": True}).encode()
    req = urllib.request.Request(
        api_url,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {service_key}",
            "apikey": service_key,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req) as resp:
            user_data = json.loads(resp.read())
        ok(f"Owner account created: {bold(email)}  (id: {user_data.get('id', '?')})")
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        err(f"GoTrue error ({e.code}): {body}")
        sys.exit(1)


def cmd_reset_password():
    """Reset the password of an existing dashboard account (no email needed)."""
    import urllib.request
    import urllib.error
    _check_installed()

    print()
    print(bold("Reset a dashboard account password"))
    print()
    email    = ask_email("Account email")
    password = ask_password("New password (min 6 chars)")

    service_key = _read_env_value("SERVICE_ROLE_KEY") or _read_env_value("SUPABASE_SERVICE_ROLE_KEY")
    supa_url    = _local_api_url()
    headers     = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {service_key}",
        "apikey": service_key,
    }

    # Find the user by email (single-restaurant installs have only a handful of accounts)
    try:
        req = urllib.request.Request(f"{supa_url}/auth/v1/admin/users?per_page=1000", headers=headers)
        with urllib.request.urlopen(req) as resp:
            users = json.loads(resp.read()).get("users", [])
    except urllib.error.HTTPError as e:
        err(f"GoTrue error ({e.code}): {e.read().decode()}")
        sys.exit(1)

    user = next((u for u in users if u.get("email", "").lower() == email.lower()), None)
    if not user:
        err(f"No account found with email: {email}")
        print("  Run " + bold(f"{_cmd()} add-owner") + " to create a new account.")
        sys.exit(1)

    payload = json.dumps({"password": password}).encode()
    req = urllib.request.Request(
        f"{supa_url}/auth/v1/admin/users/{user['id']}",
        data=payload, headers=headers, method="PUT",
    )
    try:
        with urllib.request.urlopen(req) as resp:
            json.loads(resp.read())
        ok(f"Password updated for {bold(email)}. You can now log in at the dashboard.")
    except urllib.error.HTTPError as e:
        err(f"GoTrue error ({e.code}): {e.read().decode()}")
        sys.exit(1)


def cmd_install():
    print(f"\n{bold('ElGatoMenu — Installation')}\n")

    env_file = _env_file()
    if env_file.exists():
        ok("ElGatoMenu is already installed.")
        print("  Run " + bold(f"{_cmd()} start") + "     to start the server.")
        print("  Run " + bold(f"{_cmd()} status") + "    to check containers.")
        return

    step(1, "Checking Docker…")
    ensure_docker()

    env_example = HERE / ".env.example"
    if not env_example.exists():
        err(".env.example not found. Make sure you're in the ElGatoMenu folder.")
        sys.exit(1)

    web_port    = pick_port("the app", 3000)
    api_port    = pick_port("the Supabase API", 8000, taken=(web_port,))
    studio_port = pick_port("Supabase Studio", 3001, taken=(web_port, api_port))
    https_port  = pick_port("the HTTPS API", 8443, taken=(web_port, api_port, studio_port))

    step(2, "App URL")
    print(f"  {dim('This is the address customers will use to access ElGatoMenu.')}")
    print(f"  {dim('Pick your network address so phones can open the menu and the app.')}")
    ips = get_local_ips()
    url_options = [f"http://{ip}:{web_port}" for ip in ips] + [f"http://localhost:{web_port}", "Enter manually"]
    idx = pick("Select the app URL:", url_options)
    if url_options[idx] == "Enter manually":
        app_url = ask("App URL").rstrip("/")
    else:
        app_url = url_options[idx]
        ok(f"Using: {cyan(app_url)}")

    print()
    step(3, "Restaurant name")
    print(f"  {dim('Shown to customers at the top of the menu. You can change it later in Settings.')}")
    print()
    restaurant_name = ask("Restaurant name", default="Mi Restaurante")

    print()
    step(4, "Owner account")
    print(f"  {dim('This is the admin login for the ElGatoMenu dashboard.')}")
    print()
    owner_email    = ask_email()
    owner_password = ask_password()

    print()
    parsed = urlparse(app_url)
    supa_url = f"{parsed.scheme or 'http'}://{parsed.hostname or 'localhost'}:{api_port}"

    step(5, "Generating secrets…")
    postgres_password = secrets.token_urlsafe(20)
    jwt_secret        = secrets.token_hex(32)
    ocr_secret        = secrets.token_urlsafe(20)

    anon_key, service_key = generate_supabase_keys(jwt_secret)

    ok("Secrets generated (Postgres password, JWT secret, Supabase keys).")
    print(f"  {dim('All secrets are saved in .env — keep that file private.')}")

    env_content = (
        _read(env_example)
        .replace("change-me-strong-password", postgres_password)
        .replace("change-me-at-least-32-chars-random-string", jwt_secret)
        .replace("change-me-random-string", ocr_secret)
        # Replace ${VAR} references first (used in NEXT_PUBLIC_ / SUPABASE_ lines).
        # Then replace the bare definition lines using \n prefix so we don't
        # accidentally match NEXT_PUBLIC_SUPABASE_ANON_KEY= or similar.
        .replace("${ANON_KEY}",         anon_key)
        .replace("${SERVICE_ROLE_KEY}", service_key)
        .replace("\nANON_KEY=",         f"\nANON_KEY={anon_key}")
        .replace("\nSERVICE_ROLE_KEY=", f"\nSERVICE_ROLE_KEY={service_key}")
        .replace("http://localhost:3000", app_url)
        # NEXT_PUBLIC_SUPABASE_URL must be reachable from the browser (and phones),
        # so use the same host as app_url on Kong's public port.
        .replace("http://localhost:8000", supa_url)
    )
    # Fill in the blank lines in place (appending them again left two copies)
    env_content = re.sub(r"(?m)^RESTAURANT_NAME=$", lambda _: f"RESTAURANT_NAME={restaurant_name}", env_content)
    env_content = re.sub(r"(?m)^OWNER_EMAIL=$", lambda _: f"OWNER_EMAIL={owner_email}", env_content)
    if not env_content.endswith("\n"):
        env_content += "\n"
    host = urlparse(app_url).hostname or ""
    lan_ip = host if re.match(r"^\d+\.\d+\.\d+\.\d+$", host) and not host.startswith("127.") else ""
    env_content += (
        "\n# --- Ports and network address (set by ./elgatomenu install) ---\n"
        f"WEB_PORT={web_port}\nAPI_PORT={api_port}\nSTUDIO_PORT={studio_port}\nAPI_HTTPS_PORT={https_port}\n"
        f"HOST_LAN_IP={lan_ip}\n"
    )
    _write(env_file, env_content)
    try:
        os.chmod(env_file, 0o600)   # secrets: readable by you only
    except OSError:
        pass
    ok(".env saved.")

    kong_template = HERE / "docker" / "kong.yml.template"
    kong_out      = HERE / "docker" / "kong.yml"
    if kong_template.exists():
        _write(kong_out,
            _read(kong_template)
            .replace("${SUPABASE_ANON_KEY}",   anon_key)
            .replace("${SUPABASE_SERVICE_KEY}", service_key)
        )
        ok("docker/kong.yml written.")

    step(6, "Building and starting ElGatoMenu…")
    print(f"  {dim('This will take a few minutes the first time — images are being downloaded.')}")
    run("docker compose up -d --build")

    step(7, "Initializing database…")
    _wait_for_supabase()
    seed_sql = (
        "INSERT INTO restaurant (name, payment_policy, accepted_payment_methods) "
        f"VALUES ({_sql_str(restaurant_name)}, 'upfront', '{{cash}}') ON CONFLICT DO NOTHING;"
    )
    db_initialized = True
    try:
        subprocess.run(
            ["docker", "compose", "exec", "-T", "db",
             "bash", "-c", "PGPASSWORD=$POSTGRES_PASSWORD psql -U postgres -d postgres"],
            input=seed_sql.encode(), check=True, cwd=HERE,
        )
        ok("Database initialized.")
    except Exception as e:
        db_initialized = False
        warn(f"DB init failed: {e}. Run {bold(_cmd() + ' seed')} later.")

    step(8, "Creating owner account…")
    owner_created = False
    try:
        import urllib.request, urllib.error
        api_url  = f"http://localhost:{api_port}/auth/v1/admin/users"
        payload  = json.dumps({"email": owner_email, "password": owner_password, "email_confirm": True}).encode()
        req = urllib.request.Request(
            api_url, data=payload,
            headers={"Content-Type": "application/json",
                     "Authorization": f"Bearer {service_key}",
                     "apikey": service_key},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            json.loads(resp.read())
        owner_created = True
        ok(f"Owner account created: {bold(owner_email)}")
    except Exception as e:
        warn(f"Could not create owner account: {e}")

    print()
    print("─" * 56)
    ok(bold("ElGatoMenu is running!"))
    print()
    print("  Open in your browser:")
    _print_urls(app_url)
    print()
    if not owner_created:
        warn(bold("The owner account was NOT created."))
        print(f"  Run {bold(_cmd() + ' add-owner')} to create it, then log in.")
        print()
    if not db_initialized:
        warn(bold("The database was NOT initialized."))
        print(f"  Run {bold(_cmd() + ' seed')} to initialize it.")
        print()
    print(f"  {bold('Next step:')} open the Dashboard, log in, and follow the setup checklist")
    print(f"  {dim('(restaurant info, payment methods, and your menu).')}")
    print()
    print(f"  Run {bold(_cmd() + ' help')} to see all available commands.")
    print()


def cmd_start():
    _check_installed()
    info("Starting ElGatoMenu…")
    run("docker compose up -d")
    print()
    ok(bold("ElGatoMenu started."))
    print()
    _print_urls(_read_env_value("NEXT_PUBLIC_APP_URL"))
    print()


def cmd_stop():
    info("Stopping ElGatoMenu…")
    run("docker compose down")
    ok("ElGatoMenu stopped.")


def cmd_restart():
    _check_installed()
    info("Restarting ElGatoMenu…")
    run("docker compose restart")
    print()
    ok(bold("ElGatoMenu restarted."))
    print()
    _print_urls(_read_env_value("NEXT_PUBLIC_APP_URL"))
    print()


def cmd_logs():
    svc = sys.argv[2] if len(sys.argv) > 2 else ""
    run(f"docker compose logs -f {svc}".strip(), check=False)


def cmd_status():
    run("docker compose ps")


def _patch_kong() -> bool:
    """Bring an existing docker/kong.yml up to date with fixes made to the template.

    kong.yml is generated once at install (it holds this install's keys), so
    template fixes never reach it on their own. Returns True if it changed.
    """
    kong = HERE / "docker" / "kong.yml"
    if not kong.exists():
        return False
    text = _read(kong)
    # Realtime needs to be called as "realtime-dev…" to find its tenant (live updates)
    fixed = text.replace("url: http://realtime:4000/socket/",
                         "url: http://realtime-dev.supabase-realtime:4000/socket/")
    if fixed == text:
        return False
    _write(kong, fixed)
    ok("docker/kong.yml updated (live updates).")
    return True


def _fill_env_defaults():
    """Installs from before 0.3.0 lack HOST_LAN_IP, which the app uses to print the
    'On your network' link at startup. Take it from the app address they chose."""
    if _read_env_value("HOST_LAN_IP"):
        return
    host = urlparse(_read_env_value("NEXT_PUBLIC_APP_URL")).hostname or ""
    if re.match(r"^\d+\.\d+\.\d+\.\d+$", host) and not host.startswith("127."):
        env = _env_file()
        text = _read(env)
        if not text.endswith("\n"):
            text += "\n"
        _write(env, text + f"\n# --- Network address (added by ./elgatomenu update) ---\nHOST_LAN_IP={host}\n")
        ok(f"Saved the network address ({host}) for the startup links.")


def _apply_migrations():
    """Apply database changes added after the first install.

    The files in supabase/migrations only run automatically when the database is
    first created. Migrations 002 and later are written to be safe to run again,
    so every update re-applies them; 000/001 (roles and tables) are skipped.
    """
    files = sorted((HERE / "supabase" / "migrations").glob("*.sql"))
    for f in files:
        if f.name[:3] in ("000", "001"):
            continue
        try:
            subprocess.run(
                ["docker", "compose", "exec", "-T", "-e", "PGOPTIONS=--client-min-messages=warning", "db",
             "bash", "-c", "PGPASSWORD=$POSTGRES_PASSWORD psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres"],
                input=f.read_bytes(), check=True, cwd=HERE,
                stdout=subprocess.DEVNULL,
            )
            ok(f"Database: {f.name}")
        except subprocess.CalledProcessError:
            warn(f"Could not apply {f.name}. Run {bold(_cmd() + ' logs')} to see why.")


def cmd_update():
    _check_installed()
    print(f"\n{bold('ElGatoMenu — Update')}\n")

    step(1, "Saving a backup and pulling the latest version…")
    try:
        ok(f"Backup: backups/{_backup('_before-update').name}")
    except (RuntimeError, OSError) as e:
        warn(f"No backup was made: {e}")
        if not ask_yes("Update anyway?", default=False):
            return
    _get_latest()

    step(2, "Rebuilding app image…")
    run("docker compose build elgatomenu")

    step(3, "Restarting…")
    _fill_env_defaults()
    kong_changed = _patch_kong()
    run("docker compose up -d")
    if kong_changed:
        run("docker compose restart kong")

    step(4, "Updating the database…")
    _wait_for_supabase()
    _apply_migrations()

    print()
    ok(bold("ElGatoMenu updated and restarted."))
    _print_urls(_read_env_value("NEXT_PUBLIC_APP_URL"))


def cmd_hostname():
    ips = get_local_ips()
    print()
    if not ips:
        warn("No network addresses detected.")
        return
    print(bold("ElGatoMenu is reachable at:"))
    print()
    web_port = _read_env_value("WEB_PORT") or "3000"
    studio_port = _read_env_value("STUDIO_PORT") or "3001"
    for ip in ips:
        print("  App:     " + cyan(f"http://{ip}:{web_port}"))
        print()
    print(dim("  Share the App URL with restaurant customers and staff."))
    print("  Database admin, only on this computer:  " + cyan(f"http://localhost:{studio_port}"))
    print()


# What a backup carries: the app's own tables, the accounts, and the list of stored files
_AUTH_TABLES    = ("auth.users", "auth.identities")
_STORAGE_TABLES = ("storage.buckets", "storage.objects")


def _psql(sql, check=True):
    """Runs SQL as the database owner; returns what it printed."""
    r = subprocess.run(
        ["docker", "compose", "exec", "-T", "-e", "PGOPTIONS=--client-min-messages=warning", "db",
         "psql", "-qtAX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
        input=sql if isinstance(sql, bytes) else sql.encode(), cwd=HERE,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if check and r.returncode != 0:
        raise RuntimeError(r.stderr.decode(errors="replace").strip()[-600:])
    return r.stdout.decode(errors="replace").strip()


def _backup(label=""):
    """Writes backups/elgatomenu_<time>.tar.gz with the database and every photo."""
    backup_dir = HERE / "backups"
    backup_dir.mkdir(exist_ok=True)
    out = backup_dir / f"elgatomenu_{time.strftime('%Y%m%d_%H%M%S')}{label}.tar.gz"
    tmp = Path(tempfile.mkdtemp(prefix=".tmp-", dir=backup_dir))
    try:
        dump, files = tmp / "database.sql", tmp / "files.tar"
        with open(dump, "wb") as f:
            r = subprocess.run(["docker", "compose", "exec", "-T", "db", "pg_dump", "-U", "postgres", "-d", "postgres",
                                "-n", "public", "-n", "auth", "-n", "storage"],
                               cwd=HERE, stdout=f, stderr=subprocess.PIPE)
        # pg_dump writes this line last: without it the file is cut short
        with open(dump, "rb") as f:
            f.seek(max(0, dump.stat().st_size - 400))
            whole = b"PostgreSQL database dump complete" in f.read()
        if r.returncode != 0 or not whole:
            raise RuntimeError("the database could not be read. Is ElGatoMenu running?\n  "
                               + r.stderr.decode(errors="replace").strip()[-300:])
        with open(files, "wb") as f:
            r = subprocess.run(["docker", "compose", "exec", "-T", "storage", "tar", "-C", "/var/lib/storage", "-cf", "-", "."],
                               cwd=HERE, stdout=f, stderr=subprocess.PIPE)
        if r.returncode != 0:
            raise RuntimeError("the photos could not be read: " + r.stderr.decode(errors="replace").strip()[-300:])
        with tarfile.open(tmp / "all.tar.gz", "w:gz") as t:
            t.add(dump, "database.sql")
            t.add(files, "files.tar")
        try:
            os.chmod(tmp / "all.tar.gz", 0o600)   # it holds accounts and receipts
        except OSError:
            pass
        os.replace(tmp / "all.tar.gz", out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return out


def cmd_backup():
    _check_installed()
    info("Saving the database and the photos…")
    try:
        out = _backup()
    except (RuntimeError, OSError) as e:
        err(f"Backup failed: {e}")
        sys.exit(1)
    ok(f"Backup saved: {bold('backups/' + out.name)}  ({out.stat().st_size / 1e6:.1f} MB)")
    print(dim("  Copy it to a USB drive or another computer: a backup on this disk is lost with it."))


def _copy_blocks(dump):
    """Yields (table, columns, start, end) for every COPY block of a pg_dump file."""
    head = re.compile(rb'^COPY ([a-z_]+\.[a-z_0-9]+) \((.*)\) FROM stdin;$')
    with open(dump, "rb") as f:
        while True:
            line = f.readline()
            if not line:
                return
            m = head.match(line.rstrip(b"\r\n"))
            if not m:
                continue
            start = f.tell()
            while True:
                pos = f.tell()
                row = f.readline()
                if not row:
                    raise RuntimeError("this backup is cut short; use another one")
                if row.rstrip(b"\r\n") == b"\\.":
                    break
            yield m.group(1).decode(), m.group(2).decode(), start, pos


def _restore_sql(dump, with_files, out):
    """Writes one transaction to `out` that swaps today's data for the backup's.

    Only the rows are taken from the dump, never its CREATE statements: those fail on
    a database that already has the tables, which is why restoring used to change
    nothing. It also lets a backup from an older version go into a newer one.
    """
    live = set(_psql("select schemaname||'.'||tablename from pg_tables where schemaname='public'").split())
    columns = {}
    for row in _psql("select table_schema||'.'||table_name||'|'||column_name from information_schema.columns "
                     "where table_schema in ('public','auth','storage') and is_generated='NEVER'").splitlines():
        t, c = row.split("|", 1)
        columns.setdefault(t, set()).add(c)
    wanted = live | set(_AUTH_TABLES) | (set(_STORAGE_TABLES) if with_files else set())
    blocks = [b for b in _copy_blocks(dump) if b[0] in wanted]
    if not any(t == "public.restaurant" for t, *_ in blocks):
        raise RuntimeError("this file is not an ElGatoMenu backup")
    for t, cols, *_ in blocks:
        extra = [c for c in (x.strip().strip('"') for x in cols.split(",")) if c not in columns.get(t, ())]
        if extra:
            raise RuntimeError(f"this backup is from a newer version ({t} has {', '.join(extra)}). Run ./elgatomenu update first")
    clear = sorted(live | {t for t, *_ in blocks})
    counts = {}
    # Triggers and foreign keys rest while the rows go in, whatever their order
    out.write(b"BEGIN;\nSET LOCAL session_replication_role = replica;\n")
    for t in clear:
        out.write(f"DELETE FROM {t};\n".encode())
    with open(dump, "rb") as f:
        for t, cols, start, end in blocks:
            out.write(f"COPY {t} ({cols}) FROM stdin;\n".encode())
            f.seek(start)
            data = f.read(end - start)
            counts[t] = data.count(b"\n")
            out.write(data + b"\\.\n")
    # New orders continue after the last number, or two orders would share one
    out.write(b"SELECT setval(pg_get_serial_sequence('public.orders','order_number'),"
              b" GREATEST((SELECT max(order_number) FROM orders), 1), (SELECT count(*) > 0 FROM orders));\nCOMMIT;\n")
    return counts


# Run inside the storage container: the storage service keeps each file's type in
# extended attributes, which tar drops, and refuses to serve a file without them.
_FIX_FILE_TYPES = r"""
const x=require("fs-xattr"),fs=require("fs");let ok=0,bad=0;
for(const l of fs.readFileSync(0,"utf8").split("\n").filter(Boolean)){
  const o=JSON.parse(l),f="/var/lib/storage/stub/stub/"+o.b+"/"+o.n+"/"+o.v;
  try{x.setSync(f,"user.supabase.content-type",o.t||"image/jpeg");x.setSync(f,"user.supabase.cache-control",o.c||"max-age=3600");ok++}catch(e){bad++}
}
console.log(ok+" "+bad)
"""


def _fix_file_types():
    """Returns (photos ready, photos listed in the database but missing from the backup)."""
    rows = _psql("select json_build_object('b',bucket_id,'n',name,'v',version,'t',metadata->>'mimetype','c',metadata->>'cacheControl') "
                 "from storage.objects where version is not null")
    r = subprocess.run(["docker", "compose", "exec", "-T", "-w", "/app", "storage", "node", "-e", _FIX_FILE_TYPES],
                       input=(rows + "\n").encode(), cwd=HERE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0:
        raise RuntimeError("the data is back, but the photos can't be opened: " + r.stderr.decode(errors="replace").strip()[-300:])
    good, missing = r.stdout.split()
    return int(good), int(missing)


def cmd_restore():
    if len(sys.argv) < 3:
        err("Usage: elgatomenu restore <backup file>")
        sys.exit(1)
    path = Path(sys.argv[2])
    if not path.exists():
        err(f"File not found: {path}")
        sys.exit(1)
    _check_installed()
    warn(f"This replaces today's menu, orders, accounts and photos with the ones in {bold(path.name)}.")
    print(dim("  What you have now is saved first, so you can go back."))
    if not ask_yes("Are you sure?", default=False):
        info("Nothing was changed.")
        return

    tmp = Path(tempfile.mkdtemp(prefix="elgatomenu-restore-"))
    try:
        files, photos, missing = None, 0, 0
        if path.name.endswith((".tar.gz", ".tgz")):
            with tarfile.open(path) as t:
                for name in ("database.sql", "files.tar"):
                    src = t.extractfile(name)   # by name: nothing else in the file is touched
                    with open(tmp / name, "wb") as f:
                        shutil.copyfileobj(src, f)
            dump, files = tmp / "database.sql", tmp / "files.tar"
        else:
            dump = path
            warn("This is an older backup (.sql): it has no photos. The ones here now stay.")

        with open(tmp / "restore.sql", "wb") as f:
            counts = _restore_sql(dump, files is not None, f)
        info("Saving what you have now…")
        safety = _backup("_before-restore")
        ok(f"Saved: backups/{safety.name}")

        info("Putting the backup in place…")
        with open(tmp / "restore.sql", "rb") as f:
            r = subprocess.run(["docker", "compose", "exec", "-T", "db", "psql", "-qX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
                               stdin=f, cwd=HERE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if r.returncode != 0:
            raise RuntimeError("the database refused it, so nothing was changed.\n  " + r.stderr.decode(errors="replace").strip()[-400:])
        if files is not None:
            with open(files, "rb") as f:
                r = subprocess.run(["docker", "compose", "exec", "-T", "storage", "tar", "-C", "/var/lib/storage", "-xf", "-"],
                                   stdin=f, cwd=HERE, stderr=subprocess.PIPE)
            if r.returncode != 0:
                raise RuntimeError("the data is back, but the photos are not: " + r.stderr.decode(errors="replace").strip()[-300:])
            photos, missing = _fix_file_types()
        _apply_migrations()   # fills in columns the backup didn't have
        run("docker compose restart elgatomenu")
        have = _psql("select (select count(*) from menu_items)||' '||(select count(*) from orders)").split()
        if [int(x) for x in have] != [counts.get("public.menu_items", 0), counts.get("public.orders", 0)]:
            raise RuntimeError(f"the counts don't match the backup. Go back with: {_cmd()} restore backups/{safety.name}")
        ok(bold(f"Restored: {have[0]} dishes and {have[1]} orders" + (f" and {photos} photos." if files is not None else ".")))
        if missing:
            warn(f"{missing} photos were not in the backup.")
        print(f"  To undo:  {_cmd()} restore backups/{safety.name}")
    except (EOFError, KeyError, tarfile.TarError):
        err("This file is damaged or is not an ElGatoMenu backup. Nothing was changed.")
        sys.exit(1)
    except (RuntimeError, OSError) as e:
        err(f"Restore failed: {e}")
        sys.exit(1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def cmd_keys():
    _check_installed()
    print()
    print(bold("ElGatoMenu — current secrets"))
    print()
    for key in ("POSTGRES_PASSWORD", "JWT_SECRET", "OCR_INTERNAL_SECRET",
                "ANON_KEY", "SERVICE_ROLE_KEY"):
        val = _read_env_value(key)
        display = val[:24] + "…" if len(val) > 28 else val
        print(f"  {key:<30} {dim(display)}")
    print()
    print(dim("  Full values are in .env — keep that file private."))
    print()


def cmd_help():
    print(f"""
{bold('ElGatoMenu')} — self-hosted restaurant ordering platform

{bold('USAGE')}
  ./elgatomenu <command>       (Linux / Mac)
  elgatomenu <command>         (Windows)

{bold('COMMANDS')}
  {green('install')}      First-time setup: asks for app URL, restaurant name, and owner
                 account, then builds and starts everything. Finish configuring
                 (payment methods, menu) from the dashboard setup checklist.
  {green('start')}        Start all containers
  {green('stop')}         Stop all containers
  {green('restart')}      Restart all containers
  {green('update')}       Pull the latest version, rebuild the app, and restart
  {green('logs')}         View live logs  (Ctrl+C to stop)
                 Optional: {dim('./elgatomenu logs elgatomenu')}  — app only
                 Optional: {dim('./elgatomenu logs db')}        — database only
  {green('status')}       Show container status
  {green('seed')}         Insert/update the restaurant row from .env values
  {green('add-owner')}    Create the owner login account (email + password)
  {green('reset-password')}  Reset the password of an existing dashboard account
  {green('backup')}       Save the database and photos to backups/elgatomenu_<time>.tar.gz
  {green('restore')}      Restore a database backup: {dim('./elgatomenu restore backups/<file>')}
  {green('hostname')}     List all URLs where ElGatoMenu is reachable on the network
  {green('keys')}         Show the generated secrets (truncated)
  {green('help')}         Show this message

{bold('PORTS')}  (defaults; install picks free ones and saves them in .env)
  3000  ElGatoMenu app  (WEB_PORT — share this URL with customers)
  3001  Database admin, only on this computer (STUDIO_PORT; no password)
  8000  Supabase API    (API_PORT — phones and browsers call it)
""")


# ── Entry point ───────────────────────────────────────────────────────────────

COMMANDS = {
    "install":    cmd_install,
    "start":      cmd_start,
    "stop":       cmd_stop,
    "restart":    cmd_restart,
    "logs":       cmd_logs,
    "status":     cmd_status,
    "update":     cmd_update,
    "seed":       cmd_seed,
    "add-owner":  cmd_add_owner,
    "reset-password": cmd_reset_password,
    "hostname":   cmd_hostname,
    "backup":     cmd_backup,
    "restore":    cmd_restore,
    "keys":       cmd_keys,
    "help":       cmd_help,
    "-h":         cmd_help,
    "--help":     cmd_help,
}

def main():
    if len(sys.argv) < 2:
        cmd_help()
        sys.exit(0)
    cmd = sys.argv[1].lower()
    if cmd not in COMMANDS:
        err(f"Unknown command: {cmd}")
        print("  Run " + bold(f"{_cmd()} help") + " for available commands.")
        sys.exit(1)
    COMMANDS[cmd]()

if __name__ == "__main__":
    main()
