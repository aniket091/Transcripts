# How It Works
**What the site shows, who can see it, and how it does that.**


## Access
| Viewer | Tickets | Deleted messages and old edits |
| --- | --- | :---: |
| Server owner or administrator | Every ticket in the server | Yes |
| Someone with a support role of the category | Every ticket in that category | Yes |
| The person who opened, claimed or was added to the ticket | That ticket | No |

- **Roles:** They come from Discord and are cached for 5 minutes, so a role change can take that long to count. An open ticket checks access again every minute.
- **Deleted categories:** Only admins and the ticket's own people can open their tickets.
- **Files:** Only people who may see the ticket can open them. Files of deleted messages, of staff notes, or removed by an edit are for staff only.
- **Staff notes:** The ticket's staff thread. They are never in the members' view or the members' file.
- **Insights:** Time to first response, claim and close, for each category and staff member. For staff and admins.


## Pages
| Path | Description |
| --- | --- |
| `/` | The home page, with a login button or "Go to dashboard". |
| `/dashboard` | Opens your first server that has tickets. The icons on the left switch servers. |
| `/g/<server>` | The server's home, with its tickets in the sidebar. |
| `/g/<server>/insights` | The insights of the server. |
| `/g/<server>/<ticket>` | A ticket. Add `#m-<message id>` to link to one message. |

Logged-out visitors log in first and come back to the page they wanted.


## Finding Tickets
- **Sidebar:** Shows 100 tickets at a time, open ones first, then by date. "Load more tickets" gets the next 100. It refreshes every 30 seconds while the tab is shown.
- **Hiding tickets:** A click on your name at the bottom opens a menu that can hide closed or deleted tickets. A cookie keeps the choice for all servers. The search still finds them.
- **Ticket search:** The search icon next to the server's name, or `Ctrl+K` (`⌘K` on a Mac). It finds a ticket by its name, its number or the ID of who opened it.
- **Ticket filters:** Status, bot, category, priority, and "claimed by me" for staff.

### Searching in a Ticket
The search box at the top of a ticket searches all its messages. Several values of one filter mean "any of these".

| Filter | Example |
| :---: | --- |
| `from` | `from:mia` |
| `mentions` | `mentions:mia` |
| `has` | `has:image` |
| `before`, `after`, `during` | `before:2026-01-31` |
| `author` | `author:bot` |
| `pinned` | `pinned:true` |

"More filters" opens a window with all of them.


## The Ticket Page
| Part | What it shows |
| :---: | --- |
| **Text** | Discord's markdown, mentions, timestamps and emojis. Messages with only emojis show them big. |
| **Files** | Pictures and videos in Discord's grid, with spoilers and alt text. Voice messages with their waveform. Previews of text and code files. |
| **Embeds** | Rich embeds, link previews, YouTube cards and merged pictures. |
| **Components** | Buttons, menus with their chosen options, sections, galleries, files and containers. |
| **Other parts** | Stickers, polls, reactions, replies, forwards, "used /command" lines and pins. |
| **For staff** | Edit history, deleted messages and staff notes. |

Messages load in pages of 100. They are drawn as React elements, so HTML in a message is never run.

- **History:** Lines between the messages, like "Arjun claimed the ticket." They are saved when a bot sends a ticket that differs from the last one (`src/lib/events.ts`).
- **Closing:** The last close of a closed ticket is a full-width card with who, when, how long after opening, and the reason. If the bot posts a message with buttons within a minute, it is folded under the closed line as "Bot message".
- **Around the messages:** Pinned messages, form answers, member cards with roles, a picture viewer, a line for new messages and a button to jump to the present.
- **Copying and printing:** Copy a message's link, its ID or its code. The page prints in light colors.


## Live Updates
While a ticket's channel exists, the page keeps an event stream open (`/api/g/.../live`).

- The server looks for changed messages every 2 seconds, and sends new, edited and deleted ones. Everyone watching a ticket shares one check.
- Each person may keep 6 streams open. A stream lasts 30 minutes, then the browser reconnects where it left off.
- A tab hidden for a minute closes its stream, and catches up when it's shown again.
- A message deleted while a member watches disappears for them. Staff see it marked as deleted.
- If the viewer's access changes, the page reloads with what they may see. If the access check fails, the stream ends and the browser tries again.


## Transcript Files
Anyone who can open a ticket can download it as one HTML file. It opens offline, without logging in.

- **Two copies:** Staff get deleted messages and edit history. Members get the members' copy. A bot can get both, for example to post one in a staff channel.
- **Pictures and voice messages:** They are inside the file, up to a size limit. Videos and files that don't fit link back to the site, which needs a login.
- **Safety:** The file's own Content Security Policy only lets its own script run, and that script can't send anything anywhere.
- **Online extras:** Link previews and fonts still load from their own sites when the file is opened online.

| Limit | Value |
| :---: | --- |
| **Size** | 25 MB for a viewer. A bot chooses its own limit, and gets a `413` if even the text doesn't fit. |
| **At once** | Two files for viewers and one for bots, so viewers never hold up a bot. More wait, or get a `503`. |
| **Per viewer** | One file at a time. A second one gets a `429`. |
| **Cache** | A finished file is kept for 5 minutes, until the ticket changes. |

`/api/transcript-file` draws the same components as the site into one page, with the styles and a small script inside. It is a Pages Router route, because the App Router doesn't allow rendering components to HTML in a route. The standalone build carries `src/app/globals.css` for it.


## Uploaded Files
- `/files/uploads/...` and `/files/avatars/...` are read from `STORAGE_DIR`, where the bots upload them.
- Pictures, video and audio show in the page. Anything else can only be downloaded.
- Videos can be played from any point in every browser, because byte ranges are supported.
- The browser asks again each time, and gets a `304` if it already has the file.
- Embeds and components that show the message's own files use the saved copies, because Discord's links expire.


## From Other Sites
| Site | What it is used for |
| :---: | --- |
| **jsDelivr** | Twemoji pictures for emojis. |
| **Discord's CDN** | Custom emojis, stickers, and avatars that weren't saved. |
| **Google Fonts** | Only for downloaded files. The site has its own copy of the fonts. |

Everything still works without them, and emojis then show as text. Discord's own animated stickers only play on the site. A downloaded file shows their name.


## Security
- **Login:** Discord OAuth2 with a `state` check. Logging out also revokes the Discord token.
- **Session:** An encrypted and signed cookie (AES-256-GCM) that lasts at most 7 days and holds the Discord token. Nothing about it is stored on the server.
- **Cookies:** Over HTTPS they use the `__Host-` prefix.
- **Headers:** Pages get a Content Security Policy with a new nonce for each request (`src/proxy.ts`). Every response gets HSTS.
- **Files:** They are sent with a sandboxing Content Security Policy.
