// The simulator: the same core and ui as the puck, drawn into a canvas.
#include <emscripten.h>

#include <ctime>
#include <memory>

#include "../../ui/ui.h"
#include "lvgl.h"

namespace {
constexpr int SIZE = 466;
uint8_t frame[SIZE * SIZE * 4];
bool dirty = false;
int battery = -1, speed = 1;  // the development controls set a battery level
double simMs = 1000, lastReal = 0;
struct {
  int x = 0, y = 0;
  bool down = false;
  bool tapped = false;  // keeps a tap that was over before anybody looked
} pointer;

EM_JS(char*, jsLoad, (), { return stringToNewUTF8(Module.hp.load() || ""); });
EM_JS(void, jsSave, (const char* s), { Module.hp.save(UTF8ToString(s)); });
EM_JS(char*, jsUuid, (), { return stringToNewUTF8(Module.hp.uuid()); });
EM_JS(void, jsSignal, (int s, int sound, int vib), { Module.hp.signal(s, !!sound, !!vib); });
EM_JS(int, jsCan, (const char* what), { return +!!Module.hp.can[UTF8ToString(what)]; });
EM_JS(void, jsPost, (const char* path, const char* token, const char* b),
      { Module.hp.post(UTF8ToString(path), UTF8ToString(token), UTF8ToString(b)); });

std::string take(char* p) {
  std::string s = p;
  free(p);
  return s;
}

struct SimHal : Hal {
  uint32_t millis() override { return uint32_t(simMs); }
  int64_t unixTime() override { return int64_t(time(nullptr)); }
  std::string uuid() override { return take(jsUuid()); }
  std::string load() override { return take(jsLoad()); }
  void save(const std::string& s) override { jsSave(s.c_str()); }
  Capabilities capabilities() override {  // the board is a browser, so ask the browser
    static const Capabilities c = [] {
      Capabilities x;
      x.sound = jsCan("sound");
      x.vibration = jsCan("vibration");
      x.light = jsCan("light");
      x.motion = jsCan("motion");
      x.battery = jsCan("battery");
      x.touch = x.buttons = x.clock = true;
      x.display = SIZE;
      return x;
    }();
    return c;
  }
  void signal(Signal s, bool sound, bool vib) override { jsSignal(int(s), sound, vib); }
  int batteryPercent() override { return battery; }
  const char* board() override { return "sim"; }
  void post(const char* path, const std::string& token, const std::string& b) override { jsPost(path, token.c_str(), b.c_str()); }
} hal;
std::unique_ptr<App> app;
}  // namespace

extern "C" {
EMSCRIPTEN_KEEPALIVE void hp_start() {
  lv_init();
  static lv_disp_draw_buf_t buf;
  static lv_color_t mem[SIZE * 60];
  lv_disp_draw_buf_init(&buf, mem, nullptr, SIZE * 60);
  static lv_disp_drv_t disp;
  lv_disp_drv_init(&disp);
  disp.hor_res = disp.ver_res = SIZE;
  disp.draw_buf = &buf;
  disp.flush_cb = [](lv_disp_drv_t* d, const lv_area_t* a, lv_color_t* c) {
    for (int y = a->y1; y <= a->y2; y++)
      for (int x = a->x1; x <= a->x2; x++, c++) {
        uint8_t* p = frame + (y * SIZE + x) * 4;
        p[0] = c->ch.red;
        p[1] = c->ch.green;
        p[2] = c->ch.blue;
        p[3] = 255;
      }
    dirty = true;
    lv_disp_flush_ready(d);
  };
  lv_disp_drv_register(&disp);
  static lv_indev_drv_t in;
  lv_indev_drv_init(&in);
  in.type = LV_INDEV_TYPE_POINTER;
  in.read_cb = [](lv_indev_drv_t*, lv_indev_data_t* d) {
    d->point.x = lv_coord_t(pointer.x);
    d->point.y = lv_coord_t(pointer.y);
    d->state = pointer.down || pointer.tapped ? LV_INDEV_STATE_PRESSED : LV_INDEV_STATE_RELEASED;
    pointer.tapped = false;
  };
  lv_indev_drv_register(&in);
  lastReal = emscripten_get_now();
  app = std::make_unique<App>(hal);
  uiInit(*app, SIZE);
}
EMSCRIPTEN_KEEPALIVE int hp_frame() {  // returns 1 if the picture changed
  const double now = emscripten_get_now(), dt = now - lastReal;
  lastReal = now;
  simMs += dt * (app->screen() == Screen::Run ? speed : 1);  // only what is running goes faster
  lv_tick_inc(uint32_t(dt + 0.5));
  app->tick();
  uiUpdate();
  dirty = false;
  lv_timer_handler();
  return dirty;
}
EMSCRIPTEN_KEEPALIVE uint8_t* hp_pixels() { return frame; }
EMSCRIPTEN_KEEPALIVE int hp_size() { return SIZE; }
EMSCRIPTEN_KEEPALIVE void hp_pointer(int x, int y, int down) {
  pointer.x = x;
  pointer.y = y;
  if (down && !pointer.down) pointer.tapped = true;
  pointer.down = down;
}
EMSCRIPTEN_KEEPALIVE void hp_button(int b) {
  if (b == 0)
    app->next();
  else if (b == 1)
    app->select();
  else
    app->back();
}
EMSCRIPTEN_KEEPALIVE void hp_motion() { app->motion(); }
EMSCRIPTEN_KEEPALIVE void hp_per_page(int n) { app->setPerPage(n); }
EMSCRIPTEN_KEEPALIVE void hp_wake() { app->wake(); }
EMSCRIPTEN_KEEPALIVE void hp_battery(int p) { battery = p; }
EMSCRIPTEN_KEEPALIVE void hp_speed(int s) { speed = s; }
EMSCRIPTEN_KEEPALIVE void hp_response(int status, const char* body) { app->onResponse(status, body); }
EMSCRIPTEN_KEEPALIVE int hp_asleep() { return app->screen() == Screen::Sleep; }
}
