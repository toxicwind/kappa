# Kappa CLI Installation Fix Notes

## Issue
The Kappa CLI failed to install the right version for the platform. The error message indicated:
```
It seems that your package manager failed to install the right version of the Kappa CLI for your platform.
You can try manually installing the "@kappacode/cli-linux-x64" or "@kappacode/cli-linux-x64-baseline" or
"@kappacode/cli-linux-x64-musl" or "@kappacode/cli-linux-x64-baseline-musl" package, or download a pre-built binary
from the GitHub Releases page.
```

## Platform Detection
- OS: Linux x64 (CachyOS)
- Architecture: x64
- CPU supports AVX2 (16 cores detected)

## Recommended Fix
Manually install the appropriate Kappa CLI package for Linux x64:

```bash
bun add @kappacode/cli-linux-x64
```

or with specific baseline if needed:

```bash
bun add @kappacode/cli-linux-x64-baseline
```

## Alternative
Download pre-built binary from GitHub Releases:
- https://github.com/Kilo-Org/kappa/releases

## Verification
After installation, verify:
```bash
which kappa
kappa --version