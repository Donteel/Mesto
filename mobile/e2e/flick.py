"""A quick finger move to the right, from the middle of the emulator's screen.

It goes through the emulator's console, as a touch of the glass: every point
carries the time it happened. Moves made by `input swipe` and Maestro wait for
the app between the points, so on a slow emulator they end without speed.
"""

import pathlib
import socket
import sys
import time

width, height = int(sys.argv[1]), int(sys.argv[2])
token = (pathlib.Path.home() / ".emulator_console_auth_token").read_text().strip()
console = socket.create_connection(("localhost", 5554), timeout=10)


def answer():
    text = b""
    while not text.rstrip().endswith(b"OK"):
        part = console.recv(4096)
        if not part or b"KO" in part:
            sys.exit(f"The console refused: {(text + part).decode()}")
        text += part


def send(line):
    console.sendall(f"{line}\n".encode())
    answer()


answer()
send(f"auth {token}")
steps = 12
y = height * 60 // 100
for step in range(steps + 1):
    x = width * (45 * steps + 35 * step) // (100 * steps)
    send(f"event mouse {x} {y} 0 1")
    time.sleep(0.01)
send(f"event mouse {x} {y} 0 0")
