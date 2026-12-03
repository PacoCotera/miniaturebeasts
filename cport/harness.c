/* The test harness: reads cport/vectors.txt (made from the JS only) and checks the generated C against it.
 *   C lines: set the records the JS had before the call, call the function, compare the result and the records after with the JS's.
 *   K, T, S, A lines: compare every constant, table, string and string table with the JS's.
 * It knows no game names: it walks the descriptor tables the generator wrote (the generated .c files and registry.c).
 * usage: cport_test <vectors.txt> [-v]      exit code 0 when every vector matches */
#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include "cport_rt.h"

#define MAXSEG 7
#define MAXARGS 16
static long failed = 0;
static long checked = 0;
static long lineno = 0;

static void fail(const char *what, const char *name) {
  failed++;
  if (failed <= 25) printf("MISMATCH line %ld: %s %s\n", lineno, what, name);
}

static const cp_module *find_module(const char *key) {
  for (int i = 0; i < cp_module_n; i++) if (strcmp(cp_modules[i]->key, key) == 0) return cp_modules[i];
  return NULL;
}

static const cp_type *find_type(const char *name) {
  for (int i = 0; i < cp_module_n; i++)
    for (int k = 0; k < cp_modules[i]->ntypes; k++) if (strcmp(cp_modules[i]->types[k].name, name) == 0) return &cp_modules[i]->types[k];
  return NULL;
}

/* ---- a snapshot word "name=spec": a whole number, null, or length:index:value,index:value ---- */
typedef struct { long len; int is_null; int64_t *v; } spec_t;

static spec_t parse_spec(const char *s) {
  spec_t r = { 0, 0, NULL };
  if (strcmp(s, "null") == 0) {
    r.is_null = 1;
    return r;
  }
  char *colon = strchr(s, ':');
  if (colon == NULL) {
    r.len = -1;
    r.v = calloc(1, sizeof *r.v);
    r.v[0] = strtoll(s, NULL, 10);
    return r;
  }
  r.len = strtol(s, NULL, 10);
  r.v = calloc((size_t)r.len + 1, sizeof *r.v);
  for (const char *p = colon + 1; *p;) {
    long idx = strtol(p, (char **)&p, 10);
    p++;
    r.v[idx] = strtoll(p, (char **)&p, 10);
    if (*p == ',') p++;
  }
  return r;
}

static int64_t get(const void *base, int size, int is_signed, size_t k) {
  const unsigned char *p = (const unsigned char *)base + k * (size_t)size;
  if (size == 1) return is_signed ? (int64_t)(int8_t)p[0] : (int64_t)p[0];
  if (size == 2) { int16_t a; uint16_t b; if (is_signed) { memcpy(&a, p, 2); return a; } memcpy(&b, p, 2); return b; }
  int32_t c;
  memcpy(&c, p, 4);
  return c;
}

static void put(void *base, int size, size_t k, int64_t v) {
  unsigned char *p = (unsigned char *)base + k * (size_t)size;
  if (size == 1) p[0] = (unsigned char)v;
  else if (size == 2) { int16_t a = (int16_t)v; memcpy(p, &a, 2); }
  else { int32_t c = (int32_t)v; memcpy(p, &c, 4); }
}

static const cp_field *find_field(const cp_field *f, int n, const char *name) {
  for (int i = 0; i < n; i++) if (strcmp(f[i].name, name) == 0) return &f[i];
  return NULL;
}

/* A buffer the harness points a pointer field at, for the length of one vector. */
static void *loan[8];
static int nloan = 0;
static void release(void) {
  while (nloan > 0) free(loan[--nloan]);
}

static void apply(unsigned char *obj, const cp_field *f, const char *spec) {
  spec_t s = parse_spec(spec);
  unsigned char *at = obj + f->off;
  if (s.is_null) {
    const void *nul = NULL;
    memcpy(at, &nul, sizeof nul);
  } else if (f->ptr) {
    void *buf = calloc((size_t)s.len + 1, (size_t)f->size);
    loan[nloan++] = buf;
    for (long k = 0; k < s.len; k++) put(buf, f->size, (size_t)k, s.v[k]);
    memcpy(at, &buf, sizeof buf);
  } else if (f->array) {
    if ((size_t)s.len != f->count) fail("array length differs", f->name);
    for (size_t k = 0; k < f->count; k++) put(at, f->size, k, k < (size_t)s.len ? s.v[k] : 0);
  } else put(at, f->size, 0, s.v[0]);
  free(s.v);
}

static int same_as(const unsigned char *obj, const cp_field *f, const char *spec) {
  spec_t s = parse_spec(spec);
  const unsigned char *at = obj + f->off;
  int ok = 1;
  if (s.is_null || f->ptr) {
    const void *p;
    memcpy(&p, at, sizeof p);
    ok = s.is_null ? p == NULL : p != NULL;
    for (long k = 0; ok && !s.is_null && k < s.len; k++) ok = get(p, f->size, f->is_signed, (size_t)k) == s.v[k];
  } else if (f->array) {
    ok = (size_t)s.len == f->count;
    for (size_t k = 0; ok && k < f->count; k++) ok = get(at, f->size, f->is_signed, k) == s.v[k];
  } else ok = get(at, f->size, f->is_signed, 0) == s.v[0];
  free(s.v);
  return ok;
}

/* Walks the words of a snapshot; `fn` is apply (mode 0) or the comparison (mode 1). A word "G.field=spec" belongs to the module record G. */
static void each_word(const cp_module *m, void *rec, const cp_type *type, char *words, int mode) {
  char *save;
  for (char *w = strtok_r(words, " ", &save); w; w = strtok_r(NULL, " ", &save)) {
    char *eq = strchr(w, '=');
    *eq = 0;
    char *dot = strchr(w, '.');
    unsigned char *obj = rec;
    const cp_field *fields = type ? type->fields : NULL;
    int n = type ? type->nfields : 0;
    const char *field = w;
    if (dot) {
      *dot = 0;
      field = dot + 1;
      obj = NULL;
      for (int k = 0; k < m->nglobs; k++) if (strcmp(m->globs[k].name, w) == 0) { obj = m->globs[k].obj; fields = m->globs[k].fields; n = m->globs[k].nfields; }
      if (obj == NULL) { fail("no such record", w); continue; }
    }
    const cp_field *f = find_field(fields, n, field);
    if (f == NULL) { fail("no such field", field); continue; }
    if (mode == 0) apply(obj, f, eq + 1);
    else if (!same_as(obj, f, eq + 1)) fail("field differs after the call:", field);
  }
  free(words);
}

static char *dup(const char *s) { return strcpy(malloc(strlen(s) + 1), s); }

/* The text a string of hex pairs stands for (the vectors carry text as hex of its UTF-8 bytes). */
static char *unhex(const char *hex) {
  size_t n = hex ? strlen(hex) / 2 : 0;
  char *out = calloc(n + 1, 1);
  for (size_t k = 0; k < n; k++) {
    char b[3] = { hex[2 * k], hex[2 * k + 1], 0 };
    out[k] = (char)strtol(b, NULL, 16);
  }
  return out;
}

/* ---- one C line ---- */
static void call_line(char *segs[MAXSEG], long *counts_total) {
  char *save;
  strtok_r(segs[0], " ", &save);
  const cp_module *m = find_module(strtok_r(NULL, " ", &save));
  const char *fname = strtok_r(NULL, " ", &save);
  int nargs = atoi(strtok_r(NULL, " ", &save));
  int32_t args[MAXARGS] = { 0 };
  for (int i = 0; i < nargs && i < MAXARGS; i++) args[i] = (int32_t)strtol(strtok_r(NULL, " ", &save), NULL, 10);
  const cp_fn *fn = NULL;
  for (int i = 0; m && i < m->nfns; i++) if (strcmp(m->fns[i].name, fname) == 0) fn = &m->fns[i];
  if (!fn) { fail("function not in the C build:", fname); return; }
  const cp_type *type = strcmp(segs[2], "-") ? find_type(segs[2]) : NULL;
  void *rec = calloc(1, type ? type->size + 16 : 16);
  if (strcmp(segs[3], "-")) each_word(m, rec, type, dup(segs[3]), 0);
  char *gb = strcmp(segs[5], "-") ? dup(segs[5]) : NULL;
  if (gb) each_word(m, rec, type, gb, 0);
  int32_t ret = fn->f(args, rec);
  if (fn->has_ret && ret != (int32_t)strtol(segs[1] + 2, NULL, 10)) fail("result differs:", fname);
  const char *ra = strcmp(segs[4], "=") == 0 ? segs[3] : segs[4];
  const char *ga = strcmp(segs[6], "=") == 0 ? segs[5] : segs[6];
  if (strcmp(ra, "-")) each_word(m, rec, type, dup(ra), 1);
  else if (type && strcmp(segs[3], "-")) fail("record not given after the call:", fname);
  if (strcmp(ga, "-")) each_word(m, rec, type, dup(ga), 1);
  release();
  free(rec);
  (*counts_total)++;
}

static void const_line(char *line) {
  char *save;
  char kind = line[0];
  strtok_r(line, " ", &save);
  const cp_module *m = find_module(strtok_r(NULL, " ", &save));
  const char *name = strtok_r(NULL, " ", &save);
  if (!m) { fail("module missing:", name); return; }
  if (kind == 'K') {
    long v = strtol(strtok_r(NULL, " ", &save), NULL, 10);
    for (int i = 0; i < m->nconsts; i++) if (strcmp(m->consts[i].name, name) == 0) { if (m->consts[i].v != v) fail("constant differs:", name); return; }
    fail("constant not in the C build:", name);
  } else if (kind == 'S') {
    const char *hex = strtok_r(NULL, " ", &save);
    for (int i = 0; i < m->nstrs; i++) if (strcmp(m->strs[i].name, name) == 0) {
      char *want = unhex(hex);
      if (strcmp(want, m->strs[i].s) != 0) fail("string differs:", name);
      free(want);
      return;
    }
    fail("string not in the C build:", name);
  } else if (kind == 'T') {
    long n = strtol(strtok_r(NULL, " ", &save), NULL, 10);
    for (int i = 0; i < m->ntables; i++) if (strcmp(m->tables[i].name, name) == 0) {
      const cp_table *t = &m->tables[i];
      if (t->count != (size_t)n) fail("table length differs:", name);
      for (long k = 0; k < n && (size_t)k < t->count; k++) if (get(t->p, t->size, t->is_signed, (size_t)k) != strtoll(strtok_r(NULL, " ", &save), NULL, 10)) { fail("table entry differs:", name); break; }
      return;
    }
    fail("table not in the C build:", name);
  } else {
    long n = strtol(strtok_r(NULL, " ", &save), NULL, 10);
    for (int i = 0; i < m->nstrtabs; i++) if (strcmp(m->strtabs[i].name, name) == 0) {
      const cp_strtab *t = &m->strtabs[i];
      if (t->count != (size_t)n) fail("string table length differs:", name);
      for (long k = 0; k < n && (size_t)k < t->count; k++) {
        const char *hex = strtok_r(NULL, " ", &save);
        char *want = unhex(hex);
        if (strcmp(want, t->p[k]) != 0) fail("string table entry differs:", name);
        free(want);
      }
      return;
    }
    fail("string table not in the C build:", name);
  }
}

int main(int argc, char **argv) {
  if (argc < 2) { fprintf(stderr, "usage: %s <vectors.txt> [-v]\n", argv[0]); return 2; }
  FILE *f = fopen(argv[1], "r");
  if (!f) { perror(argv[1]); return 2; }
  char *line = NULL;
  size_t cap = 0;
  long calls = 0, consts = 0;
  while (getline(&line, &cap, f) > 0) {
    lineno++;
    line[strcspn(line, "\n")] = 0;
    if (line[0] == '#' || line[0] == 0) continue;
    checked++;
    if (line[0] != 'C') { const_line(line); consts++; continue; }
    char *segs[MAXSEG];
    char *p = line;
    for (int k = 0; k < MAXSEG; k++) {
      segs[k] = p;
      char *next = strstr(p, " | ");
      if (next) { *next = 0; p = next + 3; } else p = p + strlen(p);
    }
    int before = (int)failed;
    call_line(segs, &calls);
    if (argc > 2 && failed > before) printf("  (the line above is %s)\n", segs[0]);
  }
  fclose(f);
  printf("cport: %ld vectors (%ld calls, %ld constants and tables), %ld mismatches\n", checked, calls, consts, failed);
  return failed == 0 ? 0 : 1;
}
