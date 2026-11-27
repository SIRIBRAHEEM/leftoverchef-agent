# LeftoverChef Agent

A personal agent that lives on Fly.io Sprites. Tell it what is left in your kitchen and it plans your meals for the next days, tells you what little you still need to buy, and saves every plan on the Sprite (persistent filesystem). When the GitHub connector token is configured, plans are also backed up to a GitHub repo file.

Built for Fly.io Hacksgiving 2026.

## Run
```
node server.js
```
Open the Sprite URL, type your leftovers, pick days, get a plan.

## Connector
GitHub connector: set `GITHUB_TOKEN` and `GITHUB_REPO=owner/repo` on the Sprite. Each new plan updates `leftoverchef-plans.json` in that repo.
