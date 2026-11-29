# 04-your-own-copy/: the copy becomes the person's, with its own history

## Why this step is here
From here on every change is a commit. The order of the work can be read later, and any step can be undone. The first ledger's repository was made before its first rule was written, for the same reason.

## Read
- **The person's:** `../yours/plan.md`, the part on what to remove from this copy.
- **The repository's:** `../../naming.md`; `../../.gitignore`.
- **Do NOT load:** `../../ledger/src/`.

## Do
1. See where this copy points: `git status` and `git remote -v`, run in the repository's top folder. Tell the person what you see.
2. If a remote still points at the repository this was copied from, you replace it in point 3. **NEVER push to the repository you copied.**
3. The person makes a repository of their own, wherever they keep code, and keeps it private. Step 12 is where it may become public. They give you its address; you set it as the remote.
4. Keep `LICENSE` and `LICENSE-TEXT` as they are. They say what anyone must do when a changed copy is shared or run for other people. This guide doesn't summarize them: the person reads them, and asks someone who knows if in doubt.
5. Take out what belongs only to the first ledger, as the plan lists it, in one commit whose message says so. `hand-in/` is one such folder. The repository this was copied from keeps all of it.
6. Check that git ignores the local settings file: `git check-ignore ledger/.dev.vars` prints the path.
7. Install what the system needs: `npm install`, run in `ledger/`. `ledger/package.json` names the oldest version of Node it works with.
8. Commit `make-your-own/yours/` as it stands. From now on each step ends in at least one commit, and its message says what changed in plain words.

## What comes out
The person's own repository, with its first commits.

## The person approves
They make the private repository themselves, and they give the go-ahead for the first push. If they would rather keep it only on their computer for now, write their words in `../yours/approvals.md` and go on.
