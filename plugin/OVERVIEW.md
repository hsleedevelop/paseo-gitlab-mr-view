# GitLab MR

Shows the GitLab merge requests of the current workspace's repository inside Paseo.

- An "MR" tab in the Explorer lists the open merge requests of the workspace's repository, with filters for all, created by me, and review requested.
- Selecting a merge request opens it as a workspace tab with its state, branches, latest pipeline status, approvers, reviewers, assignees, labels, and description.
- A review tab in the merge request shows its discussion threads, with replies, resolving, new comments, and approving.
- In an MR branch workspace, an agent can turn your Paseo diff comments into GitLab draft comments when you ask it to; you publish them from the review tab.
- The plugin server runs the `glab` CLI in the workspace directory and uses its existing login. It stores no token. `glab` must be installed and logged in to the GitLab host of the repository.
- Data is read from the GitLab REST API through `glab api` and is not sent anywhere else. Public writes happen only when you press a button; the agent tool only creates private drafts.
