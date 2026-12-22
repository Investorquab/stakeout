# Running a night on a Linux server

Run these as the unprivileged user that will own the night. Text in `<angle brackets>` is yours to fill in.

## 1. Tools

Install Node 22.18 or newer system-wide (so systemd finds it in `/usr/bin` or `/usr/local/bin`),
plus `git`, `curl` and `flock` (util-linux). Then:

```sh
node -v
sudo npm install -g pnpm@10.28.0
```

## 2. Code

The unit expects Stakeout in `~/stakeout`.

```sh
git clone <stakeout-repo-url> ~/stakeout
git clone <target-repo-url> ~/target
cd ~/stakeout && pnpm install && pnpm build   # the crew imports the built @stakeout/core
cd ~/target && pnpm install                   # also build it if its tests need built packages
```

## 3. Tirion

```sh
curl -fsSL https://raw.githubusercontent.com/tirioncode/tirion/main/install.sh | sh -s -- --no-app
export PATH="$HOME/.local/bin:$PATH"
```

Put this in `~/.tirion/config/user-settings.toml`. The key itself stays in the environment
(`NOUS_API_KEY`), never in this file.

```toml
[telemetry]
enabled = false

[traces]
uploads_enabled = false   # session traces are a separate switch

[provider_profiles.openai_compatible]
base_url = "https://inference-api.nousresearch.com/v1"
authentication = { primary = { source = "environment", name = "NOUS_API_KEY" } }

[model_profiles.nous-sonnet]
provider_profile = "openai_compatible"
base_model = "~anthropic/claude-sonnet-latest"

[roles]
build = "nous-sonnet"
```

Check with `tirion config validate` and `tirion doctor`.

## 4. Settings

```sh
cd ~/stakeout && cp .env.example .env && chmod 600 .env
```

Uncomment and fill in. Both systemd and bash read this file, so write plain `NAME=value` lines
(no `export`, no `$VAR`), and quote values that hold spaces or start with `~`.

| Name | Needed | Meaning |
| --- | --- | --- |
| `NOUS_API_KEY` | yes | Nous Research key |
| `NOUS_BASE_URL` | yes | `https://inference-api.nousresearch.com/v1` |
| `STAKEOUT_TRIAGE_MODEL` | yes | model for triage |
| `STAKEOUT_REPORT_MODEL` | yes | model for the report's opening |
| `STAKEOUT_WRITER_MODEL` | no | model for the test writer |
| `STAKEOUT_BUDGET_USD` | no, advised | spending limit, counted per night (so per package) |
| `STAKEOUT_TARGET_REPO` | yes | absolute path of the target, e.g. `/home/<user>/target` |
| `STAKEOUT_NIGHT` | yes | night prefix (letters, digits, `.`, `_`, `-`), e.g. a date |
| `STAKEOUT_PACKAGES` | yes | quoted, space-separated, e.g. `"packages/core packages/web"` |
| `STAKEOUT_REPORT_URL` | no | link to the report in the Discord message |
| `DISCORD_WEBHOOK_URL` | no | where the morning report is posted |

`.env.example` also lists `SONAR_TOKEN`, `SONAR_ORGANIZATION`, `SONAR_PROJECT_KEY` and `GITHUB_TOKEN`;
a night does not need them.

## 5. Prepare the target

```sh
cd ~/stakeout && deploy/setup-target.sh ~/target <package-dir>...
```

It adds Stryker, writes the missing `stryker.config.json` and `stakeout.config.json` files, and runs
each package's tests. It changes the target's `package.json` files and lockfile.

## 6. Start

```sh
mkdir -p ~/.config/systemd/user
cp ~/stakeout/deploy/stakeout-night.service ~/.config/systemd/user/
loginctl enable-linger            # keeps the unit running after logout and starts it at boot
systemctl --user daemon-reload
systemctl --user enable --now stakeout-night
```

If `enable-linger` is refused, run `sudo loginctl enable-linger <user>`.

## Watch

```sh
journalctl --user -u stakeout-night -f
cd ~/stakeout && tail -f runs/*/night.log
tail -f runs/supervisor.log        # starts, crashes, night ends
```

A crash is retried every 30 s for as long as it keeps happening, including one caused by a wrong
setting, so look at the log after the first start.

## Stop

```sh
systemctl --user stop stakeout-night       # the unit may then show "failed" (exit 143); that is the stop
systemctl --user disable stakeout-night    # also stay stopped after a reboot
```

Starting again resumes from the ledger. When every package is done, `runs/.<prefix>-done` is written
and later starts exit at once. For another night, change `STAKEOUT_NIGHT` and run
`systemctl --user restart stakeout-night`.
