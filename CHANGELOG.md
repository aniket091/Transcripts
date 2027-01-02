# Changelog

## Unreleased
- **Log out:** works again in production.
- **Downloaded transcripts:** smaller files, each picture is stored once.
- **Insights:** people who close their own ticket no longer count as staff.
- **Fonts:** part of the site, so a build no longer depends on Google Fonts.
- **Health check:** a site with wrong settings shows as unhealthy.
- **Live updates:** someone just added to a ticket no longer stays `Unknown` on a page that was already open, and people named in embeds and cards are looked up too.
- **Ticket actions:** claiming, releasing, renaming, a new priority and the like show as a card, like the bot's own messages. So do an earlier close of a ticket that was opened again, a pinned message and an ended poll. Bots don't need to post anything for it. A card says when it happened if it sits under another message without a header.
- **Folded parts:** Discord's collapsible component is shown, and opens and closes like in Discord.
- **Downloaded transcripts:** the form answers card at the top is gone. On the site they are still behind the button in the header.
- **Ticket history:** claiming, releasing, adding, removing, moving and reopening show once. The line is left out when the bot posted a message about it, which also says who did it. "The ticket was deleted." is no longer shown, the header already says so.

## 1.0.0
First public release.
- **Transcripts site:** Discord login, tickets laid out like Discord channels, live updates and offline transcript files.
- **Several bots:** One site for any number of bots, with a sidebar section for each bot in a shared server.
- **Bot API:** Categories, tickets, messages and files over HTTP, with one token for each bot.
- **Ticket history:** Lines between the messages show who claimed, closed or was added to a ticket.
