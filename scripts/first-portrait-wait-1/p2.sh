#!/bin/bash
S=/home/mb/mb/mbjob-first-portrait-wait-1-scratch; k=$1; R=$S/run-$k; J=$S/drv
c() { bash $J/c.sh $R "$1" | cut -c1-330; }
echo "--- second sitting: a made second held sitting, begun for the second mibi by key presses"
c '[{"key":"Escape","after":1000},{"key":"Escape","after":1000},{"key":"Escape","after":800},{"js":"'$J'/grant.js"},{"key":"b","after":1500},{"key":"ArrowRight","after":600},{"shot":"'$k'-p2-pick"}]'
c '[{"key":"Enter","after":1500},{"key":"ArrowRight"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"js":"'$J'/q2.js"},{"shot":"'$k'-p2-begun"}]'
