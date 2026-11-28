/* ============================================================
   Borealis — site configuration
   Everything editable lives here: links, sections. Listings,
   shops and prices come from the server, not this file.
   ============================================================ */

window.BOREALIS = {
  discord: "https://discord.gg/2Pyc5rDBTt",

  /* Sign-in is Discord OAuth, handled by the server. Nothing to
     configure here; see .env (DISCORD_CLIENT_ID / SECRET). */

  /* ---------- Sections ----------
     Each section is a page in the sidebar and a tile on the Overview.
     The items for each section are loaded from the market API. */
  sections: [
    { id: "jailbreaks", label: "Jailbreaks", items: [] },
    { id: "cracks", label: "Cracks", items: [] },
    { id: "leaks", label: "Leaks", items: [] },
    { id: "methods", label: "Methods", items: [] },
  ],

  /* Shown where a section has no items yet */
  empty: {
    title: "Nothing listed yet.",
    note: "Sellers land here first. Access and shops are handed out in the Discord.",
    action: "Join the Discord",
  },
};
