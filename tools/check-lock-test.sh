#!/bin/sh
# Test of tools/check-lock.sh with one slot (CHECK_ALL_TEST_SLOTS=1) in a scratch lock prefix, so it never touches a real check-all run.
# 1. a second run prints the waiting line, then goes when the first ends. 2. a holder killed with SIGKILL frees its slot at once. 3. the wait limit (shortened to 4 s with CHECK_ALL_TEST_WAIT_SECONDS) exits 1 with a plain message. 4. CHECK_ALL_NO_LOCK=1 does not wait.
# usage: sh tools/check-lock-test.sh   (exit 0 when all pass)
t=$(cd "$(dirname "$0")" && pwd)
dir=$(mktemp -d)
export CHECK_ALL_TEST_SLOTS=1
export CHECK_ALL_TEST_LOCK_PREFIX="$dir/slot"
fails=0

ok() { echo "ok: $1"; }
bad() { echo "NOT OK: $1"; fails=$((fails + 1)); }
# A run holds the slot for $1 seconds; exec makes the holder's own pid the one that sleeps.
holder() { sh -c ". '$t/check-lock.sh'; take_slot; exec sleep $1" > "$dir/$2" 2>&1 & }
# A second run takes the slot and returns at once.
second() { sh -c ". '$t/check-lock.sh'; take_slot" "$1" > "$dir/$1" 2>&1; echo $? > "$dir/$1.code"; }

# 1. wait, then go when the first ends
holder 5 a1
sleep 1
second b1
if grep -q 'waiting for a free slot (1 runs are going)' "$dir/b1" && grep -q 'slot taken' "$dir/b1" && [ "$(grep -c waiting "$dir/b1")" = 1 ]; then ok "second run waits once, then takes the slot"; else bad "second run: $(cat "$dir/b1")"; fi
wait

# 2. SIGKILL frees the slot
holder 60 a2
sleep 1
kill -9 $!
sleep 1
second b2
if [ ! -s "$dir/b2" ] && [ "$(cat "$dir/b2.code")" = 0 ]; then ok "SIGKILLed holder frees its slot at once"; else bad "after SIGKILL: $(cat "$dir/b2")"; fi

# 3. wait limit
holder 30 a3
hp=$!
sleep 1
CHECK_ALL_TEST_WAIT_SECONDS=4 second b3
if [ "$(cat "$dir/b3.code")" = 1 ] && grep -q 'no free slot after 4 seconds' "$dir/b3"; then ok "wait limit exits 1 with a message"; else bad "wait limit: $(cat "$dir/b3") code $(cat "$dir/b3.code")"; fi

# 4. no lock
CHECK_ALL_NO_LOCK=1 second b4
if [ "$(cat "$dir/b4.code")" = 0 ] && ! grep -q waiting "$dir/b4"; then ok "CHECK_ALL_NO_LOCK=1 skips the lock"; else bad "no lock: $(cat "$dir/b4")"; fi

kill $hp 2>/dev/null
wait
rm -rf "$dir"
[ "$fails" = 0 ] && echo "check-lock-test: ok" && exit 0
echo "check-lock-test: $fails failed"
exit 1
