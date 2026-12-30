#!/bin/bash
# usage: reset.sh <b|m> : stop that daemon by pid file, wipe its profile, start it fresh
S=/home/mb/mb/mbjob-first-portrait-wait-1-scratch; k=$1; port=$([ $k = b ] && echo 8851 || echo 8861)
[ -f $S/d-$k.pid ] && kill $(cat $S/d-$k.pid) 2>/dev/null; sleep 1
rm -rf $S/run-$k; mkdir -p $S/run-$k
setsid node $S/drv/daemon.mjs $S/run-$k http://127.0.0.1:$port > $S/run-$k.log 2>&1 &
echo $! > $S/d-$k.pid
for i in $(seq 1 40); do [ -f $S/run-$k/daemon.up ] && break; sleep 0.5; done
