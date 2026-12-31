"""Says which part of zane-browser's renderer cage a kernel (or an emulator on it) refuses."""
import ctypes, os, platform
libc = ctypes.CDLL(None, use_errno=True)
def call(name, *a):
    ctypes.set_errno(0)
    rc = libc.syscall(*a)
    print(f"{name}: rc={rc} errno={os.strerror(ctypes.get_errno()) if rc < 0 else 'ok'}")
x86 = platform.machine() == "x86_64"
print("machine", platform.machine(), platform.release())
print([l for l in open("/proc/self/status").read().splitlines() if l.startswith(("Threads", "Seccomp", "NoNewPrivs"))])
for fd in os.listdir("/proc/self/fd"):
    try: print("fd", fd, os.readlink("/proc/self/fd/" + fd))
    except OSError: pass
call("landlock ABI", 444, None, 0, 1)
libc.prctl(38, 1, 0, 0, 0)
class I(ctypes.Structure): _fields_ = [("c", ctypes.c_ushort), ("jt", ctypes.c_ubyte), ("jf", ctypes.c_ubyte), ("k", ctypes.c_uint32)]
class P(ctypes.Structure): _fields_ = [("len", ctypes.c_ushort), ("filter", ctypes.POINTER(I))]
allow = (I * 1)(I(0x06, 0, 0, 0x7fff0000))
prog = P(1, allow)
call("seccomp filter (allow all)", 317 if x86 else 277, 1, 1, ctypes.byref(prog))
