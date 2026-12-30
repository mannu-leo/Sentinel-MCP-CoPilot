"""Optional independent interoperability test in an isolated temporary database."""
import asyncio, os, tempfile, json
from pathlib import Path
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def main():
    with tempfile.TemporaryDirectory() as folder:
        workspace=Path(__file__).resolve().parent/'client'
        config=json.loads((workspace/'.vscode/mcp.json').read_text())['servers']['sentinel']
        args=[s.replace('${workspaceFolder}',str(workspace)) for s in config['args']]
        server = StdioServerParameters(command=config['command'], args=args,
            env={**os.environ,"SENTINEL_DB":str(Path(folder)/"test.sqlite")})
        async with stdio_client(server) as (reader, writer):
            async with ClientSession(reader, writer) as client:
                await client.initialize()
                assert len((await client.list_tools()).tools)==17
                for name,args,status in [
                    ("list_files",{},"ALLOW"),("read_file",{"file":"brief.txt"},"ALLOW"),
                    ("create_file",{"file":"sdk.txt","content":"hello"},"PENDING"),
                    ("request_status",{"requestId":3},"ALLOW"),("list_tickets",{},"ALLOW"),("add_note",{"body":"hello"},"PENDING"),
                    ("delete_ticket",{"id":1},"BLOCK")]:
                    result=await client.call_tool(name,args)
                    assert status in result.content[0].text
                print("MCP SDK checks passed")

if __name__=="__main__":
    asyncio.run(main())
