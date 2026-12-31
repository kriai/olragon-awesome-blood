"""One line per run of engine-check.sh: peaks in MiB, time, pictures, what failed.  engine-summary.py <out/tag>..."""
import glob, json, os, re, sys
for d in sys.argv[1:]:
    for f in sorted(glob.glob(d + "/*.log")):
        t = open(f).read()
        g = lambda k: (re.findall(r"^" + k + r" (\S+)", t, re.M) or [""])[0]
        mib = lambda k: f"{int(g(k)) / 1048576:.0f}" if g(k).isdigit() else "-"
        kills = re.findall(r"oom_kill (\d+)", t)
        pics = [f"{m['picture']}:{m['width']}x{m['height']}@{m['sinceStartMs']}ms" for m in (json.loads(l) for l in t.splitlines() if l.startswith('{"picture"'))]
        notes = [l for l in t.splitlines() if '"ok":false' in l or "navigateError" in l or l.startswith("failed ") or re.match(r"\d+/\d+ ", l)]
        print(os.path.basename(d), os.path.basename(f)[:-4], f"ready={g('ready_ms')}ms peak={mib('peak_bytes')} swap={mib('swap_peak_bytes')} anon={mib('anon_peak_bytes')} engine={mib('engine_peak_bytes')}/{mib('engine_swap_peak_bytes')} job={mib('job_peak_bytes')} tool={g('tool_ms')}ms exit={g('tool_exit')} alive={g('engine_alive')} oom_kill={kills}", *pics, *notes)
