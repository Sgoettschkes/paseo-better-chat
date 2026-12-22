Adds colour to Paseo's agent chat so long replies are quicker to scan and your own messages are easy to find.

In agent replies, headings, bold text, inline code, links, blockquotes and list bullets each get their own colour. Each kind of tool row (Shell, Read, Edit, Write, Search, Fetch, Terminal, Task, Plan, Thinking, Worktree setup, Skill and MCP tools, including Paseo's own) gets its own colour for its icon and label. Your messages get a fill, an outline and a "You" label, and the chat outline dashes take the same colour. Open Thinking blocks lose their box and show dim italic text, so they read as background next to the reply.

When you come back to the app window, open a chat, switch workspaces or switch tabs, the cursor goes to the focused agent's message box, or to the terminal when a terminal is in front, so you can start typing right away. It stays where it is when a text field such as a terminal, a file editor or a search box already has it, or when you have text selected. With several terminals side by side, it only moves to one that just came on screen.

All colours come from the active theme, light or dark, and change with it. Messages another agent sent you keep Paseo's look.

The plugin adds a stylesheet to the app and targets the chat's test IDs and markup, and it marks tool rows by reading their labels. Paseo does not offer a plugin API for styling the chat, so a Paseo release that renames those IDs stops the styling until the plugin is updated. Nothing breaks when that happens; the chat just looks like the default again. Moving the cursor to a terminal works the same way, through the terminal's test ID, and stops in the same case. Tool rows are matched on their English labels, so another app language leaves them uncoloured, and so do tools the plugin doesn't know.

It works in the desktop and web apps. The mobile apps have no stylesheet to change, so they show the default chat and don't move the cursor. The plugin requires Paseo 0.22.2 or later, has no settings, reads nothing outside the app, and sends nothing anywhere.
