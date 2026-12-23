# MeshCentral: rebuild it somewhere else

This is the official [MeshCentral](https://github.com/Ylianst/MeshCentral) image, **not a fork**. Everything that makes it ours is configuration and a theme on top, and it is all in this repository. Updates come from the image tag in `docker-compose.yml`.

| Piece | File |
|---|---|
| Service, version, volumes | `docker-compose.yml` → `meshcentral` |
| Settings | `meshcentral/config.example.json` |
| Theme (logo, colours, font, sign-on button) | `meshcentral/web/` |
| Single sign-on (Authentik) | `authentik/blueprints/meshcentral.yaml` |
| Reverse proxy | `npm/gen-npm.sh` → `mesh.lab` |
| Sign-on repair after a reboot | `scripts/meshcentral-sso-guard`, `host/systemd/meshcentral-sso-guard.service` |

**Never in this repository** (it is public): certificates and keys, the database (devices, users, rights) and the two secrets in `config.json`. They are in `meshcentral/data`, and in the daily zip in `meshcentral/backups`.

## A. New place, new devices

1. Follow `SETUP-GUIDE.md` up to and including Identity. `scripts/mkenv.sh` makes `MESHCENTRAL_OIDC_SECRET`.
2. Files:
   ```bash
   cd /opt/homelab
   mkdir -p meshcentral/{data,user_files,backups}
   cp meshcentral/config.example.json meshcentral/data/config.json && chmod 600 meshcentral/data/config.json
   cp <your root CA>.crt meshcentral/data/nibm-root-ca.crt     # MeshCentral has to trust auth.lab
   ```
3. In `meshcentral/data/config.json` change:
   - `cert`: the server's address and name. **Agents remember it. Choose it well before the first install.**
   - `sessionKey`: `openssl rand -hex 32`
   - `client_secret`: the value of `MESHCENTRAL_OIDC_SECRET`
   - `trustedProxy`: the address of the proxy container; the same address belongs in `extra_hosts` of the service
   - `title`, `welcomeText`, `footer`, and every `mesh.lab`, `auth.lab`, `home.lab`
4. No Authentik there? Delete the whole `authStrategies` block, and `depends_on`, `extra_hosts` and `NODE_EXTRA_CA_CERTS` of the service.
5. `docker compose up -d meshcentral`. The first start of every new container needs **internet**: it downloads two modules (`ssh2`, `image-size`). Without it, it waits at "Installing modules".
6. First administrator. Type the password when asked, so that it does not end up in the shell history:
   ```bash
   docker compose stop meshcentral
   read -rsp 'New admin password: ' P; export P
   docker compose run --rm --no-deps -e P --entrypoint sh meshcentral -c 'M=/opt/meshcentral/meshcentral/meshcentral; node $M --createaccount admin --pass "$P"; node $M --adminaccount admin'
   unset P; docker compose up -d meshcentral
   ```
   Then turn on two-factor sign-in: My Account → Manage security.
7. Sign-on repair: `sudo install -m 750 scripts/meshcentral-sso-guard /usr/local/sbin/`, copy the unit to `/etc/systemd/system/`, then `sudo systemctl enable meshcentral-sso-guard`.
8. Make the groups (next section), then **Add Agent** in each group and install that agent on its PCs.

## B. Same devices, new server

Restore, do not start new. Agents trust the server's **certificate**, so a server with new certificates never sees the old agents again.

1. Do step 1 of A. Unpack the newest zip from `meshcentral/backups` and put its `meshcentral-data` content in `meshcentral/data`.
2. Keep the old address or name (`cert`). Otherwise the agents do not find the new server.
3. Stop the old server, then start the new one. Never run both.

Keep a copy of that zip in a second place. It opens every managed PC, so store it like a password.

## Layout for a campus

One device group per lab. Rights go to **user groups**, never to single people.

| User group | Rights in the device groups | For |
|---|---|---|
| Lab admins | everything | IT staff |
| Instructors | remote control, wake, reset and off, chat. **No terminal, files or remote commands** | lecturers |

- Remote control plus terminal, files or commands means **full control of the PC** as SYSTEM. Give it to IT only.
- Device group → Features → **Sync server device name to hostname**: a renamed PC gets its new name here too.
- Device group → User consent → **Notify user** and the privacy bar: people see that somebody is looking.
- One account per person, with two-factor sign-in. No shared lab accounts.

## Update

1. Read the [release notes](https://github.com/Ylianst/MeshCentral/releases), and wait a few days after a release.
2. Copy the newest zip from `meshcentral/backups` to another machine.
3. Change the tag in `docker-compose.yml`, then `docker compose pull meshcentral && docker compose up -d meshcentral`.
4. Check: sign-on button, one remote desktop, number of connected devices. The agents update themselves.
5. Wrong? Put the old tag back **and** restore the zip.
