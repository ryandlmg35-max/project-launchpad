import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BUCKET = "space-group-saves";
const MAX_SAVE_BYTES = 12 * 1024 * 1024;

let bucketReady = false;

async function ensureBucket(): Promise<void> {
  if (bucketReady) return;
  const { data } = await supabaseAdmin.storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
    if (error && !/already exists/i.test(error.message)) {
      throw new Error(`Não foi possível criar o armazenamento na nuvem: ${error.message}`);
    }
  }
  bucketReady = true;
}

function savePath(userId: string): string {
  return `${userId}/empire.json`;
}

export interface CloudEnvelope {
  savedAt: string;
  state: unknown;
}

export async function readCloudSave(userId: string): Promise<CloudEnvelope | null> {
  await ensureBucket();
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(savePath(userId));
  if (error || !data) {
    const msg = error?.message ?? "";
    if (!data && /not found|does not exist|404|object/i.test(msg)) return null;
    if (error) throw new Error(`Falha ao ler save da nuvem: ${msg}`);
    return null;
  }
  const parsed = JSON.parse(await data.text()) as CloudEnvelope;
  if (!parsed || typeof parsed !== "object" || !("state" in parsed)) return null;
  return parsed;
}

export async function writeCloudSave(userId: string, state: unknown): Promise<string> {
  await ensureBucket();
  const savedAt = new Date().toISOString();
  const body = JSON.stringify({ savedAt, state } satisfies CloudEnvelope);
  if (Buffer.byteLength(body, "utf8") > MAX_SAVE_BYTES) {
    throw new Error("Save grande demais para a nuvem (limite 12 MB).");
  }
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(savePath(userId), new Blob([body], { type: "application/json" }), {
      upsert: true,
      contentType: "application/json",
    });
  if (error) throw new Error(`Falha ao gravar save na nuvem: ${error.message}`);
  return savedAt;
}
