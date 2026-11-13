# Applied Policy Systems sites

This workspace preserves the LLC site, the interactive personal portfolio, the
original static portfolio and the contact mail Worker. The websites have separate
brands and previews; shared tooling does not make them one product.

| Location | Responsibility |
| --- | --- |
| `artifacts/applied-policy-systems` | LLC website, USWDS interface and Cloudflare Pages Functions |
| `artifacts/personal-portfolio` | Interactive personal portfolio |
| `artifacts/api-server` | Local Pages gateway; separate compiled health service |
| `apps/llc` | Compatibility symlink to the LLC artifact |
| `apps/portfolio` | Original static portfolio generator |
| `apps/mailer` | Contact email Worker |
| `packages/shared`, `lib` | Reusable code and shared factual claims |

## Pages in this guide

- [Getting started](getting-started.md): Node/pnpm requirements and managed previews.
- [Deployment](deployment.md): verified configuration, desired runtime and release precautions.
- [API reference](api.md): `/api` inputs and responses.
- [Demo tools](demos.md): simulations and focused AI experiments.
- [Code quality](code-quality.md): repeatable checks and their limits.

The repository also retains detailed engineering, design and research records.
The current local/external reconciliation is in
`docs/repository-verification.md` in the repository; it is not automatically
included in the public documentation sync.
