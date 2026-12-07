#!/usr/bin/env node
// Rentley MCP server: Apify actors by Rentley (rentleyai) as MCP tools.
// Needs APIFY_TOKEN (your own Apify API token). Each call runs the actor once and
// returns its dataset items. You pay Apify's per-event price for the actor you call.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const VERSION = '0.5.0';
const API = 'https://api.apify.com/v2';
const MAX_ITEMS_RETURNED = 200;

export async function runActor(actor, input, { token = process.env.APIFY_TOKEN, timeoutSecs = 280, fetchImpl = fetch } = {}) {
  if (!token) throw new Error('Set APIFY_TOKEN to your Apify API token (console.apify.com > Settings > API & Integrations).');
  const url = `${API}/acts/rentley~${actor}/run-sync-get-dataset-items?timeout=${timeoutSecs}&format=json&clean=true`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'User-Agent': `rentley-mcp/${VERSION}` },
    body: JSON.stringify(input),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Apify ${res.status} for rentley~${actor}: ${text.slice(0, 500)}`);
  const items = JSON.parse(text);
  return Array.isArray(items) ? items : [items];
}

function result(items) {
  const shown = items.slice(0, MAX_ITEMS_RETURNED);
  const note = items.length > shown.length ? `\n(${items.length} items; first ${shown.length} shown. Narrow the filters for fewer.)` : '';
  return { content: [{ type: 'text', text: JSON.stringify(shown, null, 2) + note }] };
}

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const extra = z.record(z.any()).optional().describe('Any other actor input fields, passed through as-is (see the actor page on Apify).');

export function buildServer() {
  const server = new McpServer({ name: 'rentley', version: VERSION });

  server.tool('pdf_to_markdown',
    'PDF to Markdown with OCR for scanned PDFs: turn PDF, scanned-PDF or image links into markdown and plain text per page, with tables kept as markdown tables (OCR for scans, no LLM). Or set outputFormat "tables" for tables only as rows/CSV. Price on Apify: $0.002 per text PDF up to 50 pages, $0.003 per OCR page.',
    {
      urls: z.array(z.string()).min(1).describe('Public links to PDFs or images'),
      outputFormat: z.enum(['markdown', 'tables']).optional(),
      pages: z.string().optional().describe('Pages to read, e.g. "1-3,7"'),
      pdfPassword: z.string().optional(),
      extra,
    },
    async (a) => result(await runActor('pdf-tables', clean({ urls: a.urls, outputFormat: a.outputFormat, pages: a.pages, pdfPassword: a.pdfPassword, ...(a.extra || {}) }))));

  server.tool('image_ocr',
    'Extract text from images (PNG, JPG, WebP, GIF, BMP, multi-page TIFF) with Tesseract OCR: plain text, markdown and lines with confidence and position. No LLM. Price on Apify: $0.0005 per image with text (blank images free).',
    {
      images: z.array(z.string()).min(1).describe('Public image links'),
      languages: z.array(z.string()).optional().describe('Tesseract codes, e.g. ["eng","deu"]'),
      extra,
    },
    async (a) => result(await runActor('image-ocr', clean({ images: a.images.map((url) => ({ url })), languages: a.languages, ...(a.extra || {}) }))));

  server.tool('jobs_feed',
    'Current job openings straight from company career pages (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Personio, Recruitee, Teamtailor). Give companies, use allCompanies (1,272-company live index) with at least one filter, or wholeMarket with titleKeywords to search about 40,000 companies at once from a daily snapshot. Price on Apify: about $0.0015-0.002 per job returned (by Apify plan), plus $0.0005 per company board in live mode (none in wholeMarket).',
    {
      companies: z.array(z.string()).optional().describe('Company names (e.g. Stripe) or platform:slug (e.g. greenhouse:stripe).'),
      allCompanies: z.boolean().optional().describe('Search the live built-in index of 1,272 companies. Needs at least one filter.'),
      wholeMarket: z.boolean().optional().describe('Search about 40,000 companies on all 8 platforms in seconds (daily snapshot, open CC0 data). Needs titleKeywords; ignores companies and allCompanies.'),
      titleKeywords: z.array(z.string()).optional(),
      excludeTitleKeywords: z.array(z.string()).optional(),
      descriptionKeywords: z.array(z.string()).optional(),
      techStack: z.array(z.string()).optional().describe('e.g. Go, Rust, Kubernetes'),
      locations: z.array(z.string()).optional().describe('City, region or country code, e.g. London, US, Remote'),
      remoteOnly: z.boolean().optional(),
      postedWithinDays: z.number().int().optional(),
      maxJobsPerBoard: z.number().int().optional(),
      extra,
    },
    async (a) => result(await runActor('jobs-feed', clean({
      coverage: a.wholeMarket ? 'market' : undefined,
      boards: a.wholeMarket ? undefined : a.companies, presets: !a.wholeMarket && a.allCompanies ? ['all-companies'] : undefined,
      titleKeywords: a.titleKeywords, excludeTitleKeywords: a.excludeTitleKeywords, descriptionKeywords: a.descriptionKeywords,
      techStack: a.techStack, locations: a.locations, remoteOnly: a.remoteOnly, postedWithinDays: a.postedWithinDays,
      maxJobsPerBoard: a.maxJobsPerBoard, ...(a.extra || {}),
    }))));

  server.tool('site_health',
    'Crawl websites and report broken links, redirect chains, slow pages, SSL and domain expiry, and llms.txt presence. Price on Apify: $0.01 per site plus $0.001 per page crawled.',
    {
      sites: z.array(z.string()).min(1).describe('e.g. example.com'),
      maxPagesPerSite: z.number().int().optional(),
      checkExternalLinks: z.boolean().optional(),
      extra,
    },
    async (a) => result(await runActor('site-health', clean({ sites: a.sites, maxPagesPerSite: a.maxPagesPerSite, checkExternalLinks: a.checkExternalLinks, ...(a.extra || {}) }))));

  server.tool('screenshot',
    'Screenshot web pages (desktop or mobile, full page optional) and optionally compare with the previous run to detect visual changes. Returns image URLs. Price on Apify: $0.001 per screenshot delivered.',
    {
      urls: z.array(z.string()).min(1),
      device: z.string().optional().describe('Device to emulate; see the actor input for options.'),
      fullPage: z.boolean().optional(),
      compareWithLastRun: z.boolean().optional(),
      extra,
    },
    async (a) => result(await runActor('screenshot', clean({ urls: a.urls, device: a.device, fullPage: a.fullPage, compareWithLastRun: a.compareWithLastRun, ...(a.extra || {}) }))));

  server.tool('company_enricher',
    'Enrich company websites: public emails, phones, social profiles, description and tech stack, read from the homepage and contact/about pages. Price on Apify: $0.001 per site that returns a contact (other sites are free).',
    {
      domains: z.array(z.string()).min(1).describe('Domains, URLs or work emails'),
      detectTechStack: z.boolean().optional(),
      extra,
    },
    async (a) => result(await runActor('company-enricher', clean({ domains: a.domains, detectTechStack: a.detectTechStack, ...(a.extra || {}) }))));

  server.tool('dedupe_rows',
    'Merge and deduplicate rows: Apify datasets, public CSV/JSON file links and/or inline rows in, one merged table out with duplicates removed by chosen fields (case, spaces and URL tracking ignored), optional filters, column pick/rename, flattening, and onlyNew (rows never seen in earlier runs). Price on Apify: $0.0001 per row kept ($0.10 per 1,000); duplicates and filtered rows free.',
    {
      items: z.array(z.record(z.any())).optional().describe('Rows passed inline'),
      fileUrls: z.array(z.string()).optional().describe('Public CSV, JSON or JSON Lines links'),
      datasetIds: z.array(z.string()).optional().describe('Apify dataset IDs to merge'),
      dedupeFields: z.array(z.string()).optional().describe('Fields that make a row unique, e.g. ["email"]; "a|b" takes whichever column a row has. Empty = whole row.'),
      normalizeUrls: z.boolean().optional(),
      onlyNew: z.boolean().optional().describe('Only rows not seen in earlier runs with the same stateName'),
      stateName: z.string().optional(),
      filters: z.array(z.object({ field: z.string(), op: z.string(), value: z.any().optional() })).optional().describe('ops: eq, neq, contains, notContains, in, gt, gte, lt, lte, exists, notExists, regex, after, before'),
      fields: z.array(z.string()).optional(),
      flatten: z.boolean().optional(),
      maxRows: z.number().int().optional(),
      extra,
    },
    async (a) => result(await runActor('dataset-merge', clean({ items: a.items, fileUrls: a.fileUrls, datasetIds: a.datasetIds, dedupeFields: a.dedupeFields, normalizeUrls: a.normalizeUrls, onlyNew: a.onlyNew, stateName: a.stateName, filters: a.filters, fields: a.fields, flatten: a.flatten, maxRows: a.maxRows, ...(a.extra || {}) }))));

  server.tool('download_files',
    'Download files or images from links into storage with signed shareable URLs, or bundle them in one ZIP (zip: true; the ZIP link is in the run SUMMARY, files are listed here). Each result has status, fileName, fileUrl, contentType, bytes and sha256; identical files are stored once. Price on Apify: $0.0005 per file downloaded, + $0.002 per full 10 MB beyond a file\'s first 10 MB; failures free.',
    {
      urls: z.array(z.string()).min(1).describe('Direct file or image links'),
      allowedContentTypes: z.array(z.string()).optional().describe('e.g. ["image/", "application/pdf"]'),
      maxFileSizeMb: z.number().int().optional(),
      zip: z.boolean().optional(),
      extra,
    },
    async (a) => result(await runActor('file-downloader', clean({ urls: a.urls, allowedContentTypes: a.allowedContentTypes, maxFileSizeMb: a.maxFileSizeMb, zip: a.zip, ...(a.extra || {}) }))));

  server.tool('transcribe_audio',
    'Transcribe audio or video to text with Whisper large-v3 turbo: links to MP3, M4A, WAV, MP4, MOV and other files, Google Drive/Dropbox/OneDrive share links, podcast RSS feeds or Apple Podcasts shows. Returns paragraph text, a timestamped transcript, the detected language (99 languages) and download links for SRT, VTT and TXT. Options: translateTo (any language), speakerLabels (Speaker 1, Speaker 2...), vocabulary hints. YouTube, TikTok, Instagram, X and Spotify page links are refused (their terms). Calls wait at most about 5 minutes: fine for files up to about an hour, or about 15 minutes with speakerLabels. Price on Apify: $0.003 per audio minute, $0.005 translated, +$0.002 with speaker labels; silent and failed files free.',
    {
      urls: z.array(z.string()).min(1).describe('Media file links, share links, podcast RSS feeds or Apple Podcasts show links'),
      language: z.string().optional().describe('Spoken language code, e.g. "es"; leave empty to detect'),
      translateTo: z.string().optional().describe('Target language for text and subtitles, e.g. "English"'),
      speakerLabels: z.boolean().optional().describe('Label who speaks when (slower)'),
      numSpeakers: z.number().int().optional().describe('Number of speakers, if known'),
      vocabulary: z.string().optional().describe('Names and terms to spell right, comma separated'),
      maxEpisodes: z.number().int().optional().describe('Newest episodes per podcast feed (default 3)'),
      includeSegments: z.boolean().optional().describe('Also return per-segment timings and SRT/VTT text inline (long)'),
      extra,
    },
    async (a) => {
      const items = await runActor('transcribe', clean({ urls: a.urls, language: a.language, translateTo: a.translateTo, speakerLabels: a.speakerLabels, numSpeakers: a.numSpeakers, vocabulary: a.vocabulary, maxEpisodes: a.maxEpisodes, includeSubtitleText: a.includeSegments ? true : false, ...(a.extra || {}) }));
      return result(a.includeSegments ? items : items.map(({ segments, words, ...rest }) => rest));
    });

  return server;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('rentley-mcp')) {
  await buildServer().connect(new StdioServerTransport());
}
