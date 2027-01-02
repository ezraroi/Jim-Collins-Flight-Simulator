# PROTOTYPE, throwaway: bakes the two hand-run fixtures into one page. Run: python3 build.py <out.html>
import json, pathlib, sys
here = pathlib.Path(__file__).parent
fx = here.parents[1] / "mechanics" / "fixtures"
read = lambda n: json.loads((fx / n).read_text())
# Invented: the Session Analyzer writes no reason for these judgments yet.
REASONS = {
    "01": {
        "s0": "The pilot had just confirmed the client's diagnosis. After it, they asked how to test it.",
        "s1": "Both replies before it asked about feelings. The next one turned to the written records.",
        "s2": "The pilot had handed the next move to the client. After it, they asked for another explanation of the figures.",
    },
    "02": {
        "h0": "No question of the pilot's led to this request, and it set the form of the next reply.",
        "f0": "The pilot had asked whether being cheapest was known, and had not asked what people said when they left.",
        "f1": "The package says nothing about the pay bands since 2021.",
    },
}
out = {}
for n, title, client in (("01", "Flight 01: the food manufacturer", "Daniel"), ("02", "Flight 02: the architecture practice", "Elena")):
    t = read(f"flight-{n}-turns.json")
    out[n] = {"title": title, "client": client, "turns": t["turns"], "pilot": t["pilotMessages"],
              "sa": read(f"flight-{n}-session-analyzer-output.json"), "reasons": REASONS[n],
              "evaluator": read(f"flight-{n}-evaluation.json")["undeclaredHelp"],
              "facts": [{k: f.get(k) for k in ("id", "statement", "revealCondition")} for f in read(f"flight-{n}.json")["scenarioWorld"]["facts"]]}
data = json.dumps(out, ensure_ascii=False).replace("</", "<\\/")
pathlib.Path(sys.argv[1]).write_text((here / "template.html").read_text().replace("/*DATA*/", data))
