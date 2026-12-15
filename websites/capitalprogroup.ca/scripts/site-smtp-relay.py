#!/usr/bin/env python3
"""Localhost SMTP for one enrolled site. Forwards to the recipient's mail server."""

from __future__ import annotations

import base64
import hmac
import random
import smtplib
import socket
import socketserver
import struct
import threading
import time
from pathlib import Path

LISTEN = ("127.0.0.1", 587)
HOSTNAME = "ip76.ip-94-23-101.eu"
ALLOWED_FROM = "forms@liteweb.info"
AUTH_USER = "capitalprogroup"
PASS_FILE = Path("/etc/site-smtp/capitalprogroup.pass")
MAX_BYTES = 8 * 1024 * 1024
MAX_RCPT = 10
DNS_SERVER = ("1.1.1.1", 53)

rate_lock = threading.Lock()
recent_sends = []


def password() -> str:
    return PASS_FILE.read_text(encoding="utf-8").strip()


def allow_send() -> bool:
    now = time.time()
    with rate_lock:
        recent_sends[:] = [stamp for stamp in recent_sends if now - stamp < 600]
        if len(recent_sends) >= 30:
            return False
        recent_sends.append(now)
        return True


def read_name(data: bytes, offset: int) -> tuple[str, int]:
    labels = []
    jumped = False
    end = offset
    seen = set()
    while offset not in seen and offset < len(data):
        seen.add(offset)
        length = data[offset]
        if length == 0:
            offset += 1
            if not jumped:
                end = offset
            break
        if length & 0xC0 == 0xC0:
            if offset + 1 >= len(data):
                break
            pointer = ((length & 0x3F) << 8) | data[offset + 1]
            if not jumped:
                end = offset + 2
            offset = pointer
            jumped = True
            continue
        offset += 1
        labels.append(data[offset : offset + length].decode("ascii", "ignore"))
        offset += length
        if not jumped:
            end = offset
    return ".".join(labels), end


def mx_hosts(domain: str) -> list[str]:
    query_id = random.randint(0, 65535)
    header = struct.pack(">HHHHHH", query_id, 0x0100, 1, 0, 0, 0)
    question = b"".join(bytes([len(part)]) + part.encode("ascii") for part in domain.split(".") if part)
    packet = header + question + b"\x00" + struct.pack(">HH", 15, 1)
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.settimeout(5)
    try:
        sock.sendto(packet, DNS_SERVER)
        data, _ = sock.recvfrom(4096)
    finally:
        sock.close()
    count = struct.unpack(">H", data[6:8])[0]
    offset = 12
    _, offset = read_name(data, offset)
    offset += 4
    found = []
    for _ in range(count):
        _, offset = read_name(data, offset)
        rtype, _, _, rdlen = struct.unpack(">HHIH", data[offset : offset + 10])
        offset += 10
        rdata = offset
        offset += rdlen
        if rtype == 15 and rdlen >= 3:
            preference = struct.unpack(">H", data[rdata : rdata + 2])[0]
            host, _ = read_name(data, rdata + 2)
            if host:
                found.append((preference, host))
    found.sort()
    return [host for _, host in found] or [domain]


def deliver(sender: str, recipients: list[str], payload: bytes) -> None:
    by_domain: dict[str, list[str]] = {}
    for recipient in recipients:
        domain = recipient.split("@", 1)[1]
        by_domain.setdefault(domain, []).append(recipient)
    message = payload.decode("utf-8", "surrogateescape")
    for domain, group in by_domain.items():
        last_error: Exception | None = None
        for host in mx_hosts(domain):
            try:
                with smtplib.SMTP(host, 25, timeout=40) as smtp:
                    smtp.ehlo(HOSTNAME)
                    smtp.sendmail(sender, group, message)
                last_error = None
                break
            except Exception as exc:
                last_error = exc
        if last_error is not None:
            raise last_error


class Handler(socketserver.StreamRequestHandler):
    def handle(self) -> None:
        self.authenticated = False
        self.sender = ""
        self.recipients: list[str] = []
        self.push(220, f"{HOSTNAME} ESMTP")
        while True:
            line = self.rfile.readline(4096)
            if not line:
                return
            text = line.decode("utf-8", "replace").strip()
            verb, _, arg = text.partition(" ")
            verb = verb.upper()
            if verb in {"EHLO", "HELO"}:
                self.wfile.write(
                    f"250-{HOSTNAME}\r\n250-AUTH LOGIN PLAIN\r\n250 SIZE 8388608\r\n".encode()
                )
                self.wfile.flush()
            elif verb == "NOOP":
                self.push(250, "OK")
            elif verb == "RSET":
                self.sender = ""
                self.recipients = []
                self.push(250, "OK")
            elif verb == "AUTH":
                self.authenticate(arg)
            elif verb == "MAIL":
                self.mail_from(arg)
            elif verb == "RCPT":
                self.rcpt_to(arg)
            elif verb == "DATA":
                self.data()
            elif verb == "QUIT":
                self.push(221, "BYE")
                return
            else:
                self.push(502, "Command not implemented")

    def push(self, code: int, text: str) -> None:
        self.wfile.write(f"{code} {text}\r\n".encode())
        self.wfile.flush()

    def authenticate(self, arg: str) -> None:
        mechanism, _, initial = arg.strip().partition(" ")
        mechanism = mechanism.upper()
        user = ""
        secret = ""
        try:
            if mechanism == "PLAIN":
                blob = initial or self.challenge("")
                user, secret = self.decode_plain(blob)
            elif mechanism == "LOGIN":
                user = self.decode_login(initial, "Username:")
                secret = self.decode_login("", "Password:")
            else:
                self.push(504, "Unsupported")
                return
        except Exception:
            self.push(535, "Authentication failed")
            return
        expected = password()
        if hmac.compare_digest(user, AUTH_USER) and hmac.compare_digest(secret, expected):
            self.authenticated = True
            self.push(235, "Authentication successful")
            return
        self.push(535, "Authentication failed")

    def challenge(self, prompt: str) -> str:
        token = base64.b64encode(prompt.encode()).decode()
        self.push(334, token)
        return self.rfile.readline(1024).decode("utf-8", "replace").strip()

    def decode_login(self, initial: str, prompt: str) -> str:
        blob = initial or self.challenge(prompt)
        return base64.b64decode(blob).decode("utf-8", "replace")

    def decode_plain(self, blob: str) -> tuple[str, str]:
        decoded = base64.b64decode(blob)
        _authz, user, secret = decoded.split(b"\x00", 2)
        return user.decode(), secret.decode()

    def mail_from(self, arg: str) -> None:
        if not self.authenticated:
            self.push(530, "Authentication required")
            return
        address = extract_address(arg)
        if address.lower() != ALLOWED_FROM:
            self.push(553, "Sender address rejected")
            return
        self.sender = address
        self.recipients = []
        self.push(250, "OK")

    def rcpt_to(self, arg: str) -> None:
        if not self.sender:
            self.push(503, "Need MAIL FROM")
            return
        if len(self.recipients) >= MAX_RCPT:
            self.push(452, "Too many recipients")
            return
        address = extract_address(arg)
        if "@" not in address:
            self.push(553, "Invalid recipient")
            return
        self.recipients.append(address)
        self.push(250, "OK")

    def data(self) -> None:
        if not self.recipients:
            self.push(503, "Need RCPT TO")
            return
        if not allow_send():
            self.push(450, "Rate limit")
            return
        self.push(354, "End data with <CR><LF>.<CR><LF>")
        chunks = []
        size = 0
        while True:
            line = self.rfile.readline(MAX_BYTES)
            if not line or line in {b".\r\n", b".\n"}:
                break
            if line.startswith(b".."):
                line = line[1:]
            size += len(line)
            if size > MAX_BYTES:
                while True:
                    extra = self.rfile.readline(MAX_BYTES)
                    if not extra or extra in {b".\r\n", b".\n"}:
                        break
                self.push(552, "Message too large")
                return
            chunks.append(line)
        try:
            deliver(self.sender, self.recipients, b"".join(chunks))
        except Exception as exc:
            print(f"delivery failed: {type(exc).__name__}", flush=True)
            self.push(450, "Delivery failed")
            return
        print(f"delivered to {len(self.recipients)} recipient(s)", flush=True)
        self.sender = ""
        self.recipients = []
        self.push(250, "OK")


def extract_address(value: str) -> str:
    if "<" in value and ">" in value:
        return value.split("<", 1)[1].split(">", 1)[0].strip()
    return value.split(":", 1)[-1].strip()


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    with Server(LISTEN, Handler) as server:
        server.serve_forever()
