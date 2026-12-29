# Administration & Maintenance

This guide covers managing your team, keeping backups, updating ElGatoMenu, and troubleshooting common problems.

---

## CLI quick reference

Run these commands from the `elgatomenu` folder on the server computer. On Windows, replace `./elgatomenu` with `elgatomenu`.

| Command | What it does |
|---|---|
| `./elgatomenu start` | Start all services |
| `./elgatomenu stop` | Stop all services |
| `./elgatomenu restart` | Restart all services |
| `./elgatomenu status` | Show whether each service is running |
| `./elgatomenu logs` | Live logs from all services (Ctrl+C to stop) |
| `./elgatomenu logs elgatomenu` | Logs from the web app only |
| `./elgatomenu logs db` | Database logs only |
| `./elgatomenu hostname` | Print all URLs where the app is reachable |
| `./elgatomenu backup` | Save the database and the photos to one file in `backups/` |
| `./elgatomenu restore backups/<file>` | Go back to a backup |
| `./elgatomenu update` | Back up, pull the latest code, rebuild, restart |
| `./elgatomenu seed` | Re-seed the restaurant row from `.env` values |
| `./elgatomenu add-owner` | Create an admin login account |
| `./elgatomenu reset-password` | Reset the password of an existing account |
| `./elgatomenu keys` | Show the generated secrets (truncated) |
| `./elgatomenu help` | Show all commands |

---

## Managing your team

You can create individual logins for your staff and control exactly which parts of ElGatoMenu they can access.

### User roles

Each staff member can have any combination of three roles:

| Role | What they can do |
|---|---|
| **Menú** | Add, edit, and hide dishes and categories |
| **Pagos** | Collect, verify and reject orders; see **Ventas** and do the daily close |
| **Cocina** | See and complete orders in the kitchen screen |

Users with no role assigned can log in but cannot do anything. You can also mark a user as **Admin**, which gives them full access to everything including Settings and User management.

The server checks these permissions on every action, not only when showing the tabs. Only an admin can change the DeUna account, the bank details, prices of the service, or the team.

Your own account (the one created during install) is always an admin.

### Creating a staff user

1. Go to the dashboard and open the **Equipo** tab
2. Click **+ Añadir usuario**
3. Fill in:
   - **Nombre** — the person's name (shown on their profile)
   - **Email** — they will use this to log in
   - **Contraseña** — a temporary password; they can change it later
4. Check the boxes for the roles they need
5. Click **Crear usuario**

The user can now log in at `http://{your-ip}:3000/dashboard/login`.

> **Note:** If you add a user with only the "Cocina" role, they are taken directly to the kitchen screen when they log in — they never see the main dashboard.

### Changing a user's access

1. Open the **Equipo** tab in the dashboard
2. Find the user and click ✏️
3. Check or uncheck the role boxes
4. Click **Guardar**

Changes take effect immediately — the user will see the updated access the next time they load a page.

### Removing a user

1. Open the **Equipo** tab in the dashboard
2. Find the user and click 🗑
3. Confirm the deletion

This permanently deletes their login. They will not be able to access the system anymore.

### Resetting a password

There is no self-service password reset in ElGatoMenu. If a staff member forgets their password:

1. Delete their account (Equipo → 🗑)
2. Create a new one with a new password (Equipo → + Añadir usuario)

### Creating an additional admin account

Use the CLI:
```bash
./elgatomenu add-owner
```

You will be asked for an email and password (entered twice for confirmation). This account has full admin access.

---

## Backup

### Create a backup

```bash
./elgatomenu backup
```

This saves one file like `backups/elgatomenu_20261228_213000.tar.gz` with:
- the menu, orders, payments, daily closes and receipt records
- restaurant settings and every account
- the photos: dishes, payment QR codes and customers' receipts

Only your user can read the file. It holds customers' receipts and your accounts, so treat it like the till's key.

### Recommended backup schedule

- **Daily** — at the end of each business day
- **Before every update** — `./elgatomenu update` makes one by itself (from 0.4.0 on)
- **After major menu changes** — when you restructure the menu significantly

To have it done every night at 23:30 on Linux or Mac, run `crontab -e` and add this line with your own folder:

```
30 23 * * * cd /home/you/elgatomenu && ./elgatomenu backup >> backups/log.txt 2>&1
```

Old files aren't deleted: clear them out now and then.

### Store backups off the computer

The `backups/` folder is on the same machine. If the computer fails, you lose everything. Copy backup files to at least one other location:
- A USB drive you keep at the restaurant
- A cloud folder (Google Drive, Dropbox, iCloud)
- Another computer on your network

### Restore from backup

```bash
./elgatomenu restore backups/elgatomenu_20261228_213000.tar.gz
```

It asks first, because it replaces today's menu, orders, accounts and photos. Then it:
1. saves what you have now to another backup, so you can go back
2. checks the file and loads the data all at once: if that fails, nothing is changed
3. puts the photos back
4. brings an older backup up to the current version

Everyone signs in again afterwards. Backups made before 0.4.0 (`.sql`) work too, but they never had the photos: the ones on the computer stay as they are.

> **Before 0.4.0, `restore` said "Database restored" without restoring anything** when the restaurant already had data. If you relied on it, update, then restore the same file again.

**Try it once before you need it**, on another computer or on a quiet day.

---

## Updating ElGatoMenu

```bash
./elgatomenu backup
./elgatomenu update
```

Coming from 0.3.0 or earlier, make the backup yourself, as above. From 0.4.0 on, `update` makes it. The update command:
1. Saves a backup
2. Pulls the latest version from GitHub
3. Rebuilds the web app
4. Restarts all services
5. Applies database changes from new versions (`supabase/migrations/002…` onward — safe to run more than once) and brings `docker/kong.yml` up to date

Staff may need to sign in again after updating to 0.2.0 (their old login tokens had no role).

The app is briefly unavailable during the restart step (usually under 30 seconds).

**Best time to update:** before service opens, or between shifts.

---

## Ports and network

| Port (default) | Setting in `.env` | Service | Who accesses it |
|---|---|---|---|
| 3000 | `WEB_PORT` | ElGatoMenu app | Customers and staff — share this URL |
| 8000 | `API_PORT` | Supabase API | Browsers and phones on your Wi-Fi (live updates, photos). Not the internet |
| 3001 | `STUDIO_PORT` | Supabase Studio | Database admin, only on the server itself |

`./elgatomenu install` checks each port first. If another app on the computer already uses
one (QuizBuilder, GameTable…), it takes the next free port and saves it in `.env`. The links
it prints, and `./elgatomenu start`, always show the ports in use.

To change a port later, edit the setting in `.env`. For `WEB_PORT` or `API_PORT`, also change
the port in `NEXT_PUBLIC_APP_URL`, `SITE_URL` and `NEXT_PUBLIC_SUPABASE_URL`, then rebuild
(see [Change the app URL](#change-the-app-url)).

### The startup message

When the app container starts, its log shows both links:

```
  ElGatoMenu is ready
  On this computer:  http://localhost:3000/dashboard
  On your network:   http://192.168.1.50:3000   (phones, tablets, the menu QR)
```

The network address comes from `HOST_LAN_IP` in `.env` (the container can't see it by
itself). `./elgatomenu update` fills it in for installs made before 0.3.0. `docker compose
up -d` with nothing changed keeps the running container, so the message doesn't print
again; `./elgatomenu start` or `docker compose logs elgatomenu` show the links any time.

### Supabase Studio (port 3001)

Studio is a database admin panel, for browsing tables and running queries.
It has no password, so it opens only on the computer that runs the server:
`http://localhost:3001`. From another computer, make a tunnel first:
`ssh -L 3001:localhost:3001 you@server`, then open the same address.

**Up to 0.4.0 it answered to the whole network, without a password.** Anyone on the restaurant's Wi-Fi
could read and change everything. If you run one of those versions, run `./elgatomenu update` now.

---

## Security

### The `.env` file

The `.env` file in the `elgatomenu` folder contains all secrets: database password, signing keys, and internal tokens. Never share this file. If it is ever exposed, run `./elgatomenu install` on a fresh copy to generate new secrets (this resets the database — back up first).

### Accounts

Only the owner can create accounts: from **Equipo** in the dashboard, or with `./elgatomenu add-owner`. Public sign-up is switched off (`GOTRUE_DISABLE_SIGNUP: "true"` in `docker-compose.yml`). Leave it that way: an account without a staff profile is treated as an admin, so open sign-up would let anyone on the network into the dashboard.

### Network exposure

For most restaurants with a local WiFi setup, nothing extra is needed. If your server is accessible from the internet:
- Expose port 3000 only if needed
- Never remove `127.0.0.1` from Studio's port in `docker-compose.yml`
- Port 8000 must be reachable on your Wi-Fi (phones load photos and live updates from it), but not from the internet
- Use a reverse proxy (nginx, Caddy) with HTTPS for public access

---

## Troubleshooting

### The app does not load

Check container status:
```bash
./elgatomenu status
```

All services should show `Up`. If any show `Restarting` or `Exited`:
```bash
./elgatomenu logs        # see what's going wrong
./elgatomenu restart     # try a restart first
```

If the app keeps restarting:
```bash
./elgatomenu logs elgatomenu
```

If everything is stopped:
```bash
./elgatomenu start
```

---

### Customers can't reach the app on their phones

1. Confirm ElGatoMenu is running (`./elgatomenu status`)
2. Run `./elgatomenu hostname` — verify the IP address
3. Confirm the customer's phone is on **the same WiFi** as the server computer
4. Try opening the URL from the server computer itself — if that works but phones can't, it's a network issue
5. Check if the router blocks device-to-device traffic ("AP isolation" or "client isolation") — disable it if so
6. Check the computer's firewall. On Ubuntu: `sudo ufw status`; if it's active, allow the app and API ports, e.g. `sudo ufw allow 3000/tcp` and `sudo ufw allow 8000/tcp`

---

### A receipt says "Procesando" for a long time

Reading a receipt photo (OCR) takes a few seconds. If it can't finish within 90 seconds,
the order goes back to **Por verificar** so staff can check the photo by eye; nothing waits
forever. The Spanish reading data ships with the app, so OCR works without internet.

---

### Uploading a photo fails ("Upload failed")

Installs from before 0.3.0 couldn't store any file: receipt photos, dish photos, payment
QR images. Run `./elgatomenu update`. It applies `006_storage_roles.sql`, which gives the
storage service the database permissions it was missing.

---

### "Restaurant not configured" error

The restaurant row in the database is missing. Run:
```bash
./elgatomenu seed
```

---

### Can't log in to the dashboard

If you forgot your password, reset it from the server:
```bash
./elgatomenu reset-password
```

You will be prompted for the account email and a new password (typed twice). To create a brand-new admin account instead, use `./elgatomenu add-owner`.

---

### A staff member can't log in

Make sure their account exists: open the **Equipo** tab and confirm their email is listed. If not, create a new account. If it is listed, delete and recreate it with a new password.

---

### Orders are not appearing in real time

The dashboard uses a live connection (WebSocket) to receive orders without refreshing. If orders only appear after a manual refresh:

1. If you installed before version 0.2.0, run `./elgatomenu update`. Live updates didn't work in earlier versions; the update fixes the database and the gateway settings.
2. Sign out and back in on that device (older logins carried no role).
3. Check that the `realtime` container is running:
   ```bash
   ./elgatomenu status
   ```
4. If it shows `Restarting`, look at why, then restart it:
   ```bash
   ./elgatomenu logs realtime
   docker compose restart realtime
   ```
   "Tenant not found" means `docker/kong.yml` still has the old realtime address; `./elgatomenu update` fixes it.

The customer's order page doesn't depend on this: it checks its order every few seconds.

---

### The kitchen screen is not updating

Same cause as above — check the `realtime` container.

Also confirm the staff member's account has the **Cocina** role (Equipo tab).

---

### OCR is not reading receipts

- Check that the image is clear and not too dark
- Screenshots from DeUna and Sipi apps are the most reliably read
- Blurry or rotated images may fail — you can still verify manually
- Check app logs for errors: `./elgatomenu logs elgatomenu`

Manual verification always overrides OCR — a failed OCR does not block you from approving an order.

---

### Disk space is running low

Check disk usage:
```bash
docker system df
```

Clean up unused Docker build cache (safe to run at any time, does not delete your data):
```bash
docker system prune
```

---

### After a power outage

ElGatoMenu restarts automatically. Wait about 2 minutes after power is restored. If it doesn't come back:
```bash
./elgatomenu start
```

Orders being placed at the exact moment of the outage may be lost. Orders already in the database are preserved.

---

## Changing settings after install

### Change the app URL

Edit `.env`:
```
NEXT_PUBLIC_APP_URL=http://192.168.1.100:3000
NEXT_PUBLIC_SUPABASE_URL=http://192.168.1.100:8000
SITE_URL=http://192.168.1.100:3000
```

Then rebuild and restart:
```bash
docker compose build elgatomenu
./elgatomenu restart
```

### Change an admin password

Run `./elgatomenu reset-password` on the restaurant computer: it asks for the account email and the new password.

### Change the restaurant name

Go to the **Ajustes** tab → Información del restaurante → update the name → Guardar cambios. No restart needed.

---

## Full reset (start over)

If you need to wipe everything and start fresh:

```bash
./elgatomenu stop
docker compose down -v    # removes all volumes including the database
./elgatomenu install
```

> **Warning:** `docker compose down -v` permanently deletes all data. Back up first if you want to keep anything.
