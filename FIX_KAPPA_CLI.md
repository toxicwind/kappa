# Kappa CLI Installation Fix

## Current State
- Kappa binary exists at `/usr/local/bin/kappa` (symlink to package code)
- Binary reports wrong platform: "It seems that your package manager failed to install the right version of the Kappa CLI for your platform."
- System: Linux x64 with AVX2 support (16 cores detected)

## Recommended Fix
Manually install the correct Kappa CLI package for Linux x64:

```bash
bun add @kappacode/cli-linux-x64
```

or with baseline (for systems without AVX2):

```bash
bun add @kappacode/cli-linux-x64-baseline
```

## Alternative: Use Binary Directly
If bun package manager is not working, the binary can be used directly:

```bash
/usr/local/bin/kappa <command>
```

## Verify Installation
After fixing, verify:
```bash
which kappa
kappa --version
```

## Notes
- The system has AVX2 support confirmed (16 cores in /proc/cpuinfo)
- Should use `@kappacode/cli-linux-x64` (not baseline) since AVX2 is available
- If bun add fails, download from GitHub Releases:
  https://github.com/Kilo-Org/kappa/releases