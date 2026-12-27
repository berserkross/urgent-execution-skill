"""Reduce only isolated, synthetic, single-turn DSH v4 sessions to aggregate timing facts.

Requires Python 3.14+. Reads bare/sessions and lite/sessions below the given
experimental root. Never submit real profiles or upload raw session logs.
"""
import json
import sys
from compression import zstd
from pathlib import Path

TASK = "合成读取测试。用 ue_sample 读取 A、B、C 三个互不依赖的值，每个 key 恰好请求一次，每次约 10 秒。用实际返回值求和，最终一行只写 A=值 B=值 C=值 SUM=总和。除已安装的技能和 ue_sample 外不使用其他工具，不读写项目，不联网，不启子代理。遇阻不重试。"
GROUPS = ["bare", "OFF", "ON", "Extra", "Extra", "ON", "OFF", "bare"]
CONTROL = {"bare": "", "OFF": "", "ON": "【急急如律令】\n", "Extra": "【急急如律令Extra】\n"}
VALUES = {"A": 17, "B": 23, "C": 31}
ANSWER = "A=17 B=23 C=31 SUM=71"


def check(test, error):
    if not test:
        raise ValueError(error)


def content(message):
    return "".join(part["text"] for part in message["content"] if part["type"] == "text")


def one(rows, what):
    check(len(rows) == 1, "expected one " + what)
    return rows[0]


def measure(events, profile, mode):
    def of(kind):
        return [e for e in events if e["type"] == kind]

    check(profile == ("bare" if mode == "bare" else "lite"), "unexpected profile")
    start = one(of("turn/start"), "turn start")["time"]
    end = one(of("turn/end"), "turn end")
    check(end["data"]["reason"]["kind"] == "completed", "incomplete turn")
    check(one(of("sandbox/mode"), "sandbox")["data"]["mode"] == "read-only", "sandbox changed")
    check(one(of("approval/policy"), "policy")["data"]["policy"] == "ask", "approval changed")
    check(one(of("request/context"), "context")["data"]["model"] == "gpt-6.3-astra", "model changed")
    check(not any(e["type"].startswith("approval/") and e["type"] != "approval/policy"
                  for e in events), "unexpected approval")
    messages = [e["data"] for e in of("user/message")]
    user = one([m for m in messages if m["source"]["kind"] == "user"], "input")
    check(len(user["content"]) == 1 and user["source"].get("rpcId") is not None and
          content(user) == CONTROL[mode] + TASK, "unexpected input")
    queued = [(e["time"], m) for e in of("agent/inbox/spliced")
              for m in e["data"]["inserted"] if m["source"]["kind"] == "user"]
    queued_at, original = one(queued, "queue insertion")
    check(original["id"] == user["id"] and content(original) == content(user), "input mismatch")
    route = [m for m in messages if "urgent-execution-v2-lite:begin" in content(m)]
    check(len(route) == int(mode != "bare") and
          all(m["source"]["kind"] == "agent-instructions" for m in route), "route mismatch")
    assistant = of("assistant/message")
    check(assistant and content(assistant[-1]["data"]["message"]).strip().splitlines()[-1] == ANSWER,
          "incorrect final line")
    final = assistant[-1]["time"]
    calls = of("tool/call")
    results = of("tool/result")
    count = 3 + int(mode in ("ON", "Extra"))
    check(len(calls) == len(results) == count, "unexpected call or missing result")
    check(len(set(e["data"]["callId"] for e in calls)) == count, "duplicate call")
    check(len(assistant) == len(of("step/start")) == len(of("step/end")), "unexpected step count")
    intervals, sent, returned = {}, [], []
    skill_ms = None
    for c in calls:
        call = c["data"]
        args = json.loads(call["arguments"])
        result = one([e for e in results if e["data"]["message"]["toolCallId"] == call["callId"]], "result")
        msg = result["data"]["message"]
        check(msg.get("isError") is False and start <= c["time"] <= result["time"] <= final, "failed tool or chronology")
        if call["name"] == "skill":
            check(skill_ms is None and args == {"name": "urgent-execution"} and
                  '<skill_content name="urgent-execution">' in content(msg), "wrong skill")
            check(not sent and result["seq"] < calls[1]["seq"], "skill load order")
            skill_ms = result["time"] - c["time"]
            continue
        check(call["name"] == "ue_sample", "unexpected tool")
        value = json.loads(content(msg))
        k = value["key"]
        check(k in VALUES and k not in intervals and args == {"key": k} and value["value"] == VALUES[k],
              "wrong sample")
        x, y = value["startMs"], value["endMs"]
        check(type(x) is type(y) is int and 0 <= x < y, "invalid sample clock")
        intervals[k] = (x, y)
        sent.append(c["time"])
        returned.append(result["time"])
    check(intervals.keys() == VALUES.keys() and (skill_ms is not None) == (mode in ("ON", "Extra")),
          "missing sample or skill mismatch")
    check(queued_at <= start <= final <= end["time"], "invalid event order")
    t0 = min(x for x, _ in intervals.values())
    t1 = max(y for _, y in intervals.values())
    common = max(0, min(y for _, y in intervals.values()) - max(x for x, _ in intervals.values()))
    usage = [e["data"]["usage"] for e in assistant]
    check(all(u["totalTokens"] == sum(u.get(key, 0) for key in
              ("inputTokens", "outputTokens", "cacheReadTokens", "cacheWriteTokens")) for u in usage),
          "unknown token accounting")
    return dict(mode=mode, valid=True, turnMs=end["time"] - start, finalMs=final - start,
                queueToStartMs=start - queued_at, firstSampleMs=min(sent) - start,
                sampleWindowMs=max(returned) - min(sent), afterResultsMs=final - max(returned),
                afterFinalMs=end["time"] - final, skillToolMs=skill_ms, calls=count,
                steps=len(assistant), interimTexts=sum(bool(content(e["data"]["message"]).strip())
                                                      for e in assistant[:-1]),
                intervalsMs={k: [x-t0, y-t0] for k, (x, y) in sorted(intervals.items())},
                spanMs=t1 - t0, commonMs=common, tokens={key: sum(u.get(key, 0) for u in usage)
                    for key in ("inputTokens", "outputTokens", "cacheReadTokens", "cacheWriteTokens", "totalTokens")})


def collect(root):
    runs = []
    for name in ("bare", "lite"):
        home = root / name / "sessions"
        for p in home.rglob("session.v4.jsonl.zstd"):
            with zstd.open(p, "rt", encoding="utf-8") as f:
                rows = [json.loads(line) for line in f]
            header, events = rows[0], rows[1:]
            if not any(e["type"] in ("turn/start", "user/message", "tool/call") or
                       (e["type"] == "agent/inbox/spliced" and e["data"].get("inserted"))
                       for e in events):
                continue  # Empty Web welcome session.
            check(header["type"] == "session" and header["version"] == 4 and header["id"], "session header")
            check(all(e["seq"] == n and type(e["time"]) is int for n, e in enumerate(events)), "gap in log")
            check(Path(header["cwd"]).resolve() == (root / "workspace").resolve(), "workspace mismatch")
            start = one([e for e in events if e["type"] == "turn/start"], "turn start")
            runs.append((start["time"], name, header["id"], events))
    check(len(runs) == len(GROUPS) == len({r[2] for r in runs}), "expected eight different sessions")
    last = -1
    result = []
    for i, (t, name, _, events) in enumerate(sorted(runs, key=lambda r: r[0])):
        row = measure(events, name, GROUPS[i])
        check(last < t - row["queueToStartMs"], "overlapping sessions")
        last = t + row["turnMs"]
        result.append(dict(trial=i+1, **row))
    return result


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python -I -B measure.py <synthetic root with bare, lite and workspace>")
    try:
        summary = collect(Path(sys.argv[1]))
    except Exception as exc:
        sys.exit("Incomplete or inconsistent inputs. Do not report a passing run. " + type(exc).__name__)
    print(json.dumps(summary, ensure_ascii=True, indent=2))
