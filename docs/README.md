# Applied Policy Systems sites

This workspace preserves the LLC site, the interactive personal portfolio, the
original static portfolio and the contact mail Worker. The websites have separate
brands and previews; shared tooling does not make them one product.

| Location | Responsibility |
| --- | --- |
| `artifacts/applied-policy-systems` | **Applied Policy Systems LLC — Business Website**; USWDS interface and Cloudflare Pages Functions |
| `artifacts/personal-portfolio` | **Graham O’Neill Portfolio — Interactive Preview**; the source for the next public portfolio release |
| `artifacts/api-server` | LLC Pages development gateway; separate Express service currently exposing only `/api/healthz` |
| `apps/staticGFO` | **staticGFO — Archived Portfolio**; the original static portfolio, kept for local reference |
| `apps/mailer` | Contact email Worker |
| `packages/shared`, `lib` | Reusable code and shared factual claims |

## Pages in this guide

- [Getting started](getting-started.md): Node/pnpm requirements and managed previews.
- [Deployment](deployment.md): verified configuration, desired runtime and release precautions.
- [API reference](api.md): `/api` inputs and responses.
- [Demo tools](demos.md): simulations and focused AI experiments.
- [Code quality](code-quality.md): repeatable checks and their limits.
- [Engineering quality review](engineering-quality-review.md): current release status, data flows, control applicability and unresolved gates.

The repository also retains detailed engineering, design and research records.
The current local/external reconciliation is in
`docs/repository-verification.md` in the repository; it is not automatically
included in the public documentation sync.
