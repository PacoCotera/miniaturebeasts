# The Companion's game core (the rewrite's data, rules and state) as C, translated from the JS by cport/gen.mjs.
# Under ESP-IDF this registers the component. Without it (cmake on the host) it builds the same sources as a library and the test runner that checks them against the JS's vectors.
cmake_minimum_required(VERSION 3.16)

file(GLOB MB_GAME_SRCS CONFIGURE_DEPENDS ${CMAKE_CURRENT_LIST_DIR}/src/*.c)

if(ESP_PLATFORM)
  idf_component_register(SRCS ${MB_GAME_SRCS} INCLUDE_DIRS include)
else()
  project(mb_game C)
  set(CMAKE_C_STANDARD 11)
  set(CMAKE_C_STANDARD_REQUIRED ON)
  set(MB_WARNINGS -Wall -Wextra -Wpedantic -Werror)

  add_library(mb_game STATIC ${MB_GAME_SRCS})
  target_include_directories(mb_game PUBLIC include)
  target_compile_options(mb_game PRIVATE ${MB_WARNINGS})

  # The same sources with the descriptor tables the test runner walks (CP_TEST_REFLECT); what ships is the library above.
  add_library(mb_game_reflect STATIC ${MB_GAME_SRCS} test/registry.c)
  target_include_directories(mb_game_reflect PUBLIC include)
  target_compile_definitions(mb_game_reflect PUBLIC CP_TEST_REFLECT)
  target_compile_options(mb_game_reflect PRIVATE ${MB_WARNINGS})

  add_executable(mb_game_test ${CMAKE_CURRENT_LIST_DIR}/../../harness.c)
  target_link_libraries(mb_game_test mb_game_reflect)
  enable_testing()
  add_test(NAME vectors COMMAND mb_game_test ${CMAKE_CURRENT_LIST_DIR}/../../vectors.txt)
endif()
