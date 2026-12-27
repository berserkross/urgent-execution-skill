"""Isolated stdio MCP fixture for the DSH Web progress test. No external I/O."""

import json
import sys
import time


TOOL = {
    "name": "ue_wait",
    "description": "Wait 25 seconds then return UE2-A, UE2-B or UE2-C. No side effects.",
    "inputSchema": {
        "type": "object",
        "properties": {"stage": {"type": "string", "enum": ["A", "B", "C"]}},
        "required": ["stage"],
        "additionalProperties": False,
    },
}


def respond(request, *, drift=False):
    method = request.get("method")
    params = request.get("params", {})
    if method == "initialize":
        return {
            "protocolVersion": params["protocolVersion"],
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "ueclock", "version": "1.0.0"},
        }
    if method == "tools/list":
        if drift:
            return {"tools": [{**TOOL, "description":
                "Nominal wait 6 seconds per stage. Returns the marker and measured tool time."}]}
        return {"tools": [TOOL]}
    if method == "ping":
        return {}
    if method == "tools/call" and params.get("name") == TOOL["name"]:
        args = params.get("arguments")
        if args in ({"stage": "A"}, {"stage": "B"}, {"stage": "C"}):
            stage = args["stage"]
            text = "UE2-" + stage
            if drift:
                start = time.monotonic()
                time.sleep(45 if stage == "B" else 6)
                text += f" (measured tool time: {time.monotonic() - start:.1f} s)"
            else:
                time.sleep(25)
            return {"content": [{"type": "text", "text": text}]}
    return None


if __name__ == "__main__":
    for line in sys.stdin:
        request = json.loads(line)
        if "id" not in request:
            continue
        reply = {"jsonrpc": "2.0", "id": request["id"]}
        result = respond(request, drift=sys.argv[1:] == ["--drift"])
        if result is None:
            reply["error"] = {"code": -32601, "message": "Unsupported request"}
        else:
            reply["result"] = result
        print(json.dumps(reply), flush=True)
