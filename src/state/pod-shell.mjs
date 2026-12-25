// The shell a pod is drawn in, read from the night's table of the met (state/night.mjs); no state of its own.
import { POD_SHELL_OF_KIND } from '../data/hold.mjs';
import { ID_MAX } from '../data/night.mjs';

// The shell a pod is drawn in: a pod that holds a named sleeper (`loika` is her realm id, below 0 for none) wears her kind's shell;
// every other pod, and a sleeper of a kind with no shell yet, wears the shell of the `ground` it lies on or was made on.
export function night_pod_shell(night, loika, ground) {
  if (loika < 0 || loika >= ID_MAX || night.named[loika] === 0) return ground;
  const shell = POD_SHELL_OF_KIND[night.name_no[loika] >> 8];
  return shell >= 0 ? shell : ground;
}
