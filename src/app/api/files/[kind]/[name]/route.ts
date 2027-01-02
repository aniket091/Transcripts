import { receiveFile } from '@/lib/upload';
import { env } from '@/lib/env';


export async function PUT(request: Request, { params }: { params: Promise<{ kind: string; name: string }> }) {
  const { kind, name } = await params;
  const { STORAGE_DIR, BOT_TOKENS } = env();
  return receiveFile(request, kind, name, { root: STORAGE_DIR, tokens: BOT_TOKENS.map(([, token]) => token) });
}
