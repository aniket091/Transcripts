# API Reference
**How a bot sends its categories, tickets, messages and files to the site.**


## Authorization
Every call needs the bot's token from `BOT_TOKENS`. The token tells the site which bot is calling.
```http
Authorization: Bearer <token>
```

Bodies are JSON, and dates are ISO strings or timestamps in milliseconds. Every call under `/api/v1` answers in the same form:
```json
{ "success": true, "url": "https://transcripts.example.com/g/123.../456..." }
```
```json
{ "success": false, "error": "No such ticket. Send it first." }
```


## Example
A small helper that sends JSON with the bot's token:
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


## Calls
| Method | Path | Description |
| :---: | --- | --- |
| `PUT` | `/api/v1/categories/<id>` | Adds or replaces a category. `<id>` is a number your bot chooses. |
| `DELETE` | `/api/v1/categories/<id>` | Removes a category. Its tickets stay, without a category. |
| `PUT` | `/api/v1/tickets/<channel id>` | Adds or replaces a ticket. Answers `url`, the ticket's page. |
| `POST` | `/api/v1/tickets/<channel id>/messages` | Saves a whole message, with the members and roles it shows. |
| `GET` | `/api/v1/messages/<id>` | Gets a saved message, for example to add a reaction to it. |
| `PATCH` | `/api/v1/messages/<id>` | Changes some fields of a message. |
| `DELETE` | `/api/v1/messages/<id>` | Removes a message for good. Its files stay on the disk, but nobody can open them. |
| `PUT` | `/api/files/uploads/<name>` | Uploads an [attachment](#files). |
| `PUT` | `/api/files/avatars/<name>` | Uploads an [avatar](#files). |
| `GET` | `/api/transcript-file` | Gets a ticket as [one HTML file](#transcript-file). |


## Errors
| Status | Meaning | What to do |
| :---: | --- | --- |
| `400` | The body or an ID is not valid. The error says what is wrong. | Fix the request. |
| `401` | The token is missing or wrong. | Check `BOT_TOKENS`. |
| `403` | It belongs to another bot, or the message belongs to another ticket. | Don't retry. |
| `404` | The ticket or message was not sent yet. | Send the ticket, then try again. |
| `409` | The ticket's category was not sent yet. | Send the category, then the ticket. |
| `413` | The file is too big. | Don't retry. |
| `500` | Something failed on the site. | Try again a few times. |
| `503` | The site is busy. | Wait for `Retry-After`, then try again. |


## Category
| Field | Type | Description |
| :---: | :---: | --- |
| `guildId` | Discord ID | The server. |
| `name` | string | Up to 100 characters. |
| `supportRoles` | Discord ID[] | Members with one of these roles can read every ticket of the category. |
| `questions` | object[] | The form's questions, as `{ id, options }`. Can be empty. |

`options` are `{ label, value }`. The site uses them to show the labels of the options picked in select menus, radio groups and checkbox groups.


## Ticket
| Field | Type | Required | Description |
| :---: | :---: | :---: | --- |
| `guildId` | Discord ID | Yes | The server. |
| `categoryId` | number or null | Yes | The category's ID in your bot. |
| `number` | number | Yes | The ticket's number. |
| `name` | string | Yes | The channel's name. |
| `open` | boolean | Yes | False once the ticket is closed. |
| `createdAt` | date | Yes | When it was opened. |
| `createdById` | Discord ID | Yes | Who opened it. |
| `customName` | string | No | Shown instead of `name`. |
| `deleted` | boolean | No | True once the channel is deleted. The ticket stays as an archive. |
| `priority` | string | No | `low`, `medium`, `high` or `none`. |
| `claimedById` | Discord ID | No | Who claimed it. |
| `claimedAt` | date | No | When it was claimed. |
| `closedById` | Discord ID | No | Who closed it. |
| `closedAt` | date | No | When it was closed. |
| `closeReason` | string | No | Why it was closed. |
| `firstResponseAt` | date | No | The first answer from staff, for the insights page. |
| `lastResponseAt` | date | No | The latest answer from staff. |
| `ticketTopic` | string | No | The ticket's topic. |
| `staffThreadId` | Discord ID | No | The thread with the staff notes. |
| `addedMembers` | Discord ID[] | No | Members added to the ticket. They can read it. |
| `formAnswers` | object[] | No | The answers to the form. |

Always send the whole ticket. A field you leave out goes back to empty.

### Form Answers
Each answer is `{ id, question, questionStyle, answer, selectedOptions }`.

| `questionStyle` | Where the answer goes |
| --- | --- |
| `TextInput` | `answer` |
| `StringSelect`, `RadioGroup`, `CheckboxGroup` | `selectedOptions`, with the values of the options |
| `RoleSelect`, `MemberSelect`, `ChannelSelect` | `selectedOptions`, with the IDs |

### History
The site compares each ticket with the last one it got, and shows what changed between the messages. There is nothing extra to send.
It notices when a ticket is claimed, no longer claimed, closed, opened again, renamed with `customName`, moved to another category or deleted, and when its priority or added members change.


## Message
The body has three parts:
```json
{
  "roles": [{ "roleId": "1...", "name": "Staff", "hexColor": "#f0b232", "position": 5 }],
  "members": [
    {
      "memberId": "2...",
      "username": "arjun",
      "displayName": "Arjun",
      "bot": false,
      "avatar": null,
      "roles": ["1..."],
      "hoistRoleId": "1..."
    }
  ],
  "message": {
    "id": "3...",
    "authorId": "2...",
    "createdAt": "2026-01-31T12:00:00.000Z",
    "content": ["Hello!"]
  }
}
```

- `members` must include the message's author. Add everyone the message mentions too, so their names show.
- `avatar` is the path an [avatar upload](#files) answered with, or null.
- `hoistRoleId` is one of `roles`, or null.

### Fields
`id`, `authorId`, `createdAt` and `content` are required. The rest are optional.

| Field | Type | Description |
| :---: | :---: | --- |
| `content` | string[] | Every version of the text, oldest first. |
| `attachments` | object[] | The message's [files](#files). |
| `embeds`, `components` | object[] | As Discord's API sends them. |
| `reactions` | object[] | `{ emoji, name, animated, users }`. `emoji` is the emoji itself, or the ID of a custom one. |
| `stickers` | object[] | `{ id, name, format }` |
| `poll` | object | `{ question, answers, multiselect, expiresAt, finalized }`. An answer is `{ id, text, emoji, votes }`. |
| `interaction` | object | The command behind the message: `{ userId, type, name }`. |
| `reference` | Discord ID | The message this one replies to. |
| `type`, `flags` | number | Discord's own values. |
| `edited`, `pinned`, `forward` | boolean | What Discord shows on the message. |
| `deleted` | boolean | Deleted in Discord. Only staff can still read it. |
| `isNote` | boolean | A staff note. Members never see it. |
| `threadId` | Discord ID | The thread the note was written in. |

When a message is deleted in Discord, `PATCH` it with `{ "deleted": true }`. `DELETE` removes it for staff too.


## Files
Discord's links to attachments expire, so upload the files you want to keep. Send the file as the body:
```bash
curl -X PUT --data-binary @picture.png \
  -H "Authorization: Bearer <token>" \
  "https://transcripts.example.com/api/files/uploads/<message id>-<attachment id>.png"
```
```json
{ "path": "uploads/<message id>-<attachment id>.png" }
```

| File | Name | Largest size |
| :---: | --- | :---: |
| Attachment | `uploads/<message id>-<attachment id><extension>` | 25 MiB |
| Avatar | `avatars/<hash>.png` | 4 MiB |

The status is `201`, or `200` if the file was already there. The site writes at most 8 files at once, and answers `503` past that.

Use the path as the `url` of the attachment:
`{ id, name, contentType, size, width, height, url, description, duration, waveform }`


## Transcript File
```http
GET /api/transcript-file?ticket=<channel id>&view=staff
```

| Query | Default | Description |
| :---: | :---: | --- |
| `ticket` | None | The ticket's channel ID. Required. |
| `view` | `staff` | `staff` or `member`. The members' copy has no deleted messages, old edits or staff notes. |
| `guildName` | None | The server's name, for the title. |
| `maxBytes` | 25 MiB | The largest file you can take, from 1 to 100 MiB. Pictures that don't fit become links. |

The answer is the HTML file itself, or `413` if even the text doesn't fit.
