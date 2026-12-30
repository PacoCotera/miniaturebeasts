#!/bin/bash
# point 1 and 3 on one side: k = b (branch) or m (main). Fresh profile, made save, begin the first sitting by key presses, reload at 7 min, 14 min, 16 min.
S=/home/mb/mb/mbjob-first-portrait-wait-1-scratch; k=$1; R=$S/run-$k; J=$S/drv
c() { bash $J/c.sh $R "$1" | cut -c1-330; }
$J/reset.sh $k
c '[{"tab":"station","after":2500},{"js":"'$J'/make2.js","after":1500},{"js":"'$J'/q2.js"}]'
c '[{"key":"Enter","after":1500},{"key":"ArrowRight"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"ArrowDown"},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"key":"Enter","after":1500},{"js":"'$J'/q2.js"},{"shot":"'$k'-p1-begun"}]'
echo "--- reload at 7 min"
c '[{"off":420000,"after":500},{"js":"'$J'/q2.js"},{"reload":1},{"tab":"station","after":2500},{"js":"'$J'/q2.js"},{"shot":"'$k'-p3-reloaded"}]'
echo "--- 14 min, Nursery"
c '[{"off":840000,"after":1500},{"key":"Escape","after":800},{"key":"Escape","after":800},{"key":"r","after":1500},{"js":"'$J'/q2.js"},{"shot":"'$k'-p1-14min-nursery"}]'
echo "--- 16 min, Nursery"
c '[{"off":960000,"after":2500},{"js":"'$J'/q2.js"},{"shot":"'$k'-p1-16min-nursery"}]'
