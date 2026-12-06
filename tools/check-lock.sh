# Sourced by tools/check-all.sh: takes one slot of a host-wide lock so that at most CHECK_SLOTS check-all runs go at once on the shared dev host (load 24-30 on 12 cores with six gates at once).
# A slot is a flock on /tmp/mb-check-all.slot.<n>, held on file descriptor 9 for the life of the shell. The kernel drops a flock when the process dies, by exit, Ctrl-C or SIGKILL, so a dead run never leaves a slot taken; the rows run with fd 9 closed (9>&-) so a node child that outlives a killed shell does not keep the slot either.
# A waiter polls every 2 seconds and never breaks a holder: after CHECK_WAIT_LIMIT seconds it exits 1 (a run that waits longer than the longest honest run, about 4 minutes, means a holder is hung).
# CHECK_ALL_NO_LOCK=1 skips the lock, for a human at a terminal debugging one row.
# The CHECK_ALL_TEST_* variables exist for tools/check-lock-test.sh only.

CHECK_SLOTS="${CHECK_ALL_TEST_SLOTS:-2}"
CHECK_WAIT_LIMIT="${CHECK_ALL_TEST_WAIT_SECONDS:-5400}"
CHECK_LOCK_PREFIX="${CHECK_ALL_TEST_LOCK_PREFIX:-/tmp/mb-check-all.slot}"

# Tries each slot once without waiting; returns 0 holding the slot on fd 9.
try_slots() {
  n=1
  while [ "$n" -le "$CHECK_SLOTS" ]; do
    exec 9>"$CHECK_LOCK_PREFIX.$n"
    if flock -n 9; then return 0; fi
    n=$((n + 1))
  done
  exec 9>&-
  return 1
}

take_slot() {
  [ "$CHECK_ALL_NO_LOCK" = 1 ] && return 0
  try_slots && return 0
  echo "check-all: waiting for a free slot ($CHECK_SLOTS runs are going)"
  waited=0
  until try_slots; do
    if [ "$waited" -ge "$CHECK_WAIT_LIMIT" ]; then
      echo "check-all: no free slot after $CHECK_WAIT_LIMIT seconds; $CHECK_SLOTS runs hold $CHECK_LOCK_PREFIX.1 to .$CHECK_SLOTS and none ended (a hung run? see ps for check-all.sh). Set CHECK_ALL_NO_LOCK=1 to run without waiting."
      exit 1
    fi
    sleep 2
    waited=$((waited + 2))
  done
  echo "check-all: slot taken"
}
