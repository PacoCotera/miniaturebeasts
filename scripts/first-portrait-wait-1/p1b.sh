#!/bin/bash
S=/home/mb/mb/mbjob-first-portrait-wait-1-scratch; k=$1; R=$S/run-$k; J=$S/drv
c() { bash $J/c.sh $R "$1" | cut -c1-330; }
echo "--- open her portrait from the Portrait row"
c '[{"key":"Escape","after":1000},{"key":"Escape","after":800},{"key":"Enter","after":1500},{"key":"ArrowRight"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"shot":"'$k'-p1-row"},{"key":"Enter","after":2500},{"shot":"'$k'-p1-opened"},{"js":"'$J'/q2.js"}]'
