# Ticket Transcripts
**A self-hosted site that shows the tickets of your Discord bots the way Discord does.**

<div>
  <img src="https://readmebadges.netlify.app/badges/made-with-ts.svg" alt="Made with TypeScript" />
  <img src="https://readmebadges.netlify.app/badges/made-with-love.svg" alt="Made with love" />
</div>


## ✨ Features
- **Looks like Discord:** Embeds, components, polls, reactions, replies, voice messages and files.
- **Live:** Open tickets update by themselves. Deleted tickets stay as an archive.
- **Private:** People log in with Discord and only see tickets they may read.
- **For staff:** Deleted messages, edit history, staff notes and response times.
- **Ticket history:** Who claimed, closed or was added to a ticket, and when.
- **Offline copies:** Download any ticket as one HTML file.
- **One bot or many:** Any bot in any language can send its tickets over HTTP.

Built with Next.js, React, Prisma and Postgres.


## 🌱 Getting Started
You need Docker and a Discord application for the login.

1. Create an application in the [Developer Portal](https://discord.com/developers/applications). Use a separate one, not your bot's.
2. Under **OAuth2**, add the redirect `<PUBLIC_URL>/auth/callback`, like `https://transcripts.example.com/auth/callback`.
3. Copy the environment file and [fill it in](#-environment):
   ```bash
   cp .env.example .env
   ```
4. Start the site and its database:
   ```bash
   docker compose up -d --build
   ```

The site runs on port 3000 and updates its database tables on every start. Put a reverse proxy with HTTPS in front of it, then [connect a bot](#-connecting-a-bot).


## 🚀 Dokploy
First create the Discord application, as in steps 1 and 2 of [Getting Started](#-getting-started).

1. **Domain:** Add an `A` record for your domain that points to your server.
2. **Database:** Create a **PostgreSQL** service, deploy it, and copy its **Internal Connection URL**.
3. **Site:** Create a **Compose** service in the same project, with the type **Docker Compose**. Choose this repository, the branch `master` and the compose path `./docker-compose.dokploy.yml`.
4. **Environment:** Fill in the [variables](#-environment). `DATABASE_URL` is the URL from step 2.
5. **Domains:** Add your domain to the service `ticket-transcripts`, with the container port `3000`, HTTPS and a Let's Encrypt certificate.
6. **Deploy:** The first start creates the database tables.

Uploaded files are kept in the volume `transcripts-store`, and messages in Postgres. Both survive every redeploy, so back up both.
Leave **Isolated Deployments** off. Bots on the same Dokploy server can then use `http://ticket-transcripts:3000/api/v1`.


## 🌿 Environment
| Variable | Required | Description |
| :---: | :---: | --- |
| `PUBLIC_URL` | Yes | The address of the site. Use HTTPS in production. |
| `SESSION_SECRET` | Yes | At least 32 random characters. Changing it logs everyone out. |
| `DISCORD_CLIENT_ID` | Yes | From the Discord application. |
| `DISCORD_CLIENT_SECRET` | Yes | From the Discord application. |
| `BOT_TOKENS` | Yes | The [bots](#-bots) that may send tickets. |
| `DATABASE_URL` | Yes | Your Postgres database. `docker-compose.yml` sets it for you. |
| `POSTGRES_PASSWORD` | No | Required for `docker-compose.yml`. Letters and digits only. |
| `STORAGE_DIR` | No | Where uploaded files are kept. Docker uses a volume. |
| `DEV_LOGIN_USER_ID` | No | Development only. Skips the login and makes you an admin of every server. |

Make a random secret or token:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```


## 🤖 Bots
`BOT_TOKENS` holds the user ID of each bot and a random token you make for it.
```bash
# One bot
BOT_TOKENS=123456789012345678=<token>

# Several bots
BOT_TOKENS=123456789012345678=<token>,234567890123456789=<token>
```

This token is only for this site. **Never put your bot's Discord token here.** Even a single bot needs one, because without it anyone could send fake tickets or read private ones.

When several bots are in the same server:
- The sidebar has a section for each bot, with its own categories and tickets.
- Search covers every bot, and a filter shows one at a time.
- Members only see bots that have a ticket they can open.
- A bot can only change what it sent itself.


## 🔒 Who Can See What
| Viewer | Tickets | Deleted messages and old edits |
| --- | --- | :---: |
| Server owner or administrator | Every ticket in the server | Yes |
| Someone with a support role of the category | Every ticket in that category | Yes |
| The person who opened, claimed or was added to the ticket | That ticket | No |

Members never see deleted messages. An edited message only shows its latest text with "(edited)".
Staff who open a ticket themselves see that ticket as a member, unless they are an admin.


## 🔌 Connecting a Bot
Your bot sends a category, then a ticket, then its messages. Send the ticket again each time it changes, and the site adds lines like "Arjun claimed the ticket." by itself.

First, a small helper that sends JSON with the bot's token:
```ts
const API = 'https://transcripts.example.com/api/v1';

async function send(method: string, path: string, body: unknown) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.TRANSCRIPTS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}
```

**1. The category,** with the roles that can read its tickets:
```ts
await send('PUT', '/categories/1', {
  guildId: guild.id,
  name: 'Support',
  supportRoles: [staffRole.id],
  questions: [],
});
```

**2. The ticket.** `url` is its page on the site:
```ts
const { url } = await send('PUT', `/tickets/${channel.id}`, {
  guildId: guild.id,
  categoryId: 1,
  number: 42,
  name: channel.name,
  open: true,
  createdAt: channel.createdAt,
  createdById: opener.id,
});
```

**3. Each message,** with its author:
```ts
await send('POST', `/tickets/${channel.id}/messages`, {
  roles: [],
  members: [
    {
      memberId: message.author.id,
      username: message.author.username,
      displayName: message.author.displayName,
      bot: message.author.bot,
      avatar: null,
      roles: [],
      hoistRoleId: null,
    },
  ],
  message: {
    id: message.id,
    authorId: message.author.id,
    createdAt: message.createdAt,
    content: [message.content],
  },
});
```

The [API reference](./docs/API.md) lists every call and field, and how to upload attachments.


## 🧩 Development
You need **Node.js 22.13 or newer**, pnpm 11 and Postgres.
```bash
pnpm install
cp .env.example .env.local
pnpm db:migrate:deploy
pnpm dev
```

Before the third command, set `DATABASE_URL` in `.env.local` to an empty local database. Set `DEV_LOGIN_USER_ID` to any Discord ID to skip the login.
Then open <http://localhost:3000>. See [CONTRIBUTING.md](./.github/CONTRIBUTING.md) for the commands and the project structure.


## 🪴 Support
<a href="https://discord.com/invite/GaczkwfgV9">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://discordwidgets.vercel.app/widgets/invite/GaczkwfgV9?theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://discordwidgets.vercel.app/widgets/invite/GaczkwfgV9?theme=light" />
    <img src="https://discordwidgets.vercel.app/widgets/invite/GaczkwfgV9?theme=dark" alt="Join the Discord server" />
  </picture>
</a>
