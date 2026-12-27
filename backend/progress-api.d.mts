import type { IncomingMessage, ServerResponse } from 'node:http';
export function handleProgress(req: IncomingMessage, res: ServerResponse, file: string): Promise<void>;
