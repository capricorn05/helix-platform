#!/usr/bin/env node

import { parseArgs } from "node:util";
import { startDevServer } from "./dev.js";
import { buildApp } from "./build.js";

const args = parseArgs({
  options: {
    help: { type: "boolean", short: "h" },
    version: { type: "boolean", short: "v" },
    port: { type: "string", short: "p" }
  },
  allowPositionals: true
});

const command = args.positionals[0];

switch (command) {
  case "dev": {
    const port = args.values.port ? parseInt(args.values.port as string) : 3000;
    startDevServer(port).catch((err) => {
      console.error("Failed to start dev server:", err);
      process.exit(1);
    });
    break;
  }
  case "build": {
    const outputDir = args.positionals[1] || ".helix";
    buildApp(outputDir).catch((err) => {
      console.error("Build failed:", err);
      process.exit(1);
    });
    break;
  }
  case "preview":
    console.log("Starting Helix preview server...");
    // Implementation would start preview server
    break;
  case "typecheck":
    console.log("Type checking...");
    // Implementation would run TypeScript compiler
    break;
  case "analyze":
    console.log("Analyzing bundle...");
    // Implementation would analyze bundle
    break;
  case "replay":
    const file = args.positionals[1];
    console.log(`Replaying chronicle: ${file}`);
    // Implementation would replay chronicle
    break;
  default:
    if (args.values.help || !command) {
      console.log(`
Helix CLI v0.5.0

Usage: helix <command> [options]

Commands:
  dev          Start development server
  build        Build for production
  preview      Preview production build
  typecheck    Type check without emitting
  analyze      Analyze bundle size
  replay       Replay a chronicle file

Options:
  -h, --help     Show help
  -v, --version  Show version
      `);
    } else {
      console.error(`Unknown command: ${command}`);
      process.exit(1);
    }
}
