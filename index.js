#!/usr/bin/env node
// Rentley MCP server: Apify actors by Rentley (rentleyai) as MCP tools.
// Needs APIFY_TOKEN (your own Apify API token). Each call runs the actor once and
// returns its dataset items. You pay Apify's per-event price for the actor you call.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const VERSION = '0.3.0';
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

  return server;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('rentley-mcp')) {
  await buildServer().connect(new StdioServerTransport());
}
