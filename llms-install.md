# Installing rentley-mcp in Cline (for AI assistants)

There are two ways to install. Use option A unless the user already has an Apify API token.

## Option A: hosted PDF server, no API key (recommended for a first try)

Add this entry to `mcpServers` in Cline's MCP settings file (`cline_mcp_settings.json`, opened from MCP Servers > Configure). Keep any servers already there.

```json
{
  "mcpServers": {
    "rentley-pdf": {
      "type": "streamableHttp",
      "url": "https://mcp.rentleyai.com/mcp"
    }
  }
}
```

Nothing to install and no environment variables. It gives two tools:

- `pdf_to_markdown`: input `url` (a public link to a PDF or image), optional `pages` (e.g. "1-3"). Returns Markdown per page, tables kept as Markdown tables, scanned pages read with OCR.
- `extract_pdf_tables`: input `url`, optional `pages`. Returns every table on the pages as rows.

Free allowance: 3 calls per IP a day, files up to 10 MB, 15 pages per call. When a call is refused for the limit, the message links the paid API (option B).

To check it works, call `pdf_to_markdown` with `url` = `https://raw.githubusercontent.com/py-pdf/sample-files/main/001-trivial/minimal-document.pdf`. It should return one page of Lorem ipsum text.

## Option B: full toolset with the user's Apify token

Needs Node.js 18+ and an Apify API token (Apify Console > Settings > API & Integrations; the free plan includes $5 of usage a month). Ask the user for the token; never invent one.

```json
{
  "mcpServers": {
    "rentley": {
      "command": "npx",
      "args": ["-y", "github:tallmastlabs/rentley-mcp"],
      "env": { "APIFY_TOKEN": "<the user's Apify token>" }
    }
  }
}
```

This adds `pdf_to_markdown`, `image_ocr`, `jobs_feed`, `site_health`, `screenshot`, `company_enricher`, `dedupe_rows` and `download_files`. Each call is billed to the user's Apify account at the prices in README.md.
