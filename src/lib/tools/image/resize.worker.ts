/** Resizes images off the main thread (see resize-job.ts). */
import { resizeFile, type ResizeRequest } from "./resize-job.ts";
import { serve } from "./worker-serve.ts";

serve((req: ResizeRequest) => resizeFile(req), "Could not resize this image.");
