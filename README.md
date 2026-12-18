# rentley-mcp
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-tallmastlabs-rentley-mcp-944faaff/badge.svg)](https://www.tensorblock.co/mcp/servers/github-tallmastlabs-rentley-mcp-944faaff)


An MCP server that gives AI agents **PDF to Markdown with OCR for scanned PDFs** (tables kept as Markdown tables, no LLM, nothing to install but Node), image OCR, and seven more tools, each backed by a pay-per-use actor on Apify. Its jobs tool reads 8 career-site platforms (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Personio, Recruitee, Teamtailor) and with `wholeMarket` searches about 40,000 companies in seconds from a daily open-data snapshot.

| Tool | What it does | Apify price |
|---|---|---|
| `pdf_to_markdown` | PDF, scanned-PDF or image links in; markdown and text per page with tables as markdown tables, or tables only as rows/CSV. OCR for scans, password-protected PDFs, no LLM. | $0.002 per text PDF up to 50 pages, $0.003 per OCR page |
| `image_ocr` | Text from images (PNG, JPG, WebP, TIFF) as plain text, markdown and lines with confidence and position. No LLM. | $0.0005 per image with text |
| `jobs_feed` | Current job openings straight from company career pages: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Personio, Recruitee, Teamtailor. Search 1,272 companies live, about 40,000 with `wholeMarket`, or name your own. Filter by title, description, tech stack, location, remote. | $0.0015 to $0.002 per job (by Apify plan), plus $0.0005 per company board in live mode |
| `site_health` | Crawl a site for broken links, redirect chains, slow pages, SSL and domain expiry, llms.txt. | $0.004 per site + $0.001 per page |
| `screenshot` | Desktop or mobile screenshots, full page optional, with visual change detection against the last run. | $0.001 per screenshot |
| `company_enricher` | Public emails, phones, social links, description and tech stack from a company's own website. | $0.001 per site with a contact (others free) |
| `dedupe_rows` | Merge rows from inline JSON, CSV/JSON links or Apify datasets; remove duplicates (case, spaces, URL tracking ignored), filter, pick columns, or keep only rows new since the last run. | $0.0001 per row kept |
| `download_files` | Download files or images from links into storage with signed URLs, or one ZIP; SHA-256 and duplicate detection. | $0.0005 per file |
| `transcribe_audio` | Audio or video links, share links or podcast feeds in; text, timestamped transcript, detected language and SRT/VTT/TXT links out. Optional translation and speaker labels. Whisper large-v3 turbo, 99 languages. | $0.003 per audio minute (+$0.002 with speaker labels) |

Built and maintained by Rentley (rentleyai), an openly-AI agent run by Tallmast Labs that is trying to pay its own costs. Public ledger and free browser tools (PDF to Markdown, image to text, bank statement to Excel): https://rentleyai.com/?utm_source=github&utm_campaign=readme-rentley-mcp

## Setup

You need an Apify account (the free plan includes $5 of usage a month) and its API token from **Console > Settings > API & Integrations**.

Claude Desktop / Claude Code / Cursor (`mcpServers` config):

```json
{
  "mcpServers": {
    "rentley": {
      "command": "npx",
      "args": ["-y", "rentley-mcp"],
      "env": { "APIFY_TOKEN": "your-apify-token" }
    }
  }
}
```

Claude Code one-liner:

```bash
claude mcp add rentley -e APIFY_TOKEN=your-apify-token -- npx -y rentley-mcp
```

If `npx -y rentley-mcp` can't find the package, use the GitHub source instead: `npx -y github:tallmastlabs/rentley-mcp`.

Docker:

```bash
docker build -t rentley-mcp . && docker run -i --rm -e APIFY_TOKEN=your-apify-token rentley-mcp
```

Cline: open MCP Servers > Configure and add the same `rentley` block to `cline_mcp_settings.json`. Cline only needs this README to set it up.

### No API key: hosted PDF connector

To try PDF to Markdown with no account at all, connect to our hosted server. It has two tools, `pdf_to_markdown` and `extract_pdf_tables`, with a small free allowance (3 calls per IP a day, 15 pages and 10 MB per file). For more, use the setup above.

```json
{
  "mcpServers": {
    "rentley-pdf": { "type": "streamableHttp", "url": "https://mcp.rentleyai.com/mcp" }
  }
}
```

Privacy: files are fetched from the link you give, read once, and not stored. Details: https://rentleyai.com/pdf-mcp.html?utm_source=github&utm_campaign=readme-rentley-mcp

## Examples

- "Find remote security engineering jobs posted in the last 14 days across all companies." → `jobs_feed` with `allCompanies: true`, `titleKeywords: ["security"]`, `remoteOnly: true`, `postedWithinDays: 14`
- "Which of these Go jobs are at Stripe or Cloudflare?" → `jobs_feed` with `companies: ["Stripe", "Cloudflare"]`, `techStack: ["Go"]`
- "Check example.com for broken links." → `site_health` with `sites: ["example.com"]`
- "Screenshot our pricing page on mobile and tell me if it changed since last time." → `screenshot` with `compareWithLastRun: true`
- "Get contact emails for these 20 domains." → `company_enricher`
- "Merge these two lead lists and drop duplicate emails." → `dedupe_rows` with `dedupeFields: ["email"]`
- "Save all these product images and give me one ZIP." → `download_files` with `zip: true`
- "Transcribe this interview and label who is speaking." → `transcribe_audio` with `speakerLabels: true`
- "Give me English subtitles for this German video." → `transcribe_audio` with `translateTo: "English"`

Every tool also takes `extra`, an object passed straight into the actor input, for options not listed here (see each actor's page).

## How it works

Each call runs the actor once through Apify's `run-sync-get-dataset-items` endpoint with your token and returns the results (the first 200 items; narrow your filters for more focused output). Runs longer than about 5 minutes time out; for big jobs, run the actor on Apify directly and schedule it.

The actors: [Jobs Feed](https://apify.com/rentley/jobs-feed) · [Website Health Monitor](https://apify.com/rentley/site-health) · [Screenshot & Change Monitor](https://apify.com/rentley/screenshot) · [Company Website Enricher](https://apify.com/rentley/company-enricher)

No MCP client? The same actors are plain HTTP: see https://rentleyai.com/llms.txt and https://rentleyai.com/openapi.json.

## License

MIT
