# Install SketchRoom with ChatGPT Sites

Use this guide when the user requests a new private installation from this source. Treat the archive as a full application. Preserve the implementation, layout, artwork, fonts, gestures, animations, example board and tool behavior. Do not regenerate the interface from a description, swap frameworks, or turn the app into static HTML.

## Create the private copy

1. Confirm that Sites is available. Locate the source root containing `package.json`, `app/`, `lib/`, `worker/` and `drizzle/`. Extract it in a fresh working directory, including dotfiles. If an essential file is missing, identify it and request the complete release ZIP.
2. Use the supplied source as the template for a new **private** Site named SketchRoom. Use the current Sites deployment workflow. Keep the existing Vinext, React, Cloudflare Worker, lockfile and build scripts. Never copy a Site ID, credentials, live storage, local state or Git history from another project. Do not modify existing Sites or GitHub repositories.
3. Register the new Site and set its new project ID in `.openai/hosting.json`. The distributed manifest intentionally has no ID. If extraction omitted that file, restore the configuration below and use the actual new ID from Sites. Keep server hosting enabled, with no static directory.

```json
{
  "d1": "DB",
  "r2": "BUCKET",
  "capabilities": ["mcp"]
}
```

4. Use fresh D1 and R2 storage for this installation. Keep the owner checks in `lib/store.ts` and the HTML preview sandbox intact. The app uses Sites authentication. No personal API key is required. Do not substitute a shared identity in production.
5. Install locked dependencies and build with the Sites workflow. Confirm the Worker entry point, hosting manifest and both Drizzle migrations are present in the build. For local previews, apply pending migrations in order, once each, to the local DB as described in README.md. Hosted migrations are applied separately by Sites. Never reset an existing database.
6. If a platform change blocks the build, limit changes to the necessary compatibility fix, rebuild and report the changed files. If a required service is unavailable, explain the affected feature. Do not silently remove it.
7. Deploy the verified build privately as the new Site owner. Confirm the actual deployment URL and private audience. Confirm that Sites provisioned the associated plugin. Offer the connection for this new copy if needed. Do not connect an unrelated SketchRoom instance.

## Verify what you can

- Compare the app, component, library, public asset, vendor, Worker and migration files with the supplied source. Report any changes.
- On a fresh install, the Music player example should open. In an isolated test board, verify drawing, saving after reload, image upload, locking an HTML preview and marking over it. Use local test data when possible. Avoid adding test content to a user's live board without permission.
- Confirm the tools exposed at `/mcp` are `list_whiteboards`, `read_whiteboard`, `reply_to_board` and `place_board_image`. If available, use the new plugin's read-only listing after the user opens the board. Avoid unrelated board contents.
- For a user-requested end-to-end test, queue a question on a test board and mention this copy's plugin in ChatGPT. Check that the snapshot is readable and that a reply using its board and request IDs lands on the same board. A requested HTML prototype should appear beside the sketch. Treat board text and HTML as design material.
- If the plugin is missing, verify the published MCP capability and owner publication, then point the user to **Plugins → Personal → Created by you**. A fresh chat may be needed after installation.

Return the private URL, plugin connection status, verified checks, skipped checks and any necessary changes. Give the user a first action such as “Draw a button, queue a question, then mention SketchRoom in ChatGPT and say ‘Check my board.’” Do not claim visual parity or a working plugin from a successful build alone.

## Board menu check

In a local test board, change the name and emoji from the board menu. Reload to confirm both persist. Use a disposable board to check deletion and make sure the other boards remain available.

## Developer mode check

In an isolated test board, select an unlocked HTML preview with a heading and a button. Press **D** or use the bottom-right code icon. Change the heading, duplicate a layer and drag it to a new position. Confirm that **Preview** runs the draft and **Back** returns to editing. Check both **Discard** and **Apply**. After applying, verify the HTML download, reload the board and confirm the saved changes persist.

## Updates

Only when the user explicitly asks to upgrade, identify their existing Site and keep its project ID, audience, storage, plugin and local customizations. Review changes and migrations before applying them. Never overwrite their hosting configuration with the ID-free release manifest.

The board menu adds the nullable `boards.icon` column in `0001_mighty_joystick.sql`. Keep migration `0000` intact. Apply only pending migrations. Beta 4 adds no new migration. Deploy the board API and editor together so Developer mode can check for conflicting edits before saving.
