#!/usr/bin/env bash
# usage: c.sh '<json steps>'  -> runs in the daemon, prints its log
D=$1; shift
id=$(date +%s%N)
echo "$1" > $D/cmd/$id.tmp; mv $D/cmd/$id.tmp $D/cmd/$id.json
for i in $(seq 1 150); do [ -f $D/out/$id.json.txt ] && { cat $D/out/$id.json.txt; exit 0; }; sleep 0.5; done
echo timeout
