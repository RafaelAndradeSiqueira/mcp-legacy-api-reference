import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const filesystemServer = require.resolve('@modelcontextprotocol/server-filesystem/dist/index.js');
const projectRoot = fileURLToPath(new URL('../..', import.meta.url));

export const dataDir = path.resolve(projectRoot, process.env.DATA_DIR ?? 'data');

export const getFSTool = (allowedDir = dataDir) => {
    mkdirSync(allowedDir, { recursive: true });

    return {
        filesystem: {
            transport: 'stdio' as const,
            command: process.execPath,
            args: [filesystemServer, allowedDir],
        },
    };
};
