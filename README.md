# paseo-gitlab-mr-view

A Paseo plugin that shows the GitLab merge requests of the current workspace's repository inside Paseo.

- **MR list** — an "MR" tab in the Explorer lists the open merge requests of the workspace's repository, with filters for all, created by me, and review requested.
- **MR detail** — selecting a merge request opens it as a workspace tab with its state, branches, latest pipeline status, approvers, reviewers, assignees, labels, and description.
- **MR review** — a review tab in the merge request shows its discussion threads, with replies, resolving, new comments, and approving.
- **Agent drafts** — in an MR branch workspace, an agent can turn your Paseo diff comments into GitLab draft comments when you ask it to; you publish them from the review tab.
- **View changes** — for an open merge request, opens (or reuses) a Paseo worktree workspace on its source branch, shows Paseo's built-in Changes tree for the full diff, and opens the merge request's detail tab there. Remove the workspace by archiving it in Paseo when you are done.

The UI text is in Korean.

## How it works

The plugin server runs the [`glab`](https://gitlab.com/gitlab-org/cli) CLI in the workspace directory and reads the GitLab REST API through `glab api`, using glab's existing login. It stores no token and sends data nowhere else. Public writes happen only when you press a button; the agent tool only creates private drafts.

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
paseo plugin reload paseo-gitlab-mr-view   # after changes
```
