# Contributing to Satori

Thanks for your interest in contributing!

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/your-username/Satori.git`
3. Install dependencies and return to the repository root: `cd Satori/Build && npm install && cd ..`
4. Create a feature branch: `git checkout -b feat/your-feature`

## Development from the repository root

Run these commands from the repository root:

```bash
npm --prefix Build run dev         # watch mode
npm --prefix Build test            # run tests
npm --prefix Build run lint        # check lint
npm --prefix Build run typecheck   # type-check
```

## Pull Requests

- Keep changes focused. One feature or fix per PR.
- Add tests for new functionality
- Ensure all checks pass (test, lint, typecheck, build)
- Update CHANGELOG.md if applicable

## Code Style

- ESLint and Prettier are configured. From the repository root, run `npm --prefix Build run make-pretty` before committing.
- Follow the existing patterns in the codebase
- Avoid adding comments unless necessary for clarity

## Reporting Issues

Use the GitHub issue tracker with the appropriate template.
