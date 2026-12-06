# paseo-gitlab-mr-view

A Paseo plugin that shows the GitLab merge requests of the current workspace's repository inside Paseo.

- **MR list** — an "MR" tab in the Explorer lists the open merge requests of the workspace's repository, with filters for all, created by me, and review requested.
- **MR detail** — selecting a merge request opens it as a workspace tab with its state, branches, latest pipeline status, approvers, reviewers, assignees, labels, and description.
- **MR branch workspace** — for an open merge request, opens (or reuses) a Paseo workspace on its source branch, so you can read the full diff in Paseo's built-in Changes view.

The UI text is in Korean.

## How it works

The plugin server runs the [`glab`](https://gitlab.com/gitlab-org/cli) CLI in the workspace directory and reads the GitLab REST API through `glab api`, using glab's existing login. It stores no token and sends data nowhere else. It does not write to GitLab.

## Requirements

- Paseo 0.19.1 or later
- `glab` installed and logged in to the GitLab host of the repository (`glab auth status`)

## Install

```sh
git clone https://github.com/hsleedevelop/paseo-gitlab-mr-view.git
paseo plugin install ./paseo-gitlab-mr-view/plugin
```

## Development

```sh
cd plugin
npm install
npm test
npm run typecheck
paseo plugin reload gitlab-mr   # after changes
```
