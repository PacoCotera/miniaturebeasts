#!/bin/sh
# The same question as scan.mjs asked with plain grep, as a cross-check: lines of src/rules, src/state and src/data (tests excluded) that hold each construct.
# Comments are not removed, so a count can run a little high; scan.mjs counts tokens and is the exact one.
# usage: sh cport/scan-grep.sh
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../src" || exit 1
count() {
  # $1 label, $2 extended regular expression
  n=$(grep -rEh --include='*.mjs' --exclude='*.test.mjs' -e "$2" rules state data | grep -v '^ *//' | wc -l)
  printf '%6s  %s\n' "$n" "$1"
}
echo "lines holding each construct (rules, state, data; $(find rules state data -name '*.mjs' ! -name '*.test.mjs' | wc -l) files, $(cat $(find rules state data -name '*.mjs' ! -name '*.test.mjs') | wc -l) lines)"
count 'arrow function  =>' '=>'
count 'class' '^\s*(export )?class '
count 'template literal' '`'
count 'spread or rest  ...' '\.\.\.'
count 'for...of / for...in' 'for \(.* (of|in) '
count 'try / catch / throw' '\b(try|catch|throw)\b'
count 'typeof / instanceof' '\b(typeof|instanceof)\b'
count 'optional chaining / nullish' '\?\.|\?\?'
count 'loose equality == !=' '[^=!<>]==[^=]|!=[^=]'
count 'unsigned shift >>>' '>>>'
count 'Math.* other than max min abs floor' 'Math\.(sqrt|round|ceil|trunc|sign|hypot|pow|imul|sin|cos|atan2|random|log)'
count 'fractional number literal' '[^A-Za-z_0-9.][0-9]+\.[0-9]+'
count 'null' '\bnull\b'
count 'module-level let (mutable module state)' '^let '
count 'method call .push .pop .slice .map .filter .join .indexOf .includes .set .subarray' '\.(push|pop|shift|slice|map|filter|reduce|join|indexOf|includes|set|subarray|sort|splice)\('
count '.fill(' '\.fill\('
count 'new Map / Set / Array / Float*Array / Uint32Array' 'new (Map|Set|Array|Float32Array|Float64Array|Uint32Array)\b'
count 'new typed array (Uint8/Int8/Uint16/Int16/Int32)' 'new (Uint8Array|Int8Array|Uint16Array|Int16Array|Int32Array)\b'
count 'string literal' "'[^']*'|\"[^\"]*\""
count 'object literal started in a body  = {' '= \{'
count 'default parameter  (a = 0)' 'function [a-z_0-9]+\([^)]*= '
