#!/usr/bin/env python3
"""MCP stdio transport for Wiki Dataset Builder (Python standard library only)."""
import json, sys
from dataset_mcp import handle_rpc, MCP_INSTRUCTIONS, SERVER_INFO


def main():
    # Stdio MCP requires stdout to contain only JSON-RPC frames. Diagnostics go to stderr.
    for raw in sys.stdin.buffer:
        try:
            message=json.loads(raw.decode('utf-8'))
            response=handle_rpc(message)
            if response is not None:
                sys.stdout.write(json.dumps(response, ensure_ascii=False, separators=(',',':'))+'\n')
                sys.stdout.flush()
        except Exception as exc:
            print(f'[WikiDatasetBuilder MCP] {exc}', file=sys.stderr, flush=True)
            try:
                msg=json.loads(raw.decode('utf-8')); ident=msg.get('id') if isinstance(msg,dict) else None
            except Exception: ident=None
            if ident is not None:
                sys.stdout.write(json.dumps({'jsonrpc':'2.0','id':ident,'error':{'code':-32603,'message':'Internal MCP server error'}}, separators=(',',':'))+'\n')
                sys.stdout.flush()

if __name__=='__main__': main()
