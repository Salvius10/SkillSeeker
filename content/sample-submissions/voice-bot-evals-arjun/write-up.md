# Write-up

> Sample submission with made-up data and numbers, for showing how Ganit Quest works. It contains no working solution.

## Approach

A small adapter connects each bot, so the bot's own code never changes. The runner plays test calls, sends each transcript to the checks listed in the config, then writes one JSON file and one report per run.

## Results

| Acceptance criterion | Sample result |
|---|---|
| Plugs into at least 2 bots through config | 2 sample bots |
| Checks added or removed from config | Yes |
| JSON file and report with run ID, bot, version and time | Yes |
| Cost and speed per call | Reported for every call |
| Audit log of runs | Yes |

## Known gap

Calls that mix two languages need more test cases.
