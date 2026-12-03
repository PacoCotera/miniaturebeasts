/* The test harness: reads cport/vectors.txt (made from the JS only) and checks the generated C against it.
 *   C lines: build the record the JS had before the call, call the function, compare the result and the whole record with the record the JS had after.
 *   K, T, S, A lines: compare every constant, table, string and string table with the JS's.
 * It knows no game names: it walks the descriptor tables the generator wrote (the generated .c files built with CP_TEST_REFLECT, and registry.c).
 *
 * A record is written as words "path=spec", for the fields that differ from what a fresh record (the record's own factory) holds:
 *   path  a field, "a.b" a field of a record held in it, "a[3]" or "a[3].b" an element of an array of records or of pointers to records;
 *   spec  a whole number, "null", "obj" (a pointer to a record that is there), or "length:index:value,..." for an array's values that are not 0.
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
  for (int i = 0; i < cp_extra_type_n; i++) if (strcmp(cp_extra_types[i].name, name) == 0) return &cp_extra_types[i];
  return NULL;
}

/* ---- the memory one vector uses: records and arrays the harness made, freed together; the length of each array a pointer field points at ---- */
typedef struct { void *p; long len; } block;
static block blocks[4096];
static int nblocks = 0;

static void *grab(size_t bytes, long len) {
  if (nblocks == (int)(sizeof blocks / sizeof blocks[0])) { fprintf(stderr, "cport: a vector needs more than %d blocks\n", nblocks); exit(2); }
  void *p = calloc(1, bytes + 16);
  blocks[nblocks].p = p;
  blocks[nblocks].len = len;
  nblocks++;
  return p;
}

static long length_of(const void *p) {
  for (int i = 0; i < nblocks; i++) if (blocks[i].p == p) return blocks[i].len;
  return 0;
}

static void release(void) {
  while (nblocks > 0) free(blocks[--nblocks].p);
}

/* ---- a spec: a whole number, null, obj, or length:index:value,index:value ---- */
typedef struct { long len; int is_null; int is_obj; int64_t *v; } spec_t;

static spec_t parse_spec(const char *s) {
  spec_t r = { 0, 0, 0, NULL };
  if (strcmp(s, "null") == 0) {
    r.is_null = 1;
    return r;
  }
  if (strcmp(s, "obj") == 0) {
    r.is_obj = 1;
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
  if (is_signed) { int32_t c; memcpy(&c, p, 4); return c; }
  uint32_t u;
  memcpy(&u, p, 4);
  return u;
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

/* A fresh record of a type: zero, then (for a type with a factory that takes nothing) what the factory makes. */
static void *make_record(const cp_type *t, int fresh) {
  void *r = grab(t->size, 0);
  if (fresh && t->make) t->make(r);
  return r;
}

/* ---- writing a word into a record ---- */
static void apply_leaf(unsigned char *obj, const cp_field *f, const char *spec) {
  spec_t s = parse_spec(spec);
  unsigned char *at = obj + f->off;
  if (s.is_null) memset(at, 0, sizeof(void *));
  else if (f->ptr) {
    void *buf = grab((size_t)(s.len + 1) * (size_t)f->size, s.len);
    for (long k = 0; k < s.len; k++) put(buf, f->size, (size_t)k, s.v[k]);
    memcpy(at, &buf, sizeof buf);
  } else if (f->array) {
    if ((size_t)s.len > f->count) fail("array longer than the C holds", f->name);   // a test's hand-made record may hold a shorter array than the real one; the rest stays 0
    for (size_t k = 0; k < f->count; k++) put(at, f->size, k, k < (size_t)s.len ? s.v[k] : 0);
  } else put(at, f->size, 0, s.v[0]);
  free(s.v);
}

/* The record a pointer slot points at: the one that is there, or a new zero one. */
static unsigned char *record_at_slot(unsigned char *slot, const char *sub) {
  unsigned char *p;
  memcpy(&p, slot, sizeof p);
  if (p == NULL) {
    const cp_type *t = find_type(sub);
    p = t ? make_record(t, 0) : NULL;
    memcpy(slot, &p, sizeof p);
  }
  return p;
}

/* "name", "name[3]" and what follows the first dot. */
static const cp_field *split_path(const cp_type *t, char *path, long *idx, char **rest) {
  char *dot = strchr(path, '.');
  *rest = NULL;
  if (dot) {
    *dot = 0;
    *rest = dot + 1;
  }
  *idx = 0;
  char *br = strchr(path, '[');
  if (br) {
    *br = 0;
    *idx = strtol(br + 1, NULL, 10);
  }
  return find_field(t->fields, t->nfields, path);
}

static void apply_path(unsigned char *obj, const cp_type *t, char *path, const char *spec) {
  long idx;
  char *rest;
  const cp_field *f = split_path(t, path, &idx, &rest);
  if (f == NULL) { fail("no such field", path); return; }
  if (f->kind == 0) {
    apply_leaf(obj, f, spec);
    return;
  }
  const cp_type *sub = find_type(f->sub);
  if (sub == NULL) { fail("no such record type", f->sub); return; }
  unsigned char *at = obj + f->off;
  if (f->kind == 3) at += (size_t)idx * f->stride;
  if (f->kind == 6) at += (size_t)idx * sizeof(void *);
  if (f->kind == 5 || f->kind == 6) {
    if (strcmp(spec, "null") == 0 && rest == NULL) { memset(at, 0, sizeof(void *)); return; }
    at = record_at_slot(at, f->sub);
  }
  if (rest) apply_path(at, sub, rest, spec);
}

/* ---- comparing a record with the one expected ---- */
static const char *differ(const unsigned char *a, const unsigned char *e, const cp_type *t);

static const char *differ_field(const unsigned char *a, const unsigned char *e, const cp_field *f) {
  size_t n = f->array ? f->count : 1;
  if (f->kind == 0 && !f->ptr) return memcmp(a + f->off, e + f->off, n * (size_t)f->size) ? f->name : NULL;
  if (f->kind == 0) {
    const unsigned char *pa;
    const unsigned char *pe;
    memcpy(&pa, a + f->off, sizeof pa);
    memcpy(&pe, e + f->off, sizeof pe);
    if ((pa == NULL) != (pe == NULL)) return f->name;
    return pe && memcmp(pa, pe, (size_t)length_of(pe) * (size_t)f->size) ? f->name : NULL;
  }
  const cp_type *sub = find_type(f->sub);
  if (sub == NULL) return f->name;
  for (size_t k = 0; k < (f->kind == 2 || f->kind == 5 ? 1 : f->count); k++) {
    const unsigned char *x = a + f->off + (f->kind == 3 ? k * f->stride : f->kind == 6 ? k * sizeof(void *) : 0);
    const unsigned char *y = e + f->off + (f->kind == 3 ? k * f->stride : f->kind == 6 ? k * sizeof(void *) : 0);
    if (f->kind == 5 || f->kind == 6) {
      memcpy(&x, x, sizeof x);
      memcpy(&y, y, sizeof y);
      if ((x == NULL) != (y == NULL)) return f->name;
      if (x == NULL) continue;
    }
    if (differ(x, y, sub)) return f->name;
  }
  return NULL;
}

/* The name of the first field that differs, or NULL when the two records are the same. */
static const char *differ(const unsigned char *a, const unsigned char *e, const cp_type *t) {
  for (int i = 0; i < t->nfields; i++) {
    const char *d = differ_field(a, e, &t->fields[i]);
    if (d) return d;
  }
  return NULL;
}

/* ---- the module's own records ("@NAME.field=spec" words): written and checked field by field ---- */
static int leaf_same(const unsigned char *obj, const cp_field *f, const char *spec) {
  spec_t s = parse_spec(spec);
  const unsigned char *at = obj + f->off;
  int ok = 1;
  if (s.is_null || f->ptr) {
    const void *p;
    memcpy(&p, at, sizeof p);
    ok = s.is_null ? p == NULL : p != NULL;
  } else if (f->array) {
    ok = (size_t)s.len == f->count;
    for (size_t k = 0; ok && k < f->count; k++) ok = get(at, f->size, f->is_signed, k) == s.v[k];
  } else ok = get(at, f->size, f->is_signed, 0) == s.v[0];
  free(s.v);
  return ok;
}

static void each_global(const cp_module *m, char *words, int check) {
  char *save;
  for (char *w = strtok_r(words, " ", &save); w; w = strtok_r(NULL, " ", &save)) {
    char *eq = strchr(w, '=');
    *eq = 0;
    char *dot = strchr(w + 1, '.');
    *dot = 0;
    const cp_glob *g = NULL;
    for (int k = 0; k < m->nglobs; k++) if (strcmp(m->globs[k].name, w + 1) == 0) g = &m->globs[k];
    const cp_field *f = g ? find_field(g->fields, g->nfields, dot + 1) : NULL;
    if (f == NULL) { fail("no such module record or field", w + 1); continue; }
    if (!check) apply_leaf(g->obj, f, eq + 1);
    else if (!leaf_same(g->obj, f, eq + 1)) fail("module record field differs after the call:", f->name);
  }
  free(words);
}

/* ---- one record's words ---- */
static void apply_words(unsigned char *obj, const cp_type *t, const char *words) {
  char *copy = strcpy(malloc(strlen(words) + 1), words);
  char *save;
  for (char *w = strtok_r(copy, " ", &save); w; w = strtok_r(NULL, " ", &save)) {
    char *eq = strchr(w, '=');
    *eq = 0;
    apply_path(obj, t, w, eq + 1);
  }
  free(copy);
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

/* ---- one C line: C <module> <function> <n> <args> | <has result> <result> | <record type> | <before> | <after> | <module records before> | <module records after> ---- */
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
  size_t flen = strlen(fname);
  int is_factory = type && flen > 4 && strcmp(fname + flen - 4, "_new") == 0 && strncmp(fname, type->name, flen - 4) == 0 && strlen(type->name) == flen - 4;
  /* a factory's vector is written against zero: the C factory must make what the JS one made, from nothing */
  void *rec = type ? make_record(type, !is_factory) : grab(16, 0);
  if (type && strcmp(segs[3], "-")) apply_words(rec, type, segs[3]);
  if (strcmp(segs[5], "-")) each_global(m, dup(segs[5]), 0);
  int32_t ret = fn->f(args, rec);
  if (fn->has_ret && ret != (int32_t)strtol(segs[1] + 2, NULL, 10)) fail("result differs:", fname);
  const char *ra = strcmp(segs[4], "=") == 0 ? segs[3] : segs[4];
  const char *ga = strcmp(segs[6], "=") == 0 ? segs[5] : segs[6];
  if (type) {
    void *want = make_record(type, !is_factory);
    if (strcmp(ra, "-")) apply_words(want, type, ra);
    const char *d = differ(rec, want, type);
    if (d) fail("record differs after the call, first at field:", d);
  }
  if (strcmp(ga, "-")) each_global(m, dup(ga), 1);
  release();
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
        char *want = unhex(hex + 1);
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
