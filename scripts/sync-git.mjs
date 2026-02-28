#!/usr/bin/env node
/**
 * Stage all changes, commit (if any), and push to origin.
 * Respects .gitignore (e.g. .env is not committed).
 */
import { execSync } from 'child_process';

try {
  execSync('git add .', { stdio: 'inherit' });
  try {
    execSync('git diff --staged --quiet', { stdio: 'inherit' });
    // No staged changes
  } catch {
    execSync('git commit -m "Update"', { stdio: 'inherit' });
  }
  execSync('git push origin HEAD', { stdio: 'inherit' });
} catch (e) {
  process.exit(e.status ?? 1);
}
