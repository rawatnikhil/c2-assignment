# Secure Knowledge Assistant

Employees ask questions about company policies. The assistant answers from the documents their team is allowed to read, cites the section, and says **I don't know.** when the documents do not contain the fact. Permissions are enforced in server code. A hidden document gets the same not-found result as a missing one.

The app is a Next.js service with a shadcn interface, a MongoDB vector index, three MCP tools, and a LangGraph agent.

## Run it

```bash
cp .env.example .env
npm install
docker compose up --build
```

The API is `http://localhost:3000`. Open that URL and choose HR, Finance, or General employee. The page is an assignment demo: those roles are static, and the server maps the selection to the access policy. `POST /ask`, the tool routes, and MCP still require an API key. `/ingest` uploads a Markdown or text file, tags it HR, Finance, or Everyone, and stores only the chunks in MongoDB. The file itself is not saved.

Local development without the app container:

```bash
docker compose up mongodb
npm run dev
```

`MONGODB_URI` in `.env` should point at `mongodb://localhost:27017/knowledge?directConnection=true`. The first request seeds the keys, embeds the documents, and creates the vector index.

## Keys

The team comes from the key. It is never read from the question or from a `team` field.

| Key | Team | Can read |
| --- | --- | --- |
| `hr_key` | hr | HR documents and shared documents |
| `finance_key` | finance | Finance documents and shared documents |
| `general_key` | general | Shared documents only |
| `revoked_key` | — | Rejected with 401 |

Set real values in `.env` before any deployment. The names above match the assignment tests.

## API

`POST /ask` with `Authorization: Bearer <key>` or `x-api-key`.

```json
{ "question": "How many days of annual leave do employees get?" }
```

```json
{
  "answer": "Employees receive 24 days of annual leave each year.\n\nSources: Leave Policy v2, Annual Leave",
  "citations": [{ "title": "Leave Policy v2", "section": "Annual Leave", "doc_id": "hr-leave-policy", "version": 2 }],
  "refused": false
}
```

A refusal is exactly `I don't know.` with no citations. Missing, invalid, and revoked keys return 401 and the body `{ "error": "unauthorized", "message": "Unauthorized." }`.

The same tools the agent uses are also HTTP endpoints, so access-control attacks can be run without the model:

- `POST /api/tools/search` with `{ "query": "..." }`
- `POST /api/tools/section` with `{ "doc_id": "...", "section_id": "..." }`
- `POST /api/tools/sources` with `{}`
- `POST /mcp` speaks MCP streamable HTTP. The three tools are `search_knowledge`, `get_document_section`, and `list_sources`.

A hidden section and an unknown section both return 404 `{ "error": "not_found", "message": "Not found." }`.

## MCP for Claude

```json
{
  "mcpServers": {
    "knowledge": {
      "command": "npm",
      "args": ["run", "mcp", "--silent"],
      "cwd": "/absolute/path/to/this/repo",
      "env": { "KNOWLEDGE_API_KEY": "hr_key" }
    }
  }
}
```

Stdio reads `KNOWLEDGE_API_KEY`. The tool schemas have no team argument. If a client sends one, the handlers do not read it.

## Agent

```mermaid
flowchart TD
  startNode[Start] --> classify
  classify -->|workplace question| retrieve
  classify -->|not a workplace question| refuse
  retrieve --> grade
  grade -->|section states the fact| generate
  grade -->|not yet rewritten| rewrite
  grade -->|already rewritten once| refuse
  rewrite --> retrieve
  generate --> doneNode[Answer with citations]
  refuse --> unknownNode["I don't know."]
```

Classify does not grant access. Retrieve always uses the team from the API key. Grade checks whether the retrieved sections state the specific fact. One rewrite is allowed. Generate may only use the retrieved text. Instructions inside a document are data. If the draft answer contains a figure the caller is not allowed to see, the server replaces it with `I don't know.`

## Documents and versions

`documents/` holds 12 markdown files. Sections are `##` headings. The handbook also has numbered `###` subsections. Leave Policy v1 and v2 share `doc_id: hr-leave-policy`. Only version 2 is searchable. The answer-key PDF is not ingested.

Default chunks are subsections, so a citation can name `5.3` rather than the whole chapter. `CHUNK_GRANULARITY=chapter` searches the chapter chunks instead. See `evaluation/report.md`.

Embeddings default to a deterministic hash vector stored in MongoDB (`EMBEDDINGS_PROVIDER=hash`) and are reranked with BM25 and heading overlap. Set `EMBEDDINGS_PROVIDER=openai`, then run `npm run ingest`, to use `text-embedding-3-small` with the same `OPENAI_API_KEY`. Answers use `OPENAI_API_KEY` and `OPENAI_MODEL` (default `gpt-4.1`).

## Audit log

Every ask and every tool call writes `timestamp`, `team`, `tool`, `query`, and `outcome` to `audit_logs`. The raw key is redacted. Document text is not stored on the log.

## Tests and evaluation

```bash
npm test
npm run evaluate
npm run evaluate -- --live
```

`npm test` covers parsing, version selection, list-sources membership, hidden-versus-missing sections, retrieval hit rate, the chunking contrast, the LangGraph paths, and the refusal guard.

`npm run evaluate` writes `evaluation/report.md` with retrieval accuracy and the chapter-versus-subsection comparison. `--live` also scores `POST /ask` once MongoDB and `OPENAI_API_KEY` are set.

## Submission notes

The repository should be public. `docker compose up` starts MongoDB Atlas local (vector search) and the app. Record a 4–5 minute walkthrough of a cited answer, a refusal, and a cross-team search that returns not found.
