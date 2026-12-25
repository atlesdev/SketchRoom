<p align="center">
  <img src="docs/assets/mark.svg" width="72" alt="SketchRoom logo">
</p>
<h1 align="center">SketchRoom</h1>
<p align="center"><strong>Draw a rough interface. Try a working prototype on the same board.</strong></p>
<p align="center">
  <a href="https://github.com/atlesdev/SketchRoom/releases/tag/v0.1.0-beta.3"><img alt="v0.1 beta 3" src="https://img.shields.io/badge/v0.1-beta%203-3466fa?style=flat"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-16865c?style=flat"></a>
  <a href="#install-in-chatgpt"><img alt="Runs on ChatGPT Sites" src="https://img.shields.io/badge/ChatGPT-Sites-20242b?style=flat"></a>
  <a href="app/mcp/route.ts"><img alt="MCP tools" src="https://img.shields.io/badge/MCP-4%20tools-7551bd?style=flat"></a>
</p>
<p align="center">
  <strong><a href="https://github.com/atlesdev/SketchRoom/releases/download/v0.1.0-beta.3/SketchRoom-Sites-v0.1.0-beta.3.zip">Download the Sites ZIP</a></strong> &nbsp; · &nbsp;
  <a href="#install-in-chatgpt">Install</a> &nbsp; · &nbsp;
  <a href="#try-it">First sketch</a> &nbsp; · &nbsp;
  <a href="#local-development">Develop locally</a> &nbsp; · &nbsp;
  <a href="https://github.com/atlesdev/SketchRoom/issues">Feedback</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/sketchroom-board.jpg">
  <img width="100%" src="docs/assets/sketchroom-light.jpg" alt="SketchRoom’s sample board with a hand-drawn music player on the left, an interactive HTML player on the right and the ChatGPT conversation alongside.">
</picture>

SketchRoom is an open-source whiteboard for designing with ChatGPT. Draw with a pencil, lay out shapes or paste a screenshot. Ask for a working HTML prototype, then lock it and draw your next changes directly over it.

## Install in ChatGPT

You'll need [ChatGPT Sites](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) and permission to create and use [Site-hosted plugins](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites). Building a Site uses your ChatGPT or Codex allowance. No terminal or separate API key is required.

1. **[Download SketchRoom for Sites](https://github.com/atlesdev/SketchRoom/releases/download/v0.1.0-beta.3/SketchRoom-Sites-v0.1.0-beta.3.zip)** and keep it zipped.
2. Start a chat on web or desktop. Select **Sites**, attach the ZIP and paste this prompt.

   ```text
   @Sites Read CHATGPT.md in the attached SketchRoom ZIP.
   Deploy the included source as a new private Site with fresh storage
   and its own plugin. Preserve the layout, behavior and assets.
   Verify the build and show me how to connect the plugin.
   Leave my existing Sites alone.
   ```

3. Open the private Site link and **install or connect** the SketchRoom plugin when prompted. If the card is missing, look under **Plugins → Personal → Created by you** in the same account and workspace.

Each installation gets its own storage and personal plugin. When upgrading, ask Sites to update your existing copy and preserve its data. See [CHATGPT.md](CHATGPT.md) for the deployment instructions.

## Try it

<img width="100%" src="docs/assets/workflow.svg" alt="Sketch an idea, ask ChatGPT, then try the prototype.">

Open the **Music player** example to play with the finished controls. Then create a board and draw a phone screen with a heading and a button.

1. In the board sidebar, choose **Board** and send *“Build a working version beside my sketch. Make the button switch between light and dark mode.”*
2. In ChatGPT, mention your SketchRoom plugin and say **“Check my board.”** The paper plane queues a snapshot. Your message in ChatGPT starts the reply.
3. Back on the board, click the button. Lock the preview, circle a detail and ask for a revised version. Select **Current view** to include both the preview and your marks.

| On the board | What you can do |
| --- | --- |
| Board menu | Right-click the title or a board under **Your boards**, or press and hold on a phone or tablet. Rename it, choose an emoji, upload an image or confirm deletion. |
| Drawing | Use the pen, highlighter, shapes, editable paths, fills and gradients. |
| Feedback | Add sticky notes, type directly on the canvas or annotate a locked preview. |
| Prototyping | Ask for an HTML mockup, a generated image or a short critique. |
| Desktop and iPad | Scan the board QR code on a second device signed in to the same account. |

[Light screenshot](docs/assets/sketchroom-light.jpg) · [Dark screenshot](docs/assets/sketchroom-board.jpg)

<details>
<summary><strong>Storage and privacy</strong></summary>

The Site stores boards, items and sidebar messages in D1. Images and snapshots go into R2. The plugin can return board content, recent messages and snapshots to ChatGPT. Choosing a selection narrows the snapshot. It does not limit all plugin access to that selection. Keep sensitive work separate.

</details>

<details>
<summary><strong>Troubleshooting</strong></summary>

- **Still queued?** Mention your copy of SketchRoom in ChatGPT and send “Check my board.” Make sure you connected the right Site.
- **Edits disappear?** Ask Sites to check the DB and BUCKET bindings and both database migrations. Keep your existing data.
- **Plugin missing?** Verify that the Site owner deployed the MCP tools and that your workspace allows plugins.

</details>

## Local development

Use Node.js 22.13 or later. Clone the repository and run the following commands from its root. For a fresh local database, run both migration commands in order. If you already ran `0000`, run only `0001`. Apply each migration once.

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_yellow_the_liberteens.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_mighty_joystick.sql
npm run dev
```

Open the loopback URL printed by the dev server. Local development uses simulated identity and local storage. Keep the dev server on your machine. The hosted plugin requires a Sites deployment.

[Editor](app/) · [Drawing engine](lib/) · [ChatGPT tools](app/mcp/route.ts) · [Database schema](db/schema.ts)

## Feedback and license

Found a bug? [Open an issue](https://github.com/atlesdev/SketchRoom/issues/new) with your device, browser and steps to reproduce it. Remove private board content from screenshots.

SketchRoom is released under the [MIT License](LICENSE). The picker uses [Unicode emoji data](public/emoji-license.txt). Bundled fonts, QR code tooling, shadcn styles and Sites tooling retain their own notices in [public/fonts](public/fonts/), [vendor](vendor/) and [scripts/vite](scripts/vite/).
