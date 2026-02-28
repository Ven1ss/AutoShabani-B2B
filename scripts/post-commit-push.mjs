#!/usr/bin/env node
/** Runs after every commit to auto-push to origin. */
import { execSync } from 'child_process';
try {
  execSync('git push origin HEAD', { stdio: 'inherit' });
} catch (_) {
  process.exit(1);
}
