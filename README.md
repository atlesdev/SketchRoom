<p align="center">
  <img src="docs/assets/mark.svg" width="72" alt="SketchRoom logo">
</p>
<h1 align="center">SketchRoom</h1>
<p align="center"><strong>Draw a rough interface. Try a working prototype on the same board.</strong></p>
<p align="center">
  <a href="https://github.com/atlesdev/SketchRoom/releases/tag/v0.1.0-beta.4"><img alt="v0.1 beta 4" src="https://img.shields.io/badge/v0.1-beta%204-3466fa?style=flat"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-16865c?style=flat"></a>
  <a href="#install-in-chatgpt"><img alt="Runs on ChatGPT Sites" src="https://img.shields.io/badge/ChatGPT-Sites-20242b?style=flat"></a>
  <a href="app/mcp/route.ts"><img alt="MCP tools" src="https://img.shields.io/badge/MCP-4%20tools-7551bd?style=flat"></a>
</p>
<p align="center">
  <strong><a href="https://github.com/atlesdev/SketchRoom/releases/download/v0.1.0-beta.4/SketchRoom-Sites-v0.1.0-beta.4.zip">Download the Beta 4 ZIP</a></strong> &nbsp; · &nbsp;
  <a href="#install-in-chatgpt">Install</a> &nbsp; · &nbsp;
  <a href="#try-it">First sketch</a> &nbsp; · &nbsp;
  <a href="#developer-mode">Developer mode</a> &nbsp; · &nbsp;
  <a href="#local-development">Develop locally</a> &nbsp; · &nbsp;
  <a href="https://github.com/atlesdev/SketchRoom/issues">Feedback</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/sketchroom-board.jpg">
  <img width="100%" src="docs/assets/sketchroom-light.jpg" alt="SketchRoom’s sample board with a hand-drawn music player on the left, an interactive HTML player on the right and the ChatGPT conversation alongside.">
</picture>

SketchRoom is an open-source whiteboard for designing with ChatGPT. Draw with a pencil, lay out shapes or paste a screenshot. Ask for a working HTML prototype, then edit it directly in **Developer mode** or lock it and sketch your changes on top.

## Install in ChatGPT

You'll need [ChatGPT Sites](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) and permission to create and use [Site-hosted plugins](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites). Building a Site uses your ChatGPT or Codex allowance. No terminal or separate API key is required.

1. **[Download SketchRoom for Sites](https://github.com/atlesdev/SketchRoom/releases/download/v0.1.0-beta.4/SketchRoom-Sites-v0.1.0-beta.4.zip)** and keep it zipped.
2. Start a chat on web or desktop. Select **Sites**, attach the ZIP and paste this prompt.

   ```text
   @Sites Read CHATGPT.md in the attached SketchRoom ZIP.
   Deploy the included source as a new private Site with fresh storage
   and its own plugin. Preserve the layout, behavior and assets.
   Verify the build and show me how to connect the plugin.
   Leave my existing Sites alone.
   ```

3. Open the private Site link and **install or connect** the SketchRoom plugin when prompted. If the card is missing, look under **Plugins → Personal → Created by you** in the same account and workspace.

Each new installation gets its own storage and personal plugin.

**Upgrading an existing Site?** Attach the same ZIP, identify your Site and ask Sites to update it in place. Keep its project ID, boards, storage, plugin and access settings. Developer mode adds no database migration beyond Beta 3. See [CHATGPT.md](CHATGPT.md#updates) for upgrade details.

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
| [Developer mode](#developer-mode) | Edit a working prototype, rearrange layers and try changes before saving. |
| Desktop and iPad | Scan the board QR code on a second device signed in to the same account. |

[Light screenshot](docs/assets/sketchroom-light.jpg) · [Dark screenshot](docs/assets/sketchroom-board.jpg)

## Developer mode

<a href="docs/assets/sketchroom-developer-mode.webp?raw=true">
  <img width="100%" src="docs/assets/sketchroom-developer-mode.webp" alt="SketchRoom Developer mode with Add to bag selected in Layers on the left, outlined on the Forma lamp shop preview in the center, and a red fill selected in the Style inspector on the right.">
</a>

<p align="center"><em>Changing the fill of the <strong>Add to bag</strong> layer updates the Forma lamp shop preview instantly.</em></p>

Select an unlocked HTML preview and press **D** or tap the **code icon** in the bottom-right switch. If the board has several previews, choose the one you want to edit.

1. **Select an element** on the design or in **Layers**. Double-click text to rewrite it, drag a blue handle to resize, or use the right inspector for type, colors, borders, padding and layout.
2. **Arrange layers.** Right-click or press and hold in either view to cut, copy, paste, duplicate, rename, reorder or delete. Drag a layer by its icon to a line between siblings or onto a group to move it inside.
3. **Test the draft.** Choose **Preview** to try buttons and interactions, then **Back** to keep editing. Pinch over the design or canvas to zoom. Press **F** to fit the preview.
4. **Save or discard.** **Apply** updates the original HTML and its download. One board undo reverses the whole edit. **Discard** returns to the saved HTML.

Switching to Sketch keeps the draft in the current tab. Apply it before closing or reloading the tab. Elements created only by JavaScript may need changes through **Edit HTML**.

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

Run the regression tests with `node --experimental-strip-types --test tests/*.test.mjs` and type-check with `npx tsc --noEmit`.

## Feedback and license

Found a bug? [Open an issue](https://github.com/atlesdev/SketchRoom/issues/new) with your device, browser and steps to reproduce it. Remove private board content from screenshots.

SketchRoom is released under the [MIT License](LICENSE). The picker uses [Unicode emoji data](public/emoji-license.txt). Bundled fonts, QR code tooling, shadcn styles and Sites tooling retain their own notices in [public/fonts](public/fonts/), [vendor](vendor/) and [scripts/vite](scripts/vite/).
