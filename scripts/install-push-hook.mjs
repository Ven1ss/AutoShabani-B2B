#!/usr/bin/env node
/**
 * Installs a post-commit hook that runs "git push" after every commit.
 * Run once: npm run install-push-hook
 */
import { writeFileSync, mkdirSync, chmodSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const hooksDir = join(root, '.git', 'hooks');
const hookPath = join(hooksDir, 'post-commit');

const isWindows = process.platform === 'win32';
const content = isWindows
  ? `@echo off\nnode "${join(root, 'scripts', 'post-commit-push.mjs')}"\n`
  : `#!/bin/sh\nnode "${join(root, 'scripts', 'post-commit-push.mjs')}"\n`;

mkdirSync(hooksDir, { recursive: true });
writeFileSync(hookPath, content);
if (!isWindows) chmodSync(hookPath, 0o755);
console.log('Post-commit hook installed. Every "git commit" will now auto-push to GitHub.');
