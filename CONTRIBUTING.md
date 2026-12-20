# Contributing to Satori

Thanks for your interest in contributing!

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/your-username/Satori.git`
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:1075aa4f76e7c25cac14feb8222532e2fff0452fad7a84a18fd566c0c8fba692 -->

3. Install dependencies and return to the repository root: `cd Satori/Build && npm install && cd ..`

<!-- /coderabbit-ai-generated:v1 -->
4. Create a feature branch: `git checkout -b feat/your-feature`

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:38a2ead6605fb0ea34fb0f301af4c97d3aff8c0727ef4c45a26c7f6214696f72 -->

## Development from the repository root

<!-- /coderabbit-ai-generated:v1 -->

```bash
cd Build
npm run dev      # watch mode
npm test         # run tests
npm run lint     # check lint
npm run typecheck  # type-check
```

## Pull Requests

- Keep changes focused. One feature or fix per PR.
- Add tests for new functionality
- Ensure all checks pass (test, lint, typecheck, build)
- Update CHANGELOG.md if applicable

## Code Style

- ESLint and Prettier are configured. Run `npm run make-pretty` before committing.
- Follow the existing patterns in the codebase
- Avoid adding comments unless necessary for clarity

## Reporting Issues

Use the GitHub issue tracker with the appropriate template.
