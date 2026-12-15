"""Compare the Core's parser with the legacy guide. No installer code is run."""
import ast
import json
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[2]
legacy = ast.parse((root / "tests/validate.py").read_text(encoding="utf-8"))
cases = next(ast.literal_eval(node.value) for node in legacy.body
             if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name)
             and node.targets[0].id == "cases")
guide = (root / "03-通用安装交付文档.md").read_text(encoding="utf-8")
source = re.search(r"```python\n(.*?)\n```", guide, re.S).group(1)
reference = {}
exec(compile(source, "guide-reference", "exec"), reference)

texts = [text for _, text, _ in cases]
texts.extend(["/urgent-off", "/urgent-off  next", "/urgent-off ", "【return 0】\r\ntask"])
vectors = []
for start in ("OFF", "ON"):
    for text in texts:
        state = reference["new_state"]("mock", "compat")
        state.update(mode=start, revision=int(start == "ON"))
        event = dict(host_namespace="mock", session_id="compat", event_id="e0",
                     order=0, origin="human_direct", accepted=True, text=text)
        end = reference["reduce_event"](state, event)
        vectors.append([text, start, end["mode"], end["revision"], end["last_control_event"]])

subprocess.run(["node", "--input-type=module", "-e", """
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {transition, initial} from './native/core/control.mts'
const vectors=JSON.parse(readFileSync(0,'utf8'))
for (const [text,mode,expected,revision,id] of vectors) {
  const input={text,origin:'human_direct',id:'e0',accepted:true,order:0,
               key:{host:'mock',profile:'test',session:'compat',generation:0}}
  const s=transition({...initial,mode,revision:Number(mode==='ON')},input,false).state
  assert.deepEqual([s.mode,s.revision,s.lastControl],[expected,revision,id],text)
}
console.log('C01/C02 legacy guide compatibility:',vectors.length,'vectors passed')
"""], cwd=root, input=json.dumps(vectors).encode("ascii"), check=True)
