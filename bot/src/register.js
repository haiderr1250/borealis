/* Registers /permissions with the application's command list. */
"use strict";

const command = {
  name: "permissions",
  description: "Grant or revoke Borealis marketplace access",
  type: 1,
  default_member_permissions: "8",
  dm_permission: false,
  options: [
    {
      type: 1,
      name: "grant",
      description: "Give a member access",
      options: [
        {
          type: 3,
          name: "level",
          description: "What they get",
          required: true,
          choices: [
            { name: "marketplace", value: "marketplace" },
            { name: "seller", value: "seller" },
          ],
        },
        { type: 6, name: "user", description: "Member", required: true },
      ],
    },
    {
      type: 1,
      name: "revoke",
      description: "Remove a member's access",
      options: [
        {
          type: 3,
          name: "level",
          description: "What to remove",
          required: true,
          choices: [
            { name: "marketplace", value: "marketplace" },
            { name: "seller", value: "seller" },
          ],
        },
        { type: 6, name: "user", description: "Member", required: true },
      ],
    },
  ],
};

function moveChoices() {
  return String(process.env.MOVE_TARGETS || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const i = part.indexOf(":");
      if (i < 0) return null;
      const label = part.slice(0, i).trim().slice(0, 100);
      const value = part.slice(i + 1).trim();
      return label && /^\d{5,25}$/.test(value) ? { name: label, value } : null;
    })
    .filter(Boolean)
    .slice(0, 25);
}

function moveCommand(choices) {
  const options = [{ type: 6, name: "user", description: "Member to move", required: true }];
  if (choices.length) {
    options.push({
      type: 3,
      name: "server",
      description: "Which server",
      required: choices.length > 1,
      choices,
    });
  }
  return {
    name: "move",
    description: "Send a member an invite to another server",
    type: 1,
    default_member_permissions: "8",
    dm_permission: false,
    options,
  };
}

async function registerCommands({ token, appId, guildId }) {
  const url = guildId
    ? `https://discord.com/api/v10/applications/${appId}/guilds/${guildId}/commands`
    : `https://discord.com/api/v10/applications/${appId}/commands`;
  const r = await fetch(url, {
    method: "PUT",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([command, moveCommand(moveChoices())]),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`command registration failed (${r.status}): ${text}`);
  return guildId ? `guild ${guildId}` : "globally";
}

module.exports = { registerCommands };
