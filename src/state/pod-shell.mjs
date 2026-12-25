// The shell a pod is drawn in; no state of its own.
import { POD_SHELL_OF_KIND } from '../data/hold.mjs';

// A pod that holds a named sleeper (`loika` is her realm id, below 0 for none) wears the shell of her kind `sp`; every other pod, and a
// sleeper of a kind with no shell yet, wears the shell of the `ground` it lies on or was made on. `sp` is the species the pod row holds.
export function pod_shell(loika, sp, ground) {
  if (loika < 0) return ground;
  const shell = POD_SHELL_OF_KIND[sp];
  return shell >= 0 ? shell : ground;
}
