import pty
import os
import select
import time

master, slave = pty.openpty()
pid = os.fork()

if pid == 0:
    os.close(master)
    os.setsid()
    os.dup2(slave, 0)
    os.dup2(slave, 1)
    os.dup2(slave, 2)
    os.close(slave)
    os.execlp("kappa", "kappa", "--auto")
else:
    os.close(slave)
    time.sleep(2)
    os.write(master, b"test-swarm-input\n")
    time.sleep(1)
    r, _, _ = select.select([master], [], [], 2)
    data = b""
    if r:
        try:
            data = os.read(master, 4096)
        except OSError:
            pass
    try:
        os.kill(pid, 9)
    except OSError:
        pass
    os.close(master)
    print("PTY Output received bytes:", len(data))
    if len(data) > 0:
        print("PTY Output sample:", repr(data[:200]))
