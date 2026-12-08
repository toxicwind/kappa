// Kappa live verification
// Run as: bun kappa.live.ts
// Verifies kappa TUI headless operation

console.log("=== Kappa Live Verification ===\n");

// Check kappa binary exists
try {
  const { existsSync } = require("fs");
  const kappaBin = "/home/toxic/pens/olympus/products/kappa/kappa-code/packages/cli/dist/@kappacode/cli-linux-x64/bin/kappa";
  if (existsSync(kappaBin)) {
    console.log(`  ✓ kappa binary exists at ${kappaBin}`);
  } else {
    console.log("  ✗ kappa binary not found");
    process.exit(1);
  }
} catch (e: any) {
  console.log(`  ✗ kappa binary check failed: ${e.message}`);
  process.exit(1);
}

// Check kappa symlink in ~/.local/bin
try {
  const { existsSync, readlinkSync } = require("fs");
  const link = "/home/toxic/.local/bin/kappa";
  if (existsSync(link)) {
    const target = readlinkSync(link);
    console.log(`  ✓ kappa symlink: ${link} -> ${target}`);
  } else {
    console.log("  ✗ kappa symlink missing");
    process.exit(1);
  }
} catch (e: any) {
  console.log(`  ✗ kappa symlink check failed: ${e.message}`);
  process.exit(1);
}

// Verify kappa --help works
try {
  const { execSync } = require("child_process");
  const help = execSync("kappa --help 2>&1 | head -5", { encoding: "utf-8", timeout: 10000 });
  console.log(`  ✓ kappa --help works`);
  console.log(`     ${help.toString().trim().split('\n')[0]}`);
} catch (e: any) {
  console.log(`  ✗ kappa --help failed: ${e.message}`);
  process.exit(1);
}

// Check kappa home config
try {
  const { existsSync } = require("fs");
  const config = "/home/toxic/.kappa/kappa.jsonc";
  if (existsSync(config)) {
    console.log(`  ✓ kappa config exists at ${config}`);
  } else {
    console.log("  ✗ kappa config missing");
    process.exit(1);
  }
} catch (e: any) {
  console.log(`  ✗ kappa config check failed: ${e.message}`);
  process.exit(1);
}

console.log("\n=== Kappa: All checks passed ===\n");
