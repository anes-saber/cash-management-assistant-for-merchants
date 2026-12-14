# Security Policy

## Supported versions

Security fixes are applied to the latest code on the default branch. No release
or older-version support policy is currently defined.

## Reporting a vulnerability

Please do not report vulnerabilities in a public issue or pull request. Use
GitHub's private vulnerability reporting feature for this repository when it is
enabled. If private reporting is unavailable, contact the repository
maintainer through their GitHub profile to arrange a private channel.

Do not include real merchant ledgers, customer or account information,
credentials, access tokens, or unredacted logs in a report. A useful report
includes the affected version or commit, the impact, and concise reproduction
steps using synthetic data.

## Data handling

This application is a local demo, not a production financial service. It has no
authentication and stores editable records in `data/db.json`. Do not use real
financial or personal data, and do not expose an instance to untrusted users.
The local database, environment files, and generated artifacts must not be
committed.
