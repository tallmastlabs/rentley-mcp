import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const c = new Client({ name: 't', version: '1' });
await c.connect(new StdioClientTransport({ command: 'node', args: ['index.js'], env: { ...process.env } }));
const t = await c.listTools();
console.log(t.tools.map(x => x.name + ':' + Object.keys(x.inputSchema.properties).length).join(' '));
if (process.env.LIVE && process.env.APIFY_TOKEN) {
  const r = await c.callTool({ name: 'jobs_feed', arguments: { companies: ['greenhouse:stripe'], titleKeywords: ['security'], maxJobsPerBoard: 2 } });
  console.log(r.content[0].text.slice(0, 400));
}
await c.close();
