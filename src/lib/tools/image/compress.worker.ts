/**
 * Compresses images off the main thread (see compress-job.ts), so a batch
 * of 50 photos never freezes the page.
 */
import { compressFile, type CompressSettings } from "./compress-job.ts";
import { serve } from "./worker-serve.ts";

serve(({ file, settings }: { file: Blob; settings: CompressSettings }) => compressFile(file, settings), "Could not compress this image.");
