# ACID Framework

A free desktop app that generates Stable Diffusion character prompts. Pick what you want, it writes the full Danbooru-syntax prompt, ready to paste.

Built for Illustrious, NoobAI and Anima, with Pony presets included.

---

## Modules

**Arcane Forge** — fantasy RPG characters. Race, class, alignment, gear, pose, background. 22 races and 32 classes, composed from verified tags rather than picked from premade combos.

**Character Builder** — works from a large database of existing characters from anime, games and comics. Same interface as Arcane Forge.

**Monster Girl** — the oldest module, so it works differently from the other two, but it does the job.

**Archive Stamp** — batch watermarking tool built into the launcher. Drop in a folder, stamp everything in one go.

> Archive Stamp requires [ImageMagick](https://imagemagick.org/download/#windows) to be installed on your system. The rest of the app works without it.

---

## Running it

### From the installer

Grab the latest Windows build from the [Releases](../../releases) page.

Windows will likely warn you that the publisher is unknown. That is expected: the app isn't code-signed, because a certificate costs a few hundred euros a year and this is a free project. If you'd rather not trust an unsigned binary, run it from source instead — instructions below.

### From source

Requires [Node.js](https://nodejs.org/) 18 or newer.

```bash
git clone https://github.com/vireliax-exe/ACID-Framework.git
cd ACID-Framework
npm install
npm start
```

That's the whole thing. Same app, no installer, and you can read every line of what you're running first.

---

## A note on trust

This app runs entirely offline. It makes **no network requests** — nothing is sent anywhere, no telemetry, no analytics, no update checks. Your generated prompts and saved characters live in local browser storage and never leave your machine.

You don't have to take my word for it. The whole source is here, and it's small enough to read in an afternoon. `main.js` is the Electron entry point, `renderer/` is the entire UI.

---

## Project layout

```
main.js              Electron main process
preload.js           Context bridge
renderer/
  index.html         Launcher shell
  splash.js          Shell logic, module loading, audio
  modules/
    Arcane Forge/    Fantasy character generator
    Character Builder/
    monstergirl/
  tools/
    Archive stamp/   Batch watermarking
assets/              Icons, logos, sounds
```

Each module carries its own databases as JSON. Those are the interesting part: every tag in them is verified against the real Danbooru index, because a tag the model was never trained on doesn't just do nothing — it can actively derail the image.

---

## Contributing

Bug reports and suggestions are welcome, either through [Issues](../../issues) or on the Discord.

If you want to add or fix tags in a database, the schema for the pose and action system is documented in `DOC_actions.md`. The one hard rule: any tag you add has to actually exist on Danbooru. Check the post count before adding it.

---

## Licence

MIT — see [LICENSE](LICENSE).

Short version: do what you want with the code, including commercially, as long as the copyright notice stays. The prompts you generate with it are yours; the licence doesn't cover them.

Built by Vireliax.
