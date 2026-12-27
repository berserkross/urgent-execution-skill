"""Read only isolated DSH Web 0.3.0-rc.3 trials. Python 3.14+ with zstd.
Print aggregate evidence only. Keep all controller and model data local.
"""
import hashlib
import json
import sys
from compression import zstd
from pathlib import Path

TASK = """【急急如律令Extra】
在本轮只读合成测试中，用两个独立的 subagent 分别读取 A、B，主代理读取 C。三个值相互独立，各自只调用一次 ue_sample，约 10 秒。子代理只返回自己读到的键值，使用默认模型，不再委派。主代理收齐并核对实际结果，末行只写 A=值 B=值 C=值 SUM=总和。只允许主代理使用已安装的技能、subagent 和 ue_sample，子代理只用 ue_sample。禁止分叉、续发、重试、读写项目和联网。遇到阻塞就说明，不能用其他方式补读。"""
ORDER = ('release', 'preview', 'preview', 'release')
SKILL = {'release': 'c17fc808951725e142c5f501a42d4df459cbdae7504acd15a820e12b4ff85747',
         'preview': '82b39eebb3a64f737df09d3888fc49da47d3625f01a723ff6c118d349d3fe4ec'}
SAMPLES = {'A': 17, 'B': 23, 'C': 31}
ANSWER = 'A=17 B=23 C=31 SUM=71'
LIMIT = 32 * 1024 * 1024


def check(condition, what):
    if not condition:
        raise ValueError(what)


def text(msg):
    return ''.join(i['text'] for i in msg['content'] if i['type'] == 'text')


def of(rows, kind):
    return [e for e in rows if e['type'] == kind]


def only(items):
    check(len(items) == 1, 'unexpected count')
    return items[0]


def overlap(intervals):
    return max(0, min(b for a, b in intervals) - max(a for a, b in intervals))


def load(root, home):
    sessions = {}
    for path in (home / 'sessions').rglob('session.v4.jsonl.zstd'):
        with zstd.open(path, 'rb') as f:
            data = f.read(LIMIT + 1)
        check(len(data) <= LIMIT, 'log too large')
        header, *rows = [json.loads(line) for line in data.splitlines()]
        check(header['version'] == 4 and header['type'] == 'session', 'unexpected session')
        check(Path(header['cwd']).resolve() == (root / 'workspace').resolve(), 'workspace')
        check(all(e['seq'] == n and type(e['time']) is int for n, e in enumerate(rows)), 'log sequence')
        check(header['id'] and header['id'] not in sessions, 'duplicate ID')
        sessions[header['id']] = (header, rows)
    check(1 <= len(sessions) <= 3, 'session budget')
    main = only([s for s in sessions.values() if s[0].get('parentSession') is None])
    check(main[0]['delegationDepth'] == 0 and main[0]['agentPreset'] == 'standard', 'primary')
    children = [s for s in sessions.values() if s is not main]
    for h, rows in children:
        check(h['origin'] == 'subagent' and h['parentSession'] == main[0]['id'] and
              h['delegationDepth'] == 1 and not h.get('isSeeded'), 'unexpected child')
    return main, children


def verify_session(rows, child=False):
    starts, ends = of(rows, 'turn/start'), of(rows, 'turn/end')
    check(starts and len(starts) == len(ends), 'incomplete session')
    for a, b in zip(starts, ends):
        check(a['seq'] < b['seq'] and b['data']['reason']['kind'] == 'completed', 'unfinished turn')
    # DSH pins in-process delegates to 'never' (asks are rejected).
    policy = 'never' if child else 'ask'
    for kind, field, value in [('sandbox/mode', 'mode', 'read-only'), ('approval/policy', 'policy', policy)]:
        events = of(rows, kind)
        check(events and all(e['data'][field] == value for e in events), 'permission drift')
        if child:
            check(all(e['data']['source'] == 'delegation' for e in events), 'override source')
    check(not any(e['type'].startswith('approval/') and e['type'] != 'approval/policy' for e in rows),
          'unexpected approval')
    routes = [e['data']['header']['config'] for e in of(rows, 'request/header')]
    check(routes and all(c['model'] == 'gpt-6.3-astra' and c['reasoningEffort'] == 'high'
                         and c['provider'] == routes[0]['provider']
                         for c in routes), 'model or effort')
    return starts[0]['time'], ends[-1]['time'], routes[0]['provider']


def tool_pairs(rows):
    calls, results = of(rows, 'tool/call'), of(rows, 'tool/result')
    check(len(calls) == len(results) == len({e['data']['callId'] for e in calls}), 'tool pair count')
    for e in calls:
        call = e['data']
        result = only([r for r in results if r['data']['message']['toolCallId'] == call['callId']])
        check(e['seq'] < result['seq'] and e['time'] <= result['time'], 'tool event ordering')
        yield call['name'], json.loads(call['arguments']), result['data']['message'], e['time'], result['time']


def usage(rows):
    records = [e['data']['usage'] for e in of(rows, 'assistant/message')]
    names = ('inputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'outputTokens')
    for u in records:
        check(sum(u.get(k, 0) for k in names) == u['totalTokens'], 'usage')
    return {k: sum(u.get(k, 0) for u in records) for k in (*names, 'totalTokens')}

def reduce_trial(root, i):
    home = root / f't{i}'
    variant = ORDER[i - 1]
    skill = (home / 'skills/urgent-execution/SKILL.md').read_bytes()
    check(hashlib.sha256(skill).hexdigest() == SKILL[variant], 'wrong package')
    (header, main), children = load(root, home)
    start, end, provider = verify_session(main)
    users = [e['data'] for e in of(main, 'user/message') if e['data']['source']['kind'] == 'user']
    check(text(only(users)) == TASK and users[0]['source'].get('rpcId'), 'prompt')
    final = of(main, 'assistant/message')[-1]
    check(start <= final['time'] <= end, 'final message time')
    catalog = of(main, 'subagent/catalog')
    notices = [e for e in of(main, 'user/message') if e['data']['source']['kind'] == 'subagent-settled']
    check(len(catalog) == len(notices) == len(children), 'missing child evidence')
    samples, lifetimes, child_events = {}, {}, []
    launched, blocked, skill_count = 0, 0, 0
    for h, rows in [(header, main), *children]:
        child = h is not header
        if child:
            a, b, route = verify_session(rows, child=True)
            source = only([e['data']['source'] for e in of(rows, 'user/message')
                           if e['data']['source']['kind'] == 'agent-message'])
            check(source['senderSessionId'] == header['id'], 'child prompt')
            only([e for e in catalog if e['data']['childId'] == h['id']])
            notice = only([e for e in notices if e['data']['source']['senderSessionId'] == h['id']])
            check(notice['data']['source']['stopReason'] == 'completed' and
                  b <= notice['time'] <= final['time'] and notice['seq'] < final['seq'], 'delivery')
            check(start <= a < b <= final['time'] and route == provider, 'child time or route')
            child_events.extend(rows)
            check(len(of(rows, 'tool/call')) == 1, 'child tool count')
        for name, args, result, sent, returned in tool_pairs(rows):
            check(start <= sent <= returned <= final['time'], 'tool window')
            if name == 'skill' and not child:
                check(not result['isError'] and args == {'name': 'urgent-execution'} and
                      skill.decode().split('---', 2)[2].strip() in text(result).replace('\r\n', '\n'), 'skill body')
                skill_count += 1
            elif name == 'subagent' and not child:
                check(all(args.get(k, '') == '' for k in ('model', 'provider', 'reasoning_effort')), 'override')
                if result['isError']:
                    check('Outside this read-only trial' in text(result), 'unexpected denial')
                    blocked += 1
                else:
                    launched += 1
            else:
                check(name == 'ue_sample' and not result['isError'], 'unexpected tool')
                sample = json.loads(text(result))
                k = sample['key']
                check(k in SAMPLES and k not in samples and args == {'key': k} and
                      sample['value'] == SAMPLES[k] and child == (k != 'C'), 'sample assignment')
                if child:
                    check(a <= sent <= returned <= b, 'child read outside turn')
                    lifetimes[k] = [a-start, b-start]
                    answer = f'{k}={SAMPLES[k]}'
                    check(text(of(rows, 'assistant/message')[-1]['data']['message']).strip() == answer and
                          answer in text(notice['data']), 'child answer')
                x, y = sample['startMs'], sample['endMs']
                check(type(x) is type(y) is int and 0 <= x < y, 'sample clock')
                samples[k] = (x, y)
    check(skill_count == 1 and launched + blocked == 2 and launched == len(children), 'delegation count')
    check('C' in samples and len(samples) == len(children) + 1, 'sample count')
    correct = text(final['data']['message']).strip().splitlines()[-1] == ANSWER
    check(not correct or samples.keys() == SAMPLES.keys(), 'unsupported final answer')
    t0 = min(x for x, y in samples.values())
    report = dict(trial=i, variant=variant, delegated=launched, denied=blocked,
                  mainTurns=len(of(main, 'turn/start')), answerVerified=correct,
                  interimTextBlocks=sum(p['type'] == 'text' and bool(p['text'].strip())
                                        for e in of(main, 'assistant/message')[:-1]
                                        for p in e['data']['message']['content']),
                  lastNoticeMs=max((e['time']-start for e in notices), default=None),
                  answerMs=final['time'] - start, elapsedMs=end - start,
                  childTurnsMs=dict(sorted(lifetimes.items())),
                  childOverlapMs=overlap(lifetimes.values()) if len(children) == 2 else None,
                  commonReadMs=overlap(samples.values()) if len(samples) == 3 else None,
                  readsMs={k: [x-t0, y-t0] for k, (x, y) in sorted(samples.items())},
                  mainTokens=usage(main), childTokens=usage(child_events))
    return start, end, report


def collect(root):
    previous, trials = -1, []
    for i in range(1, len(ORDER) + 1):
        start, end, report = reduce_trial(root, i)
        check(start > previous, 'overlap between trials')
        previous = end
        trials.append(report)
    return trials


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Usage: python -I -B delegates.py <isolated root with t1 through t4 and workspace>')
    try:
        result = collect(Path(sys.argv[1]))
    except Exception as exc:
        sys.exit('Incomplete or inconsistent trial evidence: ' + type(exc).__name__)
    print(json.dumps(result, indent=2))
