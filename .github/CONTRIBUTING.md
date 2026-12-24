# Contributing
Thanks for wanting to contribute! Bug fixes, docs changes and new ideas are all welcome. For bugs and feature requests, open an issue.


## Getting Started
Follow [Development](../README.md#-development) in the README to run the site.

| Command | Description |
| --- | --- |
| `pnpm dev` | Runs the site on port 3000. |
| `pnpm typecheck` | Generates the Prisma client and runs TypeScript. |
| `pnpm test` | Runs the unit tests. |
| `pnpm build` | Builds the site for production. |
| `pnpm verify` | Runs typecheck, tests and build. |
| `pnpm db:migrate:dev` | Makes a migration from a change in `prisma/schema.prisma`. |


## Project Structure
```bash
src/
├── app/         # Pages, login routes, the site's own API and the bot API (api/v1)
├── components/  # Everything you see, shared by the site and the transcript files
│   ├── layout/  # Server list, sidebar and user panel
│   ├── ticket/  # The ticket page, its details and popouts
│   ├── message/ # Messages and everything inside them
│   └── ui/      # Small shared parts and hooks
├── lib/         # Access rules, queries, sessions, live updates and file storage
├── pages/api/   # The route that makes transcript files
└── transcript/  # Renders a ticket into one HTML file

prisma/          # Database schema and migrations
tests/           # Unit tests using node:test
docs/            # API reference and how the app works
```


## Guidelines
- **Check access on the server:** Every page and route goes through `requireGuild()`, `apiGuild()` or `botRoute()`.
- **Never trust a bot's message:** Messages are drawn as React elements, never as raw HTML.
- **Keep bots apart:** A bot may only change what it sent itself.
- **Styles are shared:** `globals.css` also goes into the transcript files, so check a downloaded file after changing it.
- **Imports:** Sort them by line length, longest first.
- **Test your changes:** Add tests for bug fixes and new behavior.


## Pull Requests
- Keep each PR focused on one change.
- Run `pnpm verify` before pushing.
- Fill in the PR template, and say what changed and why.
