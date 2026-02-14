import { FileState, GoogleAIFileManager } from "@google/generative-ai/server";
import { env } from "@scratch-marketing/env/server";

const fileManager = new GoogleAIFileManager(env.GOOGLE_GENERATIVE_AI_API_KEY);

const POLL_INTERVAL_MS = 3000;
const TIMEOUT_MS = 120_000;

export async function uploadAndWaitForActive(
  filePath: string,
  mimeType: string,
  displayName: string
): Promise<{ uri: string; name: string }> {
  const uploadResult = await fileManager.uploadFile(filePath, {
    mimeType,
    displayName,
  });

  let file = uploadResult.file;

  if (file.state === FileState.ACTIVE) {
    return { uri: file.uri, name: file.name };
  }

  const deadline = Date.now() + TIMEOUT_MS;

  while (file.state === FileState.PROCESSING) {
    if (Date.now() > deadline) {
      throw new Error(
        `Google file processing timed out after ${TIMEOUT_MS / 1000}s`
      );
    }

    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const result = await fileManager.getFile(file.name);
    file = result;
  }

  if (file.state === FileState.FAILED) {
    throw new Error("Google file processing failed");
  }

  return { uri: file.uri, name: file.name };
}
