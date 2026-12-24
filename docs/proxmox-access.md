# Proxmox access from this PC

Use this from the Windows PC that already logs in to Proxmox. The host is `94.23.30.121`. SSH user is `root`.

SSH stays reachable from any IP, so a changed home IP can still connect with a key. The web portal on port `8006` accepts only the IPs in `/etc/default/pveproxy`.

Create a laptop key with [ssh-laptop-keys.md](ssh-laptop-keys.md). Add only the public key here.

## Check access from this PC

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes root@94.23.30.121 "hostname; pveversion"
```

This must print the host name `ns369665` without asking for a password.

## Add a new SSH key

1. On the new laptop, print the public key. It is one line starting with `ssh-ed25519`.

2. From this PC, add that line to Proxmox. Replace the example key with the full public key line:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes root@94.23.30.121 "grep -Fqx 'ssh-ed25519 AAAA...comment' /root/.ssh/authorized_keys || printf '%s\n' 'ssh-ed25519 AAAA...comment' >> /root/.ssh/authorized_keys; chmod 700 /root/.ssh; chmod 600 /root/.ssh/authorized_keys; ssh-keygen -lf /root/.ssh/authorized_keys"
```

3. Confirm the new comment appears in the fingerprint list. Leave the host key `root@ns369665` in place.

4. From the new laptop, test:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes root@94.23.30.121
```

On a Mac, the same test uses `~/.ssh/id_ed25519`.

If the laptop also needs Ubuntu, add the same public key to `litewebchatlb` as described in [ssh-laptop-keys.md](ssh-laptop-keys.md).

## Add a new IP to the web portal allow list

Do this when the web page must open from a new public IP. SSH does not use this list.

1. Show the current list:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes root@94.23.30.121 "cat /etc/default/pveproxy"
```

2. Add the new IP. Replace `203.0.113.10` with the real address. Keep `127.0.0.1` and every IP already in `ALLOW_FROM`:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes root@94.23.30.121 "grep -q '203.0.113.10' /etc/default/pveproxy || sed -i 's/^ALLOW_FROM=\"/ALLOW_FROM=\"203.0.113.10,/' /etc/default/pveproxy; cat /etc/default/pveproxy; systemctl restart pveproxy; systemctl restart spiceproxy; systemctl is-active pveproxy"
```

3. From a browser on that new IP, open `https://94.23.30.121:8006`.

The same file also limits the SPICE proxy on port `3128`. Restart both `pveproxy` and `spiceproxy` after every change.

## Current web allow list

These addresses were in place on 20 December 2026:

- `127.0.0.1`
- `185.184.84.92`
- `185.184.84.90`
- `185.81.140.122`
- `185.104.244.228`

If this PC’s IP changes, SSH with the key still works. Add the new IP with the steps above before opening the web portal from that address.
