"""Helper functions for kappa BUILD files."""

PACKAGES = [
    "kappa-code/packages/cli",
    "kappa-code/packages/core",
    "kappa-code/packages/sdk",
    "kappa-code/packages/plugin",
    "kappa-code/packages/tui",
    "kappa-code/packages/ui",
    "kappa-code/packages/kappa-gateway",
    "kappa-code/packages/kappa-indexing",
    "kappa-code/packages/kappa-memory",
    "kappa-code/packages/kappa-telemetry",
    "kappa-code/packages/plugin-atomic-chat",
    "kappa-code/packages/sandbox",
    "kappa-code/packages/kappa-sandbox",
    "kappa-code/packages/codemode",
    "kappa-code/packages/llm",
    "kappa-code/packages/protocol",
    "kappa-code/packages/schema",
    "kappa-code/packages/script",
    "kappa-code/packages/server",
    "kappa-code/packages/secretsmith",
    "kappa-code/packages/extensions/lambda-bridge",
    "kappa-code/packages/kappa-console",
    "kappa-code/packages/kappa-docs",
    "kappa-code/packages/kappa-jetbrains",
    "kappa-code/packages/kappa-vscode",
    "kappa-code/packages/kappa-web-ui",
    "kappa-code/packages/kappa-ui",
    "kappa-code/packages/config",
    "kappa-code/packages/containers",
    "kappa-code/packages/effect-drizzle-sqlite",
    "kappa-code/packages/effect-sqlite-node",
    "kappa-code/packages/forge",
    "kappa-code/packages/httpapi-codegen",
    "kappa-code/packages/http-recorder",
    "kappa-code/packages/nativelink",
    "kappa-code/packages/opencode",
    "kappa-code/packages/providers",
    "kappa-code/packages/shims",
    "kappa-code/packages/session-ui",
    "kappa-code/packages/storybook",
    "kappa-code/packages/client",
    "kappa-code/packages/kappa-vscode/tests",
    "kappa-code/packages/kappa-vscode/webview-ui",
    "kappa-code/packages/vendor/@opentui/core",
    "kappa-code/packages/vendor/@opentui/solid",
    "kappa-code/packages/vendor/@opentui/keymap",
    "kappa-code/packages/vendor/@opentui/solid/examples",
    "kappa-code/packages/vendor/@opentui/solid/tests",
]

def package_srcs(package_dir):
    """Get source files for a package, excluding node_modules and build outputs."""
    return native.glob([
        package_dir + "/src/**/*.ts",
        package_dir + "/src/**/*.tsx",
        package_dir + "/src/**/*.json",
        package_dir + "/test/**/*.ts",
        package_dir + "/test/**/*.tsx",
        package_dir + "/package.json",
        package_dir + "/tsconfig.json",
    ], exclude = [
        package_dir + "/node_modules/**",
        package_dir + "/dist/**",
        package_dir + "/build/**",
    ])

def all_sources():
    """Get all source files for all packages."""
    srcs = []
    for pkg in PACKAGES:
        srcs += package_srcs(pkg)
    srcs += native.glob([
        "kappa-code/package.json",
        "kappa-code/bun.lock",
        "kappa-code/tsconfig.json",
    ])
    return srcs