# SSH keys for a new laptop

Use this on each laptop that needs to log in to the Ubuntu server. The two laptops each get their own key. Create the key on that laptop, then add only the public key to the server.

| Item | Value |
| --- | --- |
| Server | `ubuntu.liteweb.info` |
| SSH user | `litewebchatlb` |
| SSH port | `22` |
| Key type | `ed25519` |

Password SSH login is off. A laptop cannot log in until its public key is in `/home/litewebchatlb/.ssh/authorized_keys`.

## Rules for both laptops

- Create the key on the laptop that will use it.
- Keep the private key on that laptop only: `id_ed25519` on Mac and Ubuntu, or `%USERPROFILE%\.ssh\id_ed25519` on Windows.
- Send or paste only the public key, the one-line file that ends in `.pub`.
- Give each key a comment that names the laptop, so a lost laptop can be removed later.
- If `id_ed25519` already exists on that laptop, keep it and use that key. Do not overwrite it.
- SSH is open from any IP. The aaPanel IP allow-list does not control SSH.

Proxmox SSH keys and the Proxmox web allow list are added from this PC. See [proxmox-access.md](proxmox-access.md).

## Mac

1. Open Terminal.

2. Check whether this laptop already has a key:

```bash
ls -l ~/.ssh/id_ed25519 ~/.ssh/id_ed25519.pub
```

If both files exist, skip to step 4.

3. Create the key. Replace `macbook-1` with a name for this laptop:

```bash
mkdir -p ~/.ssh
chmod 700 ~/.ssh
ssh-keygen -t ed25519 -C "macbook-1" -f ~/.ssh/id_ed25519
```

Press Enter to keep the default location. A passphrase is optional. If you set one, macOS asks for it when the key is used. Deploys from this repo run SSH with no prompt, so a deploy laptop needs either an empty passphrase or the key loaded in the agent with `ssh-add`.

4. Print the public key:

```bash
cat ~/.ssh/id_ed25519.pub
```

The line starts with `ssh-ed25519`. That line is the public key.

5. After the public key is on the server, test the login:

```bash
ssh -i ~/.ssh/id_ed25519 -o IdentitiesOnly=yes litewebchatlb@ubuntu.liteweb.info
```

## Ubuntu

1. Open a terminal. Install the SSH client if `ssh` is missing:

```bash
sudo apt update
sudo apt install -y openssh-client
```

2. Check whether this laptop already has a key:

```bash
ls -l ~/.ssh/id_ed25519 ~/.ssh/id_ed25519.pub
```

If both files exist, skip to step 4.

3. Create the key. Replace `ubuntu-laptop-1` with a name for this laptop:

```bash
mkdir -p ~/.ssh
chmod 700 ~/.ssh
ssh-keygen -t ed25519 -C "ubuntu-laptop-1" -f ~/.ssh/id_ed25519
```

Press Enter to keep the default location. A passphrase is optional. If you set one, Ubuntu asks for it when the key is used. Deploys from this repo run SSH with no prompt, so a deploy laptop needs either an empty passphrase or the key loaded in the agent with `ssh-add`.

4. Print the public key:

```bash
cat ~/.ssh/id_ed25519.pub
```

The line starts with `ssh-ed25519`. That line is the public key.

5. After the public key is on the server, test the login:

```bash
ssh -i ~/.ssh/id_ed25519 -o IdentitiesOnly=yes litewebchatlb@ubuntu.liteweb.info
```

## Windows

1. Open PowerShell. Check that SSH is installed:

```powershell
ssh -V
```

Windows 10 and 11 normally include it. If the command is missing, install the OpenSSH Client optional feature, then open a new PowerShell window.

2. Check whether this laptop already has a key:

```powershell
Get-Item "$env:USERPROFILE\.ssh\id_ed25519", "$env:USERPROFILE\.ssh\id_ed25519.pub"
```

If both files exist, skip to step 4.

3. Create the key. Replace `windows-laptop-1` with a name for this laptop:

```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.ssh" | Out-Null
ssh-keygen -t ed25519 -C "windows-laptop-1" -f "$env:USERPROFILE\.ssh\id_ed25519"
```

Press Enter to keep the default location. A passphrase is optional. If you set one, Windows asks for it when the key is used. Deploys from this repo run SSH with no prompt, so a deploy laptop needs either an empty passphrase or the Windows `ssh-agent` service running with the key added by `ssh-add`.

4. Print the public key:

```powershell
Get-Content "$env:USERPROFILE\.ssh\id_ed25519.pub"
```

The line starts with `ssh-ed25519`. That line is the public key.

5. After the public key is on the server, test the login:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes litewebchatlb@ubuntu.liteweb.info
```

## Add the public key to the server

Do this from a laptop that can already log in. Repeat it once for each new laptop. Replace the example public key with the full line from that laptop.

From Mac or Ubuntu:

```bash
ssh litewebchatlb@ubuntu.liteweb.info 'mkdir -p ~/.ssh && chmod 700 ~/.ssh && printf "%s\n" "ssh-ed25519 AAAA...comment" >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys'
```

From Windows PowerShell:

```powershell
ssh litewebchatlb@ubuntu.liteweb.info 'mkdir -p ~/.ssh && chmod 700 ~/.ssh && printf "%s\n" "ssh-ed25519 AAAA...comment" >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys'
```

Then confirm both laptop keys are listed, using the comment at the end of each line:

```bash
ssh litewebchatlb@ubuntu.liteweb.info 'ssh-keygen -lf ~/.ssh/authorized_keys'
```

If no laptop can log in, use the server console and add the public key as a new line in `/home/litewebchatlb/.ssh/authorized_keys`. Keep the directory mode `700` and the file mode `600`, both owned by `litewebchatlb`.

## Second laptop

On the second laptop, follow the Mac, Ubuntu, or Windows section for that machine. Use a different key comment from the first laptop. Add that second public key with the same server step. Each laptop keeps its own private key.
