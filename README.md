# Cash Management Assistant for Merchants

A demo Next.js application that helps merchants explore their cash position,
scheduled events, and deterministic 7- and 30-day cash-flow forecasts. It uses
synthetic DZD data and is advisory only: it does not connect to banks or execute
payments.

> **Demo only:** This project has no authentication and stores editable data in
> a local JSON file. Do not deploy it publicly with real merchant, customer, or
> financial information.

## Requirements

- Node.js 22 or later
- npm

## Run locally

```sh
npm ci
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The seed command
deterministically creates the local demo database at `data/db.json`. That file
is ignored by Git; run the seed command again to recreate the synthetic demo
data.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

GitHub Actions runs these checks on pushes and pull requests. The repository
also includes CodeQL analysis and Dependabot update configuration.

## Data and privacy

- Demo merchant, transaction, and forecast data is synthetic.
- Never add real ledgers, customer information, credentials, `.env` files, or
  generated database files to a commit.
- CSV files under `data/imports/` are example inputs; keep them synthetic and
  free of personal or financial account data.
- The app writes to the filesystem and has no authentication or tenant
  isolation. A typical serverless deployment does not provide durable local
  storage. Production hosting requires a security review, authentication,
  isolated persistent storage, access controls, backups, and operational
  safeguards first.

See [SECURITY.md](./SECURITY.md) for reporting security issues and
[`package.json`](./package.json) for available commands.

## Repository security settings

Private vulnerability reporting, secret scanning with push protection, and
Dependabot alerts and security updates are enabled for this repository. The
`main` branch requires pull requests and passing CI and CodeQL checks before
merging. Teams should also require at least one independent review; this repo
does not mandate approvals so a solo maintainer can merge their own pull
requests.

## License

No license has been assigned yet. Unless a license is added, do not assume the
code is available for reuse.
