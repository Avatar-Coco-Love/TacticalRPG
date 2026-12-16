# TacticalRPG: notes for Claude Code

TacticalRPG (working title) is an adventure RPG with tactical grid battles,
in 3D, in the browser. Phone first, and it plays on PC too. The feel draws on
a party-and-story adventure, height-and-facing isometric tactics, and clear
turn-based battles; it is an **original game**: never copy names,
characters, art or music from any other game.

The owner (Cody) builds it as a demo for a friend who makes games in RPG
Maker. The friend's real priority is a story he and his family wrote as
kids. The repo will be handed to the friend (see "Handing over").

## Reins: who decides what (D-002)

| Area | Who decides |
|---|---|
| Story, characters, names, world | **Owner** only |
| Gameplay rules and numbers | Claude, listing picks |
| Look (3D models, colours, camera) | Claude, listing picks |
| Code and structure | Claude, listing picks |
| UI and controls | Claude, listing picks |
| Layout of placeholder maps | Claude, listing picks |

- **Owner:** Claude never invents story, characters, names or world. Until
  the story arrives, use placeholders, clearly marked "placeholder", kept
  in `story/` (D-004). Ask when something is needed.
- **Claude, listing picks:** Claude decides with its own recommendation,
  builds it, and lists every pick in the PR and the handoff, so the owner
  can change any with one line.
- The owner can take back any area with one line ("I'm taking the reins on
  look"). Update this table in the same PR and log it as a decision.
- Something missing that only the owner can settle goes in
  `docs/OPEN-QUESTIONS.md` as Q-xxx. Never stall on it: build the next
  ready thing.

## How to ask

Use the AskUserQuestion tool when it exists: up to 4 questions, 2 to 4
options each, the recommended one first, and the owner can always write
their own answer. Plain words; explain a technical term the first time.

## Start of every conversation

1. Pull the latest `main` (`git fetch origin`, start from `origin/main`).
   If a PR is still open, finish it: update and merge it (D-022).
2. Read `docs/PROGRESS.md`. It says the version, the one **Next up** item
   and what is waiting on the owner.
3. Read only the docs that Next up names. `docs/INDEX.md` lists every doc.

## Where things live

| What | Where |
|---|---|
| Where we are, Next up | `docs/PROGRESS.md` |
| Decisions (D-xxx) | `docs/DECISIONS.md` |
| Open questions (Q-xxx) | `docs/OPEN-QUESTIONS.md` |
| How the code works, the rules | `docs/TECH.md` |
| Words and placeholder names | `docs/GLOSSARY.md` |
| Goals of the game | `docs/VISION.md` |
| Guide for adding content | `docs/HOW-TO-ADD.md` |
| Before a PR | `docs/PR-CHECKLIST.md` |
| Story (owner only) | `story/` |
| Game data | `src/data/` |
| Rules (pure logic) | `src/core/` |
| 3D view / HTML overlay | `src/render/`, `src/ui/` |
| Version | `src/version.js`, top of `CHANGELOG.md` |

## Hard technical rules (details in `docs/TECH.md`)

- Plain HTML, CSS, JavaScript modules. No build step, no frameworks, no
  CDNs. The only outside code is Three.js, vendored in `vendor/` (MIT).
- No asset files: no images, models, fonts or sounds. Everything is built
  in code (D-001).
- Data is separate from the engine (D-006). Adding content = editing
  `src/data/` or `story/`, not engine code.
- `src/core/` is pure logic: no DOM, no Three.js, so `node --test` runs it.
  The 3D view reads state and never changes rules.
- All randomness through `src/core/rng.js` (seeded). Wrap `localStorage`
  in try/catch.
- Phone first: touch, mouse and keyboard all work; tap targets at least
  44 px.
- Files under about 400 lines, sections marked `// § name`.

## PRs (read `docs/PR-CHECKLIST.md` first)

- Never push to `main`. One topic per PR, small PRs. Claude merges its own
  PRs once tests and smoke pass (D-022); the owner can take that back.
- Every PR updates `docs/PROGRESS.md`, `CHANGELOG.md`, `docs/DECISIONS.md`
  (when something was settled) and bumps the version in `src/version.js`
  (`0.<stage>.<step>`, D-007).
- `npm test` and `npm run smoke` green before the PR.
- A PR that changes something visible gets a private playtest link the
  owner can open on a phone; put it in the PR and the PROGRESS log.
- Handoff: at most 5 lines: the PR link, what changed, every Claude pick,
  what is waiting on the owner, the next step.

## Keeping context small

- No doc over 8 KB; `docs/PROGRESS.md` under 4 KB. `tests/docs.test.js`
  checks this. Near the cap, split or move old parts to `docs/archive/`
  word for word; nothing is deleted.
- Use subagents for broad work (sweeps, reading many files); ask for a
  short reply.
- Mark code sections with `// § name` so files can be read by line range
  (`grep -n "§"`).

## Handing over

The next owner is the friend. When the repo is handed over, the friend
becomes the **Owner** in the Reins table: his story, his names, his calls.
He can keep or change the rest of the table with one line. His guide is
`docs/HOW-TO-ADD.md`.
