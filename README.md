# Chat Rewind

Free, private-by-design WhatsApp Wrapped-style chat analyzer.

- Reads `.txt` and `.zip` WhatsApp chat exports locally in the browser
- No accounts, uploads, message database, or server processing
- Generates wrapped-style slides, participant roles, records, reply speed, streaks, emoji and word stats
- Renders a downloadable share card locally with Canvas

Live site: https://pvpro2008.github.io/chat-rewind/

## Run locally

```bash
python3 -m http.server 4173
```

Open http://localhost:4173/ or try the demo at http://localhost:4173/?demo=1.

## Privacy

Chat Rewind is a static site. Message parsing and all statistics run in the browser. The project has no backend and does not transmit chat contents.
