import { library } from '../platform/library.server'
import { ReelJobs, Running } from './ReelJobs'
import { steps } from './steps.server'

// Runs on the server only. During development, a change in the code loads this file again. What is
// running must be known after that too, or the same Reel could be made twice.
const shared = globalThis as { runningReels?: Running }

export const jobs = new ReelJobs(library, steps, (shared.runningReels ??= new Running()))
