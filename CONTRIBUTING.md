# Contributing

Thank you for your interest in contributing to Full-Stack AI Agent Template!

## Developer Certificate of Origin (DCO)

This project uses a [Developer Certificate of Origin (DCO)](DCO) to ensure that contributors have the right to submit their contributions.

By submitting a contribution, you agree to the terms of the DCO. You must sign off on every commit:

```bash
git commit -s -m "Your commit message"
```

This adds a `Signed-off-by` line to your commit message:

```
Signed-off-by: Your Name <your@email.com>
```

If you forget, you can amend your last commit:

```bash
git commit --amend -s
```

## How to Contribute

1. **Fork** the repository
2. **Set up your fork** using [Development Setup](#development-setup), then create a branch for your feature or fix
3. **Make your changes** following the project conventions
4. **Run the checks** from the repository root.
   ```bash
   uv run pytest
   uv run ruff check .
   uv run ruff format --check .
   uv run ty check
   ```
5. **Commit** with sign-off (`git commit -s`)
6. **Open a Pull Request** against `main`

## Development Setup

Use Python 3.11 or newer and [uv](https://docs.astral.sh/uv/). Replace `YOUR-USERNAME` with the owner of your fork.

```bash
git clone https://github.com/YOUR-USERNAME/full-stack-ai-agent-template.git
cd full-stack-ai-agent-template
uv sync --locked --extra dev
```

The `dev` extra installs dependencies used by tests that exercise generated projects. Run the same sync command in an existing checkout to refresh the environment.

## Reporting Issues

Use [GitHub Issues](https://github.com/vstorm-co/full-stack-ai-agent-template/issues) to report bugs or request features.

## Code of Conduct

Be respectful and constructive. We follow the [Contributor Covenant](https://www.contributor-covenant.org/).
