/* The small hand-written support the generated code needs: whole-number helpers, and the descriptors the test harness walks.
 * Nothing of the game is written here; every rule, table and record is generated from the JS. */
#ifndef CPORT_RT_H
#define CPORT_RT_H
#include <stddef.h>
#include <stdint.h>
#ifdef CP_FREESTANDING   /* a size build with no C library headers (cport/size.sh -m32): only memset is used */
void *memset(void *, int, size_t);
#else
#include <string.h>
#endif

/* a private table or function the translated code may not use (the function that reads it was refused): no warning for it */
#define CP_UNUSED __attribute__((unused))

/* Math.max, Math.min, Math.abs, Math.floor(a / b) on whole numbers. A floor division rounds toward minus infinity, as JS does; C's / rounds toward zero. */
static inline int32_t cp_max(int32_t a, int32_t b) { return a > b ? a : b; }
static inline int32_t cp_min(int32_t a, int32_t b) { return a < b ? a : b; }
static inline int32_t cp_abs(int32_t a) { return a < 0 ? -a : a; }
static inline int32_t cp_floordiv(int32_t a, int32_t b) {
  int32_t q = a / b;
  return (a % b != 0 && ((a < 0) != (b < 0))) ? q - 1 : q;
}

/* array.fill(v) on a fixed array */
#define CP_FILL(arr, v) do { for (size_t cp_i = 0; cp_i < sizeof(arr) / sizeof((arr)[0]); cp_i++) (arr)[cp_i] = (v); } while (0)

/* ---- descriptors (generated tables point at these) ---- */
/* kind: 0 whole numbers (a number, an array of them, or with ptr a pointer to them), 2 a record held, 3 an array of records, 5 a pointer to a record, 6 an array of pointers to records.
 * For kinds 2, 3, 5 and 6 `sub` names the record's type and `stride` is its size. */
typedef struct { const char *name; size_t off; int size; int is_signed; int array; size_t count; int ptr; int kind; const char *sub; size_t stride; } cp_field;
typedef struct { const char *name; size_t size; const cp_field *fields; int nfields; void (*make)(void *); } cp_type;
typedef struct { const char *name; void *obj; const cp_field *fields; int nfields; } cp_glob;
typedef struct { const char *name; int32_t v; } cp_const;
typedef struct { const char *name; const char *s; } cp_str;
typedef struct { const char *name; const void *p; int size; int is_signed; size_t count; } cp_table;
typedef struct { const char *name; const char *const *p; size_t count; } cp_strtab;
typedef struct { const char *name; int32_t (*f)(const int32_t *, void *); int has_ret; } cp_fn;
typedef struct {
  const char *key;
  const cp_type *types; int ntypes;
  const cp_glob *globs; int nglobs;
  const cp_const *consts; int nconsts;
  const cp_str *strs; int nstrs;
  const cp_table *tables; int ntables;
  const cp_strtab *strtabs; int nstrtabs;
  const cp_fn *fns; int nfns;
} cp_module;

extern const cp_type cp_extra_types[];   /* records the table declares: they belong to no module */
extern const int cp_extra_type_n;
extern const cp_module *const cp_modules[];
extern const int cp_module_n;
#endif
