cmake_minimum_required(VERSION 3.28)
project(companion_lvgl_spike VERSION 0.1.0 LANGUAGES C)
set(CMAKE_C_STANDARD 17)
set(CMAKE_C_STANDARD_REQUIRED YES)
set(CMAKE_C_EXTENSIONS OFF)

set(SPIKE_DEPTH 16 CACHE STRING "LVGL colour depth: 16 or 32")
set(SPIKE_GEN "" CACHE PATH "the folder tools/gen.mjs and tools/bake_image.py wrote into")
add_compile_definitions(SPIKE_DEPTH=${SPIKE_DEPTH})

# LVGL v9.6.0, unmodified, from this repository's vendor/lvgl (nothing is downloaded).
set(LV_BUILD_CONF_PATH "${CMAKE_CURRENT_SOURCE_DIR}/lv_conf.h" CACHE PATH "" FORCE)
foreach(option_name CONFIG_LV_BUILD_DEMOS CONFIG_LV_BUILD_EXAMPLES CONFIG_LV_USE_THORVG CONFIG_LV_USE_THORVG_INTERNAL
  LV_BUILD_INSTALL LV_BUILD_TESTS LV_BUILD_USE_KCONFIG LV_BUILD_SET_CONFIG_OPTS LV_FETCH_DEPENDENCIES LV_USE_FIND_PACKAGE LV_USE_PKG_CONFIG)
  set(${option_name} OFF CACHE BOOL "" FORCE)
endforeach()
add_subdirectory(../vendor/lvgl ${CMAKE_CURRENT_BINARY_DIR}/lvgl)

set(SPIKE_SOURCES src/plat.c src/hello_screen.c src/ref_font.c src/ref_font_tight.c src/ref_font3.c ${SPIKE_GEN}/assets_gen.c)

if(EMSCRIPTEN)
  # One ES module and its .wasm. The exports are the thin screen API (api.json) and the platform glue.
  file(READ ${SPIKE_GEN}/exports.txt SPIKE_EXPORTS)
  string(STRIP "${SPIKE_EXPORTS}" SPIKE_EXPORTS)
  add_executable(spike_wasm ${SPIKE_SOURCES})
  set_target_properties(spike_wasm PROPERTIES OUTPUT_NAME lvgl SUFFIX ".mjs")
  target_include_directories(spike_wasm PRIVATE src)
  target_link_libraries(spike_wasm PRIVATE lvgl::lvgl)
  target_compile_options(spike_wasm PRIVATE -Wall -Wextra -Werror)
  target_link_options(spike_wasm PRIVATE
    -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createLvgl -sENVIRONMENT=web,node
    -sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=16777216 -sFILESYSTEM=0 -sALLOW_TABLE_GROWTH=1
    -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAP32,stringToUTF8,addFunction
    "-sEXPORTED_FUNCTIONS=${SPIKE_EXPORTS}"
    -sNO_EXIT_RUNTIME=1 --no-entry)
else()
  # The same screen compiled as plain C against the same LVGL: prints the framebuffer hashes the browser must match.
  add_executable(spike_native ${SPIKE_SOURCES} src/main_native.c)
  target_include_directories(spike_native PRIVATE src)
  target_link_libraries(spike_native PRIVATE lvgl::lvgl m)
  target_compile_options(spike_native PRIVATE -Wall -Wextra -Werror)
endif()
