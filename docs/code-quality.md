# Code quality

## Tests and type checks

```sh
npm test
npm run lint
```

`npm test` runs each workspace's tests with the Node test runner (`node --test --experimental-strip-types`), so TypeScript tests run without a build step.

| Workspace | Tests cover |
| --- | --- |
| `apps/llc` | Every Pages Function, CORS middleware, shared HTTP helpers, the demo API client and its cache |
| `apps/mailer` | The mail Worker's validation and send path |
| `apps/portfolio` | The built HTML, including that it never links to or brands the LLC site |

## Test coverage

```sh
npm run coverage
```

`npm run coverage` runs the tests of all 3 workspaces with Node's built-in coverage and writes `coverage/lcov.info`. File paths in the report start at the repository root, which Codacy needs. `coverage/` is git-ignored.

On 9 November 2026, 145 tests passed with 99.85% line coverage, up from 81 tests and 84.6% the same morning. The AI endpoint tests answer for the Gemini API through the global `fetch` the SDK calls. The report covers only the files the tests load. React pages that no test imports are not in it.

Coverage is measured locally. The repository runs no CI pipeline, because GitHub Actions is not available for it, so no coverage report is uploaded to Codacy. Codacy's "Coverage" metric stays "not set up".

## Codacy

Codacy analyses every pull request and posts a quality gate result on it. The gate allows 0 new issues of minor severity or above.

The configuration lives in `.codacy/codacy.config.json`. It was tailored to this stack (TypeScript, React 19, SCSS, Tailwind v4, USWDS) and then imported into Codacy Cloud. The repository follows no organization coding standard, so this file is the full configuration.

| Tool | Checks |
| --- | --- |
| ESLint9 | TypeScript and React code, including security, accessibility and React Hooks rules |
| Stylelint | CSS and SCSS |
| Opengrep | Security patterns across languages |
| Trivy | Vulnerable dependencies |
| Checkov | Infrastructure configuration |
| Lizard | Function length and complexity |
| PMD7 | XML and HTML |
| markdownlint | Markdown |
| Jackson Linter | JSON syntax |
| Spectral | JSON and YAML API specs |

### Tuning decisions

* `react/react-in-jsx-scope` is off. React 19 with `"jsx": "react-jsx"` needs no React import.
* JSX layout rules (`jsx-indent`, `jsx-sort-props`, `jsx-newline` and others) are off in both the `react` and `@stylistic` plugins, because they contradict the code's 2-space layout.
* `react/jsx-max-depth` allows 8 levels instead of 2.
* Stylelint class names must be kebab-case BEM (`block__element--modifier`), which matches the USWDS `usa-*` classes.
* Stylelint accepts string `@import` notation and the Tailwind v4 at-rules (`@theme`, `@custom-variant` and others).

`.codacy/configure-codacy-summary.json` records every tool and rule change with its reason.

### Run Codacy locally

```sh
npm install -g @codacy/analysis-cli
codacy-analysis analyze --install-dependencies --output-format json --output .codacy/tmp/results.json
```

The CLI reads `.codacy/codacy.config.json`. `.codacy/tmp/` is git-ignored.

{% hint style="info" %}
Editing `.codacy/codacy.config.json` changes local analysis only. To change Codacy Cloud, import the file with the Codacy Cloud CLI: `codacy tools --import .codacy/codacy.config.json`.
{% endhint %}
