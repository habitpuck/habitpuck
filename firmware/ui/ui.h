// Screens for a round display. Everything is placed relative to the diameter.
#pragma once
#include "../core/app.h"

void uiInit(App& app, int diameter);
void uiUpdate();  // call after every App::tick()
